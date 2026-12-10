import { pathToFileURL } from "node:url";
import type { Plugin, ResolvedConfig } from "vite";
import type { IconBridgeOptions } from "../typings/integration.js";
import type { IconBridgeLogger } from "./core/index.js";
import { createPlugin } from "./vite-plugin-astro-icon.js";

export interface IconBridgeViteOptions extends IconBridgeOptions {
  /** Generated icon-name types, relative to the Vite root. */
  typesFile?: string;
  /** Virtual module ID shared with the adapters. */
  virtualModuleId?: string;
}

const FRAMEWORK_ENTRIES = [
  "icon-bridge/react",
  "icon-bridge/preact",
  "icon-bridge/solid",
  "icon-bridge/svelte",
  "icon-bridge/vue",
];

const logger: IconBridgeLogger = {
  info: (message) => console.info(message),
  warn: (message) => console.warn(message),
  error: (message) => console.error(message),
};

/**
 * Pure Vite plugin for framework-only projects.
 * It provides the virtual icon runtime without requiring Astro.
 */
export default function iconBridgeVite(
  options: IconBridgeViteOptions = {},
): Plugin {
  const {
    typesFile = ".icon-bridge/icon.d.ts",
    virtualModuleId = "virtual:icon-bridge",
    ...iconOptions
  } = options;

  let config: ResolvedConfig | undefined;
  let inner: Plugin | undefined;

  function getInner(): Plugin {
    if (!config) {
      throw new Error(
        "[icon-bridge] Vite config is not resolved yet. Add iconBridge() to the plugins array.",
      );
    }
    inner ??= createPlugin(iconOptions, {
      root: pathToFileURL(config.root),
      logger,
      typesFile,
      virtualModuleId,
    });
    return inner;
  }

  return {
    name: "icon-bridge",
    enforce: "pre",
    config() {
      return {
        optimizeDeps: {
          exclude: [...FRAMEWORK_ENTRIES],
        },
      };
    },
    configResolved(resolved) {
      config = resolved;
    },
    async resolveId(id, importer, resolveOptions) {
      const hook = getInner().resolveId as any;
      return hook?.call(this, id, importer, resolveOptions);
    },
    async load(id) {
      const hook = getInner().load as any;
      return hook?.call(this, id);
    },
    async transformIndexHtml(html, ctx) {
      const hook = getInner().transformIndexHtml as any;
      if (!hook) return;
      if (typeof hook === "function") return hook.call(this, html, ctx);
      return hook.handler?.call(this, html, ctx);
    },
    configureServer(server) {
      const hook = getInner().configureServer as any;
      return hook?.call(this, server);
    },
  };
}
