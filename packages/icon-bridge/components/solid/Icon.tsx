/** @jsxRuntime automatic */
/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, omit, Show, type Component } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { IconImport } from "../../typings/icon-import";
import type { IconName } from "../../typings/icon-name";
import { resolveIcon, escapeHtml } from "../shared/render";
import type { IconRuntime } from "../shared/runtime";
import { emptyRuntime } from "../shared/runtime";
import { registerSymbol } from "../shared/sprite-registry";

type BaseProps = JSX.SvgSVGAttributes<SVGSVGElement> & {
  size?: number | string;
  title?: string;
  desc?: string;
  inline?: boolean;
};

export type IconProps =
  | (BaseProps & { name: IconName; icon?: never })
  | (BaseProps & { icon: IconImport; name?: never });

type BaseWithRuntime = IconProps & { runtime?: IconRuntime };

const IconBase: Component<BaseWithRuntime> = (props) => {
  const rest = omit(
    props,
    "name",
    "icon",
    "size",
    "width",
    "height",
    "title",
    "desc",
    "inline",
    "runtime",
  );

  const resolved = createMemo(() =>
    resolveIcon(
      {
        name: props.name as string | undefined,
        icon: props.icon,
        size: props.size,
        width: props.width as number | string | undefined,
        height: props.height as number | string | undefined,
        title: props.title,
        desc: props.desc,
      },
      "solid",
      props.runtime ?? emptyRuntime(),
    ),
  );

  const dataProps = createMemo(() => {
    const dataAttr = resolved().dataAttr;
    return dataAttr ? { [dataAttr.name]: dataAttr.value } : {};
  });

  const spriteHtml = createMemo(() => {
    const value = resolved();
    let html = "";

    if (
      (!value.staticSprite || value.embedded) &&
      typeof document === "undefined"
    ) {
      html += `<symbol id="${value.symbolId}" viewBox="${value.symbolViewBox}" data-icon-symbol>${value.symbolBody}</symbol>`;
    }
    if (props.title) {
      html += `<title>${escapeHtml(props.title)}</title>`;
    }
    if (props.desc) {
      html += `<desc>${escapeHtml(props.desc)}</desc>`;
    }
    html += `<use href="${value.href}" />`;

    return html;
  });

  createEffect(
    () => {
      const value = resolved();
      return {
        value,
        inline: props.inline,
        staticSprite: value.staticSprite,
        embedded: value.embedded,
      };
    },
    ({ value, inline, staticSprite, embedded }) => {
      if (!inline && (!staticSprite || embedded)) {
        registerSymbol(value.symbolId, value.symbolBody, value.symbolViewBox);
      }
    },
  );

  return (
    <Show
      when={!props.inline}
      fallback={
        <svg
          {...resolved().attrs}
          {...rest}
          {...dataProps()}
          innerHTML={resolved().inner}
        />
      }
    >
      <svg
        {...resolved().attrs}
        {...rest}
        {...dataProps()}
        innerHTML={spriteHtml()}
      />
    </Show>
  );
};

export default IconBase;
