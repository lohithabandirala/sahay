import type { ReactNode } from "react";
import type { ResponsePlan } from "@/domain/types";
import { Badge } from "./StatusBadge";

const KIND_TONE = {
  GATHER: "info",
  RECONCILE: "danger",
  ESCALATE: "warn",
  NOTIFY_EXTERNAL: "warn",
  ADVISORY: "neutral",
  RECORD: "neutral",
} as const;

export function PlanList({ plan }: { plan: ResponsePlan }): ReactNode {
  return (
    <div>
      <ol className="space-y-3">
        {plan.steps.map((step) => (
          <li
            key={step.id}
            className="rounded border border-slate-200 bg-white p-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge label={step.kind.replaceAll("_", " ")} tone={KIND_TONE[step.kind]} />
              <h4 className="font-semibold text-slate-900">
                {step.order}. {step.title}
              </h4>
            </div>
            <p className="mt-1 text-sm text-slate-700">{step.detail}</p>
            <p className="mt-1 text-xs text-slate-500">
              Why: {step.rationale}
            </p>
            {step.blockedReason ? (
              <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">
                Action blocked: {step.blockedReason}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs text-slate-500">
        Deterministic policy {plan.version}. No model call is involved in this plan.
      </p>
    </div>
  );
}
