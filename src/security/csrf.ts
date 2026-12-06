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
 * Same-origin gate for mutating requests. Opaque (`null`) and absent origins
 * defer to the session-bound CSRF check, which every mutating route requires.
 */
export function originAllowed(
  origin: string | null,
  host: string | null,
  policy: { allowLoopbackAliases?: boolean; expectedProtocol?: string } = {},
): boolean {
  if (!origin || origin === "null") return true;
  if (!host) return false;
  try {
    const originUrl = new URL(origin);
    if (policy.expectedProtocol && originUrl.protocol !== policy.expectedProtocol) {
      return false;
    }

    const hostUrl = new URL(`${originUrl.protocol}//${host}`);
    if (hostUrl.host === originUrl.host) return true;
    if (!policy.allowLoopbackAliases || hostUrl.host !== host.toLowerCase()) {
      return false;
    }

    const isLoopback = (hostname: string) => {
      const normalized = hostname.toLowerCase().replace(/^\[|\]$/g, "");
      return (
        normalized === "localhost" ||
        normalized.endsWith(".localhost") ||
        normalized === "::1" ||
        normalized.startsWith("127.")
      );
    };

    return (
      originUrl.port === hostUrl.port &&
      isLoopback(originUrl.hostname) &&
      isLoopback(hostUrl.hostname)
    );
  } catch {
    return false;
  }
}
