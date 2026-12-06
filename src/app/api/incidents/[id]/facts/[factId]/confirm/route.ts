import { NextResponse } from "next/server";
import { formString, guard } from "@/app/api/guard";
import { clientIp, mutationLimiter, tooManyRequests } from "@/app/api/limits";
import { confirmFact } from "@/services/incidents";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; factId: string }> },
): Promise<Response> {
  const { id, factId } = await params;
  const form = await request.formData();
  const gate = await guard(request, form);
  if (!gate.ok) return gate.response;

  const limit = mutationLimiter.check(`mutation:${clientIp(request)}`);
  if (!limit.allowed) return tooManyRequests(limit.retryAfterSec);

  const result = confirmFact(
    id,
    factId,
    gate.session.sub,
    formString(form, "reason"),
  );
  const url = new URL(`/incidents/${id}`, request.url);
  if (!result.ok) url.searchParams.set("error", result.message);
  else url.searchParams.set("ok", "Fact confirmed by operator.");
  return NextResponse.redirect(url, 303);
}
