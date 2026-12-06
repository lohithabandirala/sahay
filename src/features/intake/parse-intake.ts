import {
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
  MAX_TEXT,
  type ExtractionInput,
  type MediaInput,
} from "@/domain/extraction";
import { intakeSchema } from "@/domain/schema";

export type ParsedIntake = Omit<ExtractionInput, "requestId">;
export const MAX_INTAKE_BODY_BYTES = MAX_IMAGE_BYTES + MAX_AUDIO_BYTES + 512 * 1024;

export class IntakeError extends Error {
  constructor(
    readonly status: 400 | 411 | 413 | 415,
    message: string,
  ) {
    super(message);
    this.name = "IntakeError";
  }
}

export function intakeRequestError(contentLength: string | null): IntakeError | null {
  if (contentLength === null) {
    return new IntakeError(411, "A content length is required for file uploads.");
  }
  if (!/^\d+$/.test(contentLength)) {
    return new IntakeError(400, "The request size is invalid.");
  }
  const bytes = Number(contentLength);
  if (!Number.isSafeInteger(bytes)) {
    return new IntakeError(400, "The request size is invalid.");
  }
  if (bytes > MAX_INTAKE_BODY_BYTES) {
    return new IntakeError(413, "The complete upload is larger than the 28 MB limit.");
  }
  return null;
}

interface BlobLike {
  size: number;
  arrayBuffer: () => Promise<ArrayBuffer>;
}

function isBlobLike(value: unknown): value is BlobLike {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { size?: unknown }).size === "number" &&
    typeof (value as { arrayBuffer?: unknown }).arrayBuffer === "function"
  );
}

function matches(
  bytes: Uint8Array,
  signature: readonly number[],
  offset = 0,
): boolean {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((value, index) => bytes[offset + index] === value);
}

function ascii(text: string): number[] {
  return Array.from(new TextEncoder().encode(text));
}

const PNG = [0x89, 0x50, 0x4e, 0x47];
const JPEG = [0xff, 0xd8, 0xff];
const RIFF = ascii("RIFF");
const WEBP = ascii("WEBP");
const WAVE = ascii("WAVE");
const OGG = ascii("OggS");
const WEBM = [0x1a, 0x45, 0xdf, 0xa3];
const FTYP = ascii("ftyp");
const ID3 = ascii("ID3");

export function sniffImageMime(bytes: Uint8Array): string | null {
  if (matches(bytes, PNG)) return "image/png";
  if (matches(bytes, JPEG)) return "image/jpeg";
  if (matches(bytes, RIFF) && matches(bytes, WEBP, 8)) return "image/webp";
  return null;
}

export function sniffAudioMime(bytes: Uint8Array): string | null {
  if (matches(bytes, RIFF) && matches(bytes, WAVE, 8)) return "audio/wav";
  if (matches(bytes, ID3)) return "audio/mpeg";
  if (bytes[0] === 0xff && (bytes[1] === 0xfb || bytes[1] === 0xf3 || bytes[1] === 0xf2)) {
    return "audio/mpeg";
  }
  if (matches(bytes, OGG)) return "audio/ogg";
  if (matches(bytes, WEBM)) return "audio/webm";
  if (matches(bytes, FTYP, 4)) return "audio/m4a";
  return null;
}

async function readMedia(
  value: unknown,
  field: string,
  maxBytes: number,
  sniff: (bytes: Uint8Array) => string | null,
  rejectedMessage: string,
): Promise<MediaInput | undefined> {
  if (value === null || value === undefined) return undefined;
  if (!isBlobLike(value)) throw new IntakeError(400, `${field} must be a file.`);
  if (value.size === 0) return undefined;
  if (value.size > maxBytes) {
    throw new IntakeError(
      413,
      `${field} is larger than the ${Math.floor(maxBytes / (1024 * 1024))} MB limit.`,
    );
  }
  const bytes = new Uint8Array(await value.arrayBuffer());
  const mimeType = sniff(bytes);
  if (!mimeType) throw new IntakeError(415, rejectedMessage);
  return { bytes, mimeType };
}

export async function parseIntake(form: FormData): Promise<ParsedIntake> {
  const raw = {
    text: form.get("text"),
    placeName: form.get("placeName") ?? undefined,
    latitude: form.get("latitude") ?? undefined,
    longitude: form.get("longitude") ?? undefined,
  };

  const text = typeof raw.text === "string" ? raw.text : "";
  if (text.trim().length === 0) {
    throw new IntakeError(400, "Describe the incident in a few sentences.");
  }
  if (text.length > MAX_TEXT) {
    throw new IntakeError(400, `Report text is limited to ${MAX_TEXT} characters.`);
  }

  const placeName =
    typeof raw.placeName === "string" && raw.placeName.trim().length > 0
      ? raw.placeName.trim()
      : undefined;

  const latitude = parseOptionalNumber(raw.latitude);
  const longitude = parseOptionalNumber(raw.longitude);
  const hasOneCoordinate = latitude !== undefined || longitude !== undefined;
  if (hasOneCoordinate && (latitude === undefined || longitude === undefined)) {
    throw new IntakeError(400, "Both latitude and longitude are required together.");
  }

  const fields = intakeSchema.safeParse({
    text,
    placeName,
    latitude,
    longitude,
  });
  if (!fields.success) {
    throw new IntakeError(
      400,
      fields.error.issues[0]?.message ?? "The report could not be validated.",
    );
  }

  const image = await readMedia(
    form.get("image"),
    "Photo",
    MAX_IMAGE_BYTES,
    sniffImageMime,
    "Photo must be PNG, JPEG or WebP. SVG, HTML and archives are rejected.",
  );
  const audio = await readMedia(
    form.get("audio"),
    "Voice note",
    MAX_AUDIO_BYTES,
    sniffAudioMime,
    "Voice note must be WAV, MP3, OGG, WebM or M4A.",
  );

  return {
    text: fields.data.text,
    image,
    audio,
    location:
      fields.data.latitude !== undefined ||
      fields.data.longitude !== undefined ||
      fields.data.placeName !== undefined
        ? {
            latitude: fields.data.latitude,
            longitude: fields.data.longitude,
            placeName: fields.data.placeName,
          }
        : undefined,
  };
}

function parseOptionalNumber(value: FormDataEntryValue | undefined): number | undefined {
  if (typeof value !== "string" || value.trim().length === 0) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}
