import type { ReactNode } from "react";
import type {
  ActionStatus,
  IncidentStatus,
  VerificationStatus,
} from "@/domain/types";

export type Tone = "neutral" | "info" | "warn" | "danger" | "success" | "sim";

const TONE_CLASS: Record<Tone, string> = {
  neutral: "border-slate-300 bg-slate-100 text-slate-700",
  info: "border-sky-300 bg-sky-50 text-sky-900",
  warn: "border-amber-400 bg-amber-50 text-amber-900",
  danger: "border-red-400 bg-red-50 text-red-900",
  success: "border-emerald-400 bg-emerald-50 text-emerald-900",
  sim: "border-fuchsia-400 bg-fuchsia-50 text-fuchsia-900",
};

const TONE_ICON: Record<Tone, string> = {
  neutral: "\u25cb",
  info: "\u2139",
  warn: "\u26a0",
  danger: "\u2716",
  success: "\u2713",
  sim: "\u2699",
};

export function Badge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: Tone;
}): ReactNode {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${TONE_CLASS[tone]}`}
    >
      <span aria-hidden="true">{TONE_ICON[tone]}</span>
      {label}
    </span>
  );
}

const VERIFICATION: Record<
  VerificationStatus,
  { label: string; tone: Tone }
> = {
  UNVERIFIED: { label: "Unverified", tone: "warn" },
  PARTIALLY_VERIFIED: { label: "Partly verified", tone: "info" },
  VERIFIED: { label: "Verified by operator", tone: "success" },
  CONFLICTING: { label: "Conflicting sources", tone: "danger" },
  NOT_SELECTED: { label: "Not selected by operator", tone: "neutral" },
  UNKNOWN: { label: "Not known", tone: "neutral" },
};

export function VerificationBadge({
  status,
}: {
  status: VerificationStatus;
}): ReactNode {
  const entry = VERIFICATION[status];
  return <Badge label={entry.label} tone={entry.tone} />;
}

const ACTION: Record<ActionStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  VALIDATED: { label: "Validated", tone: "info" },
  PENDING_APPROVAL: { label: "Pending approval", tone: "warn" },
  APPROVED: { label: "Approved", tone: "info" },
  EXECUTING: { label: "Executing", tone: "info" },
  COMPLETED: { label: "Completed", tone: "success" },
  FAILED: { label: "Failed", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export function ActionStatusBadge({
  status,
}: {
  status: ActionStatus;
}): ReactNode {
  const entry = ACTION[status];
  return <Badge label={entry.label} tone={entry.tone} />;
}

const INCIDENT: Record<IncidentStatus, { label: string; tone: Tone }> = {
  RECEIVED: { label: "Received", tone: "neutral" },
  EXTRACTING: { label: "Extracting", tone: "info" },
  EXTRACTED: { label: "Extracted", tone: "info" },
  EXTRACTION_FAILED: { label: "Extraction failed", tone: "danger" },
  BLOCKED_BY_SAFETY: { label: "Blocked by model safety", tone: "danger" },
  MANUAL: { label: "Manual entry", tone: "info" },
  PLAN_READY: { label: "Plan ready", tone: "success" },
};

export function IncidentStatusBadge({
  status,
}: {
  status: IncidentStatus;
}): ReactNode {
  const entry = INCIDENT[status];
  return <Badge label={entry.label} tone={entry.tone} />;
}
