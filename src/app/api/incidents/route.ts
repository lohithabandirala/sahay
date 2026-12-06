import { NextResponse } from "next/server";
import {
  IntakeError,
  intakeRequestError,
  parseIntake,
} from "@/features/intake/parse-intake";
import { createIncident } from "@/services/incidents";
import { formString, guardCsrf, guardSession } from "../guard";
import { clientIp, intakeLimiter, tooManyRequests } from "../limits";

export async function POST(request: Request): Promise<Response> {
  const gate = await guardSession(request);
  if (!gate.ok) return gate.response;

  const sizeError = intakeRequestError(request.headers.get("content-length"));
  if (sizeError) {
    return NextResponse.json(
      { error: sizeError.message },
      { status: sizeError.status },
    );
  }

  const limit = intakeLimiter.check(`intake:${clientIp(request)}`);
  if (!limit.allowed) return tooManyRequests(limit.retryAfterSec);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "The multipart request could not be read." },
      { status: 400 },
    );
  }
  const csrf = guardCsrf(gate.session, formString(form, "csrf"));
  if (!csrf.ok) return csrf.response;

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
