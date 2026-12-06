import { describe, expect, it } from "vitest";
import { buildIncident, ExtractionRejected, sourcesFromInput } from "@/domain/build";
import { floodExtraction } from "../fixtures/build";

describe("incident construction", () => {
  it("records each supplied modality without retaining raw media bytes", () => {
    const sources = sourcesFromInput({
      requestId: "request-1",
      text: "Report text long enough to be valid.",
      image: { bytes: new Uint8Array([1, 2, 3]), mimeType: "image/png" },
      audio: { bytes: new Uint8Array([4, 5, 6]), mimeType: "audio/wav" },
      location: { latitude: 19.076, longitude: 72.8777, placeName: "Mumbai" },
    });

    expect(sources.map((source) => source.modality)).toEqual([
      "TEXT",
      "IMAGE",
      "AUDIO",
      "LOCATION",
    ]);
    expect(sources.find((source) => source.id === "device-location")?.text).toContain(
      "Mumbai",
    );
    expect(sources.every((source) => !("bytes" in source))).toBe(true);
  });

  it("preserves a place-only location source without inventing coordinates", () => {
    const sources = sourcesFromInput({
      requestId: "request-2",
      text: "Report text long enough to be valid.",
      location: { placeName: "Ward 4, near the river" },
    });
    expect(sources.find((source) => source.id === "device-location")?.text).toBe(
      "Ward 4, near the river",
    );
  });

  it("rejects an extraction that cites a source that was never received", () => {
    expect(() =>
      buildIncident({
        id: "incident-1",
        createdAt: "2026-12-06T10:00:00.000Z",
        input: { requestId: "request-1", text: "Report text long enough to be valid." },
        result: {
          extraction: floodExtraction({
            facts: [
              {
                field: "location",
                value: "unknown location",
                sourceId: "unreceived-source",
                evidenceExcerpt: "Report text",
                uncertainty: "HIGH",
              },
            ],
          }),
          model: "test-model",
          simulated: true,
          latencyMs: 0,
          retried: false,
        },
      }),
    ).toThrow(ExtractionRejected);
  });
});
