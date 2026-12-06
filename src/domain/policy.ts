import {
  conflictFields,
  isLocationConfirmed,
} from "./verification";
import type {
  Fact,
  HazardType,
  PlanStep,
  ResponsePlan,
  Severity,
} from "./types";

export const POLICY_VERSION = "policy-1";

const HIGH_SEVERITY: Severity[] = ["HIGH", "CRITICAL"];

export interface PolicyInput {
  hazardType: HazardType;
  severity: Severity;
  facts: readonly Fact[];
}

/**
 * Pure, deterministic plan builder. No model call, no I/O, no randomness.
 * Steps with an actionType become action drafts only when they are not blocked.
 */
export function buildPlan(input: PolicyInput): ResponsePlan {
  const conflicts = conflictFields(input.facts);
  const locationConfirmed = isLocationConfirmed(input.facts);
  const externalBlockedReason =
    !locationConfirmed || conflicts.length > 0
      ? "Requires an operator-verified location and no conflicting facts."
      : undefined;

  const steps: PlanStep[] = [];
  let order = 0;
  const add = (step: Omit<PlanStep, "order">) => {
    steps.push({ ...step, order: (order += 1) });
  };

  add({
    id: "confirm-location",
    kind: "GATHER",
    title: "Confirm location and immediate danger with a human callback",
    detail:
      "Call the reporter back and confirm the place, access route and whether anyone is in immediate danger.",
    rationale: "Unconfirmed location is the main cause of wasted response effort.",
  });

  if (!locationConfirmed) {
    add({
      id: "hold-dispatch",
      kind: "ADVISORY",
      title: "Do not dispatch to an address yet",
      detail:
        "No location fact has been verified by an operator. Ask for a landmark, coordinates or a photo of a street sign.",
      rationale: "The policy engine never sends responders to an unverified place.",
    });
  }

  if (conflicts.length > 0) {
    add({
      id: "reconcile-conflicts",
      kind: "RECONCILE",
      title: "Reconcile conflicting facts before any external message",
      detail: `Conflicting fields: ${conflicts.join(", ")}. Keep every value and its source until a human resolves the difference.`,
      rationale: "Averaging conflicting reports would hide uncertainty.",
    });
  }

  if (HIGH_SEVERITY.includes(input.severity)) {
    add({
      id: "escalate",
      kind: "ESCALATE",
      title: "Escalate to the duty coordinator with the evidence summary",
      detail:
        "Share the incident record, including unverified and conflicting items, with the internal duty coordinator.",
      rationale: "High severity needs a second human, not an automatic dispatch.",
      actionType: "ESCALATE",
    });
  }

  if (input.hazardType === "MEDICAL") {
    add({
      id: "medical-ems",
      kind: "NOTIFY_EXTERNAL",
      title: "Request emergency medical services through an official channel",
      detail:
        "Ask for emergency medical support using a verified official contact. Do not give diagnosis, dosage or treatment instructions.",
      rationale: "SAHAY does not provide medical advice and is not a dispatch service.",
      actionType: "NOTIFY_EXTERNAL",
      blockedReason: externalBlockedReason,
    });
  }

  if (input.hazardType === "FLOOD" || input.hazardType === "FIRE") {
    add({
      id: "evacuation-advisory",
      kind: "ADVISORY",
      title: "Share only verified evacuation guidance",
      detail:
        "Use guidance from the official district or NDMA page. If no verified guidance is loaded, say so instead of improvising routes.",
      rationale: "Improvised routes can move people towards danger.",
    });
  }

  if (HIGH_SEVERITY.includes(input.severity) || input.hazardType !== "OTHER") {
    add({
      id: "notify-external",
      kind: "NOTIFY_EXTERNAL",
      title: "Send the evidence pack to an external responder",
      detail:
        "Draft an external notification containing verified facts and open questions. Nothing is sent without operator approval.",
      rationale: "External side effects require a human decision and an audit trail.",
      actionType: "NOTIFY_EXTERNAL",
      blockedReason: externalBlockedReason,
    });
  }

  add({
    id: "record-unknowns",
    kind: "RECORD",
    title: "Record what is still unknown",
    detail:
      "List unresolved facts as unknown. Model confidence is not verification.",
    rationale: "An honest gap list is more useful than invented certainty.",
  });

  return { version: POLICY_VERSION, steps };
}

/** Steps that may become action drafts right now. */
export function actionableSteps(plan: ResponsePlan): PlanStep[] {
  return plan.steps.filter(
    (step) => step.actionType !== undefined && step.blockedReason === undefined,
  );
}
