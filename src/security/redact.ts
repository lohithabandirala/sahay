/**
 * Removes values that must not reach logs: email addresses, phone-like digit
 * runs and long tokens. Incident content itself is never logged, so this is a
 * last line of defence for error strings.
 */
export function redact(input: string): string {
  return input
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email]")
    .replace(/[A-Za-z0-9_-]{32,}/g, "[token]")
    .replace(/\+?\d[\d\s-]{7,}\d/g, "[number]");
}

/** Safe message for a client: no stack, no provider payload, no user content. */
export function publicMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.length > 0 && error.message.length <= 200) {
    return redact(error.message);
  }
  return fallback;
}
