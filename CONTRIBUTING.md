# Contributing to Icon Bridge

Thanks for taking the time to contribute. This repository is a Bun workspace containing the published integration, a playground, and the documentation site.

## Before you start

- Read the [Code of Conduct](./CODE_OF_CONDUCT.md).
- Report security issues privately as described in [SECURITY.md](./SECURITY.md).
- Search existing [issues](https://github.com/chrismerkand/icon-bridge/issues) and [discussions](https://github.com/chrismerkand/icon-bridge/discussions) before opening a new one.

## Prerequisites

- Node.js 26 (see `.nvmrc`)
- Bun 1.4.5 (pinned in `.bun-version`)
- A recent Git that supports SHA-256 repositories (this repository uses SHA-256 object IDs)

## Repository layout

| Path                    | Purpose                                                   |
| ----------------------- | --------------------------------------------------------- |
| `packages/icon-bridge/` | Published npm package                                     |
| `apps/playground/`      | Astro app that exercises Astro and all framework adapters |
| `apps/docs/`            | Starlight documentation deployed to GitHub Pages          |

## Local setup

```sh
bun install
bun run build
```

Useful commands:

```sh
bun run dev                          # watch the package and run the playground/docs
bun --filter playground dev      # playground only
bun --filter docs dev            # docs only
bun run lint                         # oxlint
bun run format:check                 # oxfmt check
bun run check                        # lint + format check
bun run test                         # package unit tests
bun run build                        # package + docs build
bun run check:package                # publint + package type resolution checks
bun --filter playground build    # framework integration build
```

Before publishing or changing package contents, verify the tarball:

```sh
cd packages/icon-bridge
npm pack --dry-run
```

## Making a change

1. Create a branch from `main`.
2. Keep the change focused. Update tests and documentation when behavior changes.
3. Run the relevant checks locally.
4. Add a changeset for user-facing changes:

   ```sh
   bunx changeset
   ```

   Choose the package and the semver bump. Write the changeset from the user's perspective. Do not edit `CHANGELOG.md` by hand; Changesets owns it.

5. Open a pull request. `main` requires a pull request and passing CI, so direct pushes are not allowed.

## Commit messages

Use conventional commit prefixes where practical:

- `feat:` new functionality
- `fix:` bug fixes
- `docs:` documentation only
- `test:` test-only changes
- `chore:` maintenance
- `refactor:` internal restructuring

Add `!` for breaking changes, for example `feat!: change the public API`.

## Code style

- TypeScript is checked with `tsc` via `bun run build`.
- Oxlint is enforced with `bun run lint`; Oxfmt is checked with `bun run format:check`. Run `bun run format` to fix formatting.
- Keep public types and JSDoc accurate.
- Preserve the existing sprite and rendering behavior unless the change explicitly targets it.

## Documentation

Docs live in `apps/docs/src/content/docs/`. The docs site is deployed under `/icon-bridge/` on GitHub Pages. Root-relative Markdown links are prefixed automatically by `apps/docs/plugins/remark-base-path.mjs`; custom components must use `import.meta.env.BASE_URL`.

## Releases

Releases are cut from `main` after the version PR from Changesets is merged:

1. Run `bunx changeset` and merge the resulting changeset.
2. Merge the “Version Packages” pull request.
3. Tag the release (`v<version>`) and push the tag.
4. The `Release` workflow publishes to npm using OIDC trusted publishing.

The first publish of a new package must be done manually because npm trusted publishing can only be configured after the package exists. See [RELEASING.md](./RELEASING.md).

## Attribution and licensing

This project is MIT licensed. By contributing, you agree that your contributions are licensed under the same terms. Do not remove copyright or attribution notices for third-party code or assets.
