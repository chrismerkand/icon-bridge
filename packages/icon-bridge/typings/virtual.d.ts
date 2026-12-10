declare module "virtual:icon-bridge" {
  import type {
    IconBridgeCollectionMap,
    IconBridgeConfig,
    IconRuntime,
  } from "./integration.js";

  const icons: IconBridgeCollectionMap;
  export default icons;
  export const config: IconBridgeConfig;
  export const runtime: IconRuntime;
}
