import { describe, expect, it } from "vitest";

import {
  DEFAULT_GARMENT_META,
  parseGarmentMeta,
  parseGarmentMetaJson,
} from "@/lib/vault";

describe("meta.json validation", () => {
  it("accepts a complete valid document", () => {
    const result = parseGarmentMeta({
      name: "Boxy Charcoal Hoodie",
      status: "draft",
      tags: ["450gsm cotton fleece", "puff print"],
      notes: "widened chest print 15%",
      fabric: "450gsm Cotton Fleece",
      print: "Puff Print",
      colorways: ["charcoal", "cream"],
      chatHistory: [],
    });

    expect(result.ok).toBe(true);
    expect(result.meta.status).toBe("draft");
    expect(result.meta.tags).toEqual(["450gsm cotton fleece", "puff print"]);
    expect(result.issues).toEqual([]);
  });

  it("fills safe defaults for an empty object", () => {
    const result = parseGarmentMeta({});

    expect(result.ok).toBe(true);
    expect(result.meta).toEqual(DEFAULT_GARMENT_META);
  });

  it("rejects unknown keys and falls back to defaults", () => {
    const result = parseGarmentMeta({
      status: "final",
      extra: true,
    });

    expect(result.ok).toBe(false);
    expect(result.meta).toEqual(DEFAULT_GARMENT_META);
    expect(result.issues.join(" ")).toMatch(/unrecognized|unknown|extra/i);
  });

  it("rejects an invalid status and falls back to defaults", () => {
    const result = parseGarmentMeta({ status: "shipped", tags: ["hoodie"] });

    expect(result.ok).toBe(false);
    expect(result.meta.status).toBe("idea");
    expect(result.meta.tags).toEqual([]);
  });

  it("defaults missing version notes so older meta.json files still parse", () => {
    const result = parseGarmentMeta({
      currentExport: {
        filename: "spidey3.png",
        sha256: "01a8607d794c0401366cf9d8ceefad07f3eb0174409bd014f01b00a11c5c5494",
        ingestedAt: "2026-12-29T23:04:35.451Z",
      },
      versions: [
        {
          filename: "old.png",
          sourceFilename: "old.png",
          sha256: "3f9af0a82cbd73927c38748c63041e216239cd1043a0d26e44ac8518ddffcb4d",
          archivedAt: "2026-12-29T23:01:14.583Z",
        },
      ],
    });

    expect(result.ok).toBe(true);
    expect(result.meta.currentExport?.note).toBe("");
    expect(result.meta.versions[0]?.note).toBe("");
  });

  it("falls back when JSON is invalid", () => {
    const result = parseGarmentMetaJson("{not json");

    expect(result.ok).toBe(false);
    expect(result.meta).toEqual(DEFAULT_GARMENT_META);
    expect(result.issues).toEqual(["meta.json: invalid JSON"]);
  });
});
