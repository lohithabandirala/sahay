import { NextResponse } from "next/server";
import { guard } from "@/app/api/guard";
import { clientIp, mutationLimiter, tooManyRequests } from "@/app/api/limits";
import { findAction } from "@/infrastructure/store";
import { executeAction } from "@/services/actions";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const form = await request.formData();
  const gate = await guard(request, form);
  if (!gate.ok) return gate.response;

  const limit = mutationLimiter.check(`mutation:${clientIp(request)}`);
  if (!limit.allowed) return tooManyRequests(limit.retryAfterSec);

  const result = await executeAction(id, gate.session.sub, `${id}:approved`);
  const incidentId = findAction(id)?.incident.id;
  const url = new URL(
    incidentId ? `/incidents/${incidentId}` : "/incidents",
    request.url,
  );
  if (!result.ok) url.searchParams.set("error", result.message);
  else if (result.action.status === "FAILED") {
    url.searchParams.set("error", "Execution failed. Nothing was sent.");
  } else {
    url.searchParams.set(
      "ok",
      "Executed with the simulated adapter. No real message was sent.",
    );
  }
  return NextResponse.redirect(url, 303);
}
