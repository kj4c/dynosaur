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
  BLANK_STYLES,
  COLORWAY_OFFSET_X_MAX,
  COLORWAY_OFFSET_X_MIN,
  COLORWAY_OFFSET_Y_MAX,
  COLORWAY_OFFSET_Y_MIN,
  COLORWAY_PLACEMENTS,
  COLORWAY_SCALE_MAX,
  COLORWAY_SCALE_MIN,
  DEFAULT_GARMENT_META,
  GARMENT_STATUSES,
  INK_TINTS,
  MAX_COLORWAY_PRESETS,
  TEE_COLORS,
  blankStyleSchema,
  colorwayPlacementSchema,
  colorwayPresetId,
  colorwayPresetSchema,
  colorwaysSchema,
  createDefaultGarmentMeta,
  currentExportSchema,
  garmentMetaSchema,
  garmentStatusSchema,
  historyVersionSchema,
  inkTintSchema,
  legacyColorwayToPreset,
  parseGarmentMeta,
  parseGarmentMetaJson,
  teeColorSchema,
  type BlankStyle,
  type ColorwayPlacement,
  type ColorwayPreset,
  type CurrentExport,
  type GarmentMeta,
  type GarmentMetaParseResult,
  type GarmentStatus,
  type HistoryVersion,
  type InkTint,
  type InspoItem,
  type TeeColor,
  inspoItemSchema,
} from "./schema";
export {
  BLANK_STYLE_COLORS,
  BLANK_STYLE_LABELS,
  BLANK_VIEWS,
  INK_TINT_SWATCHES,
  PLACEMENT_LABELS,
  TEE_COLOR_SWATCHES,
  blankImageUrl,
  blankViewForPlacement,
  colorsForBlankStyle,
  isBlankStyle,
  isBlankView,
  type BlankView,
} from "./colorway-catalog";
export {
  readBlankImage,
  resolveBlankImage,
  resolveBlanksRoot,
  type ResolvedBlankImage,
} from "./blanks";
export {
  updateColorwayPresets,
  type UpdateColorwayPresetsResult,
} from "./colorways";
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
export {
  ingestExportPng,
  ingestPendingExports,
  type IngestExportResult,
} from "./ingest";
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
