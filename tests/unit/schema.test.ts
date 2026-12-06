import { describe, expect, it } from "vitest";
import {
  contactEntrySchema,
  extractionFactSchema,
  extractionSchema,
  intakeSchema,
  isActionable,
} from "@/domain/schema";

const validFact = {
  field: "location",
  value: "bus stand",
  sourceId: "report-text",
  evidenceExcerpt: "Near the bus stand",
  uncertainty: "MEDIUM",
};

const validExtraction = {
  summary: "Flooding near a bus stand.",
  hazardType: "FLOOD",
  severity: "HIGH",
  language: "en",
  transcript: "Water is rising.",
  facts: [validFact],
};

const validContact = {
  id: "contact-112",
  label: "Emergency response",
  number: "112",
  country: "IN",
  sourceUrl: "https://112.gov.in/",
  sourceExcerpt: "Official emergency response information.",
  verifiedAt: "2026-12-06",
  verificationStatus: "VERIFIED",
  verifier: "reviewer",
  expiresAt: "2027-12-06",
};

describe("model and intake schemas", () => {
  it("accepts a valid extraction and optional timestamp", () => {
    expect(extractionSchema.safeParse(validExtraction).success).toBe(true);
    expect(
      extractionFactSchema.safeParse({
        ...validFact,
        evidenceTimestampSec: 86_400,
      }).success,
    ).toBe(true);
  });

  it("rejects invalid fact values, sources, enums and timestamps", () => {
    expect(extractionFactSchema.safeParse({ ...validFact, field: "unknown" }).success).toBe(false);
    expect(extractionFactSchema.safeParse({ ...validFact, value: "" }).success).toBe(false);
    expect(extractionFactSchema.safeParse({ ...validFact, sourceId: "" }).success).toBe(false);
    expect(
      extractionFactSchema.safeParse({ ...validFact, evidenceTimestampSec: -1 }).success,
    ).toBe(false);
    expect(
      extractionFactSchema.safeParse({ ...validFact, uncertainty: "CERTAIN" }).success,
    ).toBe(false);
  });

  it("rejects invalid extraction fields and overlong lists", () => {
    expect(extractionSchema.safeParse({ ...validExtraction, summary: "" }).success).toBe(false);
    expect(
      extractionSchema.safeParse({ ...validExtraction, hazardType: "UNKNOWN" }).success,
    ).toBe(false);
    expect(
      extractionSchema.safeParse({
        ...validExtraction,
        facts: Array.from({ length: 41 }, () => validFact),
      }).success,
    ).toBe(false);
  });

  it("validates report text, optional place, and coordinate bounds", () => {
    expect(intakeSchema.safeParse({ text: "A report with enough detail." }).success).toBe(true);
    expect(
      intakeSchema.safeParse({ text: "short", latitude: 0, longitude: 0 }).success,
    ).toBe(false);
    expect(
      intakeSchema.safeParse({
        text: "A report with enough detail.",
        placeName: " ",
      }).success,
    ).toBe(false);
    expect(
      intakeSchema.safeParse({
        text: "A report with enough detail.",
        latitude: 91,
        longitude: 0,
      }).success,
    ).toBe(false);
  });
});

describe("official contact schema", () => {
  it("accepts current verified contacts from allowlisted HTTPS hosts", () => {
    const parsed = contactEntrySchema.safeParse(validContact);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(isActionable(parsed.data, "2026-12-06")).toBe(true);
  });

  it("rejects non-official hosts and verified contacts without a verifier", () => {
    expect(
      contactEntrySchema.safeParse({
        ...validContact,
        sourceUrl: "https://112.gov.in.attacker.example/",
      }).success,
    ).toBe(false);
    expect(
      contactEntrySchema.safeParse({ ...validContact, verifier: null }).success,
    ).toBe(false);
  });

  it("does not offer expired or unverified contacts as actionable", () => {
    const parsed = contactEntrySchema.parse(validContact);
    expect(isActionable({ ...parsed, expiresAt: "2026-12-05" }, "2026-12-06")).toBe(false);
    expect(
      isActionable({ ...parsed, verificationStatus: "EXPIRED" }, "2026-12-06"),
    ).toBe(false);
  });
});
