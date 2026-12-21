/** @jsxRuntime automatic */
/** @jsxImportSource react */
import type { SVGProps } from 'react';

import type { IconImport } from '../../typings/icon-import';
import type { IconName, IconVariant } from '../../typings/icon-name';
import type { IconRuntime } from '../shared/runtime';

import { createSsrSymbols, needsRuntimeSymbol, resolveIcon } from '../shared/render';
import { emptyRuntime } from '../shared/runtime';
import { registerSymbol } from '../shared/sprite-registry';

type BaseProps = Omit<SVGProps<SVGSVGElement>, 'name' | 'ref' | 'value'> & {
	size?: number | string;
	title?: string;
	desc?: string;
	inline?: boolean;
};

export type IconProps =
	| (BaseProps & { name: IconName; icon?: never; variant?: never; value?: never })
	| (BaseProps & { name: IconName; icon?: never; variant: IconVariant; value?: number })
	| (BaseProps & { icon: IconImport; name?: never; variant?: never; value?: never });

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
		variant,
		value,
		runtime = emptyRuntime(),
		...rest
	} = props;
	const { attrs, inner, symbols, spriteInner, dataAttr } = resolveIcon(
		{
			name: name as string | undefined,
			variant,
			value,
			icon,
			inline,
			size,
			width: width as number | string | undefined,
			height: height as number | string | undefined,
			title,
			desc,
		},
		'react',
		runtime,
	);

	const dataProps = dataAttr ? { [dataAttr.name]: dataAttr.value } : {};

	if (inline) {
		return (
			<svg
				{...(attrs as SVGProps<SVGSVGElement>)}
				{...rest}
				{...dataProps}
				dangerouslySetInnerHTML={{ __html: inner }}
			/>
		);
	}

	for (const symbol of symbols) {
		if (needsRuntimeSymbol(symbol)) {
			registerSymbol(symbol.symbolId, symbol.symbolBody, symbol.symbolViewBox);
		}
	}

	const html = (typeof document === 'undefined' ? createSsrSymbols(symbols) : '') + spriteInner;

	return (
		<svg {...(attrs as SVGProps<SVGSVGElement>)} {...rest} {...dataProps} dangerouslySetInnerHTML={{ __html: html }} />
	);
}
