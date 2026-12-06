import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { readConfig, configProblems, DEFAULT_MODEL } from "@/infrastructure/config";
import { FixedWindowRateLimiter } from "@/security/rate-limit";
import { csrfMatches, originAllowed } from "@/security/csrf";
import { passcodeMatches } from "@/security/passwords";
import { publicMessage, redact } from "@/security/redact";
import {
  isConfiguredSecret,
  signSession,
  verifySession,
  type SessionPayload,
} from "@/security/session";
import { login } from "@/services/auth";

const SECRET = "s".repeat(32);
const PAYLOAD: SessionPayload = {
  sub: "operator",
  csrf: "c".repeat(24),
  exp: 2_000,
};

describe("session tokens", () => {
  it("round-trips a signed payload", () => {
    const token = signSession(PAYLOAD, SECRET);
    expect(verifySession(token, SECRET, 1_000_000)).toEqual(PAYLOAD);
  });

  it("rejects expired, tampered and malformed tokens", () => {
    const token = signSession(PAYLOAD, SECRET);
    expect(verifySession(token, SECRET, 2_000_000)).toBeNull();
    expect(verifySession(token, "x".repeat(32), 1_000_000)).toBeNull();
    expect(verifySession(`${token.slice(0, -3)}xyz`, SECRET, 1_000_000)).toBeNull();
    expect(verifySession("not-a-token", SECRET)).toBeNull();
    expect(verifySession(undefined, SECRET)).toBeNull();
    expect(verifySession(token, "", 1_000_000)).toBeNull();
  });

  it("rejects a signed payload with the wrong shape", () => {
    const malformed = signSession(
      { sub: "", csrf: "short", exp: 2_000 },
      SECRET,
    );
    expect(verifySession(malformed, SECRET)).toBeNull();
  });

  it("rejects authenticated but malformed JSON payloads", () => {
    const body = Buffer.from("not-json").toString("base64url");
    const signature = createHmac("sha256", SECRET).update(body).digest("base64url");
    expect(verifySession(`${body}.${signature}`, SECRET)).toBeNull();
  });

  it("requires a long configured secret", () => {
    expect(isConfiguredSecret("short")).toBe(false);
    expect(isConfiguredSecret(undefined)).toBe(false);
    expect(isConfiguredSecret(SECRET)).toBe(true);
  });
});

describe("CSRF and origin checks", () => {
  it("compares tokens in constant time and length-safely", () => {
    expect(csrfMatches("abc", "abc")).toBe(true);
    expect(csrfMatches("abc", "abd")).toBe(false);
    expect(csrfMatches("abc", "abcd")).toBe(false);
    expect(csrfMatches("abc", null)).toBe(false);
    expect(csrfMatches("", "")).toBe(false);
  });

  it("accepts same-origin requests only", () => {
    expect(originAllowed(null, "example.test")).toBe(true);
    expect(originAllowed("null", "example.test")).toBe(true);
    expect(originAllowed("https://example.test", "example.test")).toBe(true);
    expect(originAllowed("https://evil.test", "example.test")).toBe(false);
    expect(originAllowed("not a url", "example.test")).toBe(false);
    expect(originAllowed("https://example.test", null)).toBe(false);
  });

  it("allows localhost loopback aliases only in development", () => {
    expect(
      originAllowed("http://127.0.0.1:3000", "localhost:3000", {
        allowLoopbackAliases: true,
        expectedProtocol: "http:",
      }),
    ).toBe(true);
    expect(
      originAllowed("http://127.0.0.1:3001", "localhost:3000", {
        allowLoopbackAliases: true,
        expectedProtocol: "http:",
      }),
    ).toBe(false);
    expect(
      originAllowed("http://127.0.0.1:3000", "localhost:3000", {
        expectedProtocol: "http:",
      }),
    ).toBe(false);
    expect(
      originAllowed("https://localhost:3000", "localhost:3000", {
        allowLoopbackAliases: true,
        expectedProtocol: "http:",
      }),
    ).toBe(false);
  });
});

