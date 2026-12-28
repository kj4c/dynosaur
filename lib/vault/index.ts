export {
  GARMENT_SUBDIRS,
  SAMPLE_GARMENT_SLUG,
  garmentDir,
  garmentSubdir,
  isSafeGarmentSlug,
  resolveVaultRoot,
  titleFromSlug,
} from "./paths";
export {
  DEFAULT_GARMENT_META,
  GARMENT_STATUSES,
  createDefaultGarmentMeta,
  garmentMetaSchema,
  garmentStatusSchema,
  parseGarmentMeta,
  parseGarmentMetaJson,
  type GarmentMeta,
  type GarmentMetaParseResult,
  type GarmentStatus,
} from "./schema";
export {
  ensureVaultInitialized,
  listGarments,
  type GarmentSummary,
  type VaultInitResult,
} from "./reader";
