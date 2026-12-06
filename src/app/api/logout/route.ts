import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/security/session";
import { guard } from "../guard";

export async function POST(request: Request): Promise<Response> {
  const form = await request.formData();
  const gate = await guard(request, form);
  if (!gate.ok) return gate.response;

  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  return NextResponse.redirect(new URL("/login", request.url), 303);
}
