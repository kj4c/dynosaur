import os from "node:os";
import path from "node:path";

export const SAMPLE_GARMENT_SLUG = "sample-hoodie";

export const GARMENT_SUBDIRS = ["raw", "exports", "history", "inspo"] as const;

export type GarmentSubdir = (typeof GARMENT_SUBDIRS)[number];

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Vault root is ~/Dynosaur/garments unless DYNOSAUR_VAULT_ROOT is set (used by tests). */
export function resolveVaultRoot(override?: string): string {
  if (override && override.trim().length > 0) {
    return path.resolve(override);
  }

  const fromEnv = process.env.DYNOSAUR_VAULT_ROOT;
  if (fromEnv && fromEnv.trim().length > 0) {
    return path.resolve(fromEnv);
  }

  return path.join(os.homedir(), "Dynosaur", "garments");
}

export function isSafeGarmentSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug);
}

/** Turn a garment name into a vault slug such as `boxy-charcoal-hoodie`. */
export function slugifyGarmentName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

export function garmentDir(vaultRoot: string, slug: string): string {
  if (!isSafeGarmentSlug(slug)) {
    throw new Error(`Unsafe garment slug: ${slug}`);
  }
  return path.join(vaultRoot, slug);
}

export function garmentSubdir(
  vaultRoot: string,
  slug: string,
  subdir: GarmentSubdir,
): string {
  return path.join(garmentDir(vaultRoot, slug), subdir);
}

export function titleFromSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
