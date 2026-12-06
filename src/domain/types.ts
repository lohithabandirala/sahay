export type Modality = "TEXT" | "IMAGE" | "AUDIO" | "LOCATION";

export type VerificationStatus =
  | "UNVERIFIED"
  | "PARTIALLY_VERIFIED"
  | "VERIFIED"
  | "CONFLICTING"
  | "NOT_SELECTED"
  | "UNKNOWN";

export type Uncertainty = "LOW" | "MEDIUM" | "HIGH" | "UNKNOWN";

export type HazardType =
  | "FLOOD"
  | "FIRE"
  | "MEDICAL"
  | "EARTHQUAKE"
  | "LANDSLIDE"
  | "OTHER";

export type Severity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type FactField =
  | "hazard"
  | "location"
  | "people_at_risk"
  | "casualties"
  | "time"
  | "access"
  | "contact";

export const FACT_FIELDS = [
  "hazard",
  "location",
  "people_at_risk",
  "casualties",
  "time",
  "access",
  "contact",
] as const satisfies readonly FactField[];

export const HAZARD_TYPES = [
  "FLOOD",
  "FIRE",
  "MEDICAL",
  "EARTHQUAKE",
  "LANDSLIDE",
  "OTHER",
] as const;

export const SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

export const UNCERTAINTIES = ["LOW", "MEDIUM", "HIGH", "UNKNOWN"] as const;

export type IncidentStatus =
  | "RECEIVED"
  | "EXTRACTING"
  | "EXTRACTED"
  | "EXTRACTION_FAILED"
  | "BLOCKED_BY_SAFETY"
  | "MANUAL"
  | "PLAN_READY";

export interface Source {
  id: string;
  modality: Modality;
  label: string;
  /** Report text, transcript, or a short location description. Never media bytes. */
  text?: string;
}

export interface Fact {
  id: string;
  field: FactField;
  value: string;
  sourceId: string;
  modality: Modality;
  evidenceExcerpt: string;
  evidenceTimestampSec?: number;
  status: VerificationStatus;
  verificationSource?: string;
  uncertainty: Uncertainty;
  note?: string;
}

export interface ModelMeta {
  model: string;
  simulated: boolean;
  latencyMs: number;
  inputTokens?: number;
  outputTokens?: number;
  retried: boolean;
}

export type PlanStepKind =
  | "GATHER"
  | "RECONCILE"
  | "ESCALATE"
  | "NOTIFY_EXTERNAL"
  | "ADVISORY"
  | "RECORD";

export interface PlanStep {
  id: string;
  order: number;
  kind: PlanStepKind;
  title: string;
  detail: string;
  rationale: string;
  actionType?: ActionType;
  /** Set when the step's action draft is blocked, explaining what must happen first. */
  blockedReason?: string;
}

export interface ResponsePlan {
  version: string;
  steps: PlanStep[];
}

export type ActionType = "ESCALATE" | "NOTIFY_EXTERNAL";

export type ActionStatus =
  | "DRAFT"
  | "VALIDATED"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "EXECUTING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export interface ExecutionResult {
  simulated: boolean;
  message: string;
  at: string;
}

export interface Action {
  id: string;
  incidentId: string;
  planStepId?: string;
  type: ActionType;
  status: ActionStatus;
  summary: string;
  createdAt: string;
  updatedAt: string;
  idempotencyKey?: string;
  execution?: ExecutionResult;
}

export interface AuditEvent {
  id: string;
  incidentId: string;
  at: string;
  actor: string;
  event: string;
  actionId?: string;
  factId?: string;
  reason?: string;
  detail?: string;
  prevHash: string;
  hash: string;
}

export interface IncidentFailure {
  code: string;
  message: string;
}

export interface Incident {
  id: string;
  createdAt: string;
  status: IncidentStatus;
  hazardType: HazardType;
  severity: Severity;
  /** Model-generated. Always labelled as such in the UI. */
  summary: string;
  sources: Source[];
  facts: Fact[];
  plan?: ResponsePlan;
  actions: Action[];
  modelMeta: ModelMeta;
  failure?: IncidentFailure;
}
