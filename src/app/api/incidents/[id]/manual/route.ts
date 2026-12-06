import { NextResponse } from "next/server";
import { z } from "zod";
import { formString, guard } from "@/app/api/guard";
import { clientIp, mutationLimiter, tooManyRequests } from "@/app/api/limits";
import { SEVERITIES, HAZARD_TYPES } from "@/domain/types";
import { completeManually } from "@/services/incidents";

const manualSchema = z.object({
  hazardType: z.enum(HAZARD_TYPES),
  severity: z.enum(SEVERITIES),
  location: z.string().max(300).optional(),
  peopleAtRisk: z.string().max(300).optional(),
  reason: z.string().min(3).max(300),
});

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

  const parsed = manualSchema.safeParse({
    hazardType: formString(form, "hazardType"),
    severity: formString(form, "severity"),
    location: formString(form, "location") || undefined,
    peopleAtRisk: formString(form, "peopleAtRisk") || undefined,
    reason: formString(form, "reason"),
  });

  const url = new URL(`/incidents/${id}`, request.url);
  if (!parsed.success) {
    url.searchParams.set("error", "Manual entry was incomplete or invalid.");
    return NextResponse.redirect(url, 303);
  }

  const result = completeManually({
    ...parsed.data,
    incidentId: id,
    actor: gate.session.sub,
  });
  url.searchParams.set("error", result.ok ? "" : result.message);
  if (result.ok) {
    url.searchParams.delete("error");
    url.searchParams.set("ok", "Manual incident saved and audited.");
  }
  return NextResponse.redirect(url, 303);
}
