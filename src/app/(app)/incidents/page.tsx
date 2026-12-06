import Link from "next/link";
import { IncidentStatusBadge } from "@/components/StatusBadge";
import { listIncidentViews } from "@/services/incidents";

export const dynamic = "force-dynamic";

export default function IncidentsPage() {
  const incidents = listIncidentViews();

  return (
    <section aria-labelledby="incidents-heading">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 id="incidents-heading" className="text-2xl font-bold">
            Incidents
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Newest first. Every fact keeps its source, evidence and verification
            state.
          </p>
        </div>
        <Link
          href="/incidents/new"
          className="rounded bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-700"
        >
          New incident
        </Link>
      </div>

      {incidents.length === 0 ? (
        <p className="mt-6 rounded border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
          No incidents yet. Create one with text, an optional photo, an optional
          voice note and an optional location.
        </p>
      ) : (
        <table className="mt-4 w-full border-collapse text-left text-sm">
          <caption className="sr-only">All incidents, newest first</caption>
          <thead>
            <tr className="border-b border-slate-300 text-xs uppercase tracking-wide text-slate-600">
              <th scope="col" className="py-2 pr-3 font-semibold">Created</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Hazard</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Severity</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Status</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Facts</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Actions</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Open</th>
            </tr>
          </thead>
          <tbody>
            {incidents.map((incident) => (
              <tr key={incident.id} className="border-b border-slate-200 align-top">
                <td className="py-2 pr-3 whitespace-nowrap">
                  <time dateTime={incident.createdAt}>
                    {incident.createdAt.slice(0, 16).replace("T", " ")}
                  </time>
                </td>
                <td className="py-2 pr-3">{incident.hazardType.toLowerCase()}</td>
                <td className="py-2 pr-3">{incident.severity.toLowerCase()}</td>
                <td className="py-2 pr-3">
                  <IncidentStatusBadge status={incident.status} />
                </td>
                <td className="py-2 pr-3">{incident.facts.length}</td>
                <td className="py-2 pr-3">{incident.actions.length}</td>
                <td className="py-2 pr-3">
                  <Link
                    href={`/incidents/${incident.id}`}
                    className="font-medium underline"
                  >
                    Review
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
