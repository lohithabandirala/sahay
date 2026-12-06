import { distinctNormalized, excerptGrounded } from "./evidence";
import type { Fact, FactField, Source, VerificationStatus } from "./types";

/**
 * Assigns verification status from evidence. The model cannot influence this:
 * status is derived from whether the quoted excerpt actually appears in the
 * cited text source, and conflicts are computed across facts.
 */
export function verifyFacts(facts: readonly Fact[], sources: readonly Source[]): Fact[] {
  const byId = new Map(sources.map((source) => [source.id, source]));
  const scored = facts.map((fact) => {
    if (fact.verificationSource === "system:missing-field") {
      return fact;
    }
    if (fact.modality !== "TEXT") {
      return { ...fact, status: "UNVERIFIED" as const };
    }
    const source = byId.get(fact.sourceId);
    const grounded =
      source?.text !== undefined &&
      excerptGrounded(fact.evidenceExcerpt, source.text);
    return grounded
      ? {
          ...fact,
          status: "PARTIALLY_VERIFIED" as const,
          verificationSource: "evidence-quote",
        }
      : { ...fact, status: "UNVERIFIED" as const, verificationSource: undefined };
  });
  return markConflicts(scored);
}

export function markConflicts(facts: readonly Fact[]): Fact[] {
  const groups = new Map<FactField, Fact[]>();
  for (const fact of facts) {
    const group = groups.get(fact.field) ?? [];
    group.push(fact);
    groups.set(fact.field, group);
  }
  const conflicted = new Set<FactField>();
  for (const [field, group] of groups) {
    if (
      group.length > 1 &&
      distinctNormalized(group.map((fact) => fact.value)).length > 1
    ) {
      conflicted.add(field);
    }
  }
  return facts.map((fact) =>
    conflicted.has(fact.field)
      ? { ...fact, status: "CONFLICTING" as const }
      : fact,
  );
}

export function conflictFields(facts: readonly Fact[]): FactField[] {
  return Array.from(
    new Set(
      facts.filter((fact) => fact.status === "CONFLICTING").map((fact) => fact.field),
    ),
  );
}

export function isLocationConfirmed(facts: readonly Fact[]): boolean {
  return facts.some(
    (fact) => fact.field === "location" && fact.status === "VERIFIED",
  );
}

export function statusLabel(status: VerificationStatus): string {
  switch (status) {
    case "VERIFIED":
      return "Verified by operator";
    case "PARTIALLY_VERIFIED":
      return "Partly verified: quote found in source";
    case "CONFLICTING":
      return "Conflicting sources";
    case "NOT_SELECTED":
      return "Not selected by operator";
    case "UNKNOWN":
      return "Not known";
    default:
      return "Unverified";
  }
}
