import type {
  IconRuntime,
  IconSpriteRuntime,
} from "../../typings/integration.js";
import type { LoadedIconCollections } from "./collections.js";
import type { ResolvedIconConfig } from "./config.js";

/** Build the serialized runtime object consumed by framework adapters. */
export function createRuntime(
  loaded: LoadedIconCollections,
  config: ResolvedIconConfig,
  sprite: IconSpriteRuntime = { mode: "inline" },
): IconRuntime {
  return {
    collections: loaded.collections,
    config: {
      dataAttr: config.dataAttr,
      symbolId: config.symbolId,
      sprite,
    },
  };
}
