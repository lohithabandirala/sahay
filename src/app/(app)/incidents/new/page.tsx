import { LocationPicker } from "@/components/LocationPicker";
import { MAX_AUDIO_BYTES, MAX_IMAGE_BYTES, MAX_TEXT } from "@/domain/extraction";
import { readConfig } from "@/infrastructure/config";
import { requireSession } from "@/app/session";

export const dynamic = "force-dynamic";

export default async function NewIncidentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSession();
  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : undefined;
  const config = readConfig();

  return (
    <section aria-labelledby="new-heading" className="max-w-2xl space-y-4">
      <h1 id="new-heading" className="text-2xl font-bold">
        New incident
      </h1>
      <p className="text-sm text-slate-600">
        Describe what was reported. Text is required; photo, voice note and
        location are optional. Media is processed in memory and is not stored.
      </p>

      {config.demoMode ? (
        <p className="rounded border border-fuchsia-300 bg-fuchsia-50 p-3 text-xs text-fuchsia-900">
          Demo mode: a deterministic fixture extractor is active. It is labelled
          in every result and is not Gemini.
        </p>
      ) : null}

      {!config.demoMode && config.geminiApiKey.length === 0 ? (
        <p role="alert" className="rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
          GEMINI_API_KEY is not set. Extraction will fail closed. Set the key or
          use DEMO_MODE=fixture.
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="rounded border border-red-400 bg-red-50 p-3 text-sm text-red-900">
          {error}
        </p>
      ) : null}

      <form
        method="post"
        action="/api/incidents"
        encType="multipart/form-data"
        className="space-y-5 rounded border border-slate-300 bg-white p-4"
      >
        <input type="hidden" name="csrf" value={session.csrf} />

        <div>
          <label htmlFor="text" className="block text-sm font-semibold">
            What happened? (required)
          </label>
          <p id="text-hint" className="text-xs text-slate-500">
            Include what you know, not what you assume. Max {MAX_TEXT} characters.
          </p>
          <textarea
            id="text"
            name="text"
            required
            minLength={10}
            maxLength={MAX_TEXT}
            rows={6}
            aria-describedby="text-hint"
            className="mt-1 w-full rounded border border-slate-400 px-2 py-1 text-sm"
            placeholder="Example: Water is rising near the bus stand. About 20 people are on the roof. One elderly man cannot walk."
          />
        </div>

        <div>
          <label htmlFor="image" className="block text-sm font-semibold">
            Photo (optional)
          </label>
          <p id="image-hint" className="text-xs text-slate-500">
            PNG, JPEG or WebP, up to {Math.floor(MAX_IMAGE_BYTES / (1024 * 1024))} MB.
            SVG and HTML files are rejected.
          </p>
          <input
            id="image"
            name="image"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-describedby="image-hint"
            className="mt-1 block text-sm"
          />
        </div>

        <div>
          <label htmlFor="audio" className="block text-sm font-semibold">
            Voice note (optional)
          </label>
          <p id="audio-hint" className="text-xs text-slate-500">
            WAV, MP3, OGG, WebM or M4A, up to{" "}
            {Math.floor(MAX_AUDIO_BYTES / (1024 * 1024))} MB. Keep it under about
            one minute.
          </p>
          <input
            id="audio"
            name="audio"
            type="file"
            accept="audio/wav,audio/mpeg,audio/ogg,audio/webm,audio/mp4,audio/m4a"
            aria-describedby="audio-hint"
            className="mt-1 block text-sm"
          />
        </div>

        <LocationPicker />

        <button
          type="submit"
          className="rounded bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-700"
        >
          Extract and review
        </button>
        <p className="text-xs text-slate-500">
          Submission does not contact anyone. Actions are drafted for review and
          need a human approval.
        </p>
      </form>
    </section>
  );
}
