import type {
  ExtractionInput,
  ExtractionResult,
  IncidentExtractor,
} from "@/domain/extraction";
import { SOURCE_IDS } from "@/domain/extraction";
import type { ExtractedFact } from "@/domain/schema";
import type { FactField, HazardType, Severity } from "@/domain/types";
import { truncate } from "@/utils/text";

export const FIXTURE_MODEL = "simulated-deterministic-fixture";

const HAZARD_RULES: Array<{ hazard: HazardType; pattern: RegExp }> = [
  { hazard: "FLOOD", pattern: /\b(flood|flooding|water is rising|water level|inundat)/i },
  { hazard: "FIRE", pattern: /\b(fire|smoke|burning|blaze)\b/i },
  { hazard: "MEDICAL", pattern: /\b(injur|unconscious|bleeding|breathless|heart attack|collapsed)\b/i },
  { hazard: "EARTHQUAKE", pattern: /\b(earthquake|tremor|quake)\b/i },
  { hazard: "LANDSLIDE", pattern: /\b(landslide|land slide|mudslide)\b/i },
];

const CRITICAL_PATTERN =
  /\b(unconscious|not breathing|dying|critical|trapped|children|cannot walk|rising fast|swept away)\b/i;
const HIGH_PATTERN = /\b(injured|urgent|many people|dozens|elderly|pregnant)\b/i;

interface Rule {
  field: FactField;
  pattern: RegExp;
}

const FACT_RULES: Rule[] = [
  {
    field: "location",
    pattern: /\b(?:near|at|beside|behind|in front of|opposite|close to)\s+[^.,;!?]{3,80}/i,
  },
  {
    field: "people_at_risk",
    pattern: /\b\d{1,4}\s+(?:people|persons|children|families|residents|workers)\b/i,
  },
  {
    field: "casualties",
    pattern: /\b\d{1,4}\s+(?:dead|killed|injured|hurt|missing|casualties)\b/i,
  },
  {
    field: "access",
    pattern: /\b(?:road|bridge|lane|route|street)\s+(?:is\s+)?(?:blocked|flooded|closed|impassable)\b/i,
  },
];

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

function sentenceFor(text: string, pattern: RegExp): string {
  const sentences = splitSentences(text);
  const hit = sentences.find((sentence) => pattern.test(sentence));
  return truncate(hit ?? text, 300);
}

/**
 * Deterministic demo extractor. It is NOT Gemini and says so in every result.
 * Every fact is copied from the submitted text, so evidence grounding is real:
 * if the quote is not in the report, the fact stays unverified.
 */
export class FixtureExtractor implements IncidentExtractor {
  readonly model = FIXTURE_MODEL;
  readonly simulated = true;

  async extract(input: ExtractionInput): Promise<ExtractionResult> {
    const started = Date.now();
    const text = input.text;
    const hazard =
      HAZARD_RULES.find((rule) => rule.pattern.test(text))?.hazard ?? "OTHER";
    const severity: Severity = CRITICAL_PATTERN.test(text)
      ? "CRITICAL"
      : HIGH_PATTERN.test(text)
        ? "HIGH"
        : "MEDIUM";

    const facts: ExtractedFact[] = [];
    for (const rule of FACT_RULES) {
      const match = rule.pattern.exec(text);
      if (!match) continue;
      facts.push({
        field: rule.field,
        value: truncate(match[0].trim(), 300),
        sourceId: SOURCE_IDS.text,
        evidenceExcerpt: sentenceFor(text, rule.pattern),
        uncertainty: "MEDIUM",
      });
    }

    if (facts.every((fact) => fact.field !== "hazard")) {
      const hazardRule = HAZARD_RULES.find((rule) => rule.hazard === hazard);
      if (hazardRule) {
        facts.push({
          field: "hazard",
          value: hazard.toLowerCase(),
          sourceId: SOURCE_IDS.text,
          evidenceExcerpt: sentenceFor(text, hazardRule.pattern),
          uncertainty: "MEDIUM",
        });
      }
    }

    return {
      extraction: {
        summary: `Simulated demo extraction: ${hazard.toLowerCase()} reported, severity ${severity.toLowerCase()}. Produced by a deterministic rule set, not by Gemini.`,
        hazardType: hazard,
        severity,
        language: "en",
        facts,
      },
      model: this.model,
      simulated: true,
      latencyMs: Date.now() - started,
      retried: false,
    };
  }
}
