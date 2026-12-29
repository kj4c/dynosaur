import fs from "node:fs/promises";
import path from "node:path";

import { pathExists } from "./fs";
import {
  garmentSubdir,
  isSafeGarmentSlug,
  resolveVaultRoot,
  type GarmentSubdir,
} from "./paths";

export const IMAGE_FOLDERS = ["inspo", "exports", "history"] as const;

export type ImageFolder = (typeof IMAGE_FOLDERS)[number];

const IMAGE_EXTENSIONS: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

const SAFE_FILENAME_PATTERN =
  /^[A-Za-z0-9][A-Za-z0-9._ -]*\.(png|jpe?g|webp|gif)$/i;

export function isImageFolder(folder: string): folder is ImageFolder {
  return (IMAGE_FOLDERS as readonly string[]).includes(folder);
}

/** Reject path traversal, nested paths, hidden files, and non-image names. */
export function isSafeImageFilename(filename: string): boolean {
  if (!filename || filename !== path.basename(filename)) {
    return false;
  }
  if (filename.includes("..") || filename.includes("/") || filename.includes("\\")) {
    return false;
  }
  return SAFE_FILENAME_PATTERN.test(filename);
}

export function contentTypeForFilename(filename: string): string | null {
  const ext = path.extname(filename).toLowerCase();
  return IMAGE_EXTENSIONS[ext] ?? null;
}

function isInsideDir(parentDir: string, targetPath: string): boolean {
  const relative = path.relative(parentDir, targetPath);
  return (
    relative !== "" &&
    !relative.startsWith("..") &&
    !path.isAbsolute(relative)
  );
}

export type ResolvedGarmentImage = {
  vaultRoot: string;
  slug: string;
  folder: ImageFolder;
  filename: string;
  filePath: string;
  contentType: string;
};

export async function resolveGarmentImage(options: {
  slug: string;
  folder: string;
  filename: string;
  vaultRootOverride?: string;
}): Promise<ResolvedGarmentImage | null> {
  const { slug, folder, filename } = options;
  if (!isSafeGarmentSlug(slug) || !isImageFolder(folder)) {
    return null;
  }
  if (!isSafeImageFilename(filename)) {
    return null;
  }

  const contentType = contentTypeForFilename(filename);
  if (!contentType) {
    return null;
  }

  const vaultRoot = resolveVaultRoot(options.vaultRootOverride);
  const folderPath = garmentSubdir(vaultRoot, slug, folder as GarmentSubdir);
  const filePath = path.resolve(folderPath, filename);

  if (!isInsideDir(path.resolve(folderPath), filePath)) {
    return null;
  }
  if (!(await pathExists(filePath))) {
    return null;
  }

  const stat = await fs.stat(filePath);
  if (!stat.isFile()) {
    return null;
  }

  return { vaultRoot, slug, folder, filename, filePath, contentType };
}

export async function readGarmentImage(options: {
  slug: string;
  folder: string;
  filename: string;
  vaultRootOverride?: string;
}): Promise<{ bytes: Buffer; contentType: string } | null> {
  const resolved = await resolveGarmentImage(options);
  if (!resolved) {
    return null;
  }

  const bytes = await fs.readFile(resolved.filePath);
  return { bytes, contentType: resolved.contentType };
}

export async function listImageFilenames(
  vaultRoot: string,
  slug: string,
  folder: ImageFolder,
): Promise<string[]> {
  const folderPath = garmentSubdir(vaultRoot, slug, folder);
  if (!(await pathExists(folderPath))) {
    return [];
  }

  const entries = await fs.readdir(folderPath, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && isSafeImageFilename(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
}
