import { FixedWindowRateLimiter } from "@/security/rate-limit";

export const loginLimiter = new FixedWindowRateLimiter(5, 60_000);
export const intakeLimiter = new FixedWindowRateLimiter(10, 60_000);
export const mutationLimiter = new FixedWindowRateLimiter(60, 60_000);

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "local";
}

export function tooManyRequests(retryAfterSec: number): Response {
  return new Response(JSON.stringify({ error: "Too many requests. Try again shortly." }), {
    status: 429,
    headers: {
      "content-type": "application/json",
      "retry-after": String(retryAfterSec),
    },
  });
}
