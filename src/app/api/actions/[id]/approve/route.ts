import { NextResponse } from "next/server";
import { formString, guard } from "@/app/api/guard";
import { clientIp, mutationLimiter, tooManyRequests } from "@/app/api/limits";
import { findAction } from "@/infrastructure/store";
import { approveAction } from "@/services/actions";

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

  const result = approveAction(id, gate.session.sub, formString(form, "reason"));
  const incidentId = findAction(id)?.incident.id;
  const url = new URL(
    incidentId ? `/incidents/${incidentId}` : "/incidents",
    request.url,
  );
  url.searchParams.set("error", result.ok ? "" : result.message);
  if (result.ok) {
    url.searchParams.delete("error");
    url.searchParams.set("ok", "Action approved with a written reason.");
  }
  return NextResponse.redirect(url, 303);
}
