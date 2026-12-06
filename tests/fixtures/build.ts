import { buildIncident } from "@/domain/build";
import type { Extraction } from "@/domain/schema";
import type {
  Fact,
  FactField,
  Incident,
  VerificationStatus,
} from "@/domain/types";

export const FLOOD_TEXT =
  "Water is rising near the bus stand. About 20 people are on the roof. One elderly man cannot walk.";

export function floodExtraction(overrides: Partial<Extraction> = {}): Extraction {
  return {
    summary:
      "Flood water is rising near a bus stand; about 20 people are on a roof.",
    hazardType: "FLOOD",
    severity: "HIGH",
    language: "en",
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
    ],
    ...overrides,
  };
}

export function builtIncident(): Incident {
  return buildIncident({
    id: "inc_test",
    createdAt: "2026-12-06T10:00:00.000Z",
    input: { text: FLOOD_TEXT, requestId: "inc_test" },
    result: {
      extraction: floodExtraction(),
      model: "stub-model",
      simulated: false,
      latencyMs: 12,
      retried: false,
    },
  });
}

export function makeFact(
  field: FactField,
  value: string,
  status: VerificationStatus = "UNVERIFIED",
): Fact {
  return {
    id: `fact_${field}_${value.replaceAll(" ", "_")}`,
    field,
    value,
    sourceId: "report-text",
    modality: "TEXT",
    evidenceExcerpt: "",
    status,
    uncertainty: "MEDIUM",
  };
}
