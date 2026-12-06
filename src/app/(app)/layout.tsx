import Link from "next/link";
import type { ReactNode } from "react";
import { requireSession } from "../session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await requireSession();

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded focus:bg-slate-900 focus:px-3 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 pb-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-red-800">
            SAHAY
          </p>
          <p className="text-sm text-slate-600">
            Incident evidence review. Not emergency services.
          </p>
        </div>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-4 text-sm">
          <Link className="font-medium text-slate-800 underline" href="/incidents">
            Incidents
          </Link>
          <Link className="font-medium text-slate-800 underline" href="/incidents/new">
            New incident
          </Link>
          <form method="post" action="/api/logout" className="inline">
            <input type="hidden" name="csrf" value={session.csrf} />
            <button
              type="submit"
              className="rounded border border-slate-400 px-2 py-1 text-xs font-semibold hover:bg-slate-100"
            >
              Sign out
            </button>
          </form>
        </nav>
      </header>
      <main id="main">{children}</main>
      <footer className="mt-10 border-t border-slate-200 pt-3 text-xs text-slate-500">
        Demo build. In-memory storage. Simulated actions never send anything.
        Model output is untrusted and is never treated as verified truth.
      </footer>
    </div>
  );
}
