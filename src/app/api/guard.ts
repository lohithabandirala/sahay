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

export async function guard(
  request: Request,
  form: FormData | null,
): Promise<GuardResult> {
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
  if (!originAllowed(request.headers.get("origin"), request.headers.get("host"))) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Cross-origin request refused." },
        { status: 403 },
      ),
    };
  }
  const provided = form
    ? form.get("csrf")
    : request.headers.get("x-sahay-csrf");
  if (!csrfMatches(session.csrf, typeof provided === "string" ? provided : null)) {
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
