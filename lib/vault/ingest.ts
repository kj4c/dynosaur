import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { copyFileAtomic, pathExists, writeFileAtomic } from "./fs";
import { withVaultLock } from "./lock";
import { garmentDir, garmentSubdir, isSafeGarmentSlug } from "./paths";
import { isPngFilename, validatePngBuffer } from "./png";
import {
  createDefaultGarmentMeta,
  parseGarmentMetaJson,
  type CurrentExport,
  type GarmentMeta,
  type HistoryVersion,
} from "./schema";

export type IngestExportResult =
  | {
      ok: true;
      status: "ingested" | "unchanged" | "ignored";
      current: CurrentExport | null;
      archived: string | null;
    }
  | { ok: false; reason: string };

function sha256(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

function snapshotPath(garmentPath: string): string {
  return path.join(garmentPath, ".dynosaur", "current.png");
}

function historyStamp(now: Date): string {
  return now.toISOString().replace(/[:.]/g, "-");
}

function safeBaseName(filename: string): string {
  const base = path.basename(filename, path.extname(filename));
  const cleaned = base.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  return cleaned.length > 0 ? cleaned : "export";
}

async function uniqueHistoryFilename(
  historyDir: string,
  now: Date,
  sourceFilename: string,
): Promise<string> {
  const stem = `${historyStamp(now)}-${safeBaseName(sourceFilename)}`;
  let candidate = `${stem}.png`;
  let suffix = 2;

  while (await pathExists(path.join(historyDir, candidate))) {
    candidate = `${stem}-${suffix}.png`;
    suffix += 1;
  }

  return candidate;
}

function knownHashes(meta: GarmentMeta): Set<string> {
  const hashes = new Set<string>();
  if (meta.currentExport) {
    hashes.add(meta.currentExport.sha256);
  }
  for (const version of meta.versions) {
    hashes.add(version.sha256);
  }
  return hashes;
}

async function readMetaForIngest(
  garmentPath: string,
): Promise<{ ok: true; meta: GarmentMeta } | { ok: false; reason: string }> {
  const metaPath = path.join(garmentPath, "meta.json");
  if (!(await pathExists(metaPath))) {
    return { ok: true, meta: createDefaultGarmentMeta() };
  }

  const raw = await fs.readFile(metaPath, "utf8");
  const parsed = parseGarmentMetaJson(raw);
  if (!parsed.ok) {
    return {
      ok: false,
      reason: `meta.json is invalid: ${parsed.issues.join("; ")}`,
    };
  }

  return { ok: true, meta: parsed.meta };
}

async function writeMetaAtomic(
  garmentPath: string,
  meta: GarmentMeta,
): Promise<void> {
  const metaPath = path.join(garmentPath, "meta.json");
  await writeFileAtomic(metaPath, `${JSON.stringify(meta, null, 2)}\n`);
}

function isInsideDir(parentDir: string, targetPath: string): boolean {
  const relative = path.relative(parentDir, targetPath);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}

async function ingestExportPngUnlocked(options: {
  vaultRoot: string;
  slug: string;
  filePath: string;
  now?: Date;
}): Promise<IngestExportResult> {
  const { vaultRoot, slug } = options;
  if (!isSafeGarmentSlug(slug)) {
    return { ok: false, reason: `Unsafe garment slug: ${slug}` };
  }

  const garmentPath = garmentDir(vaultRoot, slug);
  const exportsDir = garmentSubdir(vaultRoot, slug, "exports");
  const historyDir = garmentSubdir(vaultRoot, slug, "history");
  const resolvedFile = path.resolve(options.filePath);
  const filename = path.basename(resolvedFile);

  if (!isInsideDir(exportsDir, resolvedFile)) {
    return { ok: false, reason: "Export path is outside exports/" };
  }
  if (!isPngFilename(filename)) {
    return { ok: false, reason: "Only PNG exports are ingested" };
  }

  let stat;
  try {
    stat = await fs.stat(resolvedFile);
  } catch {
    return { ok: false, reason: "Export file is missing" };
  }
  if (!stat.isFile()) {
    return { ok: false, reason: "Export path is not a file" };
  }

  const bytes = await fs.readFile(resolvedFile);
  const png = validatePngBuffer(bytes);
  if (!png.ok) {
    return { ok: false, reason: png.reason };
  }

  const metaResult = await readMetaForIngest(garmentPath);
  if (!metaResult.ok) {
    return metaResult;
  }

  const hash = sha256(bytes);
  const current = metaResult.meta.currentExport;
  if (current && current.sha256 === hash) {
    return {
      ok: true,
      status: "unchanged",
      current,
      archived: null,
    };
  }

  const ingestedAtMs = current ? Date.parse(current.ingestedAt) : Number.NaN;
  if (
    current &&
    Number.isFinite(ingestedAtMs) &&
    stat.mtimeMs <= ingestedAtMs &&
    knownHashes(metaResult.meta).has(hash)
  ) {
    return {
      ok: true,
      status: "ignored",
      current,
      archived: null,
    };
  }

  const now = options.now ?? new Date();
  let archived: string | null = null;
  const versions = [...metaResult.meta.versions];
  const snapshot = snapshotPath(garmentPath);

  if (current) {
    await fs.mkdir(historyDir, { recursive: true });
    const historyFilename = await uniqueHistoryFilename(
      historyDir,
      now,
      current.filename,
    );
    const historyPath = path.join(historyDir, historyFilename);

    if (await pathExists(snapshot)) {
      await copyFileAtomic(snapshot, historyPath);
    } else {
      const previousPath = path.join(exportsDir, current.filename);
      if (
        current.filename !== filename &&
        (await pathExists(previousPath))
      ) {
        await copyFileAtomic(previousPath, historyPath);
      } else {
        return {
          ok: false,
          reason: "Previous current export could not be archived",
        };
      }
    }

    const archivedVersion: HistoryVersion = {
      filename: historyFilename,
      sourceFilename: current.filename,
      sha256: current.sha256,
      archivedAt: now.toISOString(),
      note: current.note,
    };
    versions.push(archivedVersion);
    archived = historyFilename;
  }

  await fs.mkdir(path.dirname(snapshot), { recursive: true });
  await writeFileAtomic(snapshot, bytes);

  const nextCurrent: CurrentExport = {
    filename,
    sha256: hash,
    ingestedAt: now.toISOString(),
    note: "",
  };

  await writeMetaAtomic(garmentPath, {
    ...metaResult.meta,
    currentExport: nextCurrent,
    versions,
  });

  return {
    ok: true,
    status: "ingested",
    current: nextCurrent,
    archived,
  };
}

/** Ingest a finished PNG from a garment `exports/` folder. Never touches `raw/`. */
export async function ingestExportPng(options: {
  vaultRoot: string;
  slug: string;
  filePath: string;
  now?: Date;
}): Promise<IngestExportResult> {
  const key = `${options.vaultRoot}::${options.slug}`;
  return withVaultLock(key, () => ingestExportPngUnlocked(options));
}

/** Ingest PNG files already sitting in `exports/` if the watcher missed them. */
export async function ingestPendingExports(options: {
  vaultRoot: string;
  slug: string;
}): Promise<void> {
  if (!isSafeGarmentSlug(options.slug)) {
    return;
  }

  const exportsDir = garmentSubdir(options.vaultRoot, options.slug, "exports");
  let names: string[] = [];
  try {
    names = await fs.readdir(exportsDir);
  } catch {
    return;
  }

  const garmentPath = garmentDir(options.vaultRoot, options.slug);
  const metaResult = await readMetaForIngest(garmentPath);
  if (!metaResult.ok) {
    return;
  }
  const known = knownHashes(metaResult.meta);

  const pending: Array<{ filePath: string; mtimeMs: number }> = [];
  for (const name of names) {
    if (!isPngFilename(name)) {
      continue;
    }
    const filePath = path.join(exportsDir, name);
    try {
      const stat = await fs.stat(filePath);
      if (!stat.isFile()) {
        continue;
      }
      const hash = sha256(await fs.readFile(filePath));
      if (known.has(hash)) {
        continue;
      }
      pending.push({ filePath, mtimeMs: stat.mtimeMs });
    } catch {
      // Skip files that disappeared while listing.
    }
  }

  pending.sort((a, b) => a.mtimeMs - b.mtimeMs);
  for (const item of pending) {
    await ingestExportPng({
      vaultRoot: options.vaultRoot,
      slug: options.slug,
      filePath: item.filePath,
    });
  }
}
