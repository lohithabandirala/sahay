export interface AppConfig {
  sessionSecret: string;
  operatorPasscode: string;
  geminiApiKey: string;
  geminiModel: string;
  timeoutMs: number;
  maxRetries: number;
  demoMode: boolean;
  maxIncidents: number;
}

export const DEFAULT_MODEL = "gemini-4-hydrogen";

function intFromEnv(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed = Number.parseInt(raw ?? "", 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export function readConfig(
  env: Record<string, string | undefined> = process.env,
): AppConfig {
  return {
    sessionSecret: env.SESSION_SECRET ?? "",
    operatorPasscode: env.OPERATOR_PASSCODE ?? "",
    geminiApiKey: env.GEMINI_API_KEY ?? "",
    geminiModel: env.GEMINI_MODEL?.trim() || DEFAULT_MODEL,
    timeoutMs: intFromEnv(env.GEMINI_TIMEOUT_MS, 30_000, 1_000, 60_000),
    maxRetries: intFromEnv(env.GEMINI_MAX_RETRIES, 1, 0, 2),
    demoMode: env.DEMO_MODE === "fixture",
    maxIncidents: intFromEnv(env.MAX_INCIDENTS, 200, 10, 1_000),
  };
}

/** Names of missing settings, never their values. */
export function configProblems(config: AppConfig): string[] {
  const problems: string[] = [];
  if (config.sessionSecret.length < 32) problems.push("SESSION_SECRET");
  if (config.operatorPasscode.length < 8) problems.push("OPERATOR_PASSCODE");
  if (!config.demoMode && config.geminiApiKey.length === 0) {
    problems.push("GEMINI_API_KEY (or set DEMO_MODE=fixture)");
  }
  return problems;
}
