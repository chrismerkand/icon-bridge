/// <reference path="./icon-import.d.ts" />

declare module "*?icon" {
  import type { IconImport } from "./icon-import.js";
  const icon: IconImport;
  export default icon;
}

declare module "*.svg?icon" {
  import type { IconImport } from "./icon-import.js";
  const icon: IconImport;
  export default icon;
}
