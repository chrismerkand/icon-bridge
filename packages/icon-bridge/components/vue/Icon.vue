<script setup lang="ts">
import { computed, inject } from "vue";
import type { IconImport } from "../../typings/icon-import";
import type { IconName } from "../../typings/icon-name";
import { resolveIcon, escapeHtml } from "../shared/render";
import type { IconRuntime } from "../shared/runtime";
import { emptyRuntime } from "../shared/runtime";
import { registerSymbol } from "../shared/sprite-registry";
import { iconRuntimeKey } from "./context";

const props = withDefaults(
  defineProps<{
    name?: IconName;
    icon?: IconImport;
    size?: number | string;
    width?: number | string;
    height?: number | string;
    title?: string;
    desc?: string;
    inline?: boolean;
    runtime?: IconRuntime;
  }>(),
  { inline: false },
);

const inline = computed(() => props["inline"]);
const injectedRuntime = inject(iconRuntimeKey, undefined);
const activeRuntime = computed(
  () => props.runtime ?? injectedRuntime ?? emptyRuntime(),
);

const rendered = computed(() =>
  resolveIcon(
    {
      name: props.name as string | undefined,
      icon: props.icon,
      size: props.size,
      width: props.width,
      height: props.height,
      title: props.title,
      desc: props.desc,
    },
    "vue",
    activeRuntime.value,
  ),
);

if (
  !inline.value &&
  (!rendered.value.staticSprite || rendered.value.embedded)
) {
  registerSymbol(
    rendered.value.symbolId,
    rendered.value.symbolBody,
    rendered.value.symbolViewBox,
  );
}

const isSSR = typeof document === "undefined";

const spriteHtml = computed(() => {
  const r = rendered.value;
  let html = "";
  if (isSSR && (!r.staticSprite || r.embedded)) {
    html += `<symbol id="${r.symbolId}" viewBox="${r.symbolViewBox}" data-icon-symbol>${r.symbolBody}</symbol>`;
  }
  if (props.title) html += `<title>${escapeHtml(props.title)}</title>`;
  if (props.desc) html += `<desc>${escapeHtml(props.desc)}</desc>`;
  html += `<use href="${r.href}" />`;
  return html;
});

function mergeAttrs(
  base: Record<string, unknown>,
  dataAttr: { name: string; value: string } | undefined,
  extra: Record<string, unknown>,
): Record<string, unknown> {
  return {
    ...base,
    ...(dataAttr ? { [dataAttr.name]: dataAttr.value } : {}),
    ...extra,
  };
}
</script>

<template>
  <svg
    v-if="inline"
    v-bind="mergeAttrs(rendered.attrs, rendered.dataAttr, $attrs)"
    v-html="rendered.inner"
  />
  <svg
    v-else
    v-bind="mergeAttrs(rendered.attrs, rendered.dataAttr, $attrs)"
    v-html="spriteHtml"
  />
</template>
