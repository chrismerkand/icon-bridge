declare global {
	namespace IconBridge {
		/**
		 * Augmented by the Astro integration or Vite plugin when icon names are
		 * generated. Empty means no generated union is available.
		 */
		interface GeneratedIconNames {}
		/**
		 * Augmented with configured variant names. Empty means no generated
		 * variant union is available.
		 */
		interface GeneratedIconVariants {}
	}
}

export type IconName = keyof IconBridge.GeneratedIconNames extends never ? string : keyof IconBridge.GeneratedIconNames;
export type IconVariant = keyof IconBridge.GeneratedIconVariants extends never
	? string
	: keyof IconBridge.GeneratedIconVariants;
