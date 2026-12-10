import { getContext, setContext } from "svelte";
import type { IconRuntime } from "../shared/runtime";

const runtimeKey = Symbol("icon-bridge-runtime");

export function setIconRuntime(runtime: IconRuntime): void {
  setContext(runtimeKey, runtime);
}

export function getIconRuntime(): IconRuntime | undefined {
  return getContext<IconRuntime | undefined>(runtimeKey);
}
