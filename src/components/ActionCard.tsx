import type { ReactNode } from "react";
import type { Action } from "@/domain/types";
import { ActionStatusBadge, Badge } from "./StatusBadge";

const TERMINAL = ["COMPLETED", "FAILED", "CANCELLED"];

function ReasonForm({
  incidentId,
  action,
  csrf,
  intent,
  label,
}: {
  incidentId: string;
  action: Action;
  csrf: string;
  intent: "approve" | "cancel";
  label: string;
}): ReactNode {
  const fieldId = `${intent}-reason-${action.id}`;
  return (
    <form
      method="post"
      action={`/api/actions/${action.id}/${intent}`}
      className="flex flex-wrap items-end gap-2"
    >
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="incidentId" value={incidentId} />
      <span>
        <label className="block text-xs font-medium text-slate-700" htmlFor={fieldId}>
          Reason (required)
        </label>
        <input
          id={fieldId}
          name="reason"
          required
          minLength={3}
          maxLength={300}
          className="mt-1 w-56 rounded border border-slate-400 px-2 py-1 text-sm"
          placeholder={intent === "approve" ? "Why is this safe to approve?" : "Why cancel?"}
        />
      </span>
      <button
        type="submit"
        className={
          intent === "approve"
            ? "rounded bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            : "rounded border border-slate-400 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
        }
      >
        {label}
      </button>
    </form>
  );
}

export function ActionCard({
  action,
  incidentId,
  csrf,
}: {
  action: Action;
  incidentId: string;
  csrf: string;
}): ReactNode {
  const terminal = TERMINAL.includes(action.status);
  return (
    <article className="rounded border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge label={action.type.replaceAll("_", " ")} tone="neutral" />
        <ActionStatusBadge status={action.status} />
        {action.execution?.simulated ? <Badge label="Simulated execution" tone="sim" /> : null}
      </div>
      <h4 className="mt-2 font-semibold text-slate-900">{action.summary}</h4>
      <p className="mt-1 text-xs text-slate-500">
        Action id {action.id}. Updated {action.updatedAt}.
      </p>

      {action.execution ? (
        <p className="mt-3 rounded bg-fuchsia-50 px-3 py-2 text-sm text-fuchsia-900">
          {action.execution.simulated ? "SIMULATED: " : ""}
          {action.execution.message}
        </p>
      ) : null}

      <div className="mt-3 flex flex-col gap-3">
        {action.status === "PENDING_APPROVAL" ? (
          <ReasonForm
            incidentId={incidentId}
            action={action}
            csrf={csrf}
            intent="approve"
            label="Approve with reason"
          />
        ) : null}

        {action.status === "APPROVED" ? (
          <form
            method="post"
            action={`/api/actions/${action.id}/execute`}
            className="flex items-center gap-2"
          >
            <input type="hidden" name="csrf" value={csrf} />
            <input type="hidden" name="incidentId" value={incidentId} />
            <button
              type="submit"
              className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
            >
              Execute (simulated, no real message)
            </button>
          </form>
        ) : null}

        {!terminal ? (
          <ReasonForm
            incidentId={incidentId}
            action={action}
            csrf={csrf}
            intent="cancel"
            label="Cancel action"
          />
        ) : null}

        {action.status === "EXECUTING" ? (
          <p className="text-xs text-slate-600">Execution is in progress.</p>
        ) : null}

        {action.status === "FAILED" ? (
          <p className="text-xs text-red-800">
            Execution failed. Nothing was sent. Review and record the failure.
          </p>
        ) : null}
      </div>
    </article>
  );
}
