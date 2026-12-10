function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const rows = a.length + 1;
  const cols = b.length + 1;
  let previous = new Array<number>(cols);
  let current = new Array<number>(cols);

  for (let j = 0; j < cols; j++) previous[j] = j;

  for (let i = 1; i < rows; i++) {
    current[0] = i;
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        previous[j]! + 1,
        current[j - 1]! + 1,
        previous[j - 1]! + cost,
      );
    }
    [previous, current] = [current, previous];
  }

  return previous[cols - 1]!;
}

/** Return a close-enough candidate, or undefined when no candidate is useful. */
export function closestName(
  candidates: Iterable<string>,
  target: string,
): string | undefined {
  const maxDistance = target.length <= 4 ? 1 : 2;
  const normalizedTarget = target.toLowerCase();
  let best: string | undefined;
  let bestDistance = maxDistance + 1;

  for (const candidate of candidates) {
    const distance = editDistance(candidate.toLowerCase(), normalizedTarget);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }

  return bestDistance <= maxDistance ? best : undefined;
}
