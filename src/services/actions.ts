import { transitionAction, type TransitionErrorCode } from "@/domain/action-machine";
import type { Action } from "@/domain/types";
import { newId, nowIso } from "@/utils/ids";
import {
  simulatedNotifier,
  type ActionAdapter,
} from "@/infrastructure/adapters/notifier";
import { appendAudit, findAction, replaceAction } from "@/infrastructure/store";

export type ActionResult =
  | { ok: true; action: Action }
  | { ok: false; status: 400 | 403 | 404 | 409; message: string };

function statusFor(code: TransitionErrorCode): 400 | 403 | 409 {
  if (code === "ACTOR_REQUIRED") return 403;
  if (code === "ILLEGAL_TRANSITION") return 409;
  return 400;
}

function deny(
  incidentId: string,
  actionId: string,
  actor: string,
  code: TransitionErrorCode,
  message: string,
): ActionResult {
  appendAudit({
    id: newId("evt"),
    at: nowIso(),
    incidentId,
    actor,
    event: "ACTION_TRANSITION_DENIED",
    actionId,
    detail: code,
  });
  return { ok: false, status: statusFor(code), message };
}

function audit(
  incidentId: string,
  actor: string,
  event: string,
  actionId: string,
  detail?: string,
  reason?: string,
): void {
  appendAudit({
    id: newId("evt"),
    at: nowIso(),
    incidentId,
    actor,
    event,
    actionId,
    detail,
    reason,
  });
}

export function approveAction(
  actionId: string,
  actor: string,
  reason: string,
): ActionResult {
  const found = findAction(actionId);
  if (!found) return { ok: false, status: 404, message: "Action not found." };
  const result = transitionAction(found.action, {
    to: "APPROVED",
    actor,
    at: nowIso(),
    reason,
  });
  if (!result.ok) {
    return deny(found.incident.id, actionId, actor, result.code, result.message);
  }
  replaceAction(found.incident.id, result.action);
  audit(found.incident.id, actor, "ACTION_APPROVED", actionId, undefined, reason.trim());
  return { ok: true, action: result.action };
}

export function cancelAction(
  actionId: string,
  actor: string,
  reason: string,
): ActionResult {
  const found = findAction(actionId);
  if (!found) return { ok: false, status: 404, message: "Action not found." };
  const result = transitionAction(found.action, {
    to: "CANCELLED",
    actor,
    at: nowIso(),
    reason,
  });
  if (!result.ok) {
    return deny(found.incident.id, actionId, actor, result.code, result.message);
  }
  replaceAction(found.incident.id, result.action);
  audit(found.incident.id, actor, "ACTION_CANCELLED", actionId, undefined, reason.trim());
  return { ok: true, action: result.action };
}

export async function executeAction(
  actionId: string,
  actor: string,
  idempotencyKey: string,
  adapter: ActionAdapter = simulatedNotifier,
): Promise<ActionResult> {
  const found = findAction(actionId);
  if (!found) return { ok: false, status: 404, message: "Action not found." };

  if (found.action.status === "COMPLETED") {
    if (found.action.idempotencyKey === idempotencyKey) {
      return { ok: true, action: found.action };
    }
    return {
      ok: false,
      status: 409,
      message: "Action already completed with a different idempotency key.",
    };
  }

  const started = transitionAction(found.action, {
    to: "EXECUTING",
    actor,
    at: nowIso(),
    idempotencyKey,
  });
  if (!started.ok) {
    return deny(found.incident.id, actionId, actor, started.code, started.message);
  }
  replaceAction(found.incident.id, started.action);
  audit(found.incident.id, actor, "ACTION_EXECUTING", actionId, idempotencyKey);

  try {
    const result = await adapter.execute({
      action: started.action,
      incident: found.incident,
    });
    const finished = transitionAction(started.action, {
      to: "COMPLETED",
      actor,
      at: nowIso(),
    });
    if (!finished.ok) {
      return deny(found.incident.id, actionId, actor, finished.code, finished.message);
    }
    const completed: Action = {
      ...finished.action,
      execution: {
        simulated: result.simulated,
        message: result.message,
        at: nowIso(),
      },
    };
    replaceAction(found.incident.id, completed);
    audit(
      found.incident.id,
      actor,
      "ACTION_COMPLETED",
      actionId,
      `${result.simulated ? "SIMULATED" : "REAL"}: ${result.message}`,
    );
    return { ok: true, action: completed };
  } catch {
    const failed = transitionAction(started.action, {
      to: "FAILED",
      actor,
      at: nowIso(),
    });
    if (!failed.ok) {
      return deny(found.incident.id, actionId, actor, failed.code, failed.message);
    }
    replaceAction(found.incident.id, failed.action);
    audit(found.incident.id, actor, "ACTION_FAILED", actionId, "adapter-error");
    return { ok: true, action: failed.action };
  }
}
