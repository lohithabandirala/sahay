import { describe, expect, it } from "vitest";
import {
  ALLOWED_TRANSITIONS,
  autoValidate,
  canTransition,
  createActionDraft,
  transitionAction,
} from "@/domain/action-machine";
import { distinctNormalized, excerptGrounded, normalizeForCompare } from "@/domain/evidence";
import { createAuditEvent, GENESIS_HASH, verifyAuditChain } from "@/infrastructure/audit-chain";
import { actionableSteps, buildPlan } from "@/domain/policy";
import type { Action, ActionStatus, Source } from "@/domain/types";
import {
  conflictFields,
  isLocationConfirmed,
  markConflicts,
  statusLabel,
  verifyFacts,
} from "@/domain/verification";
import { truncate } from "@/utils/text";
import { FLOOD_TEXT, makeFact } from "../fixtures/build";

const TEXT_SOURCE: Source = {
  id: "report-text",
  modality: "TEXT",
  label: "Report text",
  text: FLOOD_TEXT,
};

const PENDING: Action = {
  id: "act_1",
  incidentId: "inc_1",
  type: "ESCALATE",
  status: "PENDING_APPROVAL",
  summary: "Escalate",
  createdAt: "2026-12-06T10:00:00.000Z",
  updatedAt: "2026-12-06T10:00:00.000Z",
};

describe("evidence normalization", () => {
  it("normalizes whitespace, case and smart quotes", () => {
    expect(normalizeForCompare("  Water\n  is\u2019 RISING  ")).toBe(
      "water is' rising",
    );
  });

  it("grounds only quotes that appear in the source", () => {
    expect(
      excerptGrounded("Water is rising near the bus stand.", FLOOD_TEXT),
    ).toBe(true);
    expect(
      excerptGrounded("Water is rising near the bus stand.", "unrelated text"),
    ).toBe(false);
  });

  it("rejects excerpts that are too short or too long", () => {
    expect(excerptGrounded("short", FLOOD_TEXT)).toBe(false);
    expect(excerptGrounded("x".repeat(301), `${"x".repeat(301)} tail`)).toBe(false);
  });

  it("truncates without exceeding the limit", () => {
    expect(truncate("abcdef", 4)).toBe("abc\u2026");
    expect(truncate("abc", 10)).toBe("abc");
  });

  it("groups distinct values case-insensitively", () => {
    expect(distinctNormalized(["Bus Stand", "bus stand", "Roof"])).toEqual([
      "bus stand",
      "roof",
    ]);
  });
});

describe("verification", () => {
  it("marks quote-grounded text facts as partly verified", () => {
    const grounded = {
      ...makeFact("location", "near the bus stand"),
      evidenceExcerpt: "Water is rising near the bus stand.",
    };
    const invented = {
      ...makeFact("casualties", "3 dead"),
      evidenceExcerpt: "This sentence is not in the report.",
    };
    const [location, casualties] = verifyFacts(
      [grounded, invented],
      [TEXT_SOURCE],
    );
    expect(location?.status).toBe("PARTIALLY_VERIFIED");
    expect(location?.verificationSource).toBe("evidence-quote");
    expect(casualties?.status).toBe("UNVERIFIED");
  });

  it("cannot verify media or self-reported location", () => {
    const image = {
      ...makeFact("people_at_risk", "20 people"),
      modality: "IMAGE" as const,
      sourceId: "image-1",
    };
    expect(verifyFacts([image], [TEXT_SOURCE])[0]?.status).toBe("UNVERIFIED");
  });

  it("keeps every conflicting value instead of averaging", () => {
    const facts = markConflicts([
      makeFact("people_at_risk", "20 people", "PARTIALLY_VERIFIED"),
      makeFact("people_at_risk", "12 people", "PARTIALLY_VERIFIED"),
    ]);
    expect(facts.every((fact) => fact.status === "CONFLICTING")).toBe(true);
    expect(conflictFields(facts)).toEqual(["people_at_risk"]);
  });

  it("does not treat repeated identical values as a conflict", () => {
    const facts = markConflicts([
      makeFact("location", "bus stand", "PARTIALLY_VERIFIED"),
      makeFact("location", "Bus Stand", "PARTIALLY_VERIFIED"),
    ]);
    expect(facts[0]?.status).toBe("PARTIALLY_VERIFIED");
    expect(conflictFields(facts)).toEqual([]);
  });

  it("only treats an operator-verified location as confirmed", () => {
    expect(isLocationConfirmed([makeFact("location", "x", "VERIFIED")])).toBe(true);
    expect(
      isLocationConfirmed([makeFact("location", "x", "PARTIALLY_VERIFIED")]),
    ).toBe(false);
    expect(isLocationConfirmed([makeFact("location", "x", "UNKNOWN")])).toBe(false);
  });

  it("labels every status without relying on colour", () => {
    expect(statusLabel("VERIFIED")).toContain("Verified");
    expect(statusLabel("PARTIALLY_VERIFIED")).toContain("Partly");
    expect(statusLabel("CONFLICTING")).toContain("Conflicting");
    expect(statusLabel("NOT_SELECTED")).toContain("Not selected");
    expect(statusLabel("UNKNOWN")).toContain("Not known");
    expect(statusLabel("UNVERIFIED")).toContain("Unverified");
  });
});

