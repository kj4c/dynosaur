import fs from "node:fs/promises";
import path from "node:path";

import { readInspoAnnotations } from "./annotations";
import type { InspoStroke } from "./annotation-types";
import { pathExists, writeFileAtomic } from "./fs";
import { ingestPendingExports } from "./ingest";
import { withVaultLock } from "./lock";
import {
  isSafeImageFilename,
  listImageFilenames,
  type ImageFolder,
} from "./images";
import {
  garmentDir,
  garmentSubdir,
  isSafeGarmentSlug,
  titleFromSlug,
} from "./paths";
import { ensureVaultInitialized } from "./reader";
import {
  createDefaultGarmentMeta,
  garmentStatusSchema,
  parseGarmentMetaJson,
  type ColorwayPreset,
  type GarmentMeta,
  type GarmentStatus,
  type InspoItem,
} from "./schema";

export type InspoCard = {
  filename: string;
  note: string;
  selectedForAi: boolean;
  annotations: InspoStroke[];
};

export type GarmentVersionCard = {
  id: string;
  kind: "current" | "history";
  filename: string;
  folder: "exports" | "history";
  label: string;
  note: string;
  timestamp: string | null;
};

export type GarmentDetail = {
  vaultRoot: string;
  slug: string;
  name: string;
  status: GarmentStatus;
  tags: string[];
  fabric: string | null;
  print: string | null;
  notes: string;
  metaOk: boolean;
  metaIssues: string[];
  currentExport: string | null;
  previousExport: string | null;
  versions: GarmentVersionCard[];
  inspo: InspoCard[];
  colorways: ColorwayPreset[];
};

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

async function newestFilename(
  vaultRoot: string,
  slug: string,
  folder: ImageFolder,
  predicate: (filename: string) => boolean = () => true,
): Promise<string | null> {
  const filenames = (await listImageFilenames(vaultRoot, slug, folder)).filter(
    predicate,
  );
  if (filenames.length === 0) {
    return null;
  }

  const folderPath = garmentSubdir(vaultRoot, slug, folder);
  let newest: { filename: string; mtimeMs: number } | null = null;

  for (const filename of filenames) {
    const stat = await fs.stat(path.join(folderPath, filename));
    if (!newest || stat.mtimeMs > newest.mtimeMs) {
      newest = { filename, mtimeMs: stat.mtimeMs };
    }
  }

  return newest?.filename ?? null;
}

async function mergeInspo(
  vaultRoot: string,
  slug: string,
  filenames: string[],
  saved: InspoItem[],
): Promise<InspoCard[]> {
  const byName = new Map(saved.map((item) => [item.filename, item]));
  return Promise.all(
    filenames.map(async (filename) => {
      const existing = byName.get(filename);
      return {
        filename,
        note: existing?.note ?? "",
        selectedForAi: existing?.selectedForAi ?? false,
        annotations: await readInspoAnnotations({ vaultRoot, slug, filename }),
      };
    }),
  );
}

