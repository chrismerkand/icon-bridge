/**
 * Icon JSON from `import icon from "*.svg?icon"` (Iconify-compatible).
 * Shipped from this package so apps do not need `@iconify/types` for `?icon` typings.
 */
export interface IconImport {
  body: string;
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  rotate?: number;
  hFlip?: boolean;
  vFlip?: boolean;
  /** Precomputed by the build plugin so the runtime does not need to hash. */
  symbolId?: string;
  /** Content hash used by the build plugin to create `symbolId`. */
  contentHash?: string;
  /** Precompiled symbol body. Present when imported through the Vite plugin. */
  symbolBody?: string;
  /** Precompiled viewBox. Present when imported through the Vite plugin. */
  symbolViewBox?: string;
}
