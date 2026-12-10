import {
  createContext,
  createElement,
  useContext,
  type ReactNode,
} from "react";
import IconBase, { type IconProps } from "./Icon";
import type { IconRuntime } from "../shared/runtime";
import { emptyRuntime, mergeRuntimes } from "../shared/runtime";

const IconRuntimeContext = createContext<IconRuntime | undefined>(undefined);

export function IconProvider(props: {
  runtime: IconRuntime;
  children?: ReactNode;
}) {
  return createElement(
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
    return createElement(IconBase, {
      ...props,
      runtime: mergeRuntimes(defaultRuntime, provided),
    });
  };
}

export function Icon(props: IconProps) {
  const runtime = useIconRuntime() ?? emptyRuntime();
  return createElement(IconBase, { ...props, runtime });
}

export type { IconProps };
