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

export const TEE_COLORS = [
  "white",
  "black",
  "charcoal",
  "cream",
  "navy",
  "stone",
  "apricot",
  "red",
] as const;

export const BLANK_STYLES = [
  "boxy_fit",
  "cotton_tee_normal",
  "snow_washed_oversized_cotton_tee",
] as const;

export const blankStyleSchema = z.enum(BLANK_STYLES);
export type BlankStyle = z.infer<typeof blankStyleSchema>;

export const COLORWAY_PLACEMENTS = ["chest", "center", "back"] as const;

export const INK_TINTS = [
  "original",
  "white",
  "black",
  "cream",
  "navy",
  "red",
  "gold",
] as const;

export const teeColorSchema = z.enum(TEE_COLORS);
export const colorwayPlacementSchema = z.enum(COLORWAY_PLACEMENTS);
export const inkTintSchema = z.enum(INK_TINTS);

export type TeeColor = z.infer<typeof teeColorSchema>;
export type ColorwayPlacement = z.infer<typeof colorwayPlacementSchema>;
export type InkTint = z.infer<typeof inkTintSchema>;

const colorwayPresetIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const COLORWAY_OFFSET_X_MIN = -18;
export const COLORWAY_OFFSET_X_MAX = 18;
export const COLORWAY_OFFSET_Y_MIN = -16;
export const COLORWAY_OFFSET_Y_MAX = 22;
export const COLORWAY_SCALE_MIN = 50;
export const COLORWAY_SCALE_MAX = 180;

export const colorwayPresetSchema = z.strictObject({
  id: colorwayPresetIdSchema,
  tee: teeColorSchema,
  placement: colorwayPlacementSchema.default("center"),
  tint: inkTintSchema.default("original"),
  favorite: z.boolean().default(true),
  style: blankStyleSchema.default("boxy_fit"),
  name: z.string().trim().min(1).max(64).optional(),
  offsetX: z.number().min(COLORWAY_OFFSET_X_MIN).max(COLORWAY_OFFSET_X_MAX).default(0),
  offsetY: z.number().min(COLORWAY_OFFSET_Y_MIN).max(COLORWAY_OFFSET_Y_MAX).default(0),
  scale: z.number().min(COLORWAY_SCALE_MIN).max(COLORWAY_SCALE_MAX).default(100),
});

export type ColorwayPreset = z.infer<typeof colorwayPresetSchema>;

const legacyColorwayLabelSchema = z.string().trim().min(1).max(64);

export function colorwayPresetId(
  tee: TeeColor,
  placement: ColorwayPlacement,
  tint: InkTint,
  style: BlankStyle = "boxy_fit",
): string {
  return `${style.replaceAll("_", "-")}-${tee}-${placement}-${tint}`;
}

function slugifyColorwayLabel(label: string): string {
  const slug = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug.length > 0 ? slug : "preset";
}

/** Convert older `colorways: ["charcoal"]` entries into saved presets. */
export function legacyColorwayToPreset(label: string): ColorwayPreset {
  const trimmed = label.trim();
  const teeGuess = trimmed.toLowerCase();
  const tee = (TEE_COLORS as readonly string[]).includes(teeGuess)
    ? (teeGuess as TeeColor)
    : "white";

  return {
    id: `legacy-${slugifyColorwayLabel(trimmed)}`,
    tee,
    placement: "center",
    tint: "original",
    favorite: true,
    style: "boxy_fit",
    name: trimmed,
    offsetX: 0,
    offsetY: 0,
    scale: 100,
  };
}

function normalizeColorwayList(
  items: Array<string | ColorwayPreset>,
): ColorwayPreset[] {
  const seen = new Set<string>();
  const presets: ColorwayPreset[] = [];

  for (const item of items) {
    const preset =
      typeof item === "string" ? legacyColorwayToPreset(item) : item;
    if (seen.has(preset.id)) {
      continue;
    }
    seen.add(preset.id);
    presets.push(preset);
  }

  return presets;
}

export const colorwaysSchema = z
  .array(z.union([legacyColorwayLabelSchema, colorwayPresetSchema]))
  .default([])
  .transform(normalizeColorwayList);

export const MAX_COLORWAY_PRESETS = 24;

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
  colorways: colorwaysSchema,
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
