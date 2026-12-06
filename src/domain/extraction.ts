import type { Extraction } from "./schema";

export const MAX_TEXT = 4_000;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 20 * 1024 * 1024;

export const SOURCE_IDS = {
  text: "report-text",
  image: "image-1",
  audio: "audio-1",
  location: "device-location",
} as const;

export interface MediaInput {
  bytes: Uint8Array;
  mimeType: string;
}

export interface LocationInput {
  latitude?: number;
  longitude?: number;
  placeName?: string;
}

export interface ExtractionInput {
  requestId: string;
  text: string;
  image?: MediaInput;
  audio?: MediaInput;
  location?: LocationInput;
}

export interface ExtractionResult {
  extraction: Extraction;
  model: string;
  simulated: boolean;
  latencyMs: number;
  inputTokens?: number;
  outputTokens?: number;
  retried: boolean;
}

export interface IncidentExtractor {
  readonly model: string;
  readonly simulated: boolean;
  extract(input: ExtractionInput): Promise<ExtractionResult>;
}

export type ExtractionErrorCode =
  | "BLOCKED_BY_SAFETY"
  | "TIMEOUT"
  | "INVALID_OUTPUT"
  | "UNAVAILABLE"
  | "CONFIG";

export class ExtractionError extends Error {
  readonly code: ExtractionErrorCode;

  constructor(code: ExtractionErrorCode, message: string) {
    super(message);
    this.name = "ExtractionError";
    this.code = code;
  }
}
