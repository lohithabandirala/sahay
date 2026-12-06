import { createHash } from "node:crypto";
import type { AuditEvent } from "./types";

export const GENESIS_HASH = "0".repeat(64);

export type AuditInput = Omit<AuditEvent, "prevHash" | "hash">;

export function hashAuditEvent(prevHash: string, event: AuditInput): string {
  const payload = JSON.stringify([
    prevHash,
    event.id,
    event.incidentId,
    event.at,
    event.actor,
    event.event,
    event.actionId ?? "",
    event.factId ?? "",
    event.reason ?? "",
    event.detail ?? "",
  ]);
  return createHash("sha256").update(payload).digest("hex");
}

export function createAuditEvent(event: AuditInput, prevHash: string): AuditEvent {
  return { ...event, prevHash, hash: hashAuditEvent(prevHash, event) };
}

/** Recomputes the whole chain. A single edited event breaks every later hash. */
export function verifyAuditChain(events: readonly AuditEvent[]): boolean {
  let prev = GENESIS_HASH;
  for (const event of events) {
    if (event.prevHash !== prev) return false;
    if (event.hash !== hashAuditEvent(prev, event)) return false;
    prev = event.hash;
  }
  return true;
}