describe("deterministic policy", () => {
  it("blocks external notification until location is verified", () => {
    const plan = buildPlan({
      hazardType: "FLOOD",
      severity: "HIGH",
      facts: [makeFact("location", "near the bus stand", "PARTIALLY_VERIFIED")],
    });
    const notify = plan.steps.find((step) => step.id === "notify-external");
    expect(notify?.blockedReason).toBeDefined();
    expect(plan.steps.map((step) => step.id)).toContain("hold-dispatch");
    expect(actionableSteps(plan).map((step) => step.id)).toEqual(["escalate"]);
  });

  it("unblocks external notification after a verified location", () => {
    const plan = buildPlan({
      hazardType: "FLOOD",
      severity: "HIGH",
      facts: [makeFact("location", "bus stand", "VERIFIED")],
    });
    const notify = plan.steps.find((step) => step.id === "notify-external");
    expect(notify?.blockedReason).toBeUndefined();
    expect(actionableSteps(plan).map((step) => step.id).sort()).toEqual([
      "escalate",
      "notify-external",
    ]);
  });

  it("always adds a reconciliation step for conflicts", () => {
    const plan = buildPlan({
      hazardType: "FLOOD",
      severity: "HIGH",
      facts: [
        makeFact("people_at_risk", "20 people", "CONFLICTING"),
        makeFact("people_at_risk", "12 people", "CONFLICTING"),
      ],
    });
    expect(plan.steps.map((step) => step.id)).toContain("reconcile-conflicts");
    expect(
      plan.steps.find((step) => step.id === "notify-external")?.blockedReason,
    ).toBe("Requires an operator-verified location and no conflicting facts.");
  });

  it("never emits medical advice or an unblocked medical dispatch", () => {
    const plan = buildPlan({ hazardType: "MEDICAL", severity: "LOW", facts: [] });
    const medical = plan.steps.find((step) => step.id === "medical-ems");
    expect(medical?.blockedReason).toBeDefined();
    expect(medical?.detail.toLowerCase()).toContain("do not give");
    expect(plan.steps.some((step) => step.id === "escalate")).toBe(false);
  });

  it("adds evacuation guidance only for flood and fire", () => {
    const flood = buildPlan({ hazardType: "FLOOD", severity: "MEDIUM", facts: [] });
    const other = buildPlan({ hazardType: "OTHER", severity: "LOW", facts: [] });
    expect(flood.steps.map((step) => step.id)).toContain("evacuation-advisory");
    expect(other.steps.map((step) => step.id)).not.toContain("evacuation-advisory");
    expect(actionableSteps(other)).toEqual([]);
  });

  it("is deterministic for identical input", () => {
    const input = { hazardType: "FLOOD" as const, severity: "HIGH" as const, facts: [] };
    expect(JSON.stringify(buildPlan(input))).toBe(JSON.stringify(buildPlan(input)));
  });

  it("keeps the policy version visible", () => {
    const plan = buildPlan({ hazardType: "OTHER", severity: "LOW", facts: [] });
    expect(plan.version).toBe("policy-1");
  });
});

