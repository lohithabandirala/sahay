import { beforeEach, describe, expect, it } from "vitest";
import type {
  ExtractionInput,
  ExtractionResult,
  IncidentExtractor,
} from "@/domain/extraction";
import type { ActionAdapter } from "@/infrastructure/adapters/notifier";
import { listAudit, resetStore } from "@/infrastructure/store";
import {
  approveAction,
  cancelAction,
  executeAction,
} from "@/services/actions";
import { createIncident } from "@/services/incidents";
import { FLOOD_TEXT, floodExtraction } from "../fixtures/build";

const stub: IncidentExtractor = {
  model: "stub-model",
  simulated: true,
  async extract(_input: ExtractionInput): Promise<ExtractionResult> {
    return {
      extraction: floodExtraction(),
      model: "stub-model",
      simulated: true,
      latencyMs: 1,
      retried: false,
    };
  },
};

async function setup() {
  const incident = await createIncident({ text: FLOOD_TEXT }, { extractor: stub });
  const action = incident.actions[0];
  if (!action) throw new Error("expected a drafted action");
  return { incident, action };
}

beforeEach(() => {
  resetStore();
});

describe("human-approved action lifecycle", () => {
  it("refuses execution before approval", async () => {
    const { action } = await setup();
    const result = await executeAction(action.id, "operator", `${action.id}:v1`);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(409);
  });

  it("requires a written reason before approval", async () => {
    const { action } = await setup();
    const result = approveAction(action.id, "operator", "");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(400);
  });

  it("approves, executes once and is idempotent on replay", async () => {
    const { incident, action } = await setup();

    const approved = approveAction(action.id, "operator", "location and severity checked");
    expect(approved.ok).toBe(true);

    const first = await executeAction(action.id, "operator", `${action.id}:approved`);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.action.status).toBe("COMPLETED");
    expect(first.action.execution?.simulated).toBe(true);
    expect(first.action.execution?.message).toContain("SIMULATED");

    const completedEvents = listAudit(incident.id).filter(
      (event) => event.event === "ACTION_COMPLETED",
    );
    expect(completedEvents).toHaveLength(1);

    const replay = await executeAction(action.id, "operator", `${action.id}:approved`);
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(replay.action.status).toBe("COMPLETED");
    expect(
      listAudit(incident.id).filter((event) => event.event === "ACTION_COMPLETED"),
    ).toHaveLength(1);

    const differentKey = await executeAction(action.id, "operator", `${action.id}:other`);
    expect(differentKey.ok).toBe(false);
    if (!differentKey.ok) expect(differentKey.status).toBe(409);
  });

  it("rejects an execution without an idempotency key", async () => {
    const { action } = await setup();
    approveAction(action.id, "operator", "checked");
    const result = await executeAction(action.id, "operator", "");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain("idempotency");
  });

  it("cancels an action and makes cancellation terminal", async () => {
    const { action } = await setup();
    const cancelled = cancelAction(action.id, "operator", "duplicate report");
    expect(cancelled.ok).toBe(true);
    if (cancelled.ok) expect(cancelled.action.status).toBe("CANCELLED");

    const approveAfter = approveAction(action.id, "operator", "too late");
    expect(approveAfter.ok).toBe(false);
    if (!approveAfter.ok) expect(approveAfter.status).toBe(409);
  });

  it("records a failure instead of pretending the action completed", async () => {
    const { action } = await setup();
    approveAction(action.id, "operator", "checked");
    const brokenAdapter: ActionAdapter = {
      simulated: false,
      async execute() {
        throw new Error("adapter exploded");
      },
    };
    const result = await executeAction(
      action.id,
      "operator",
      `${action.id}:approved`,
      brokenAdapter,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.action.status).toBe("FAILED");
      expect(result.action.execution).toBeUndefined();
    }
  });

  it("returns 404 for unknown actions and denies unauthenticated actors", async () => {
    const missing = approveAction("missing", "operator", "checked");
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.status).toBe(404);

    const { action } = await setup();
    const anonymous = approveAction(action.id, " ", "checked");
    expect(anonymous.ok).toBe(false);
    if (!anonymous.ok) expect(anonymous.status).toBe(403);
  });
});
