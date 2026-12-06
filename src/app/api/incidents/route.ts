import { NextResponse } from "next/server";
import { IntakeError, parseIntake } from "@/features/intake/parse-intake";
import { createIncident } from "@/services/incidents";
import { guard } from "../guard";
import { clientIp, intakeLimiter, tooManyRequests } from "../limits";

export async function POST(request: Request): Promise<Response> {
  const form = await request.formData();
  const gate = await guard(request, form);
  if (!gate.ok) return gate.response;

  const limit = intakeLimiter.check(`intake:${clientIp(request)}`);
  if (!limit.allowed) return tooManyRequests(limit.retryAfterSec);

  try {
    const intake = await parseIntake(form);
    const incident = await createIncident(intake);
    return NextResponse.redirect(
      new URL(`/incidents/${incident.id}`, request.url),
      303,
    );
  } catch (error) {
    const message =
      error instanceof IntakeError
        ? error.message
        : "The report could not be created. Nothing was saved.";
    const url = new URL("/incidents/new", request.url);
    url.searchParams.set("error", message);
    return NextResponse.redirect(url, 303);
  }
}
