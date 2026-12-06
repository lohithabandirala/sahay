import type { ReactNode } from "react";

const HAZARDS = ["FLOOD", "FIRE", "MEDICAL", "EARTHQUAKE", "LANDSLIDE", "OTHER"];
const SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

export function ManualEntryForm({
  incidentId,
  csrf,
}: {
  incidentId: string;
  csrf: string;
}): ReactNode {
  const field = "w-full rounded border border-slate-400 px-2 py-1 text-sm";
  return (
    <form
      method="post"
      action={`/api/incidents/${incidentId}/manual`}
      className="mt-4 space-y-3 rounded border border-slate-300 bg-white p-4"
    >
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="incidentId" value={incidentId} />
      <h3 className="font-semibold text-slate-900">Manual structured entry</h3>
      <p className="text-xs text-slate-600">
        Use this when extraction is blocked or fails. Facts you enter are marked
        &quot;verified by operator&quot; and your name and reason are audited.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <span>
          <label className="block text-xs font-medium" htmlFor={`manual-hazard-${incidentId}`}>
            Hazard
          </label>
          <select
            id={`manual-hazard-${incidentId}`}
            name="hazardType"
            className={field}
            defaultValue="OTHER"
          >
            {HAZARDS.map((hazard) => (
              <option key={hazard} value={hazard}>
                {hazard.toLowerCase()}
              </option>
            ))}
          </select>
        </span>
        <span>
          <label className="block text-xs font-medium" htmlFor={`manual-severity-${incidentId}`}>
            Severity
          </label>
          <select
            id={`manual-severity-${incidentId}`}
            name="severity"
            className={field}
            defaultValue="MEDIUM"
          >
            {SEVERITIES.map((severity) => (
              <option key={severity} value={severity}>
                {severity.toLowerCase()}
              </option>
            ))}
          </select>
        </span>
        <span>
          <label className="block text-xs font-medium" htmlFor={`manual-location-${incidentId}`}>
            Location as confirmed by you
          </label>
          <input
            id={`manual-location-${incidentId}`}
            name="location"
            maxLength={300}
            className={field}
            placeholder="Landmark, street, coordinates"
          />
        </span>
        <span>
          <label className="block text-xs font-medium" htmlFor={`manual-people-${incidentId}`}>
            People at risk
          </label>
          <input
            id={`manual-people-${incidentId}`}
            name="peopleAtRisk"
            maxLength={300}
            className={field}
            placeholder="e.g. about 20 people on a roof"
          />
        </span>
      </div>
      <span className="block">
        <label className="block text-xs font-medium" htmlFor={`manual-reason-${incidentId}`}>
          Why are you entering this manually? (required)
        </label>
        <input
          id={`manual-reason-${incidentId}`}
          name="reason"
          required
          minLength={3}
          maxLength={300}
          className={field}
        />
      </span>
      <button
        type="submit"
        className="rounded bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-700"
      >
        Save manual incident
      </button>
    </form>
  );
}
