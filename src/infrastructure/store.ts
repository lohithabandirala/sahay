import { createAuditEvent, GENESIS_HASH } from "@/domain/audit";
import type { AuditEvent, Incident } from "@/domain/types";
import { readConfig } from "./config";

interface StoreState {
  incidents: Map<string, Incident>;
  actionToIncident: Map<string, string>;
  audit: AuditEvent[];
}

const GLOBAL_KEY = "__sahay_store_v1";

function store(): StoreState {
  const holder = globalThis as unknown as Record<string, StoreState | undefined>;
  const existing = holder[GLOBAL_KEY];
  if (existing) return existing;
  const created: StoreState = {
    incidents: new Map(),
    actionToIncident: new Map(),
    audit: [],
  };
  holder[GLOBAL_KEY] = created;
  return created;
}

export function resetStore(): void {
  const state = store();
  state.incidents.clear();
  state.actionToIncident.clear();
  state.audit.length = 0;
}

export function saveIncident(incident: Incident): void {
  const state = store();
  state.incidents.set(incident.id, incident);
  for (const action of incident.actions) {
    state.actionToIncident.set(action.id, incident.id);
  }
  const max = readConfig().maxIncidents;
  while (state.incidents.size > max) {
    const oldest = state.incidents.keys().next().value;
    if (oldest === undefined) break;
    const dropped = state.incidents.get(oldest);
    state.incidents.delete(oldest);
    state.audit = state.audit.filter((event) => event.incidentId !== oldest);
    if (dropped) {
      for (const action of dropped.actions) state.actionToIncident.delete(action.id);
    }
  }
}

export function getIncident(id: string): Incident | null {
  return store().incidents.get(id) ?? null;
}

export function listIncidents(): Incident[] {
  return Array.from(store().incidents.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export function findAction(actionId: string): {
  incident: Incident;
  action: Incident["actions"][number];
} | null {
  const state = store();
  const incidentId = state.actionToIncident.get(actionId);
  if (!incidentId) return null;
  const incident = state.incidents.get(incidentId);
  if (!incident) return null;
  const action = incident.actions.find((candidate) => candidate.id === actionId);
  if (!action) return null;
  return { incident, action };
}

export function replaceAction(
  incidentId: string,
  action: Incident["actions"][number],
): void {
  const state = store();
  const incident = state.incidents.get(incidentId);
  if (!incident) return;
  const index = incident.actions.findIndex((candidate) => candidate.id === action.id);
  if (index === -1) return;
  incident.actions[index] = action;
  state.actionToIncident.set(action.id, incidentId);
}

export function appendAction(incidentId: string, action: Incident["actions"][number]): void {
  const state = store();
  const incident = state.incidents.get(incidentId);
  if (!incident) return;
  incident.actions.push(action);
  state.actionToIncident.set(action.id, incidentId);
}

export type AuditAppend = {
  incidentId: string;
  actor: string;
  event: string;
  at: string;
  id: string;
  actionId?: string;
  factId?: string;
  reason?: string;
  detail?: string;
};

export function appendAudit(input: AuditAppend): AuditEvent {
  const state = store();
  const previous = [...state.audit]
    .reverse()
    .find((event) => event.incidentId === input.incidentId);
  const event = createAuditEvent(input, previous?.hash ?? GENESIS_HASH);
  state.audit.push(event);
  return event;
}

export function listAudit(incidentId: string): AuditEvent[] {
  return store().audit.filter((event) => event.incidentId === incidentId);
}

export function allAudit(): AuditEvent[] {
  return [...store().audit];
}
