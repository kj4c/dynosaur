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
  type InspoItem,
  inspoItemSchema,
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
export {
  IMAGE_FOLDERS,
  contentTypeForFilename,
  isImageFolder,
  isSafeImageFilename,
  listImageFilenames,
  readGarmentImage,
  resolveGarmentImage,
  type ImageFolder,
  type ResolvedGarmentImage,
} from "./images";
export {
  getGarmentDetail,
  updateGarmentFields,
  updateInspoItem,
  updateVersionNote,
  type GarmentDetail,
  type GarmentVersionCard,
  type InspoCard,
  type UpdateGarmentFieldsResult,
  type UpdateInspoResult,
  type UpdateVersionNoteResult,
} from "./detail";
export {
  FABRIC_OPTIONS,
  PRINT_OPTIONS,
  optionsWithCurrent,
  tipForCombo,
} from "./catalog";
export {
  INSPO_PEN_COLORS,
  isInspoStroke,
  type InspoPoint,
  type InspoStroke,
} from "./annotation-types";
export {
  readInspoAnnotations,
  saveInspoAnnotations,
  type SaveInspoAnnotationsResult,
} from "./annotations";
export {
  MAX_DROP_BYTES,
  fetchRemoteImage,
  firstDroppedUrl,
  isPublicHttpUrl,
  saveDroppedImage,
  type DropFolder,
  type SaveDroppedImageResult,
} from "./drop";
