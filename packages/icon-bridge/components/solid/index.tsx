/** @jsxRuntime automatic */
/** @jsxImportSource @solidjs/web */
import {
  createComponent,
  createContext,
  merge,
  useContext,
  type Component,
  type Element,
} from "solid-js";
import IconBase, { type IconProps } from "./Icon";
import type { IconRuntime } from "../shared/runtime";
import { emptyRuntime, mergeRuntimes } from "../shared/runtime";

const IconRuntimeContext = createContext<IconRuntime | null>(null);

export function IconProvider(props: {
  runtime: IconRuntime;
  children?: Element;
}) {
  return createComponent(IconRuntimeContext, {
    value: props.runtime,
    get children() {
      return props.children;
    },
  });
}

export function useIconRuntime(): IconRuntime | undefined {
  return useContext(IconRuntimeContext) ?? undefined;
}

export function createIcon(defaultRuntime: IconRuntime): Component<IconProps> {
  const BoundIcon: Component<IconProps> = (props) => {
    const provided = useIconRuntime();
    return createComponent(
      IconBase,
      merge(props, { runtime: mergeRuntimes(defaultRuntime, provided) }),
    );
  };
  return BoundIcon;
}

const Icon: Component<IconProps> = (props) => {
  const runtime = useIconRuntime() ?? emptyRuntime();
  return createComponent(IconBase, merge(props, { runtime }));
};

export { Icon };
export type { IconProps };
