import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import vue from "@astrojs/vue";
import svelte from "@astrojs/svelte";
import preact from "@astrojs/preact";
import solid from "@astrojs/solid-js";
import iconBridge from "icon-bridge";
import tailwindcss from "@tailwindcss/vite";
import UnoCSS from "unocss/astro";

// Local icon directory demos: `/local-icons/` (`local-icons.astro`).
// Iconify `include` subset (MDI home + download): `/iconify-subset/` (`iconify-subset.astro`).
// UnoCSS demo: `/unocss/` (`unocss.astro`). Injected per-page so it does not
// interfere with the Tailwind pages.
// https://astro.build/config
export default defineConfig({
  integrations: [
    // JSX frameworks need include paths to avoid transformer conflicts with each other
    react({ include: ["**/react/**", "**/*.react.tsx"] }),
    preact({ include: ["**/preact/**", "**/*.preact.tsx"] }),
    solid({ include: ["**/solid/**", "**/*.solid.tsx"] }),
    // Vue and Svelte use their own file extensions — no include needed
    vue(),
    svelte(),
    UnoCSS({ injectEntry: false }),
    iconBridge({
      sources: [
        "src/icons",
        "src/extra-icons",
        { dir: "src/brand-icons", prefix: "brand" },
        { dir: "src/ui-icons", prefix: "ui" },
      ],
      // Every icon used by the playground must be listed in explicit mode.
      include: [
        "adjustment",
        "annotation",
        "merge-badge",
        "logos/alpine",
        "logos/alpine-multi-color",
        "logos/deno",
        "brand:mark",
        "ui:glyph",
        "mdi:home",
        "mdi:download",
        "bi:stars",
        "fe:building",
        "ic:baseline-account-box",
        "ic:baseline-flag",
        "ic:baseline-star",
        "ic:outline-star",
        "ri:aliens-fill",
        "ri:home-line",
      ],
    }),
  ],

  vite: {
    plugins: [tailwindcss()],
  },
});
