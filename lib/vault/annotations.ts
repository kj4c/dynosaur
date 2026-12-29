import fs from "node:fs/promises";
import path from "node:path";

import { isInspoStroke, type InspoStroke } from "./annotation-types";
import { pathExists, writeFileAtomic } from "./fs";
import { isSafeImageFilename } from "./images";
import { withVaultLock } from "./lock";
import { garmentDir, garmentSubdir, isSafeGarmentSlug } from "./paths";
import { ensureVaultInitialized } from "./reader";

const MAX_STROKES = 200;

function annotationsDir(vaultRoot: string, slug: string): string {
  return path.join(garmentSubdir(vaultRoot, slug, "inspo"), ".annotations");
}

function annotationPath(
  vaultRoot: string,
  slug: string,
  filename: string,
): string {
  return path.join(annotationsDir(vaultRoot, slug), `${filename}.json`);
}

export async function readInspoAnnotations(options: {
  vaultRoot: string;
  slug: string;
  filename: string;
}): Promise<InspoStroke[]> {
  if (!isSafeImageFilename(options.filename)) {
    return [];
  }

  const filePath = annotationPath(options.vaultRoot, options.slug, options.filename);
  if (!(await pathExists(filePath))) {
    return [];
  }

  try {
    const parsed = JSON.parse(await fs.readFile(filePath, "utf8")) as unknown;
    if (!parsed || typeof parsed !== "object" || !("strokes" in parsed)) {
      return [];
    }
    const strokes = (parsed as { strokes: unknown }).strokes;
    if (!Array.isArray(strokes)) {
      return [];
    }
    return strokes.filter(isInspoStroke).slice(0, MAX_STROKES);
  } catch {
    return [];
  }
}

export type SaveInspoAnnotationsResult =
  | { ok: true; strokes: InspoStroke[] }
  | { ok: false; error: string };

export async function saveInspoAnnotations(options: {
  slug: string;
  filename: string;
  strokes: unknown;
  vaultRootOverride?: string;
}): Promise<SaveInspoAnnotationsResult> {
  if (!isSafeGarmentSlug(options.slug) || !isSafeImageFilename(options.filename)) {
    return { ok: false, error: "Unknown inspo image." };
  }
  if (!Array.isArray(options.strokes) || options.strokes.length > MAX_STROKES) {
    return { ok: false, error: "Too many annotation strokes." };
  }
  if (!options.strokes.every(isInspoStroke)) {
    return { ok: false, error: "Annotation strokes are invalid." };
  }

  const { vaultRoot } = await ensureVaultInitialized(options.vaultRootOverride);
  return withVaultLock(`${vaultRoot}::${options.slug}`, async () => {
    const garmentPath = garmentDir(vaultRoot, options.slug);
    const imagePath = path.join(
      garmentSubdir(vaultRoot, options.slug, "inspo"),
      options.filename,
    );
    if (!(await pathExists(garmentPath)) || !(await pathExists(imagePath))) {
      return { ok: false, error: "Inspo image not found." };
    }

    const dir = annotationsDir(vaultRoot, options.slug);
    await fs.mkdir(dir, { recursive: true });
    await writeFileAtomic(
      annotationPath(vaultRoot, options.slug, options.filename),
      `${JSON.stringify({ strokes: options.strokes }, null, 2)}\n`,
    );
    return { ok: true, strokes: options.strokes as InspoStroke[] };
  });
}
