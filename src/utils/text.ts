/** Normalization used only for evidence matching and conflict grouping. */
export function normalizeForCompare(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/[\u201c\u201d\u201e]/g, '"')
    .replace(/[\u2018\u2019\u201a]/g, "'")
    .replace(/[\u2013\u2014]/g, "-")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export const MIN_EXCERPT = 8;
export const MAX_EXCERPT = 300;

/** True when the quoted evidence really appears in the cited source text. */
export function excerptGrounded(excerpt: string, sourceText: string): boolean {
  const needle = normalizeForCompare(excerpt);
  if (needle.length < MIN_EXCERPT || needle.length > MAX_EXCERPT) return false;
  return normalizeForCompare(sourceText).includes(needle);
}

export function truncate(input: string, max: number): string {
  if (input.length <= max) return input;
  return `${input.slice(0, Math.max(0, max - 1))}\u2026`;
}

export function distinctNormalized(values: string[]): string[] {
  return Array.from(new Set(values.map(normalizeForCompare)));
}
