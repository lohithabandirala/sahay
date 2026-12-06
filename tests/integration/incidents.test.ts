import { beforeEach, describe, expect, it } from "vitest";
import { verifyAuditChain } from "@/infrastructure/audit-chain";
import {
  ExtractionError,
  type ExtractionInput,
  type ExtractionResult,
  type IncidentExtractor,
} from "@/domain/extraction";
import type { Extraction } from "@/domain/schema";
import { FixtureExtractor } from "@/infrastructure/fixtures/extractor";
import { readConfig } from "@/infrastructure/config";
import { resetStore } from "@/infrastructure/store";
import {
  completeManually,
  confirmFact,
  createIncident,
  getDefaultExtractor,
  getIncidentView,
  listIncidentViews,
} from "@/services/incidents";
import { FLOOD_TEXT, floodExtraction } from "../fixtures/build";

class StubExtractor implements IncidentExtractor {
  readonly model = "stub-model";
  readonly simulated = true;
  calls = 0;

  constructor(private readonly respond: () => Promise<ExtractionResult>) {}

  extract(_input: ExtractionInput): Promise<ExtractionResult> {
    this.calls += 1;
    return this.respond();
  }
}

function resultFor(extraction: Extraction): ExtractionResult {
  return {
    extraction,
    model: "stub-model",
    simulated: true,
    latencyMs: 3,
    retried: false,
  };
}

function stubWith(extraction: Extraction): StubExtractor {
  return new StubExtractor(async () => resultFor(extraction));
}

beforeEach(() => {
  resetStore();
});

describe("createIncident", () => {
  it("builds a plan with grounded facts and a pending approval", async () => {
    const incident = await createIncident(
      { text: FLOOD_TEXT },
      { extractor: stubWith(floodExtraction()) },
    );

    expect(incident.status).toBe("PLAN_READY");
    expect(incident.facts.find((fact) => fact.field === "location")?.status).toBe(
      "PARTIALLY_VERIFIED",
    );
    expect(incident.actions).toHaveLength(1);
    expect(incident.actions[0]?.status).toBe("PENDING_APPROVAL");
    expect(incident.actions[0]?.type).toBe("ESCALATE");

    const view = getIncidentView(incident.id);
    expect(view).not.toBeNull();
    expect(verifyAuditChain(view?.audit ?? [])).toBe(true);
    expect(listIncidentViews()).toHaveLength(1);
  });

  it("records a safety block honestly and keeps the input", async () => {
    const extractor = new StubExtractor(async () => {
      throw new ExtractionError("BLOCKED_BY_SAFETY", "The model blocked this content.");
    });
    const incident = await createIncident({ text: FLOOD_TEXT }, { extractor });

    expect(incident.status).toBe("BLOCKED_BY_SAFETY");
    expect(incident.facts).toHaveLength(0);
    expect(incident.summary).toBe("");
    expect(incident.failure?.code).toBe("BLOCKED_BY_SAFETY");
    expect(incident.sources[0]?.text).toBe(FLOOD_TEXT);
    expect(incident.actions).toHaveLength(0);
  });

  it("records other extraction failures without inventing facts", async () => {
    const extractor = new StubExtractor(async () => {
      throw new ExtractionError("TIMEOUT", "The model request timed out.");
    });
    const incident = await createIncident({ text: FLOOD_TEXT }, { extractor });
    expect(incident.status).toBe("EXTRACTION_FAILED");
    expect(incident.failure?.code).toBe("TIMEOUT");
    expect(incident.plan).toBeUndefined();
  });

  it("maps an unexpected error to a generic failure", async () => {
    const extractor = new StubExtractor(async () => {
      throw new Error("boom");
    });
    const incident = await createIncident({ text: FLOOD_TEXT }, { extractor });
    expect(incident.status).toBe("EXTRACTION_FAILED");
    expect(incident.failure?.message).not.toContain("boom");
  });

  it("rejects an extraction that cites a source we never received", async () => {
    const extraction = floodExtraction({
      facts: [
        {
          field: "location",
          value: "somewhere",
          sourceId: "image-9",
          evidenceExcerpt: "somewhere in the photo",
          uncertainty: "LOW",
        },
      ],
    });
    const incident = await createIncident(
      { text: FLOOD_TEXT },
      { extractor: stubWith(extraction) },
    );
    expect(incident.status).toBe("EXTRACTION_FAILED");
    expect(incident.failure?.code).toBe("INVALID_OUTPUT");
  });

  it("keeps conflicting values and blocks external notification", async () => {
    const extraction = floodExtraction({
      facts: [
        {
          field: "people_at_risk",
          value: "20 people",
          sourceId: "report-text",
          evidenceExcerpt: "About 20 people are on the roof.",
          uncertainty: "MEDIUM",
        },
        {
          field: "people_at_risk",
          value: "12 people",
          sourceId: "report-text",
          evidenceExcerpt: "One elderly man cannot walk.",
          uncertainty: "HIGH",
        },
      ],
    });
    const incident = await createIncident(
      { text: FLOOD_TEXT },
      { extractor: stubWith(extraction) },
    );
    expect(
      incident.facts.filter((fact) => fact.field === "people_at_risk").every(
        (fact) => fact.status === "CONFLICTING",
      ),
    ).toBe(true);
    expect(incident.plan?.steps.map((step) => step.id)).toContain(
      "reconcile-conflicts",
    );
    expect(
      incident.plan?.steps.find((step) => step.id === "notify-external")
        ?.blockedReason,
    ).toBeDefined();
  });

  it("adds an unknown location fact when nothing was stated", async () => {
    const incident = await createIncident(
      { text: "Something happened and we need help now." },
      { extractor: stubWith(floodExtraction({ facts: [] })) },
    );
    const placeholder = incident.facts.find((fact) => fact.field === "location");
    expect(placeholder?.status).toBe("UNKNOWN");
    expect(placeholder?.verificationSource).toBe("system:missing-field");
    expect(incident.plan?.steps.map((step) => step.id)).toContain("hold-dispatch");
  });

  it("runs the labelled deterministic fixture end to end", async () => {
    const incident = await createIncident(
      { text: FLOOD_TEXT },
      { extractor: new FixtureExtractor() },
    );
    expect(incident.modelMeta.simulated).toBe(true);
    expect(incident.hazardType).toBe("FLOOD");
    expect(incident.facts.length).toBeGreaterThan(0);
    expect(
      incident.facts.some((fact) => fact.status === "PARTIALLY_VERIFIED"),
    ).toBe(true);
  });
});

