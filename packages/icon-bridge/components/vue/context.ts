import type { InjectionKey } from "vue";
import type { IconRuntime } from "../shared/runtime";

export const iconRuntimeKey: InjectionKey<IconRuntime> = Symbol(
  "icon-bridge-runtime",
);
