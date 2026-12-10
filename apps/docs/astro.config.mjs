// @ts-check
import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import starlight from "@astrojs/starlight";
import sitemap from "@astrojs/sitemap";
import iconBridge from "icon-bridge";
import { remarkBasePath } from "./plugins/remark-base-path.mjs";

const base = "/icon-bridge";
const docsUrl = "https://chrismerkand.github.io";

// https://starlight.astro.build/reference/configuration/
export default defineConfig({
  site: docsUrl,
  base,
  markdown: {
    processor: unified({
      remarkPlugins: [[remarkBasePath, { base }]],
    }),
  },
  integrations: [
    iconBridge({ selection: "all" }),
    starlight({
      title: "Icon Bridge",
      description:
        "One icon system. Every framework. A framework-first icon runtime for React, Vue, Svelte, Preact, Solid, and Astro, with optimized shared SVG sprites.",
      head: [
        {
          tag: "link",
          attrs: {
            rel: "apple-touch-icon",
            href: `${base}/apple-touch-icon.png`,
          },
        },
        {
          tag: "meta",
          attrs: {
            property: "og:image",
            content: `${docsUrl}${base}/og-image.png`,
          },
        },
        { tag: "meta", attrs: { property: "og:image:width", content: "1200" } },
        { tag: "meta", attrs: { property: "og:image:height", content: "630" } },
        { tag: "meta", attrs: { property: "og:type", content: "website" } },
        {
          tag: "meta",
          attrs: { name: "twitter:card", content: "summary_large_image" },
        },
        {
          tag: "meta",
          attrs: {
            name: "twitter:image",
            content: `${docsUrl}${base}/og-image.png`,
          },
        },
        {
          tag: "script",
          attrs: { type: "application/ld+json" },
          content: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: "icon-bridge",
            url: `${docsUrl}${base}/`,
            applicationCategory: "DeveloperApplication",
            operatingSystem: "Any",
            description:
              "A framework-first icon runtime for React, Vue, Svelte, Preact, Solid, and Astro, with optimized shared SVG sprites.",
            license: "https://opensource.org/licenses/MIT",
            codeRepository: "https://github.com/chrismerkand/icon-bridge",
          }),
        },
      ],
      customCss: [
        "@fontsource-variable/plus-jakarta-sans",
        "@fontsource-variable/jetbrains-mono",
        "./src/styles/custom.css",
      ],
      components: {
        Hero: "./src/components/Hero.astro",
        SiteTitle: "./src/components/SiteTitle.astro",
      },
      expressiveCode: {
        themes: ["github-dark", "github-light"],
        styleOverrides: {
          borderRadius: "0.85rem",
          codeFontFamily:
            "'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, monospace",
          codeFontSize: "0.8125rem",
          codeBackground: ({ theme }) =>
            theme.type === "dark" ? "#07111f" : "#fbf7ef",
        },
      },
      social: [
        {
          icon: "github",
          label: "GitHub",
          href: "https://github.com/chrismerkand/icon-bridge",
        },
      ],
      sidebar: [
        {
          label: "Start",
          items: [
            { label: "Overview", link: "/" },
            { label: "Getting Started", link: "/getting-started/" },
            { label: "Features", link: "/features/" },
          ],
        },
        {
          label: "Framework guides",
          items: [
            { label: "Framework entries", link: "/guides/pure-frameworks/" },
            { label: "Sprite modes", link: "/guides/sprite-modes/" },
            { label: "Local & Iconify icons", link: "/guides/customization/" },
            { label: "SVG imports (?icon)", link: "/guides/icon-imports/" },
            { label: "CSS & styling", link: "/guides/styling/" },
            { label: "Deployment & SSR bundles", link: "/guides/deployment/" },
            { label: "Troubleshooting", link: "/guides/troubleshooting/" },
          ],
        },
        {
          label: "Astro",
          items: [
            { label: "Astro integration", link: "/guides/astro-integration/" },
            { label: "Astro Icon component", link: "/guides/components/" },
            { label: "Framework icons in Astro", link: "/guides/frameworks/" },
          ],
        },
        {
          label: "Reference",
          items: [{ autogenerate: { directory: "reference" } }],
        },
        {
          label: "Project",
          items: [{ label: "Credits", link: "/acknowledgements/" }],
        },
      ],
    }),
    sitemap(),
  ],
});
