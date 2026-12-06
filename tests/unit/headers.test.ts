import { describe, expect, it } from "vitest";
import nextConfig, { createContentSecurityPolicy } from "../../next.config";

describe("development security headers", () => {
  it("allows eval required by React's development runtime", async () => {
    const headers = await nextConfig.headers?.();
    const csp = headers
      ?.flatMap((entry) => entry.headers)
      .find((header) => header.key.toLowerCase() === "content-security-policy")
      ?.value;

    expect(csp).toContain("'unsafe-eval'");
  });

  it("keeps unsafe-eval out of the production policy", () => {
    expect(createContentSecurityPolicy(false)).not.toContain("'unsafe-eval'");
  });
});
