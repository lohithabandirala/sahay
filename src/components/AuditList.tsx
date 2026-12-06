import type { ReactNode } from "react";
import type { AuditEvent } from "@/domain/types";

function shortTime(iso: string): string {
  return iso.replace("T", " ").replace("Z", " UTC").slice(0, 23);
}

export function AuditList({
  events,
  chainValid,
}: {
  events: readonly AuditEvent[];
  chainValid: boolean;
}): ReactNode {
  return (
    <div>
      <p
        className={
          chainValid
            ? "mb-2 rounded bg-emerald-50 px-3 py-1 text-xs text-emerald-900"
            : "mb-2 rounded bg-red-50 px-3 py-1 text-xs text-red-900"
        }
      >
        {chainValid
          ? `Audit chain verified: ${events.length} event(s), hash-linked.`
          : "Audit chain check failed. Treat this record as untrusted."}
      </p>
      <table className="w-full border-collapse text-left text-xs">
        <caption className="sr-only">Audit trail for this incident</caption>
        <thead>
          <tr className="border-b border-slate-300 uppercase tracking-wide text-slate-600">
            <th scope="col" className="py-2 pr-3 font-semibold">Time</th>
            <th scope="col" className="py-2 pr-3 font-semibold">Actor</th>
            <th scope="col" className="py-2 pr-3 font-semibold">Event</th>
            <th scope="col" className="py-2 pr-3 font-semibold">Detail</th>
          </tr>
        </thead>
        <tbody>
          {events.map((event) => (
            <tr key={event.id} className="border-b border-slate-200 align-top">
              <td className="py-2 pr-3 whitespace-nowrap">
                <time dateTime={event.at}>{shortTime(event.at)}</time>
              </td>
              <td className="py-2 pr-3">{event.actor}</td>
              <td className="py-2 pr-3 font-medium">{event.event}</td>
              <td className="py-2 pr-3">
                {event.reason ? <p>Reason: {event.reason}</p> : null}
                {event.detail ? <p>{event.detail}</p> : null}
                <p className="text-slate-400">hash {event.hash.slice(0, 12)}</p>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {events.length === 0 ? (
        <p className="mt-2 text-xs text-slate-500">No audit events yet.</p>
      ) : null}
    </div>
  );
}
