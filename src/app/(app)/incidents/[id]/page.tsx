import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/app/session";
import { IncidentView } from "@/components/IncidentView";
import { verifyAuditChain } from "@/infrastructure/audit-chain";
import { getIncidentView } from "@/services/incidents";

export const dynamic = "force-dynamic";

export default async function IncidentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSession();
  const { id } = await params;
  const query = await searchParams;
  const view = getIncidentView(id);
  if (!view) notFound();

  const error = typeof query.error === "string" ? query.error : undefined;
  const ok = typeof query.ok === "string" ? query.ok : undefined;
  const chainValid = verifyAuditChain(view.audit);

  return (
    <div className="space-y-4">
      <p className="text-sm">
        <Link className="underline" href="/incidents">
          &larr; All incidents
        </Link>
      </p>

      {ok ? (
        <p role="status" className="rounded border border-emerald-400 bg-emerald-50 p-3 text-sm text-emerald-900">
          {ok}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded border border-red-400 bg-red-50 p-3 text-sm text-red-900">
          {error}
        </p>
      ) : null}

      <IncidentView
        incident={view.incident}
        audit={view.audit}
        csrf={session.csrf}
        chainValid={chainValid}
      />
    </div>
  );
}
