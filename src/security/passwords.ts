import { createHmac, timingSafeEqual } from "node:crypto";

const COMPARE_KEY = "sahay-passcode-comparison-v1";

/** Compares the operator passcode without leaking length or timing. */
export function passcodeMatches(expected: string, provided: string): boolean {
  if (expected.length === 0) return false;
  const a = createHmac("sha256", COMPARE_KEY).update(expected, "utf8").digest();
  const b = createHmac("sha256", COMPARE_KEY).update(provided, "utf8").digest();
  return timingSafeEqual(a, b);
}
