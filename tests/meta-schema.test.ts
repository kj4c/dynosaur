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

  it("falls back when JSON is invalid", () => {
    const result = parseGarmentMetaJson("{not json");

    expect(result.ok).toBe(false);
    expect(result.meta).toEqual(DEFAULT_GARMENT_META);
    expect(result.issues).toEqual(["meta.json: invalid JSON"]);
  });
});
