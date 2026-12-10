import { readFile, writeFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Stats } from "node:fs";
import type { IconBridgeOptions } from "../typings/integration.js";
import { createPlugin } from "./vite-plugin-astro-icon.js";
import type { AstroIntegration } from "astro";

/** Options accepted by the `iconBridge()` integration. */
export type {
  IconBridgeOptions,
  IconSymbolFormat,
  IconSymbolIdConfig,
  IconSymbolIdOptions,
  IconSelectionMode,
  IconSpriteMode,
  IconSpriteRuntimeSymbol,
} from "../typings/integration.js";

/** Icon data from `import icon from "./file.svg?icon"` for `<Icon icon={icon} />`. */
export type { IconImport } from "../typings/icon-import.js";

export default function iconBridge(
  opts: IconBridgeOptions = {},
): AstroIntegration {
  if (opts.sprite?.mode === "inline") {
    throw new Error(
      '[icon-bridge] sprite.mode "inline" is for Vite apps. Astro static builds already collect and inject the sprite; remove sprite.mode when using the Astro integration.',
    );
  }
  if (opts.sprite?.mode === "embedded") {
    throw new Error(
      '[icon-bridge] sprite.mode "embedded" is for Vite library builds. Astro static builds already collect and inject the sprite; remove sprite.mode when using the Astro integration.',
    );
  }

  return {
    name: "icon-bridge",
    hooks: {
      "astro:config:setup"({
        updateConfig,
        config,
        command,
        logger,
        injectScript,
      }) {
        const external =
          config.output === "static" ? ["@iconify-json/*"] : undefined;
        const { root, output } = config;
        updateConfig({
          vite: {
            plugins: [
              createPlugin(opts, {
                root,
                logger,
                typesFile: ".astro/icon.d.ts",
              }),
            ],
            ssr: {
              external,
            },
            optimizeDeps: {
              // Pre-bundling these entry points makes Vite/Rolldown apply the
              // default JSX runtime, which fails for the Solid component.
              exclude: [
                "icon-bridge/react",
                "icon-bridge/preact",
                "icon-bridge/solid",
                "icon-bridge/svelte",
                "icon-bridge/vue",
                "icon-bridge/astro/react",
                "icon-bridge/astro/preact",
                "icon-bridge/astro/solid",
                "icon-bridge/astro/svelte",
                "icon-bridge/astro/vue",
              ],
            },
          },
        });

        // Client script: on every page, relocate <symbol> elements into a
        // hidden <svg id="icon-sprite"> right after <body>.  For static builds
        // astro:build:done already does this, so the script finds nothing.
        // For dev SSR the symbols are scattered in-place – the script moves
        // them into the central sprite.
        // Static builds move symbols at build time in `astro:build:done`.
        // Keep the runtime helper for dev SSR and server-rendered pages.
        if (command === "dev" || output !== "static") {
          injectScript(
            "head-inline",
            `
document.addEventListener("DOMContentLoaded",function(){
  var s=document.querySelectorAll('symbol[data-icon-symbol]');
  if(!s.length)return;
  var sp=document.getElementById("icon-sprite");
  var cr=!sp;
  if(!sp){sp=document.createElementNS("http://www.w3.org/2000/svg","svg");sp.id="icon-sprite";sp.setAttribute("aria-hidden","true");sp.style.display="none";}
  var seen=new Set;
  for(var i=0;i<s.length;i++){var sym=s[i],id=sym.getAttribute("id");if(!id||seen.has(id)){sym.remove();continue}seen.add(id);sp.appendChild(sym);}
  if(cr)document.body.insertBefore(sp,document.body.firstChild);
});
`,
          );
        }
      },
      "astro:build:done"({ dir }) {
        return collectSpriteIntoBody(dir);
      },
    },
  };
}

async function collectSpriteIntoBody(dir: URL): Promise<void> {
  const outDir = fileURLToPath(dir);
  const htmlFiles: string[] = [];

  async function walk(d: string): Promise<void> {
    let entries: string[];
    try {
      entries = await readdir(d);
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = join(d, entry);
      let s: Stats;
      try {
        s = await stat(full);
      } catch {
        continue;
      }
      if (s.isDirectory()) {
        await walk(full);
      } else if (entry.endsWith(".html")) {
        htmlFiles.push(full);
      }
    }
  }

  await walk(outDir);

  for (const filePath of htmlFiles) {
    try {
      const html = await readFile(filePath, "utf-8");
      if (html.includes('<svg id="icon-sprite"')) continue;

      const bodyTag = html.match(/<body\b[^>]*>/i);
      if (!bodyTag) continue;

      // Extract all marked icon symbols from the HTML. The marker decouples
      // document-level sprite collection from the configured symbol prefix.
      const symbols: string[] = [];
      const seenIds = new Set<string>();
      const extracted = html.replace(
        /<symbol\b[^>]*\bdata-icon-symbol\b(?:=(?:"[^"]*"|'[^']*'|[^\s>]+))?[^>]*>.*?<\/symbol>/gs,
        (match) => {
          const idMatch = match.match(/\bid=(["'])([^"']+)\1/);
          if (!idMatch) return match;
          const id = idMatch[2]!;
          if (!seenIds.has(id)) {
            seenIds.add(id);
            symbols.push(match);
          }
          return "";
        },
      );

      if (symbols.length === 0) continue;

      const sprite = `<svg id="icon-sprite" aria-hidden="true" style="display:none">\n${symbols.join("\n")}\n</svg>`;
      const updated = extracted.replace(
        bodyTag[0],
        `${bodyTag[0]}\n${sprite}\n`,
      );
      await writeFile(filePath, updated, "utf-8");
    } catch {
      // skip unreadable files
    }
  }
}
