import type { Action, ActionStatus, PlanStep } from "./types";

type TransitionMap = Record<ActionStatus, readonly ActionStatus[]>;

export const ALLOWED_TRANSITIONS: TransitionMap = {
  DRAFT: ["VALIDATED", "CANCELLED"],
  VALIDATED: ["PENDING_APPROVAL", "CANCELLED"],
  PENDING_APPROVAL: ["APPROVED", "CANCELLED"],
  APPROVED: ["EXECUTING", "CANCELLED"],
  EXECUTING: ["COMPLETED", "FAILED"],
  COMPLETED: [],
  FAILED: [],
  CANCELLED: [],
};

export const TERMINAL_STATUSES: readonly ActionStatus[] = [
  "COMPLETED",
  "FAILED",
  "CANCELLED",
];

export type TransitionErrorCode =
  | "UNKNOWN_TARGET"
  | "ILLEGAL_TRANSITION"
  | "REASON_REQUIRED"
  | "IDEMPOTENCY_KEY_REQUIRED"
  | "ACTOR_REQUIRED";

export interface TransitionContext {
  to: ActionStatus;
  actor: string;
  at: string;
  reason?: string;
  idempotencyKey?: string;
}

export type TransitionResult =
  | { ok: true; action: Action }
  | { ok: false; code: TransitionErrorCode; message: string };

const ALL_STATUSES: readonly ActionStatus[] = [
  "DRAFT",
  "VALIDATED",
  "PENDING_APPROVAL",
  "APPROVED",
  "EXECUTING",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
];

export function isActionStatus(value: string): value is ActionStatus {
  return (ALL_STATUSES as readonly string[]).includes(value);
}

export function canTransition(from: ActionStatus, to: ActionStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function transitionAction(
  action: Action,
  ctx: TransitionContext,
): TransitionResult {
  if (ctx.actor.trim().length === 0) {
    return { ok: false, code: "ACTOR_REQUIRED", message: "An actor is required." };
  }
  if (!isActionStatus(ctx.to)) {
    return {
      ok: false,
      code: "UNKNOWN_TARGET",
      message: `Unknown target status: ${ctx.to}`,
    };
  }
  if (!canTransition(action.status, ctx.to)) {
    return {
      ok: false,
      code: "ILLEGAL_TRANSITION",
      message: `Cannot move an action from ${action.status} to ${ctx.to}.`,
    };
  }
  if ((ctx.to === "APPROVED" || ctx.to === "CANCELLED") && !hasReason(ctx.reason)) {
    return {
      ok: false,
      code: "REASON_REQUIRED",
      message: "A written reason of at least 3 characters is required.",
    };
  }
  if (ctx.to === "EXECUTING" && !ctx.idempotencyKey) {
    return {
      ok: false,
      code: "IDEMPOTENCY_KEY_REQUIRED",
      message: "Execution requires an idempotency key.",
    };
  }
  return {
    ok: true,
    action: {
      ...action,
      status: ctx.to,
      updatedAt: ctx.at,
      idempotencyKey: ctx.idempotencyKey ?? action.idempotencyKey,
    },
  };
}

function hasReason(reason: string | undefined): boolean {
  return typeof reason === "string" && reason.trim().length >= 3;
}

export interface DraftInput {
  id: string;
  incidentId: string;
  step: PlanStep;
  at: string;
}

export function createActionDraft(input: DraftInput): Action {
  if (!input.step.actionType) {
    throw new Error("Only steps with an action type can become actions.");
  }
  return {
    id: input.id,
    incidentId: input.incidentId,
    planStepId: input.step.id,
    type: input.step.actionType,
    status: "DRAFT",
    summary: input.step.title,
    createdAt: input.at,
    updatedAt: input.at,
  };
}

/** Deterministic validation done by code, not by a model or a human. */
export function autoValidate(action: Action, at: string): Action {
  const validated = transitionAction(action, {
    to: "VALIDATED",
    actor: "system:policy",
    at,
    reason: "Validated by deterministic policy",
  });
  if (!validated.ok) throw new Error(validated.message);
  const submitted = transitionAction(validated.action, {
    to: "PENDING_APPROVAL",
    actor: "system:policy",
    at,
    reason: "Submitted for human approval",
  });
  if (!submitted.ok) throw new Error(submitted.message);
  return submitted.action;
}