/** Load one garment for the detail page. Missing or unsafe slugs return null. */
export async function getGarmentDetail(
  slug: string,
  vaultRootOverride?: string,
): Promise<GarmentDetail | null> {
  if (!isSafeGarmentSlug(slug)) {
    return null;
  }

  const { vaultRoot } = await ensureVaultInitialized(vaultRootOverride);
  const garmentPath = garmentDir(vaultRoot, slug);
  if (!(await pathExists(garmentPath))) {
    return null;
  }

  const stat = await fs.stat(garmentPath);
  if (!stat.isDirectory()) {
    return null;
  }

  await ingestPendingExports({ vaultRoot, slug });

  const { meta, ok, issues } = await readMeta(garmentPath);
  const exportFiles = await listImageFilenames(vaultRoot, slug, "exports");
  const historyFiles = await listImageFilenames(vaultRoot, slug, "history");
  const inspoFiles = await listImageFilenames(vaultRoot, slug, "inspo");

  const currentFromMeta = meta.currentExport?.filename;
  const currentExport =
    currentFromMeta && exportFiles.includes(currentFromMeta)
      ? currentFromMeta
      : await newestFilename(
          vaultRoot,
          slug,
          "exports",
          (filename) => filename.toLowerCase().endsWith(".png"),
        );

  const previousFromMeta = meta.versions.at(-1)?.filename;
  const previousExport =
    previousFromMeta && historyFiles.includes(previousFromMeta)
      ? previousFromMeta
      : await newestFilename(vaultRoot, slug, "history");

  const versions: GarmentVersionCard[] = [];
  if (currentExport) {
    versions.push({
      id: "current",
      kind: "current",
      filename: currentExport,
      folder: "exports",
      label: "Current",
      note: meta.currentExport?.note ?? "",
      timestamp: meta.currentExport?.ingestedAt ?? null,
    });
  }

  const historyCards: GarmentVersionCard[] = [...meta.versions]
    .reverse()
    .filter((version) => historyFiles.includes(version.filename))
    .map((version, index, list) => ({
      id: version.filename,
      kind: "history" as const,
      filename: version.filename,
      folder: "history" as const,
      label: `v${list.length - index}`,
      note: version.note,
      timestamp: version.archivedAt,
    }));

  const knownHistory = new Set(historyCards.map((card) => card.filename));
  for (const filename of historyFiles) {
    if (knownHistory.has(filename)) {
      continue;
    }
    historyCards.push({
      id: filename,
      kind: "history",
      filename,
      folder: "history",
      label: filename,
      note: "",
      timestamp: null,
    });
  }

  versions.push(...historyCards);

  return {
    vaultRoot,
    slug,
    name: meta.name ?? titleFromSlug(slug),
    status: meta.status,
    tags: meta.tags,
    fabric: meta.fabric,
    print: meta.print,
    notes: meta.notes,
    metaOk: ok,
    metaIssues: issues,
    currentExport,
    previousExport,
    versions,
    inspo: await mergeInspo(vaultRoot, slug, inspoFiles, meta.inspo),
    colorways: meta.colorways,
  };
}

export type UpdateGarmentFieldsResult =
  | {
      ok: true;
      status: GarmentStatus;
      fabric: string | null;
      print: string | null;
    }
  | { ok: false; error: string };

export async function updateGarmentFields(options: {
  slug: string;
  status?: string;
  fabric?: string | null;
  print?: string | null;
  vaultRootOverride?: string;
}): Promise<UpdateGarmentFieldsResult> {
  if (!isSafeGarmentSlug(options.slug)) {
    return { ok: false, error: "Unknown garment." };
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

  let status = meta.status;
  if (options.status !== undefined) {
    const parsed = garmentStatusSchema.safeParse(options.status);
    if (!parsed.success) {
      return { ok: false, error: "Status must be idea, draft, or final." };
    }
    status = parsed.data;
  }

  const fabric =
    options.fabric !== undefined
      ? options.fabric && options.fabric.trim().length > 0
        ? options.fabric.trim()
        : null
      : meta.fabric;
  const print =
    options.print !== undefined
      ? options.print && options.print.trim().length > 0
        ? options.print.trim()
        : null
      : meta.print;

  if ((fabric && fabric.length > 120) || (print && print.length > 120)) {
    return { ok: false, error: "Fabric and print must be 120 characters or fewer." };
  }

  await writeFileAtomic(
    path.join(garmentPath, "meta.json"),
    `${JSON.stringify({ ...meta, status, fabric, print }, null, 2)}\n`,
  );

  return { ok: true, status, fabric, print };
  });
}

export type UpdateVersionNoteResult =
  | { ok: true; id: string; note: string }
  | { ok: false; error: string };

