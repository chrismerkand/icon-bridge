# Contributing to Icon Bridge

Thanks for taking the time to contribute. This repository is a pnpm workspace containing the published integration, a playground, and the documentation site.

## Before you start

- Read the [Code of Conduct](./CODE_OF_CONDUCT.md).
- Report security issues privately as described in [SECURITY.md](./SECURITY.md).
- Search existing [issues](https://github.com/chrismerkand/icon-bridge/issues) and [discussions](https://github.com/chrismerkand/icon-bridge/discussions) before opening a new one.

## Prerequisites

- Node.js 26 (see `.nvmrc`)
- pnpm 12.28.0 (pinned in the root `package.json`)
- A recent Git that supports SHA-256 repositories (this repository uses SHA-256 object IDs)

## Repository layout

| Path                    | Purpose                                                   |
| ----------------------- | --------------------------------------------------------- |
| `packages/icon-bridge/` | Published npm package                                     |
| `apps/playground/`      | Astro app that exercises Astro and all framework adapters |
| `apps/docs/`            | Starlight documentation deployed to GitHub Pages          |

## Local setup

```sh
pnpm install
pnpm build
```

Useful commands:

```sh
pnpm dev                          # watch the package and run the playground/docs
pnpm --filter playground dev      # playground only
pnpm --filter docs dev            # docs only
pnpm lint                         # oxlint
pnpm format:check                 # oxfmt check
pnpm check                        # lint + format check
pnpm test                         # package unit tests
pnpm build                        # package + docs build
pnpm check:package                # publint + package type resolution checks
pnpm --filter playground build    # framework integration build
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
   pnpm changeset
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

- TypeScript is checked with `tsc` via `pnpm build`.
- Oxlint is enforced with `pnpm lint`; Oxfmt is checked with `pnpm format:check`. Run `pnpm format` to fix formatting.
- Keep public types and JSDoc accurate.
- Preserve the existing sprite and rendering behavior unless the change explicitly targets it.

## Documentation

Docs live in `apps/docs/src/content/docs/`. The docs site is deployed under `/icon-bridge/` on GitHub Pages. Root-relative Markdown links are prefixed automatically by `apps/docs/plugins/remark-base-path.mjs`; custom components must use `import.meta.env.BASE_URL`.

## Releases

Releases are cut from `main` after the version PR from Changesets is merged:

1. Run `pnpm changeset` and merge the resulting changeset.
2. Merge the “Version Packages” pull request.
3. Tag the release (`v<version>`) and push the tag.
4. The `Release` workflow publishes to npm using OIDC trusted publishing.

The first publish of a new package must be done manually because npm trusted publishing can only be configured after the package exists. See [RELEASING.md](./RELEASING.md).

## Attribution and licensing

This project is MIT licensed. By contributing, you agree that your contributions are licensed under the same terms. Do not remove copyright or attribution notices for third-party code or assets.
