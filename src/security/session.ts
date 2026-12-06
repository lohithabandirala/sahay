import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const SESSION_COOKIE = "sahay_session";
export const SESSION_TTL_SECONDS = 8 * 60 * 60;

export const sessionPayloadSchema = z.object({
  sub: z.string().min(1).max(64),
  csrf: z.string().min(16).max(128),
  exp: z.number().int().positive(),
});

export type SessionPayload = z.infer<typeof sessionPayloadSchema>;

export function signSession(
  payload: SessionPayload,
  secret: string,
): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${signature}`;
}

export function verifySession(
  token: string | undefined,
  secret: string,
  nowMs: number = Date.now(),
): SessionPayload | null {
  if (!token || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, signature] = parts;
  if (!body || !signature) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(signature)) return null;

  const expected = createHmac("sha256", secret).update(body).digest();
  const provided = Buffer.from(signature, "base64url");
  if (provided.length !== expected.length) return null;
  if (!timingSafeEqual(provided, expected)) return null;

  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    );
    const result = sessionPayloadSchema.safeParse(parsed);
    if (!result.success) return null;
    if (result.data.exp * 1000 <= nowMs) return null;
    return result.data;
  } catch {
    return null;
  }
}

/** Secrets shorter than this are rejected instead of trusted. */
export function isConfiguredSecret(secret: string | undefined): secret is string {
  return typeof secret === "string" && secret.length >= 32;
}
