import { randomBytes } from "node:crypto";
import type { AppConfig } from "@/infrastructure/config";
import { passcodeMatches } from "@/security/passwords";
import {
  SESSION_TTL_SECONDS,
  signSession,
  type SessionPayload,
} from "@/security/session";

export type LoginResult =
  | { ok: true; token: string; payload: SessionPayload }
  | { ok: false; message: string };

export function login(
  passcode: string,
  config: AppConfig,
  nowMs: number = Date.now(),
): LoginResult {
  if (config.sessionSecret.length < 32) {
    return { ok: false, message: "Server is not configured: SESSION_SECRET is missing." };
  }
  if (config.operatorPasscode.length < 8) {
    return { ok: false, message: "Server is not configured: OPERATOR_PASSCODE is missing." };
  }
  if (!passcodeMatches(config.operatorPasscode, passcode)) {
    return { ok: false, message: "Those credentials did not match." };
  }
  const payload: SessionPayload = {
    sub: "operator",
    csrf: randomBytes(24).toString("base64url"),
    exp: Math.floor(nowMs / 1000) + SESSION_TTL_SECONDS,
  };
  return { ok: true, token: signSession(payload, config.sessionSecret), payload };
}
