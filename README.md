# Icon Bridge

**One icon system. Every framework.**

Icon Bridge is a framework-first icon runtime for React, Vue, Svelte, Preact,
and Solid, with an Astro integration and island entries. It connects local SVG
assets, Iconify collections, and framework components through optimized shared
SVG sprites.

[![npm version](https://img.shields.io/npm/v/icon-bridge?color=blue)](https://www.npmjs.com/package/icon-bridge)
[![npm downloads](https://img.shields.io/npm/dm/icon-bridge)](https://www.npmjs.com/package/icon-bridge)
[![license](https://img.shields.io/npm/l/icon-bridge)](./LICENSE)

Icons are optimized ahead of rendering, non-inline icons share a sprite, and
framework libraries can ship a baked runtime without Astro.

**Install**

```sh
pnpm add icon-bridge
```

Full setup, configuration, and API details are in the [**package README**](./packages/icon-bridge/README.md).

---

## This repository

A **pnpm workspace** with the npm package, a manual test app, and documentation site sources.

| Path                                              | Role                                                                                          |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| [`packages/icon-bridge`](./packages/icon-bridge/) | npm package `icon-bridge`                                                                     |
| [`apps/playground/`](./apps/playground/)          | Astro app used to exercise the integration ([playground README](./apps/playground/README.md)) |
| [`apps/docs/`](./apps/docs/)                      | [Starlight](https://starlight.astro.build) docs site (private package in this repo)           |

**Repository:** [github.com/chrismerkand/icon-bridge](https://github.com/chrismerkand/icon-bridge) · **Issues:** [github.com/chrismerkand/icon-bridge/issues](https://github.com/chrismerkand/icon-bridge/issues) · **Docs:** [chrismerkand.github.io/icon-bridge](https://chrismerkand.github.io/icon-bridge/)

## Developing locally

Requires Node.js 26 (see `.nvmrc`) and [pnpm](https://pnpm.io) (version pinned in root `package.json`).

```sh
pnpm install
```

```sh
pnpm dev
```

Runs `dev` in every workspace app that defines it (integration build watch, playground, docs, etc.). To run only the playground or docs:

```sh
pnpm --filter playground dev
```

```sh
pnpm --filter docs dev
```

Build the package and docs together (as in root `scripts.build`):

```sh
pnpm build
```

```sh
npm run build
```

The root script runs filtered builds for `icon-bridge` and `docs`; it invokes **pnpm** internally, so [pnpm](https://pnpm.io) must be available on your `PATH`.

Formatting and linting:

```sh
pnpm format
```

```sh
pnpm lint
```

```sh
pnpm check
```

`pnpm check` runs both the oxlint and oxfmt checks.

## Contributing

Read [`CONTRIBUTING.md`](./CONTRIBUTING.md) before opening a pull request. This project follows the [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md), and security issues should be reported privately as described in [`SECURITY.md`](./SECURITY.md).

Maintainers can find the release process in [`RELEASING.md`](./RELEASING.md).

## License

MIT — see [`LICENSE`](./LICENSE) and [`packages/icon-bridge/package.json`](./packages/icon-bridge/package.json).
