export {
  GARMENT_SUBDIRS,
  SAMPLE_GARMENT_SLUG,
  garmentDir,
  garmentSubdir,
  isSafeGarmentSlug,
  resolveVaultRoot,
  slugifyGarmentName,
  titleFromSlug,
} from "./paths";
export {
  DEFAULT_GARMENT_META,
  GARMENT_STATUSES,
  createDefaultGarmentMeta,
  currentExportSchema,
  garmentMetaSchema,
  garmentStatusSchema,
  historyVersionSchema,
  parseGarmentMeta,
  parseGarmentMetaJson,
  type CurrentExport,
  type GarmentMeta,
  type GarmentMetaParseResult,
  type GarmentStatus,
  type HistoryVersion,
} from "./schema";
export {
  ensureVaultInitialized,
  listGarments,
  type GarmentSummary,
  type VaultInitResult,
} from "./reader";
export {
  createGarment,
  type CreateGarmentErrorCode,
  type CreateGarmentResult,
} from "./create";
export { ingestExportPng, type IngestExportResult } from "./ingest";
export { isPngFilename, validatePngBuffer, type PngValidationResult } from "./png";
export {
  EXPORT_WATCHER_OPTIONS,
  startExportsWatcher,
  stopExportsWatcher,
  watchGarmentExports,
  type ExportsWatcherOptions,
} from "./watcher";
export { copyFileAtomic, pathExists, writeFileAtomic } from "./fs";
