---
"icon-bridge": minor
---

Add `sprite.mode: "embedded"` for component libraries, rename the default runtime
mode from `inline` to `dynamic`, and remove external sprite output through
`sprite.mode: "external"`, `fileName`, and `basePath`.

`?icon` imports are now precompiled with symbol bodies and viewBoxes so prebuilt
sprite modes can render them without runtime icon data.
