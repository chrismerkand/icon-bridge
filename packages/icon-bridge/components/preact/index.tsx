import { createContext, h, type ComponentChildren } from "preact";
import { useContext } from "preact/hooks";
import IconBase, { type IconProps } from "./Icon";
import type { IconRuntime } from "../shared/runtime";
import { emptyRuntime, mergeRuntimes } from "../shared/runtime";

const IconRuntimeContext = createContext<IconRuntime | undefined>(undefined);

export function IconProvider(props: {
  runtime: IconRuntime;
  children?: ComponentChildren;
}) {
  return h(
    IconRuntimeContext.Provider,
    { value: props.runtime },
    props.children,
  );
}

export function useIconRuntime(): IconRuntime | undefined {
  return useContext(IconRuntimeContext);
}

export function createIcon(defaultRuntime: IconRuntime) {
  return function BoundIcon(props: IconProps) {
    const provided = useIconRuntime();
    return h(IconBase, {
      ...props,
      runtime: mergeRuntimes(defaultRuntime, provided),
    });
  };
}

export function Icon(props: IconProps) {
  const runtime = useIconRuntime() ?? emptyRuntime();
  return h(IconBase, { ...props, runtime });
}

export type { IconProps };
