<script lang="ts">
  import type { IconImport } from "../../typings/icon-import";
  import type { IconName } from "../../typings/icon-name";
  import { resolveIcon, escapeHtml } from "../shared/render";
  import type { IconRuntime } from "../shared/runtime";
  import { emptyRuntime, mergeRuntimes } from "../shared/runtime";
  import { registerSymbol } from "../shared/sprite-registry";
  import { getIconRuntime } from "./context";

  export let name: IconName | undefined = undefined;
  export let icon: IconImport | undefined = undefined;
  export let size: number | string | undefined = undefined;
  export let width: number | string | undefined = undefined;
  export let height: number | string | undefined = undefined;
  export let title: string | undefined = undefined;
  export let desc: string | undefined = undefined;
  export let inline: boolean | undefined = undefined;
  export let variant: IconVariant | undefined = undefined;
  export let runtime: IconRuntime | undefined = undefined;
  export let bakedRuntime: IconRuntime | undefined = undefined;

  const contextRuntime = getIconRuntime();

  $: effectiveRuntime =
    runtime ??
    (bakedRuntime
      ? mergeRuntimes(bakedRuntime, contextRuntime)
      : contextRuntime) ??
    emptyRuntime();

  $: resolved = resolveIcon(
    { name: name as string | undefined, variant, icon, size, width, height, title, desc },
    "svelte",
    effectiveRuntime,
  );

  $: dataAttrObj = resolved.dataAttr
    ? { [resolved.dataAttr.name]: resolved.dataAttr.value }
    : {};

  $: if (!inline && (!resolved.staticSprite || resolved.embedded)) {
    registerSymbol(
      resolved.symbolId,
      resolved.symbolBody,
      resolved.symbolViewBox,
    );
  }

  let isSSR = typeof document === "undefined";

  $: spriteHtml =
    (isSSR && (!resolved.staticSprite || resolved.embedded)
      ? `<symbol id="${resolved.symbolId}" viewBox="${resolved.symbolViewBox}" data-icon-symbol>${resolved.symbolBody}</symbol>`
      : "") +
    (title ? `<title>${escapeHtml(title)}</title>` : "") +
    (desc ? `<desc>${escapeHtml(desc)}</desc>` : "") +
    `<use href="${resolved.href}" />`;
</script>

{#if inline}
<svg {...resolved.attrs} {...$$restProps} {...dataAttrObj}>
  {@html resolved.inner}
</svg>
{:else}
<svg
  {...resolved.attrs}
  {...$$restProps}
  {...dataAttrObj}
>
  {@html spriteHtml}
</svg>
{/if}