export async function updateVersionNote(options: {
  slug: string;
  versionId: string;
  note: string;
  vaultRootOverride?: string;
}): Promise<UpdateVersionNoteResult> {
  if (!isSafeGarmentSlug(options.slug)) {
    return { ok: false, error: "Unknown garment." };
  }
  if (options.note.length > 500) {
    return { ok: false, error: "Notes must be 500 characters or fewer." };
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

  if (options.versionId === "current") {
    if (!meta.currentExport) {
      return { ok: false, error: "No current export to annotate." };
    }
    const currentExport = { ...meta.currentExport, note: options.note };
    await writeFileAtomic(
      path.join(garmentPath, "meta.json"),
      `${JSON.stringify({ ...meta, currentExport }, null, 2)}\n`,
    );
    return { ok: true, id: "current", note: options.note };
  }

  if (!isSafeImageFilename(options.versionId)) {
    return { ok: false, error: "Unknown version." };
  }

  const index = meta.versions.findIndex(
    (version) => version.filename === options.versionId,
  );
  if (index < 0) {
    return { ok: false, error: "Unknown version." };
  }

  const versions = [...meta.versions];
  versions[index] = { ...versions[index]!, note: options.note };
  await writeFileAtomic(
    path.join(garmentPath, "meta.json"),
    `${JSON.stringify({ ...meta, versions }, null, 2)}\n`,
  );
  return { ok: true, id: options.versionId, note: options.note };
  });
}

export type UpdateInspoResult =
  | { ok: true; item: InspoCard }
  | { ok: false; error: string };

/** Persist a note and/or Select for AI flag for one inspo image. */
export async function updateInspoItem(options: {
  slug: string;
  filename: string;
  note?: string;
  selectedForAi?: boolean;
  vaultRootOverride?: string;
}): Promise<UpdateInspoResult> {
  const { slug, filename } = options;
  if (!isSafeGarmentSlug(slug)) {
    return { ok: false, error: "Unknown garment." };
  }
  if (!isSafeImageFilename(filename)) {
    return { ok: false, error: "Invalid inspo filename." };
  }

  const { vaultRoot } = await ensureVaultInitialized(options.vaultRootOverride);
  return withVaultLock(`${vaultRoot}::${slug}`, async () => {
  const garmentPath = garmentDir(vaultRoot, slug);
  const inspoPath = path.join(garmentSubdir(vaultRoot, slug, "inspo"), filename);

  if (!(await pathExists(garmentPath)) || !(await pathExists(inspoPath))) {
    return { ok: false, error: "Inspo image not found." };
  }

  const { meta, ok, issues } = await readMeta(garmentPath);
  if (!ok) {
    return {
      ok: false,
      error: `meta.json is invalid: ${issues.join("; ")}`,
    };
  }

  if (options.note !== undefined && options.note.length > 500) {
    return { ok: false, error: "Notes must be 500 characters or fewer." };
  }

  const nextItems = [...meta.inspo];
  const index = nextItems.findIndex((item) => item.filename === filename);
  const current =
    index >= 0
      ? nextItems[index]
      : { filename, note: "", selectedForAi: false };

  const updated: InspoItem = {
    filename,
    note: options.note !== undefined ? options.note : current.note,
    selectedForAi:
      options.selectedForAi !== undefined
        ? options.selectedForAi
        : current.selectedForAi,
  };

  if (index >= 0) {
    nextItems[index] = updated;
  } else {
    nextItems.push(updated);
  }

  const existingFiles = new Set(
    await listImageFilenames(vaultRoot, slug, "inspo"),
  );
  const pruned = nextItems.filter((item) => existingFiles.has(item.filename));

  await writeFileAtomic(
    path.join(garmentPath, "meta.json"),
    `${JSON.stringify({ ...meta, inspo: pruned }, null, 2)}\n`,
  );

  return {
    ok: true,
    item: {
      ...updated,
      annotations: await readInspoAnnotations({
        vaultRoot,
        slug,
        filename,
      }),
    },
  };
  });
}
