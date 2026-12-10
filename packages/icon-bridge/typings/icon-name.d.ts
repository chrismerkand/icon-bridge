declare global {
  namespace IconBridge {
    /**
     * Augmented by the Astro integration or Vite plugin when icon names are
     * generated. Empty means no generated union is available.
     */
    interface GeneratedIconNames {}
  }
}

export type IconName = keyof IconBridge.GeneratedIconNames extends never
  ? string
  : keyof IconBridge.GeneratedIconNames;