describe("confirmFact", () => {
  it("verifies a location and unblocks external notification", async () => {
    const incident = await createIncident(
      { text: FLOOD_TEXT },
      { extractor: stubWith(floodExtraction()) },
    );
    const location = incident.facts.find((fact) => fact.field === "location");
    expect(location).toBeDefined();
    if (!location) return;

    const result = confirmFact(incident.id, location.id, "operator", "called the reporter back");
    expect(result.ok).toBe(true);

    const view = getIncidentView(incident.id);
    const updated = view?.incident.facts.find((fact) => fact.id === location.id);
    expect(updated?.status).toBe("VERIFIED");
    expect(updated?.verificationSource).toBe("operator:operator");
    expect(
      view?.incident.actions.map((action) => action.type).sort(),
    ).toEqual(["ESCALATE", "NOTIFY_EXTERNAL"]);
    expect(verifyAuditChain(view?.audit ?? [])).toBe(true);
  });

  it("is idempotent about drafting the same plan step twice", async () => {
    const incident = await createIncident(
      { text: FLOOD_TEXT },
      { extractor: stubWith(floodExtraction()) },
    );
    const location = incident.facts.find((fact) => fact.field === "location");
    if (!location) throw new Error("missing location fact");

    confirmFact(incident.id, location.id, "operator", "first check");
    confirmFact(incident.id, location.id, "operator", "second check");
    const view = getIncidentView(incident.id);
    expect(view?.incident.actions).toHaveLength(2);
  });

  it("rejects short reasons, unknown records and placeholder facts", async () => {
    const incident = await createIncident(
      { text: "Something happened and we need help now." },
      { extractor: stubWith(floodExtraction({ facts: [] })) },
    );
    const placeholder = incident.facts.find((fact) => fact.field === "location");
    if (!placeholder) throw new Error("missing placeholder");

    const shortReason = confirmFact(incident.id, placeholder.id, "operator", "no");
    expect(shortReason.ok).toBe(false);
    if (!shortReason.ok) expect(shortReason.status).toBe(400);

    const missingIncident = confirmFact("missing", placeholder.id, "operator", "checked");
    expect(missingIncident.ok).toBe(false);
    if (!missingIncident.ok) expect(missingIncident.status).toBe(404);

    const missingFact = confirmFact(incident.id, "missing", "operator", "checked");
    expect(missingFact.ok).toBe(false);
    if (!missingFact.ok) expect(missingFact.status).toBe(404);
    const result = confirmFact(incident.id, placeholder.id, "operator", "checked");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(400);
  });

  it("resolves a conflict while preserving the unselected source value", async () => {
    const incident = await createIncident(
      { text: `${FLOOD_TEXT} Another caller reports 12 people.` },
      {
        extractor: stubWith(
          floodExtraction({
            facts: [
              {
                field: "location",
                value: "near the bus stand",
                sourceId: "report-text",
                evidenceExcerpt: "Water is rising near the bus stand.",
                uncertainty: "MEDIUM",
              },
              {
                field: "people_at_risk",
                value: "20 people",
                sourceId: "report-text",
                evidenceExcerpt: "About 20 people are on the roof.",
                uncertainty: "MEDIUM",
              },
              {
                field: "people_at_risk",
                value: "12 people",
                sourceId: "report-text",
                evidenceExcerpt: "Another caller reports 12 people.",
                uncertainty: "MEDIUM",
              },
            ],
          }),
        ),
      },
    );
    const people = incident.facts.filter((fact) => fact.field === "people_at_risk");
    expect(people).toHaveLength(2);
    const chosen = people[0];
    const unselected = people[1];
    if (!chosen || !unselected) throw new Error("expected two conflicting facts");
    expect(chosen.status).toBe("CONFLICTING");

    const blocked = confirmFact(incident.id, chosen.id, "operator", "checked both sources");
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.status).toBe(400);

    const result = confirmFact(
      incident.id,
      chosen.id,
      "operator",
      "called the reporter and checked both sources",
      true,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.resolvedConflict).toBe(true);
    expect(result.incident.facts.find((fact) => fact.id === chosen.id)?.status).toBe(
      "VERIFIED",
    );
    expect(result.incident.facts.find((fact) => fact.id === unselected.id)?.status).toBe(
      "NOT_SELECTED",
    );
    expect(
      result.incident.facts.filter((fact) => fact.field === "people_at_risk"),
    ).toHaveLength(2);
    expect(result.incident.plan?.steps.map((step) => step.id)).not.toContain(
      "reconcile-conflicts",
    );
    const view = getIncidentView(incident.id);
    expect(view?.audit.some((event) => event.event === "FACT_CONFLICT_RESOLVED")).toBe(
      true,
    );
    expect(verifyAuditChain(view?.audit ?? [])).toBe(true);
  });
});

