import type { JSX } from '@solidjs/web';

/** @jsxRuntime automatic */
/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, omit, Show, type Component } from 'solid-js';

import type { IconImport } from '../../typings/icon-import';
import type { IconName, IconVariant } from '../../typings/icon-name';
import type { IconRuntime } from '../shared/runtime';

import { createSsrSymbols, needsRuntimeSymbol, resolveIcon } from '../shared/render';
import { emptyRuntime } from '../shared/runtime';
import { registerSymbol } from '../shared/sprite-registry';

type BaseProps = Omit<JSX.SvgSVGAttributes<SVGSVGElement>, 'value'> & {
	size?: number | string;
	title?: string;
	desc?: string;
	inline?: boolean;
};

export type IconProps =
	| (BaseProps & { name: IconName; icon?: never; variant?: never; value?: never })
	| (BaseProps & { name: IconName; icon?: never; variant: IconVariant; value?: number })
	| (BaseProps & { icon: IconImport; name?: never; variant?: never; value?: never });

type BaseWithRuntime = IconProps & { runtime?: IconRuntime };

const IconBase: Component<BaseWithRuntime> = (props) => {
	const rest = omit(
		props,
		'name',
		'icon',
		'size',
		'width',
		'height',
		'title',
		'desc',
		'inline',
		'variant',
		'value',
		'runtime',
	);

	const resolved = createMemo(() =>
		resolveIcon(
			{
				name: props.name as string | undefined,
				variant: props.variant,
				value: props.value,
				icon: props.icon,
				inline: props.inline,
				size: props.size,
				width: props.width as number | string | undefined,
				height: props.height as number | string | undefined,
				title: props.title,
				desc: props.desc,
			},
			'solid',
			props.runtime ?? emptyRuntime(),
		),
	);

	const dataProps = createMemo(() => {
		const dataAttr = resolved().dataAttr;
		return dataAttr ? { [dataAttr.name]: dataAttr.value } : {};
	});

	const spriteHtml = createMemo(() => {
		const value = resolved();
		return (typeof document === 'undefined' ? createSsrSymbols(value.symbols) : '') + value.spriteInner;
	});

	createEffect(
		() => ({ value: resolved(), inline: props.inline }),
		({ value, inline }) => {
			if (inline) return;
			for (const symbol of value.symbols) {
				if (needsRuntimeSymbol(symbol)) {
					registerSymbol(symbol.symbolId, symbol.symbolBody, symbol.symbolViewBox);
				}
			}
		},
	);

	return (
		<Show
			when={!props.inline}
			fallback={<svg {...resolved().attrs} {...rest} {...dataProps()} innerHTML={resolved().inner} />}
		>
			<svg {...resolved().attrs} {...rest} {...dataProps()} innerHTML={spriteHtml()} />
		</Show>
	);
};

export default IconBase;
