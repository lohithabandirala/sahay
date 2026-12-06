import { autoValidate, createActionDraft } from "@/domain/action-machine";
import {
  ExtractionRejected,
  buildIncident,
  failedIncident,
} from "@/domain/build";
import {
  ExtractionError,
  type ExtractionInput,
  type IncidentExtractor,
} from "@/domain/extraction";
import { buildPlan, actionableSteps } from "@/domain/policy";
import type {
  AuditEvent,
  Fact,
  HazardType,
  Incident,
  Severity,
} from "@/domain/types";
import { newId, nowIso } from "@/utils/ids";
import { readConfig, type AppConfig } from "@/infrastructure/config";
import { FixtureExtractor } from "@/infrastructure/fixtures/extractor";
import { GeminiExtractor } from "@/infrastructure/gemini/extractor";
import {
  appendAudit,
  getIncident,
  listAudit,
  listIncidents,
  saveIncident,
  type AuditAppend,
} from "@/infrastructure/store";

export type Intake = Omit<ExtractionInput, "requestId">;

export function getDefaultExtractor(config: AppConfig = readConfig()): IncidentExtractor {
  return config.demoMode ? new FixtureExtractor() : new GeminiExtractor(config);
}

function record(event: Omit<AuditAppend, "id" | "at"> & { at?: string }): void {
  const { at, ...rest } = event;
  appendAudit({ id: newId("evt"), ...rest, at: at ?? nowIso() });
}

function failIncident(
  intake: Intake,
  extractor: IncidentExtractor,
  code: ExtractionError["code"],
  message: string,
): Incident {
  const id = newId("inc");
  const createdAt = nowIso();
  const incident = failedIncident({
    id,
    createdAt,
    input: { ...intake, requestId: id },
    model: extractor.model,
    simulated: extractor.simulated,
    status: code === "BLOCKED_BY_SAFETY" ? "BLOCKED_BY_SAFETY" : "EXTRACTION_FAILED",
    code,
    message,
  });
  record({
    incidentId: id,
    actor: "system",
    event: "EXTRACTION_FAILED",
    detail: code,
    at: createdAt,
  });
  saveIncident(incident);
  return incident;
}

export async function createIncident(
  intake: Intake,
  options: { extractor?: IncidentExtractor; config?: AppConfig } = {},
): Promise<Incident> {
  const config = options.config ?? readConfig();
  const extractor = options.extractor ?? getDefaultExtractor(config);
  const id = newId("inc");
  const createdAt = nowIso();
  const input: ExtractionInput = { ...intake, requestId: id };

  let incident: Incident;
  try {
    const result = await extractor.extract(input);
    incident = buildIncident({ id, createdAt, input, result });
  } catch (error) {
    if (error instanceof ExtractionError) {
      return failIncident(intake, extractor, error.code, error.message);
    }
    if (error instanceof ExtractionRejected) {
      return failIncident(intake, extractor, "INVALID_OUTPUT", error.message);
    }
    return failIncident(
      intake,
      extractor,
      "UNAVAILABLE",
      "The extraction request failed.",
    );
  }

  record({
    incidentId: id,
    actor: "system",
    event: "INCIDENT_CREATED",
    detail: `sources=${incident.sources.length}`,
    at: createdAt,
  });
  record({
    incidentId: id,
    actor: "system",
    event: "EXTRACTION_COMPLETED",
    detail: `model=${incident.modelMeta.model} simulated=${incident.modelMeta.simulated}`,
    at: createdAt,
  });

  addDraftActions(incident, createdAt);
  saveIncident(incident);
  return incident;
}

export interface IncidentView {
  incident: Incident;
  audit: AuditEvent[];
}

export function getIncidentView(id: string): IncidentView | null {
  const incident = getIncident(id);
  if (!incident) return null;
  return { incident, audit: listAudit(id) };
}

export function listIncidentViews(): Incident[] {
  return listIncidents();
}

export type FactResult =
  | { ok: true; incident: Incident; resolvedConflict: boolean }
  | { ok: false; status: 400 | 404; message: string };

