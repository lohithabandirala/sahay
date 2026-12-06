import { z } from "zod";
import {
  FACT_FIELDS,
  HAZARD_TYPES,
  SEVERITIES,
  UNCERTAINTIES,
} from "./types";

/**
 * Shape requested from the model. The model is untrusted: this schema is
 * re-validated on every response, and semantic checks (source ids, quotes)
 * happen in the domain layer.
 */
export const extractionFactSchema = z.object({
  field: z.enum(FACT_FIELDS),
  value: z.string().min(1).max(300),
  sourceId: z.string().min(1).max(64),
  evidenceExcerpt: z.string().max(400),
  evidenceTimestampSec: z.number().min(0).max(86_400).optional(),
  uncertainty: z.enum(UNCERTAINTIES),
});

export const extractionSchema = z.object({
  summary: z.string().min(1).max(1_000),
  hazardType: z.enum(HAZARD_TYPES),
  severity: z.enum(SEVERITIES),
  language: z.string().max(40).optional(),
  transcript: z.string().max(4_000).optional(),
  facts: z.array(extractionFactSchema).max(40),
});

export type Extraction = z.infer<typeof extractionSchema>;
export type ExtractedFact = z.infer<typeof extractionFactSchema>;

export const intakeSchema = z.object({
  text: z.string().trim().min(10).max(4_000),
  placeName: z.string().trim().min(1).max(200).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});

export type IntakeFields = z.infer<typeof intakeSchema>;

export const OFFICIAL_HOSTS = [
  "gov.in",
  "nic.in",
  "ndma.gov.in",
  "imd.gov.in",
  "mausam.imd.gov.in",
  "112.gov.in",
] as const;

/** A contact is actionable only if a human verified it against an official page. */
export const contactEntrySchema = z
  .object({
    id: z.string().min(1).max(64),
    label: z.string().min(1).max(200),
    number: z.string().regex(/^[0-9+\-\s]{1,20}$/),
    country: z.string().length(2),
    sourceUrl: z.url().startsWith("https://"),
    sourceExcerpt: z.string().min(10).max(500),
    verifiedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    verificationStatus: z.enum(["UNVERIFIED", "VERIFIED", "EXPIRED"]),
    verifier: z.string().min(1).max(120).nullable(),
    expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .superRefine((entry, ctx) => {
    const host = new URL(entry.sourceUrl).hostname;
    const official = OFFICIAL_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`),
    );
    if (!official) {
      ctx.addIssue({
        code: "custom",
        path: ["sourceUrl"],
        message: "Source host is not an allowlisted official domain.",
      });
    }
    if (entry.verificationStatus === "VERIFIED" && entry.verifier === null) {
      ctx.addIssue({
        code: "custom",
        path: ["verifier"],
        message: "A verified contact needs a named human verifier.",
      });
    }
  });

export type ContactEntry = z.infer<typeof contactEntrySchema>;

export function isActionable(entry: ContactEntry, today: string): boolean {
  if (entry.verificationStatus !== "VERIFIED" || entry.verifier === null) {
    return false;
  }
  return entry.expiresAt >= today;
}