describe("action state machine", () => {
  it("defines terminal states with no exits", () => {
    expect(ALLOWED_TRANSITIONS.COMPLETED).toEqual([]);
    expect(canTransition("PENDING_APPROVAL", "APPROVED")).toBe(true);
    expect(canTransition("COMPLETED", "EXECUTING")).toBe(false);
  });

  it("requires an actor", () => {
    const result = transitionAction(PENDING, {
      to: "APPROVED",
      actor: " ",
      at: "2026-12-06T10:01:00.000Z",
      reason: "checked",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("ACTOR_REQUIRED");
  });

  it("rejects an unknown target status", () => {
    const result = transitionAction(PENDING, {
      to: "BOGUS" as ActionStatus,
      actor: "operator",
      at: "2026-12-06T10:01:00.000Z",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("UNKNOWN_TARGET");
  });

  it("requires a written reason for approval and cancellation", () => {
    const missing = transitionAction(PENDING, {
      to: "APPROVED",
      actor: "operator",
      at: "2026-12-06T10:01:00.000Z",
    });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.code).toBe("REASON_REQUIRED");

    const cancel = transitionAction(PENDING, {
      to: "CANCELLED",
      actor: "operator",
      at: "2026-12-06T10:01:00.000Z",
      reason: "duplicate",
    });
    expect(cancel.ok).toBe(true);
  });

  it("runs the full happy path and blocks illegal jumps", () => {
    const approved = transitionAction(PENDING, {
      to: "APPROVED",
      actor: "operator",
      at: "2026-12-06T10:01:00.000Z",
      reason: "location confirmed",
    });
    expect(approved.ok).toBe(true);
    if (!approved.ok) return;

    const noKey = transitionAction(approved.action, {
      to: "EXECUTING",
      actor: "operator",
      at: "2026-12-06T10:02:00.000Z",
    });
    expect(noKey.ok).toBe(false);
    if (!noKey.ok) expect(noKey.code).toBe("IDEMPOTENCY_KEY_REQUIRED");

    const executing = transitionAction(approved.action, {
      to: "EXECUTING",
      actor: "operator",
      at: "2026-12-06T10:02:00.000Z",
      idempotencyKey: "act_1:v1",
    });
    expect(executing.ok).toBe(true);
    if (!executing.ok) return;
    expect(executing.action.idempotencyKey).toBe("act_1:v1");

    const completed = transitionAction(executing.action, {
      to: "COMPLETED",
      actor: "operator",
      at: "2026-12-06T10:03:00.000Z",
    });
    expect(completed.ok).toBe(true);
    if (!completed.ok) return;

    const cancelTerminal = transitionAction(completed.action, {
      to: "CANCELLED",
      actor: "operator",
      at: "2026-12-06T10:04:00.000Z",
      reason: "too late",
    });
    expect(cancelTerminal.ok).toBe(false);
    if (!cancelTerminal.ok) expect(cancelTerminal.code).toBe("ILLEGAL_TRANSITION");
  });

  it("creates drafts only from actionable steps", () => {
    const draft = createActionDraft({
      id: "act_2",
      incidentId: "inc_1",
      at: "2026-12-06T10:00:00.000Z",
      step: {
        id: "escalate",
        order: 1,
        kind: "ESCALATE",
        title: "Escalate",
        detail: "detail",
        rationale: "why",
        actionType: "ESCALATE",
      },
    });
    expect(draft.status).toBe("DRAFT");
    expect(() =>
      createActionDraft({
        id: "act_3",
        incidentId: "inc_1",
        at: "2026-12-06T10:00:00.000Z",
        step: {
          id: "record",
          order: 2,
          kind: "RECORD",
          title: "Record",
          detail: "detail",
          rationale: "why",
        },
      }),
    ).toThrow();
  });

  it("auto-validates to pending approval without a human", () => {
    const submitted = autoValidate(
      { ...PENDING, status: "DRAFT" },
      "2026-12-06T10:01:00.000Z",
    );
    expect(submitted.status).toBe("PENDING_APPROVAL");
  });
});

describe("audit hash chain", () => {
  const base = {
    incidentId: "inc_1",
    at: "2026-12-06T10:00:00.000Z",
    actor: "system",
    event: "TEST",
  };

  it("verifies a linked chain and detects tampering", () => {
    const first = createAuditEvent({ ...base, id: "evt_1" }, GENESIS_HASH);
    const second = createAuditEvent(
      { ...base, id: "evt_2", reason: "original" },
      first.hash,
    );
    expect(verifyAuditChain([first, second])).toBe(true);
    expect(verifyAuditChain([])).toBe(true);

    const tampered = { ...second, reason: "edited" };
    expect(verifyAuditChain([first, tampered])).toBe(false);

    const wrongLink = { ...second, prevHash: GENESIS_HASH };
    expect(verifyAuditChain([first, wrongLink])).toBe(false);
  });
});
