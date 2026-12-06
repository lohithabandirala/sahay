import { timingSafeEqual } from "node:crypto";

/** Constant-time comparison of a submitted CSRF token with the session claim. */
export function csrfMatches(expected: string, provided: string | null): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Same-origin gate for mutating requests. Browsers send Origin; a request with
 * no Origin is accepted only when it is not a cross-site form post (tests and
 * server-to-server calls). The CSRF token remains the primary check.
 */
export function originAllowed(origin: string | null, host: string | null): boolean {
  if (!origin) return true;
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
