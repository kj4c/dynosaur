import fs from "node:fs/promises";
import path from "node:path";

import { watchGarmentExports } from "./watcher";
import { pathExists } from "./fs";
import {
  GARMENT_SUBDIRS,
  garmentDir,
  isSafeGarmentSlug,
  slugifyGarmentName,
} from "./paths";
import { ensureVaultInitialized } from "./reader";
import { createDefaultGarmentMeta } from "./schema";

export type CreateGarmentErrorCode =
  | "invalid-name"
  | "invalid-slug"
  | "duplicate";

export type CreateGarmentResult =
  | { ok: true; slug: string; name: string; garmentPath: string }
  | { ok: false; code: CreateGarmentErrorCode; error: string };

/**
 * Create `~/Dynosaur/garments/<slug>/` with the standard subfolders and a
 * default meta.json. Existing folders and files are never overwritten.
 */
export async function createGarment(
  name: string,
  vaultRootOverride?: string,
): Promise<CreateGarmentResult> {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      code: "invalid-name",
      error: "Enter a garment name.",
    };
  }
  if (trimmed.length > 120) {
    return {
      ok: false,
      code: "invalid-name",
      error: "Garment names must be 120 characters or fewer.",
    };
  }

  const slug = slugifyGarmentName(trimmed);
  if (!slug || !isSafeGarmentSlug(slug)) {
    return {
      ok: false,
      code: "invalid-slug",
      error: "Use letters or numbers so the folder can have a safe name.",
    };
  }

  const { vaultRoot } = await ensureVaultInitialized(vaultRootOverride);
  const garmentPath = garmentDir(vaultRoot, slug);

  if (await pathExists(garmentPath)) {
    return {
      ok: false,
      code: "duplicate",
      error: `A garment folder named ${slug} already exists.`,
    };
  }

  try {
    await fs.mkdir(garmentPath);
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? String(error.code)
        : "";
    if (code === "EEXIST") {
      return {
        ok: false,
        code: "duplicate",
        error: `A garment folder named ${slug} already exists.`,
      };
    }
    throw error;
  }

  for (const subdir of GARMENT_SUBDIRS) {
    await fs.mkdir(path.join(garmentPath, subdir), { recursive: true });
  }

  const metaPath = path.join(garmentPath, "meta.json");
  if (!(await pathExists(metaPath))) {
    const meta = createDefaultGarmentMeta({
      name: trimmed,
      status: "idea",
    });
    await fs.writeFile(metaPath, `${JSON.stringify(meta, null, 2)}\n`, {
      encoding: "utf8",
      flag: "wx",
    });
  }

  await watchGarmentExports(slug, vaultRoot);
  return { ok: true, slug, name: trimmed, garmentPath };
}
