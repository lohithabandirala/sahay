import { NextResponse } from "next/server";
import { csrfMatches, originAllowed } from "@/security/csrf";
import type { SessionPayload } from "@/security/session";
import { currentSession } from "../session";

export type GuardResult =
  | { ok: true; session: SessionPayload }
  | { ok: false; response: NextResponse };

export function formString(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export async function guardSession(request: Request): Promise<GuardResult> {
  const session = await currentSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sign in to continue." },
        { status: 401 },
      ),
    };
  }
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!originAllowed(origin, host, {
    allowLoopbackAliases: process.env.NODE_ENV === "development",
    expectedProtocol: new URL(request.url).protocol,
  })) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Cross-origin request refused." },
        { status: 403 },
      ),
    };
  }
  return { ok: true, session };
}

export function guardCsrf(
  session: SessionPayload,
  provided: string | null,
): GuardResult {
  if (!csrfMatches(session.csrf, provided)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid or missing CSRF token." },
        { status: 403 },
      ),
    };
  }
  return { ok: true, session };
}

export async function guard(
  request: Request,
  form: FormData | null,
): Promise<GuardResult> {
  const sessionGate = await guardSession(request);
  if (!sessionGate.ok) return sessionGate;
  const provided = form
    ? form.get("csrf")
    : request.headers.get("x-sahay-csrf");
  return guardCsrf(
    sessionGate.session,
    typeof provided === "string" ? provided : null,
  );
}
