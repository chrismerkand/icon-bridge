# icon-bridge

## 0.9.0

### Minor Changes

- [#24](https://github.com/chrismerkand/icon-bridge/pull/24) [`ba63bc0`](https://github.com/chrismerkand/icon-bridge/commit/ba63bc0dffee1c3b85287319f3c5b6f59a6ce3dd016f94b8c946e579ff7b7a85) Thanks [@chrismerkand](https://github.com/chrismerkand)! - Add named icon variants through the `variants` config and the `variant` component prop. Variant targets are automatically included in generated sprites and types.

  Add partial fill support through the `value` prop (`0`–`1`), rendering a clipped variant layer over the base icon for fractional values. Partial fill requires matching base/variant geometry and `viewBox`.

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
