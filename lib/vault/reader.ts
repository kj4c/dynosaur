import { constants as fsConstants } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

import {
  GARMENT_SUBDIRS,
  SAMPLE_GARMENT_SLUG,
  garmentDir,
  isSafeGarmentSlug,
  resolveVaultRoot,
  titleFromSlug,
} from "./paths";
import {
  createDefaultGarmentMeta,
  parseGarmentMetaJson,
  type GarmentMeta,
  type GarmentStatus,
} from "./schema";

export type VaultInitResult = {
  vaultRoot: string;
  createdVaultRoot: boolean;
  createdSample: boolean;
};

export type GarmentSummary = {
  slug: string;
  name: string;
  status: GarmentStatus;
  tags: string[];
  fabric: string | null;
  print: string | null;
  metaOk: boolean;
  metaIssues: string[];
};

const SAMPLE_README = `# sample-hoodie

This is a starter garment folder for Dynosaur.

Keep design sources on disk and outside the app repo:

- \`raw/\` — PSD or Procreate backups. The web app never modifies, moves, or deletes files here.
- \`exports/\` — drop transparent PNG exports here.
- \`history/\` — archived previous versions.
- \`inspo/\` — reference screenshots and links.
- \`meta.json\` — status, tags, fabric/print notes, colorway presets, and later chat history.
`;

async function pathExists(target: string): Promise<boolean> {
  try {
    await fs.access(target, fsConstants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function createSampleGarment(sampleDir: string): Promise<void> {
  await fs.mkdir(sampleDir, { recursive: true });

  for (const subdir of GARMENT_SUBDIRS) {
    await fs.mkdir(path.join(sampleDir, subdir), { recursive: true });
  }

  const readmePath = path.join(sampleDir, "README.md");
  if (!(await pathExists(readmePath))) {
    await fs.writeFile(readmePath, SAMPLE_README, "utf8");
  }

  const metaPath = path.join(sampleDir, "meta.json");
  if (!(await pathExists(metaPath))) {
    const meta = createDefaultGarmentMeta({
      name: "Sample Hoodie",
      status: "idea",
      tags: ["sample"],
    });
    await fs.writeFile(metaPath, `${JSON.stringify(meta, null, 2)}\n`, "utf8");
  }
}

/**
 * Create the garments vault and a sample-hoodie folder when they are missing.
 * Existing sample folders are left untouched, including everything under raw/.
 */
export async function ensureVaultInitialized(
  vaultRootOverride?: string,
): Promise<VaultInitResult> {
  const vaultRoot = resolveVaultRoot(vaultRootOverride);
  const createdVaultRoot = !(await pathExists(vaultRoot));

  await fs.mkdir(vaultRoot, { recursive: true });

  const sampleDir = path.join(vaultRoot, SAMPLE_GARMENT_SLUG);
  let createdSample = false;

  if (await pathExists(sampleDir)) {
    const stat = await fs.stat(sampleDir);
    if (!stat.isDirectory()) {
      throw new Error(
        `Expected ${sampleDir} to be a directory, but it is a file.`,
      );
    }
  } else {
    await createSampleGarment(sampleDir);
    createdSample = true;
  }

  return { vaultRoot, createdVaultRoot, createdSample };
}

async function readGarmentMeta(
  garmentPath: string,
): Promise<{ meta: GarmentMeta; ok: boolean; issues: string[] }> {
  const metaPath = path.join(garmentPath, "meta.json");

  if (!(await pathExists(metaPath))) {
    return {
      meta: createDefaultGarmentMeta(),
      ok: true,
      issues: [],
    };
  }

  const raw = await fs.readFile(metaPath, "utf8");
  const parsed = parseGarmentMetaJson(raw);
  return { meta: parsed.meta, ok: parsed.ok, issues: parsed.issues };
}

function toSummary(
  slug: string,
  meta: GarmentMeta,
  metaOk: boolean,
  metaIssues: string[],
): GarmentSummary {
  return {
    slug,
    name: meta.name ?? titleFromSlug(slug),
    status: meta.status,
    tags: meta.tags,
    fabric: meta.fabric,
    print: meta.print,
    metaOk,
    metaIssues,
  };
}

/** List garment folders in the vault. Initializes the sample vault when missing. */
export async function listGarments(
  vaultRootOverride?: string,
): Promise<{ vaultRoot: string; garments: GarmentSummary[] }> {
  const { vaultRoot } = await ensureVaultInitialized(vaultRootOverride);
  const entries = await fs.readdir(vaultRoot, { withFileTypes: true });

  const garments: GarmentSummary[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) {
      continue;
    }
    if (!isSafeGarmentSlug(entry.name)) {
      continue;
    }

    const dir = garmentDir(vaultRoot, entry.name);
    const { meta, ok, issues } = await readGarmentMeta(dir);
    garments.push(toSummary(entry.name, meta, ok, issues));
  }

  garments.sort((a, b) => a.name.localeCompare(b.name));
  return { vaultRoot, garments };
}
