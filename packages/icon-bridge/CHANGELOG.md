# icon-bridge

## 0.8.1

### Patch Changes

- [`a448604`](https://github.com/chrismerkand/icon-bridge/commit/a448604aec1f422a96200b35878fc4c815ceea2dc7540a4c94ab164aa0a71efb) Thanks [@chrismerkand](https://github.com/chrismerkand)! - Refresh repository tooling and formatting. No runtime API changes.

## 0.8.0

### Minor Changes

- [`8947d3d`](https://github.com/chrismerkand/icon-bridge/commit/8947d3dc64b0490fedc3e3a08ca75c7f7ad5d04ad2cac5526e2bece5f434a041) Thanks [@chrismerkand](https://github.com/chrismerkand)! - Add `sprite.mode: "embedded"` for component libraries, rename the default runtime
  mode from `inline` to `dynamic`, and remove external sprite output through
  `sprite.mode: "external"`, `fileName`, and `basePath`.

  `?icon` imports are now precompiled with symbol bodies and viewBoxes so prebuilt
  sprite modes can render them without runtime icon data.
