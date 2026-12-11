# Releasing

The package is versioned with [Changesets](https://github.com/changesets/changesets) and published to npm from GitHub Actions using OIDC trusted publishing.

## Versioning

1. Add a changeset for user-facing changes:

   ```sh
   bunx changeset
   ```

2. Merge the changeset into `main`.
3. The Changesets bot opens a **Version Packages** pull request.
4. Review and merge it. The package version and `CHANGELOG.md` are updated.

## First publish

npm trusted publishing can only be configured after a package exists, so the first publish is manual.

```sh
cd packages/icon-bridge
bun run build
npm publish --access public
```

Then configure the trusted publisher for the `Release` workflow:

```sh
npx -y npm@latest trust github icon-bridge \
  --repo chrismerkand/icon-bridge \
  --file release.yml \
  --allow-publish
```

Create the first GitHub release:

```sh
cd ../..
git tag v0.7.0
git push origin v0.7.0
gh release create v0.7.0 --generate-notes
```

The `Release` workflow checks npm before publishing, so pushing the tag after a manual publish is safe — it detects that `0.7.0` already exists and skips the publish step.

## Subsequent releases

1. Merge the version pull request.
2. Push a tag matching the package version:

   ```sh
   git tag v0.7.1
   git push origin v0.7.1
   ```

3. Create the GitHub release:

   ```sh
   gh release create v0.7.1 --generate-notes
   ```

4. The `Release` workflow publishes the package with provenance.

## Manual fallback

If the workflow is unavailable, publish locally after authenticating:

```sh
cd packages/icon-bridge
bun run test
bun run build
npm publish --access public
```
