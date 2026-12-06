import { SOURCE_IDS } from "@/domain/extraction";
import {
  FACT_FIELDS,
  HAZARD_TYPES,
  SEVERITIES,
  UNCERTAINTIES,
} from "@/domain/types";

export interface JsonSchema {
  [key: string]: unknown;
}

/**
 * JSON Schema sent to Gemini. It only allows source ids that were actually
 * supplied with the request; the domain layer still re-checks every id.
 */
export function buildExtractionJsonSchema(sourceIds: readonly string[]): JsonSchema {
  return {
    type: "object",
    additionalProperties: false,
    properties: {
      summary: { type: "string" },
      hazardType: { type: "string", enum: [...HAZARD_TYPES] },
      severity: { type: "string", enum: [...SEVERITIES] },
      language: { type: "string" },
      transcript: { type: "string" },
      facts: {
        type: "array",
        maxItems: 40,
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            field: { type: "string", enum: [...FACT_FIELDS] },
            value: { type: "string" },
            sourceId: { type: "string", enum: [...sourceIds] },
            evidenceExcerpt: { type: "string" },
            evidenceTimestampSec: { type: "number" },
            uncertainty: { type: "string", enum: [...UNCERTAINTIES] },
          },
          required: [
            "field",
            "value",
            "sourceId",
            "evidenceExcerpt",
            "uncertainty",
          ],
        },
      },
    },
    required: ["summary", "hazardType", "severity", "facts"],
  };
}

export function sourceIdsFor(input: {
  image?: unknown;
  audio?: unknown;
  location?: unknown;
}): string[] {
  const ids: string[] = [SOURCE_IDS.text];
  if (input.image) ids.push(SOURCE_IDS.image);
  if (input.audio) ids.push(SOURCE_IDS.audio);
  if (input.location) ids.push(SOURCE_IDS.location);
  return ids;
}
