import fs from "node:fs/promises";
import path from "node:path";

import { pathExists, writeFileAtomic } from "./fs";
import { withVaultLock } from "./lock";
import { garmentDir, isSafeGarmentSlug } from "./paths";
import { ensureVaultInitialized } from "./reader";
import {
  colorwayPresetSchema,
  colorwaysSchema,
  createDefaultGarmentMeta,
  parseGarmentMetaJson,
  type ColorwayPreset,
  type GarmentMeta,
} from "./schema";

export type UpdateColorwayPresetsResult =
  | { ok: true; colorways: ColorwayPreset[] }
  | { ok: false; error: string };

async function readMeta(
  garmentPath: string,
): Promise<{ meta: GarmentMeta; ok: boolean; issues: string[] }> {
  const metaPath = path.join(garmentPath, "meta.json");
  if (!(await pathExists(metaPath))) {
    return { meta: createDefaultGarmentMeta(), ok: true, issues: [] };
  }

  const parsed = parseGarmentMetaJson(await fs.readFile(metaPath, "utf8"));
  return { meta: parsed.meta, ok: parsed.ok, issues: parsed.issues };
}

function parseIncomingPresets(
  input: unknown,
): { ok: true; colorways: ColorwayPreset[] } | { ok: false; error: string } {
  if (!Array.isArray(input)) {
    return { ok: false, error: "Colorway presets are invalid." };
  }
  if (input.length > 24) {
    return { ok: false, error: "You can save up to 24 colorway presets." };
  }

  const parsed = colorwaysSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Colorway presets are invalid." };
  }

  for (const preset of parsed.data) {
    const checked = colorwayPresetSchema.safeParse(preset);
    if (!checked.success) {
      return { ok: false, error: "Colorway presets are invalid." };
    }
  }

  return { ok: true, colorways: parsed.data };
}

/** Persist saved colorway presets/favorites in meta.json. Never touches raw/. */
export async function updateColorwayPresets(options: {
  slug: string;
  colorways: unknown;
  vaultRootOverride?: string;
}): Promise<UpdateColorwayPresetsResult> {
  if (!isSafeGarmentSlug(options.slug)) {
    return { ok: false, error: "Unknown garment." };
  }

  const incoming = parseIncomingPresets(options.colorways);
  if (!incoming.ok) {
    return incoming;
  }

  const { vaultRoot } = await ensureVaultInitialized(options.vaultRootOverride);
  return withVaultLock(`${vaultRoot}::${options.slug}`, async () => {
    const garmentPath = garmentDir(vaultRoot, options.slug);
    if (!(await pathExists(garmentPath))) {
      return { ok: false, error: "Unknown garment." };
    }

    const { meta, ok, issues } = await readMeta(garmentPath);
    if (!ok) {
      return { ok: false, error: `meta.json is invalid: ${issues.join("; ")}` };
    }

    await writeFileAtomic(
      path.join(garmentPath, "meta.json"),
      `${JSON.stringify({ ...meta, colorways: incoming.colorways }, null, 2)}\n`,
    );

    return { ok: true, colorways: incoming.colorways };
  });
}
