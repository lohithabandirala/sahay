import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { readConfig } from "@/infrastructure/config";
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from "@/security/session";
import { login } from "@/services/auth";
import { clientIp, loginLimiter, tooManyRequests } from "../limits";
import { formString } from "../guard";

export async function POST(request: Request): Promise<Response> {
  const limit = loginLimiter.check(`login:${clientIp(request)}`);
  if (!limit.allowed) return tooManyRequests(limit.retryAfterSec);

  const form = await request.formData();
  const result = login(formString(form, "passcode"), readConfig());
  if (!result.ok) {
    const url = new URL("/login", request.url);
    url.searchParams.set("error", result.message);
    return NextResponse.redirect(url, 303);
  }

  const jar = await cookies();
  jar.set(SESSION_COOKIE, result.token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return NextResponse.redirect(new URL("/incidents", request.url), 303);
}
