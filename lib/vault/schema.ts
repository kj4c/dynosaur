import { z } from "zod";

export const GARMENT_STATUSES = ["idea", "draft", "final"] as const;

export const garmentStatusSchema = z.enum(GARMENT_STATUSES);

export type GarmentStatus = z.infer<typeof garmentStatusSchema>;

const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/);
const isoDateTimeSchema = z.iso.datetime();

export const currentExportSchema = z.strictObject({
  filename: z.string().trim().min(1).max(255),
  sha256: sha256Schema,
  ingestedAt: isoDateTimeSchema,
  note: z.string().max(500).default(""),
});

export type CurrentExport = z.infer<typeof currentExportSchema>;

export const historyVersionSchema = z.strictObject({
  filename: z.string().trim().min(1).max(255),
  sourceFilename: z.string().trim().min(1).max(255),
  sha256: sha256Schema,
  archivedAt: isoDateTimeSchema,
  note: z.string().max(500).default(""),
});

export type HistoryVersion = z.infer<typeof historyVersionSchema>;

export const inspoItemSchema = z.strictObject({
  filename: z.string().trim().min(1).max(255),
  note: z.string().max(500).default(""),
  selectedForAi: z.boolean().default(false),
});

export type InspoItem = z.infer<typeof inspoItemSchema>;

/**
 * Strict meta.json schema. Unknown keys fail validation.
 * Missing optional fields receive safe defaults so the dashboard can still render.
 */
export const garmentMetaSchema = z.strictObject({
  name: z.string().trim().min(1).max(120).optional(),
  status: garmentStatusSchema.default("idea"),
  tags: z.array(z.string().trim().min(1).max(64)).default([]),
  notes: z.string().max(4000).default(""),
  fabric: z.string().trim().max(120).nullable().default(null),
  print: z.string().trim().max(120).nullable().default(null),
  colorways: z.array(z.string().trim().min(1).max(64)).default([]),
  chatHistory: z.array(z.unknown()).default([]),
  currentExport: currentExportSchema.nullable().default(null),
  versions: z.array(historyVersionSchema).default([]),
  inspo: z.array(inspoItemSchema).default([]),
});

export type GarmentMeta = z.infer<typeof garmentMetaSchema>;

export const DEFAULT_GARMENT_META: GarmentMeta = {
  status: "idea",
  tags: [],
  notes: "",
  fabric: null,
  print: null,
  colorways: [],
  chatHistory: [],
  currentExport: null,
  versions: [],
  inspo: [],
};

export type GarmentMetaParseResult = {
  ok: boolean;
  meta: GarmentMeta;
  issues: string[];
};

function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join(".") : "meta";
    return `${path}: ${issue.message}`;
  });
}

/** Parse unknown JSON. Invalid documents fall back to safe defaults. */
export function parseGarmentMeta(input: unknown): GarmentMetaParseResult {
  const result = garmentMetaSchema.safeParse(input);
  if (result.success) {
    return { ok: true, meta: result.data, issues: [] };
  }

  return {
    ok: false,
    meta: { ...DEFAULT_GARMENT_META },
    issues: formatIssues(result.error),
  };
}

export function parseGarmentMetaJson(raw: string): GarmentMetaParseResult {
  try {
    return parseGarmentMeta(JSON.parse(raw) as unknown);
  } catch {
    return {
      ok: false,
      meta: { ...DEFAULT_GARMENT_META },
      issues: ["meta.json: invalid JSON"],
    };
  }
}

export function createDefaultGarmentMeta(
  overrides: Partial<GarmentMeta> = {},
): GarmentMeta {
  return garmentMetaSchema.parse({
    ...DEFAULT_GARMENT_META,
    ...overrides,
  });
}
