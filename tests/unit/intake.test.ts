import { describe, expect, it } from "vitest";
import { MAX_IMAGE_BYTES } from "@/domain/extraction";
import {
  IntakeError,
  intakeRequestError,
  MAX_INTAKE_BODY_BYTES,
  parseIntake,
  sniffAudioMime,
  sniffImageMime,
} from "@/features/intake/parse-intake";

const TEXT = "Water is rising near the bus stand and people are on the roof.";

function formWith(entries: Record<string, string | File>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(entries)) form.set(key, value);
  return form;
}

function fileWithBytes(bytes: number[], name: string, type: string): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46];
const RIFF = [0x52, 0x49, 0x46, 0x46];
const WEBP = [...RIFF, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50];
const WAV = [...RIFF, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45];
const OGG = [0x4f, 0x67, 0x67, 0x53, 0, 0, 0, 0];
const WEBM = [0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0];
const M4A = [0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20];

describe("multipart request size gate", () => {
  it("requires a valid content length and rejects oversized bodies", () => {
    expect(intakeRequestError(null)?.status).toBe(411);
    expect(intakeRequestError("unknown")?.status).toBe(400);
    expect(intakeRequestError(String(Number.MAX_SAFE_INTEGER + 1))?.status).toBe(400);
    expect(intakeRequestError(String(MAX_INTAKE_BODY_BYTES))).toBeNull();
    expect(intakeRequestError(String(MAX_INTAKE_BODY_BYTES + 1))?.status).toBe(413);
  });
});

describe("media sniffing by magic bytes", () => {
  it("recognises supported images", () => {
    expect(sniffImageMime(new Uint8Array(PNG))).toBe("image/png");
    expect(sniffImageMime(new Uint8Array(JPEG))).toBe("image/jpeg");
    expect(sniffImageMime(new Uint8Array(WEBP))).toBe("image/webp");
  });

  it("rejects SVG, HTML and unknown bytes", () => {
    expect(sniffImageMime(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffImageMime(new TextEncoder().encode("<html><body>x"))).toBeNull();
    expect(sniffImageMime(new Uint8Array([0, 1, 2, 3]))).toBeNull();
  });

  it("recognises supported audio", () => {
    expect(sniffAudioMime(new Uint8Array(WAV))).toBe("audio/wav");
    expect(sniffAudioMime(new TextEncoder().encode("ID3voice"))).toBe("audio/mpeg");
    expect(sniffAudioMime(new Uint8Array(OGG))).toBe("audio/ogg");
    expect(sniffAudioMime(new Uint8Array(WEBM))).toBe("audio/webm");
    expect(sniffAudioMime(new Uint8Array(M4A))).toBe("audio/m4a");
    expect(sniffAudioMime(new Uint8Array([0xff, 0xfb, 0, 0]))).toBe("audio/mpeg");
    expect(sniffAudioMime(new TextEncoder().encode("plain text"))).toBeNull();
  });

  it("does not trust the declared file type", () => {
    const disguised = fileWithBytes(
      Array.from(new TextEncoder().encode("<svg></svg>")),
      "photo.png",
      "image/png",
    );
    return expect(parseIntake(formWith({ text: TEXT, image: disguised }))).rejects.toThrow(
      IntakeError,
    );
  });
});

describe("intake validation", () => {
  it("accepts text alone", async () => {
    const parsed = await parseIntake(formWith({ text: `  ${TEXT}  ` }));
    expect(parsed.text).toBe(TEXT);
    expect(parsed.image).toBeUndefined();
    expect(parsed.audio).toBeUndefined();
    expect(parsed.location).toBeUndefined();
  });

  it("rejects empty, short and oversized text", async () => {
    await expect(parseIntake(formWith({ text: "" }))).rejects.toThrow(IntakeError);
    await expect(parseIntake(formWith({ text: "short" }))).rejects.toThrow(IntakeError);
    await expect(
      parseIntake(formWith({ text: "a".repeat(4_001) })),
    ).rejects.toThrow(IntakeError);
  });

  it("accepts a matching latitude and longitude pair", async () => {
    const parsed = await parseIntake(
      formWith({ text: TEXT, latitude: "12.9716", longitude: "77.5946", placeName: "Ward 4" }),
    );
    expect(parsed.location).toEqual({
      latitude: 12.9716,
      longitude: 77.5946,
      placeName: "Ward 4",
    });
  });

  it("keeps a manual place name when device coordinates are unavailable", async () => {
    const parsed = await parseIntake(
      formWith({ text: TEXT, placeName: "Ward 4, near the river" }),
    );
    expect(parsed.location).toEqual({ placeName: "Ward 4, near the river" });
  });

  it("rejects a half-supplied coordinate or an out-of-range value", async () => {
    await expect(
      parseIntake(formWith({ text: TEXT, latitude: "12.9" })),
    ).rejects.toThrow(/both latitude and longitude/i);
    await expect(
      parseIntake(formWith({ text: TEXT, latitude: "120", longitude: "77" })),
    ).rejects.toThrow(IntakeError);
    await expect(
      parseIntake(formWith({ text: TEXT, latitude: "abc", longitude: "77" })),
    ).rejects.toThrow(IntakeError);
  });

  it("accepts a real PNG and reports its sniffed type", async () => {
    const parsed = await parseIntake(
      formWith({ text: TEXT, image: fileWithBytes(PNG, "photo.png", "image/png") }),
    );
    expect(parsed.image?.mimeType).toBe("image/png");
    expect(parsed.image?.bytes.length).toBe(PNG.length);
  });

  it("ignores an empty file input", async () => {
    const parsed = await parseIntake(
      formWith({ text: TEXT, image: new File([], "empty.png", { type: "image/png" }) }),
    );
    expect(parsed.image).toBeUndefined();
  });

  it("rejects oversized media before reading it", async () => {
    const huge = new File(
      [new Uint8Array(MAX_IMAGE_BYTES + 1)],
      "huge.png",
      { type: "image/png" },
    );
    await expect(parseIntake(formWith({ text: TEXT, image: huge }))).rejects.toThrow(
      /larger than/,
    );
  });

  it("rejects a non-file value in a file field", async () => {
    await expect(
      parseIntake(formWith({ text: TEXT, image: "not-a-file" })),
    ).rejects.toThrow(/must be a file/);
  });

  it("accepts a WAV voice note", async () => {
    const parsed = await parseIntake(
      formWith({ text: TEXT, audio: fileWithBytes(WAV, "note.wav", "audio/wav") }),
    );
    expect(parsed.audio?.mimeType).toBe("audio/wav");
  });
});
