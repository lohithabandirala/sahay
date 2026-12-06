import { redirect } from "next/navigation";
import { configProblems, readConfig } from "@/infrastructure/config";
import { currentSession } from "../session";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await currentSession();
  if (session) redirect("/incidents");
  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : undefined;
  const problems = configProblems(readConfig());

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-red-800">
          SAHAY
        </p>
        <h1 className="mt-1 text-2xl font-bold">Operator sign in</h1>
        <p className="mt-2 text-sm text-slate-600">
          This demo is for incident evidence review. It is not emergency
          services and cannot dispatch help.
        </p>
      </div>

      {problems.length > 0 ? (
        <div
          role="alert"
          className="rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900"
        >
          <p className="font-semibold">Server configuration is incomplete</p>
          <p className="mt-1">
            Missing: {problems.join(", ")}. Set these in your environment (see
            .env.example) and restart.
          </p>
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="rounded border border-red-400 bg-red-50 p-3 text-sm text-red-900"
        >
          {error}
        </p>
      ) : null}

      <form method="post" action="/api/login" className="space-y-3 rounded border border-slate-300 bg-white p-4">
        <label htmlFor="passcode" className="block text-sm font-medium">
          Operator passcode
        </label>
        <input
          id="passcode"
          name="passcode"
          type="password"
          autoComplete="current-password"
          required
          className="w-full rounded border border-slate-400 px-3 py-2"
        />
        <button
          type="submit"
          className="w-full rounded bg-slate-900 px-3 py-2 font-semibold text-white hover:bg-slate-700"
        >
          Sign in
        </button>
        <p className="text-xs text-slate-500">
          A shared passcode is not identity proofing. This is a demo limitation.
        </p>
      </form>
    </main>
  );
}
