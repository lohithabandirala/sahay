import type { Action, Incident } from "@/domain/types";

export interface AdapterResult {
  simulated: boolean;
  message: string;
}

export interface ActionAdapter {
  readonly simulated: boolean;
  execute(input: { action: Action; incident: Incident }): Promise<AdapterResult>;
}

/**
 * The only execution adapter in this build. It performs no network I/O and
 * says so in every result and audit entry.
 */
export const simulatedNotifier: ActionAdapter = {
  simulated: true,
  async execute({ action }) {
    return {
      simulated: true,
      message: `SIMULATED: no real ${action.type} message was sent. This build has no outbound integration.`,
    };
  },
};
