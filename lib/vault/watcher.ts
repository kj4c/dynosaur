import fs from "node:fs/promises";
import path from "node:path";

import { watch, type FSWatcher } from "chokidar";

import {
  garmentDir,
  garmentSubdir,
  isSafeGarmentSlug,
  resolveVaultRoot,
} from "./paths";
import { isPngFilename } from "./png";
import { listGarments } from "./reader";

export const EXPORT_WATCHER_OPTIONS = {
  awaitWriteFinish: {
    stabilityThreshold: 2000,
    pollInterval: 100,
  },
  atomic: 100,
  ignoreInitial: false,
  depth: 0,
} as const;

export type ExportsWatcherOptions = {
  vaultRoot?: string;
  awaitWriteFinish?: {
    stabilityThreshold: number;
    pollInterval: number;
  };
  atomic?: number | boolean;
};

type WatcherState = {
  vaultRoot: string;
  watcher: FSWatcher;
};

let state: WatcherState | null = null;
let startPromise: Promise<FSWatcher> | null = null;

function exportsDirForFile(vaultRoot: string, filePath: string): string | null {
  const resolved = path.resolve(filePath);
  const relative = path.relative(vaultRoot, resolved);
  const parts = relative.split(path.sep);
  if (parts.length !== 3 || parts[1] !== "exports") {
    return null;
  }
  if (!isSafeGarmentSlug(parts[0] ?? "")) {
    return null;
  }
  return parts[0] ?? null;
}

async function handleExportEvent(
  vaultRoot: string,
  filePath: string,
): Promise<void> {
  const slug = exportsDirForFile(vaultRoot, filePath);
  if (!slug || !isPngFilename(path.basename(filePath))) {
    return;
  }

  const { ingestExportPng } = await import("./ingest");
  const result = await ingestExportPng({
    vaultRoot,
    slug,
    filePath,
  });

  if (!result.ok) {
    console.warn(
      `[dynosaur] skipped export ${filePath}: ${result.reason}`,
    );
  }
}

async function existingExportDirs(vaultRoot: string): Promise<string[]> {
  const { garments } = await listGarments(vaultRoot);
  const dirs: string[] = [];

  for (const garment of garments) {
    const exportsDir = garmentSubdir(vaultRoot, garment.slug, "exports");
    try {
      const stat = await fs.stat(exportsDir);
      if (stat.isDirectory()) {
        dirs.push(exportsDir);
      }
    } catch {
      // Skip garments whose exports folder is missing.
    }
  }

  return dirs;
}

function watchOptions(options: ExportsWatcherOptions) {
  return {
    awaitWriteFinish:
      options.awaitWriteFinish ?? EXPORT_WATCHER_OPTIONS.awaitWriteFinish,
    atomic: options.atomic ?? EXPORT_WATCHER_OPTIONS.atomic,
    ignoreInitial: EXPORT_WATCHER_OPTIONS.ignoreInitial,
    depth: EXPORT_WATCHER_OPTIONS.depth,
    ignored: (watchPath: string, stats?: { isFile: () => boolean }) => {
      const base = path.basename(watchPath);
      if (base.startsWith(".")) {
        return true;
      }
      if (stats?.isFile() && !isPngFilename(base)) {
        return true;
      }
      return false;
    },
  };
}

/** Watch every garment `exports/` folder and ingest finished PNG files. */
export async function startExportsWatcher(
  options: ExportsWatcherOptions = {},
): Promise<FSWatcher> {
  if (state) {
    return state.watcher;
  }
  if (startPromise) {
    return startPromise;
  }

  startPromise = (async () => {
    const vaultRoot = resolveVaultRoot(options.vaultRoot);
    const exportDirs = await existingExportDirs(vaultRoot);
    const watcher = watch([vaultRoot, ...exportDirs], watchOptions(options));

    const onFile = (filePath: string) => {
      void handleExportEvent(vaultRoot, filePath);
    };

    watcher.on("add", onFile);
    watcher.on("change", onFile);
    watcher.on("addDir", (dirPath: string) => {
      const relative = path.relative(vaultRoot, path.resolve(dirPath));
      if (!relative || relative.startsWith("..") || relative.includes(path.sep)) {
        return;
      }
      if (!isSafeGarmentSlug(relative)) {
        return;
      }
      const exportsDir = garmentSubdir(vaultRoot, relative, "exports");
      watcher.add(exportsDir);
    });

    await new Promise<void>((resolve, reject) => {
      watcher.once("ready", () => resolve());
      watcher.once("error", (error) => reject(error));
    });

    state = { vaultRoot, watcher };
    return watcher;
  })();

  try {
    return await startPromise;
  } catch (error) {
    startPromise = null;
    throw error;
  }
}

export async function watchGarmentExports(
  slug: string,
  vaultRootOverride?: string,
): Promise<void> {
  if (!state || !isSafeGarmentSlug(slug)) {
    return;
  }

  const vaultRoot = resolveVaultRoot(vaultRootOverride ?? state.vaultRoot);
  if (path.resolve(vaultRoot) !== path.resolve(state.vaultRoot)) {
    return;
  }

  const exportsDir = garmentSubdir(state.vaultRoot, slug, "exports");
  state.watcher.add(exportsDir);
}

export async function stopExportsWatcher(): Promise<void> {
  const current = state;
  state = null;
  startPromise = null;
  if (current) {
    await current.watcher.close();
  }
}

export function watchedVaultRoot(): string | null {
  return state?.vaultRoot ?? null;
}

export function garmentExportsPath(vaultRoot: string, slug: string): string {
  return path.join(garmentDir(vaultRoot, slug), "exports");
}
