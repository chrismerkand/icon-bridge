export function registerSymbol(
  id: string,
  body: string,
  viewBox: string,
): boolean {
  if (typeof document === "undefined") return false;
  ensureClientSprite();
  const sprite = document.getElementById(
    "icon-sprite",
  ) as unknown as SVGSVGElement;
  if (!sprite) return false;

  removeFallbackSymbols(id, sprite);

  const existing = sprite.querySelector(
    `[id="${id.replace(/[!"#$%&'()*+,./:;<=>?@[\]^`{|}~]/g, "\\$&")}"]`,
  );
  if (existing) return false;
  const symbol = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "symbol",
  );
  symbol.id = id;
  symbol.setAttribute("viewBox", viewBox);
  symbol.setAttribute("data-icon-symbol", "");
  symbol.innerHTML = body;
  sprite.appendChild(symbol);
  return true;
}

/**
 * Remove SSR fallback symbols rendered inside individual icon SVGs.
 * This keeps the page free of duplicate IDs after hydration.
 */
function removeFallbackSymbols(id: string, sprite: SVGSVGElement): void {
  for (const symbol of document.querySelectorAll("symbol")) {
    if (symbol.id === id && symbol.parentNode !== sprite) {
      symbol.remove();
    }
  }
}

function ensureClientSprite(): void {
  if (document.getElementById("icon-sprite")) return;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.id = "icon-sprite";
  svg.setAttribute("aria-hidden", "true");
  svg.style.display = "none";
  document.body.insertBefore(svg, document.body.firstChild);
}
