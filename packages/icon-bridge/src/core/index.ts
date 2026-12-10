export {
  DEFAULT_ICON_DIR,
  resolveIconConfig,
  type ResolvedIconConfig,
} from "./config.js";
export { loadCollections, type LoadedIconCollections } from "./collections.js";
export { createRuntime } from "./runtime.js";
export {
  createSelection,
  emptySelection,
  filterCollections,
  normalizeIconName,
  type IconSelection,
  type NormalizedIconName,
} from "./selection.js";
export {
  createNamedSymbolId,
  createImportSymbolMetadata,
  hashIconData,
  hashString,
  resolveSymbolIdConfig,
  rewriteInternalIds,
  truncateHash,
} from "./symbol-id.js";
export {
  createSpriteFileName,
  generateSprite,
  joinBasePath,
  renderSprite,
  writeSprite,
  type GenerateSpriteOptions,
  type IconSprite,
  type SpriteMode,
  type SpriteSymbol,
} from "./sprite.js";
export { directoryExists, isPathUnderAnyRoot, normalizeRoot } from "./fs.js";
export type { IconSelectionMode } from "../../typings/integration.js";
export type { IconBridgeLogger } from "./logger.js";
export { collectionsHash } from "./hash.js";
export {
  loadLocalCollectionFromDir,
  loadMergedLocalSources,
} from "./loaders/loadLocalCollection.js";
export { default as loadIconifyCollections } from "./loaders/loadIconifyCollections.js";
export {
  default as compileSvgFile,
  default as processSvgFile,
} from "./loaders/processSvgFile.js";
export { optimizeSvg } from "./loaders/optimizeSvg.js";