describe("rate limiting", () => {
  it("enforces a fixed window and reports retry time", () => {
    let now = 0;
    const limiter = new FixedWindowRateLimiter(2, 1_000, () => now);
    expect(limiter.check("a").allowed).toBe(true);
    expect(limiter.check("a").allowed).toBe(true);
    const blocked = limiter.check("a");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBe(1);

    now = 1_000;
    expect(limiter.check("a").allowed).toBe(true);
    expect(limiter.check("b").allowed).toBe(true);

    limiter.reset();
    expect(limiter.check("a").allowed).toBe(true);
  });

  it("prunes expired buckets when the map grows", () => {
    let now = 0;
    const limiter = new FixedWindowRateLimiter(5, 1_000, () => now);
    for (let index = 0; index < 1_001; index += 1) {
      limiter.check(`key-${index}`);
    }
    now = 2_000;
    expect(limiter.check("fresh").allowed).toBe(true);
  });
});

describe("passcode and redaction", () => {
  it("matches only the configured passcode", () => {
    expect(passcodeMatches("correct-horse", "correct-horse")).toBe(true);
    expect(passcodeMatches("correct-horse", "wrong-horse")).toBe(false);
    expect(passcodeMatches("", "")).toBe(false);
  });

  it("removes contact-like values from logs", () => {
    expect(redact("mail a@b.com or call +91 98765 43210")).toBe(
      "mail [email] or call [number]",
    );
    expect(redact("token abcdefghijklmnopqrstuvwxyz0123456789")).toContain("[token]");
  });

  it("returns a fallback instead of leaking provider errors", () => {
    expect(publicMessage(new Error("Short problem"), "fallback")).toBe("Short problem");
    expect(publicMessage(new Error("x".repeat(500)), "fallback")).toBe("fallback");
    expect(publicMessage("not an error", "fallback")).toBe("fallback");
  });
});

describe("configuration", () => {
  it("uses safe defaults and reports missing settings by name only", () => {
    const config = readConfig({});
    expect(config.geminiModel).toBe(DEFAULT_MODEL);
    expect(config.demoMode).toBe(false);
    expect(config.timeoutMs).toBe(30_000);
    expect(configProblems(config)).toEqual([
      "SESSION_SECRET",
      "OPERATOR_PASSCODE",
      "GEMINI_API_KEY (or set DEMO_MODE=fixture)",
    ]);
  });

  it("clamps numeric settings and honours fixture mode", () => {
    const config = readConfig({
      GEMINI_TIMEOUT_MS: "999999",
      GEMINI_MAX_RETRIES: "9",
      MAX_INCIDENTS: "1",
      DEMO_MODE: "fixture",
      SESSION_SECRET: SECRET,
      OPERATOR_PASSCODE: "demo-passcode",
    });
    expect(config.timeoutMs).toBe(60_000);
    expect(config.maxRetries).toBe(2);
    expect(config.maxIncidents).toBe(10);
    expect(config.demoMode).toBe(true);
    expect(configProblems(config)).toEqual([]);
  });

  it("falls back when numbers are not numeric", () => {
    const config = readConfig({ GEMINI_TIMEOUT_MS: "abc", MAX_INCIDENTS: "x" });
    expect(config.timeoutMs).toBe(30_000);
    expect(config.maxIncidents).toBe(200);
  });
});

describe("operator login", () => {
  const config = readConfig({
    SESSION_SECRET: SECRET,
    OPERATOR_PASSCODE: "demo-passcode",
    DEMO_MODE: "fixture",
  });

  it("issues a verifiable session for the right passcode", () => {
    const result = login("demo-passcode", config, 1_000_000);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(verifySession(result.token, SECRET, 1_000_000)?.sub).toBe("operator");
    expect(result.payload.csrf.length).toBeGreaterThan(20);
  });

  it("refuses the wrong passcode without revealing why", () => {
    const result = login("nope", config);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toContain("did not match");
  });

  it("fails closed when the server is not configured", () => {
    const noSecret = login("demo-passcode", readConfig({ OPERATOR_PASSCODE: "demo-passcode" }));
    expect(noSecret.ok).toBe(false);
    if (!noSecret.ok) expect(noSecret.message).toContain("SESSION_SECRET");

    const noPasscode = login("demo-passcode", readConfig({ SESSION_SECRET: SECRET }));
    expect(noPasscode.ok).toBe(false);
    if (!noPasscode.ok) expect(noPasscode.message).toContain("OPERATOR_PASSCODE");
  });
});
