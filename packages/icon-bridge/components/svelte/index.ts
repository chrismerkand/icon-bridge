import Icon from "./Icon.svelte";
import type { IconRuntime } from "../shared/runtime";

/**
 * Bind a baked runtime to the Svelte Icon component.
 * A surrounding IconProvider still merges over these defaults.
 */
export function createIcon(defaultRuntime: IconRuntime): typeof Icon {
  // Svelte 4 compiles components to classes; Svelte 5 compiles them to
  // functions. Support both shapes for the same public factory.
  if (typeof (Icon as any).prototype?.$set === "function") {
    const LegacyIcon = Icon as unknown as new (options?: any) => any;
    return class BoundIcon extends LegacyIcon {
      constructor(options: any = {}) {
        super({
          ...options,
          props: { ...options.props, bakedRuntime: defaultRuntime },
        });
      }
    } as unknown as typeof Icon;
  }

  const BoundIcon = (anchor: any, props: any) => {
    (Icon as any)(anchor, { ...props, bakedRuntime: defaultRuntime });
  };
  return BoundIcon as typeof Icon;
}

export { Icon };
export { default as IconProvider } from "./IconProvider.svelte";
