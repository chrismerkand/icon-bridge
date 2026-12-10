/**
 * Prefix root-relative Markdown links and images with Astro's `base` path.
 *
 * Starlight respects `base` for navigation, but content links are left
 * untouched so authors can link outside the docs subpath. This project only
 * links to its own pages, so prefix them automatically for GitHub Pages.
 */
export function remarkBasePath({ base = "/" } = {}) {
  const prefix = base === "/" ? "" : base.replace(/\/$/, "");

  return (tree) => {
    if (!prefix) return;
    walk(tree);
  };

  function walk(node) {
    if (!node || typeof node !== "object") return;

    if (
      (node.type === "link" || node.type === "image") &&
      typeof node.url === "string" &&
      node.url.startsWith("/") &&
      !node.url.startsWith("//") &&
      !node.url.startsWith(`${prefix}/`)
    ) {
      node.url = `${prefix}${node.url}`;
    }

    if (Array.isArray(node.children)) {
      for (const child of node.children) walk(child);
    }
  }
}
