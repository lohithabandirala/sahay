import { newId } from "@/utils/ids";
import type {
  ExtractionInput,
  ExtractionResult,
} from "./extraction";
import { SOURCE_IDS } from "./extraction";
import { buildPlan } from "./policy";
import type { Fact, Incident, ModelMeta, Source } from "./types";
import { verifyFacts } from "./verification";

export class ExtractionRejected extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExtractionRejected";
  }
}

export function sourcesFromInput(input: ExtractionInput): Source[] {
  const sources: Source[] = [
    {
      id: SOURCE_IDS.text,
      modality: "TEXT",
      label: "Report text",
      text: input.text,
    },
  ];
  if (input.image) {
    sources.push({ id: SOURCE_IDS.image, modality: "IMAGE", label: "Photo" });
  }
  if (input.audio) {
    sources.push({ id: SOURCE_IDS.audio, modality: "AUDIO", label: "Voice note" });
  }
  if (input.location) {
    const place = input.location.placeName ? ` (${input.location.placeName})` : "";
    sources.push({
      id: SOURCE_IDS.location,
      modality: "LOCATION",
      label: "Device location",
      text: `${input.location.latitude.toFixed(5)}, ${input.location.longitude.toFixed(5)}${place}`,
    });
  }
  return sources;
}

export interface BuildIncidentParams {
  id: string;
  createdAt: string;
  input: ExtractionInput;
  result: ExtractionResult;
}

/**
 * Turns a validated extraction into an incident. Source ids are checked here:
 * an extraction that cites a source we never received is rejected rather than
 * silently trusted.
 */
export function buildIncident(params: BuildIncidentParams): Incident {
  const sources = sourcesFromInput(params.input);
  const transcript = params.result.extraction.transcript;
  if (transcript) {
    const audio = sources.find((source) => source.id === SOURCE_IDS.audio);
    if (audio) audio.text = transcript;
  }

  const sourceById = new Map(sources.map((source) => [source.id, source]));
  const facts: Fact[] = params.result.extraction.facts.map((extracted) => {
    const source = sourceById.get(extracted.sourceId);
    if (!source) {
      throw new ExtractionRejected(
        `Extraction cites unknown source: ${extracted.sourceId}`,
      );
    }
    return {
      id: newId("fact"),
      field: extracted.field,
      value: extracted.value.trim(),
      sourceId: source.id,
      modality: source.modality,
      evidenceExcerpt: extracted.evidenceExcerpt.trim(),
      evidenceTimestampSec: extracted.evidenceTimestampSec,
      status: "UNVERIFIED",
      uncertainty: extracted.uncertainty,
    };
  });

  if (!facts.some((fact) => fact.field === "location")) {
    facts.push({
      id: newId("fact"),
      field: "location",
      value: "Not stated in the report",
      sourceId: SOURCE_IDS.text,
      modality: "TEXT",
      evidenceExcerpt: "",
      status: "UNKNOWN",
      verificationSource: "system:missing-field",
      uncertainty: "UNKNOWN",
      note: "Added by SAHAY because no location fact was extracted.",
    });
  }

  const verified = verifyFacts(facts, sources);
  const plan = buildPlan({
    hazardType: params.result.extraction.hazardType,
    severity: params.result.extraction.severity,
    facts: verified,
  });
  const modelMeta: ModelMeta = {
    model: params.result.model,
    simulated: params.result.simulated,
    latencyMs: params.result.latencyMs,
    inputTokens: params.result.inputTokens,
    outputTokens: params.result.outputTokens,
    retried: params.result.retried,
  };

  return {
    id: params.id,
    createdAt: params.createdAt,
    status: "PLAN_READY",
    hazardType: params.result.extraction.hazardType,
    severity: params.result.extraction.severity,
    summary: params.result.extraction.summary.trim(),
    sources,
    facts: verified,
    plan,
    actions: [],
    modelMeta,
  };
}

/** Incident recorded when extraction fails. Original input is kept, nothing invented. */
export function failedIncident(params: {
  id: string;
  createdAt: string;
  input: ExtractionInput;
  model: string;
  simulated: boolean;
  status: "EXTRACTION_FAILED" | "BLOCKED_BY_SAFETY";
  code: string;
  message: string;
}): Incident {
  return {
    id: params.id,
    createdAt: params.createdAt,
    status: params.status,
    hazardType: "OTHER",
    severity: "MEDIUM",
    summary: "",
    sources: sourcesFromInput(params.input),
    facts: [],
    actions: [],
    modelMeta: {
      model: params.model,
      simulated: params.simulated,
      latencyMs: 0,
      retried: false,
    },
    failure: { code: params.code, message: params.message },
  };
}