export function confirmFact(
  incidentId: string,
  factId: string,
  actor: string,
  reason: string,
  resolveConflict = false,
): FactResult {
  if (reason.trim().length < 3) {
    return { ok: false, status: 400, message: "A written reason is required." };
  }
  const incident = getIncident(incidentId);
  if (!incident) return { ok: false, status: 404, message: "Incident not found." };
  const fact = incident.facts.find((candidate) => candidate.id === factId);
  if (!fact) return { ok: false, status: 404, message: "Fact not found." };
  if (fact.verificationSource === "system:missing-field") {
    return {
      ok: false,
      status: 400,
      message: "This fact was added because nothing was reported; it cannot be confirmed.",
    };
  }
  if (fact.status === "CONFLICTING" && !resolveConflict) {
    return {
      ok: false,
      status: 400,
      message: "Choose which conflicting value to keep before resolving this fact.",
    };
  }
  if (resolveConflict && fact.status !== "CONFLICTING") {
    return {
      ok: false,
      status: 400,
      message: "Only a conflicting fact can be used to resolve a conflict.",
    };
  }

  const now = nowIso();
  const resolvedConflict = resolveConflict;
  if (resolvedConflict) {
    for (const candidate of incident.facts) {
      if (candidate.field !== fact.field || candidate.status !== "CONFLICTING") continue;
      candidate.verificationSource = `operator:${actor}`;
      if (candidate.id === fact.id) {
        candidate.status = "VERIFIED";
      } else {
        candidate.status = "NOT_SELECTED";
        candidate.note = "Not selected during operator reconciliation; original evidence is retained.";
      }
    }
  } else {
    fact.status = "VERIFIED";
    fact.verificationSource = `operator:${actor}`;
  }
  record({
    incidentId,
    actor,
    event: resolvedConflict ? "FACT_CONFLICT_RESOLVED" : "FACT_VERIFIED",
    factId,
    reason: reason.trim(),
    at: now,
  });

  const plan = buildPlan({
    hazardType: incident.hazardType,
    severity: incident.severity,
    facts: incident.facts,
  });
  incident.plan = plan;
  addDraftActions(incident, now);
  saveIncident(incident);
  return { ok: true, incident, resolvedConflict };
}

function addDraftActions(incident: Incident, at: string): void {
  if (!incident.plan) return;
  for (const step of actionableSteps(incident.plan)) {
    if (incident.actions.some((action) => action.planStepId === step.id)) continue;
    const draft = createActionDraft({
      id: newId("act"),
      incidentId: incident.id,
      step,
      at,
    });
    record({
      incidentId: incident.id,
      actor: "system:policy",
      event: "ACTION_DRAFTED",
      actionId: draft.id,
      detail: step.id,
      at,
    });
    const submitted = autoValidate(draft, at);
    record({
      incidentId: incident.id,
      actor: "system:policy",
      event: "ACTION_PENDING_APPROVAL",
      actionId: draft.id,
      detail: step.id,
      at,
    });
    incident.actions.push(submitted);
  }
}

export interface ManualInput {
  incidentId: string;
  actor: string;
  reason: string;
  hazardType: HazardType;
  severity: Severity;
  location?: string;
  peopleAtRisk?: string;
}

export type ManualResult =
  | { ok: true; incident: Incident }
  | { ok: false; status: 400 | 404; message: string };

export function completeManually(input: ManualInput): ManualResult {
  if (input.reason.trim().length < 3) {
    return { ok: false, status: 400, message: "A written reason is required." };
  }
  const incident = getIncident(input.incidentId);
  if (!incident) return { ok: false, status: 404, message: "Incident not found." };
  if (
    incident.status !== "EXTRACTION_FAILED" &&
    incident.status !== "BLOCKED_BY_SAFETY"
  ) {
    return {
      ok: false,
      status: 400,
      message: "Manual completion is only available when extraction failed.",
    };
  }

  const at = nowIso();
  const facts: Fact[] = [];
  const addFact = (field: Fact["field"], value: string | undefined) => {
    if (!value || value.trim().length === 0) return;
    facts.push({
      id: newId("fact"),
      field,
      value: value.trim().slice(0, 300),
      sourceId: "operator-entry",
      modality: "TEXT",
      evidenceExcerpt: "",
      status: "VERIFIED",
      verificationSource: `operator:${input.actor}`,
      uncertainty: "LOW",
      note: "Entered manually by an operator; reason is in the audit trail.",
    });
  };
  addFact("hazard", input.hazardType.toLowerCase());
  addFact("location", input.location);
  addFact("people_at_risk", input.peopleAtRisk);

  incident.status = "MANUAL";
  incident.hazardType = input.hazardType;
  incident.severity = input.severity;
  incident.summary = "Operator-entered incident. No model summary was produced.";
  incident.failure = undefined;
  incident.sources = [
    {
      id: "operator-entry",
      modality: "TEXT",
      label: "Operator manual entry",
      text: `Entered by ${input.actor}.`,
    },
  ];
  incident.facts = facts;
  incident.plan = buildPlan({
    hazardType: incident.hazardType,
    severity: incident.severity,
    facts: incident.facts,
  });
  addDraftActions(incident, at);
  record({
    incidentId: incident.id,
    actor: input.actor,
    event: "MANUAL_ENTRY",
    reason: input.reason.trim(),
    detail: `facts=${facts.length}`,
    at,
  });
  saveIncident(incident);
  return { ok: true, incident };
}
