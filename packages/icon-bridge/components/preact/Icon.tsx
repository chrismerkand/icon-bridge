/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import type { JSX } from "preact";
import type { IconImport } from "../../typings/icon-import";
import type { IconName } from "../../typings/icon-name";
import { resolveIcon, escapeHtml } from "../shared/render";
import type { IconRuntime } from "../shared/runtime";
import { emptyRuntime } from "../shared/runtime";
import { registerSymbol } from "../shared/sprite-registry";

type BaseProps = Omit<JSX.IntrinsicElements["svg"], "name"> & {
  size?: number | string;
  title?: string;
  desc?: string;
  inline?: boolean;
};

export type IconProps =
  | (BaseProps & { name: IconName; icon?: never })
  | (BaseProps & { icon: IconImport; name?: never });

type BaseWithRuntime = IconProps & {
  runtime?: IconRuntime;
};

export default function IconBase(props: BaseWithRuntime) {
  const {
    name,
    icon,
    size,
    width,
    height,
    title,
    desc,
    inline,
    runtime = emptyRuntime(),
    ...rest
  } = props;
  const {
    attrs,
    inner,
    symbolId,
    symbolBody,
    symbolViewBox,
    staticSprite,
    embedded,
    href,
    dataAttr,
  } = resolveIcon(
    {
      name: name as string | undefined,
      icon,
      size,
      width: width as number | string | undefined,
      height: height as number | string | undefined,
      title,
      desc,
    },
    "preact",
    runtime,
  );

  const dataProps = dataAttr ? { [dataAttr.name]: dataAttr.value } : {};

  if (inline) {
    return (
      <svg
        {...(attrs as JSX.IntrinsicElements["svg"])}
        {...rest}
        {...dataProps}
        dangerouslySetInnerHTML={{ __html: inner }}
      />
    );
  }

  if (!staticSprite || embedded) {
    registerSymbol(symbolId, symbolBody, symbolViewBox);
  }

  let html = "";
  if ((!staticSprite || embedded) && typeof document === "undefined") {
    html += `<symbol id="${symbolId}" viewBox="${symbolViewBox}" data-icon-symbol>${symbolBody}</symbol>`;
  }
  if (title) html += `<title>${escapeHtml(title)}</title>`;
  if (desc) html += `<desc>${escapeHtml(desc)}</desc>`;
  html += `<use href="${href}" />`;

  return (
    <svg
      {...(attrs as JSX.IntrinsicElements["svg"])}
      {...rest}
      {...dataProps}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