describe("completeManually", () => {
  async function failedRecord() {
    return createIncident(
      { text: FLOOD_TEXT },
      {
        extractor: new StubExtractor(async () => {
          throw new ExtractionError("BLOCKED_BY_SAFETY", "blocked");
        }),
      },
    );
  }

  it("records operator facts and rebuilds the plan", async () => {
    const incident = await failedRecord();
    const result = completeManually({
      incidentId: incident.id,
      actor: "operator",
      reason: "reporter called back",
      hazardType: "FLOOD",
      severity: "HIGH",
      location: "Bus stand, Ward 4",
      peopleAtRisk: "about 20 people",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.incident.status).toBe("MANUAL");
    expect(result.incident.facts.every((fact) => fact.status === "VERIFIED")).toBe(true);
    expect(result.incident.actions.length).toBeGreaterThan(0);
    const view = getIncidentView(incident.id);
    expect(verifyAuditChain(view?.audit ?? [])).toBe(true);
  });

  it("refuses manual entry on a healthy record or with a short reason", async () => {
    const healthy = await createIncident(
      { text: FLOOD_TEXT },
      { extractor: stubWith(floodExtraction()) },
    );
    const refused = completeManually({
      incidentId: healthy.id,
      actor: "operator",
      reason: "manual",
      hazardType: "FLOOD",
      severity: "HIGH",
    });
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.status).toBe(400);

    const failed = await failedRecord();
    const shortReason = completeManually({
      incidentId: failed.id,
      actor: "operator",
      reason: "x",
      hazardType: "FLOOD",
      severity: "HIGH",
    });
    expect(shortReason.ok).toBe(false);

    const missing = completeManually({
      incidentId: "missing",
      actor: "operator",
      reason: "checked",
      hazardType: "FLOOD",
      severity: "HIGH",
    });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.status).toBe(404);
  });
});

describe("extractor selection", () => {
  it("uses the labelled fixture in demo mode", () => {
    const extractor = getDefaultExtractor(
      readConfig({ DEMO_MODE: "fixture", SESSION_SECRET: "s".repeat(32) }),
    );
    expect(extractor.simulated).toBe(true);
    expect(extractor.model).toContain("fixture");
  });

  it("fails closed when no API key is configured", async () => {
    const extractor = getDefaultExtractor(
      readConfig({ SESSION_SECRET: "s".repeat(32) }),
    );
    await expect(
      extractor.extract({ requestId: "req", text: FLOOD_TEXT }),
    ).rejects.toThrow(ExtractionError);
  });
});
