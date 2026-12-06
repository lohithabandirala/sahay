import type { Fact, FactField } from "@/domain/types";

export const FIELD_LABELS: Record<FactField, string> = {
  hazard: "Hazard",
  location: "Location",
  people_at_risk: "People at risk",
  casualties: "Casualties",
  time: "Time",
  access: "Access",
  contact: "Reporter contact",
};

export interface FactGroup {
  field: FactField;
  label: string;
  facts: Fact[];
}

export function groupFacts(facts: readonly Fact[]): FactGroup[] {
  const order: FactField[] = [
    "hazard",
    "location",
    "people_at_risk",
    "casualties",
    "time",
    "access",
    "contact",
  ];
  return order
    .map((field) => ({
      field,
      label: FIELD_LABELS[field],
      facts: facts.filter((fact) => fact.field === field),
    }))
    .filter((group) => group.facts.length > 0);
}
