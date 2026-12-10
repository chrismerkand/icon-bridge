import { defineComponent, h, inject, provide, type PropType } from "vue";
import Icon from "./Icon.vue";
import { iconRuntimeKey } from "./context";
import type { IconRuntime } from "../shared/runtime";
import { mergeRuntimes } from "../shared/runtime";

export const IconProvider = defineComponent({
  name: "IconBridgeProvider",
  props: {
    runtime: {
      type: Object as PropType<IconRuntime>,
      required: true,
    },
  },
  setup(props, { slots }) {
    provide(iconRuntimeKey, props.runtime);
    return () => slots.default?.();
  },
});

export function useIconRuntime(): IconRuntime | undefined {
  return inject(iconRuntimeKey, undefined);
}

export function createIcon(defaultRuntime: IconRuntime) {
  return defineComponent({
    name: "IconBridgeIcon",
    inheritAttrs: false,
    setup(_, { attrs }) {
      const provided = useIconRuntime();
      return () =>
        h(Icon, {
          ...attrs,
          runtime: mergeRuntimes(defaultRuntime, provided),
        });
    },
  });
}

export { Icon };
