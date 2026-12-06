import type { ReactNode } from "react";
import type { Fact, Source } from "@/domain/types";
import { VerificationBadge } from "./StatusBadge";

export function FactList({
  incidentId,
  facts,
  sources,
  csrf,
}: {
  incidentId: string;
  facts: readonly Fact[];
  sources: readonly Source[];
  csrf: string;
}): ReactNode {
  const labelFor = (sourceId: string): string =>
    sources.find((source) => source.id === sourceId)?.label ?? sourceId;

  return (
    <table className="w-full border-collapse text-left text-sm">
      <caption className="sr-only">
        Extracted facts with evidence, verification status and operator confirmation
      </caption>
      <thead>
        <tr className="border-b border-slate-300 text-xs uppercase tracking-wide text-slate-600">
          <th scope="col" className="py-2 pr-3 font-semibold">Field</th>
          <th scope="col" className="py-2 pr-3 font-semibold">Value</th>
          <th scope="col" className="py-2 pr-3 font-semibold">Status</th>
          <th scope="col" className="py-2 pr-3 font-semibold">Evidence</th>
        </tr>
      </thead>
      <tbody>
        {facts.map((fact) => {
          const placeholder = fact.verificationSource === "system:missing-field";
          return (
            <tr key={fact.id} className="border-b border-slate-200 align-top">
              <th scope="row" className="py-3 pr-3 font-medium text-slate-700">
                {fact.field.replaceAll("_", " ")}
              </th>
              <td className="py-3 pr-3">
                <p className="font-medium text-slate-900">{fact.value}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Source: {labelFor(fact.sourceId)} ({fact.modality.toLowerCase()})
                </p>
                <p className="text-xs text-slate-500">
                  Model uncertainty: {fact.uncertainty.toLowerCase()} (not verification)
                </p>
                {placeholder ? (
                  <p className="mt-2 text-xs text-amber-800">
                    Added because the report did not state this. It cannot be confirmed.
                  </p>
                ) : fact.status === "CONFLICTING" ||
                  fact.status === "UNVERIFIED" ||
                  fact.status === "PARTIALLY_VERIFIED" ? (
                  <form
                    method="post"
                    action={`/api/incidents/${incidentId}/facts/${fact.id}/confirm`}
                    className="mt-2 flex flex-wrap items-end gap-2"
                  >
                    <input type="hidden" name="csrf" value={csrf} />
                    <input type="hidden" name="incidentId" value={incidentId} />
                    <span>
                      <label
                        className="block text-xs font-medium text-slate-700"
                        htmlFor={`reason-${fact.id}`}
                      >
                        {fact.status === "CONFLICTING"
                          ? "Reason for reconciling this value"
                          : "Reason for confirming"}
                      </label>
                      <input
                        id={`reason-${fact.id}`}
                        name="reason"
                        required
                        minLength={3}
                        maxLength={300}
                        className="mt-1 w-56 rounded border border-slate-400 px-2 py-1 text-sm"
                        placeholder="What did you check?"
                      />
                    </span>
                    {fact.status === "CONFLICTING" ? (
                      <input type="hidden" name="resolveConflict" value="true" />
                    ) : null}
                    <button
                      type="submit"
                      className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
                    >
                      {fact.status === "CONFLICTING"
                        ? "Keep this value and resolve conflict"
                        : "Confirm by operator"}
                    </button>
                  </form>
                ) : (
                  <p className="mt-2 text-xs text-emerald-800">
                    Confirmed by {fact.verificationSource}
                  </p>
                )}
              </td>
              <td className="py-3 pr-3">
                <VerificationBadge status={fact.status} />
              </td>
              <td className="py-3 pr-3">
                {fact.evidenceExcerpt ? (
                  <blockquote className="border-l-2 border-slate-300 pl-3 text-slate-700">
                    {fact.evidenceExcerpt}
                  </blockquote>
                ) : (
                  <span className="text-slate-500">No excerpt</span>
                )}
                {fact.evidenceTimestampSec !== undefined ? (
                  <p className="mt-1 text-xs text-slate-500">
                    Audio position: {fact.evidenceTimestampSec}s
                  </p>
                ) : null}
                {fact.note ? (
                  <p className="mt-1 text-xs text-slate-500">{fact.note}</p>
                ) : null}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
