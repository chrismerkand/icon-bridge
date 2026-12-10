# Documentation site

[Starlight](https://starlight.astro.build) site for **Icon Bridge**: guides and reference for the `icon-bridge` package. Content lives under **`src/content/docs/`** as `.md`/`.mdx` files; navigation and branding are set in **`astro.config.mjs`**.

## Commands

From the **repository root** (after `pnpm install` at the root):

```sh
pnpm --filter docs dev
```

```sh
pnpm --filter docs build
```

```sh
pnpm --filter docs preview
```

Or run the same `dev`, `build`, and `preview` scripts from **`apps/docs/`**. The dev server URL is printed in the terminal (Starlight’s default is `http://localhost:4321`).

## Layout

| Path                    | Role                                                                    |
| ----------------------- | ----------------------------------------------------------------------- |
| `src/content/docs/`     | Documentation pages and nested sections (`guides/`, `reference/`, etc.) |
| `src/content.config.ts` | Content collection config for Starlight                                 |
| `public/`               | Static assets (for example favicons)                                    |
| `astro.config.mjs`      | Starlight integration: title, sidebar, social links                     |

## Related

- Package source and npm-focused docs: [`packages/icon-bridge`](../packages/icon-bridge/README.md)
- Monorepo overview: [root `README.md`](../README.md)

For Starlight-specific topics (frontmatter, custom components, sidebar patterns), see the [Starlight documentation](https://starlight.astro.build/).
