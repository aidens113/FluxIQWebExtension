// Human-readable field labels: collapses deep structural wrapper-path prefixes
// and promotes constant word-mark chrome tags (`Sponsored`, `Best seller`,
// `Rollback`, `New listing`) to semantic labels instead of positional paths.

const CONTAINER_STEP_TAGS = new Set([
  "div", "span", "section", "article", "main", "h1", "h2", "h3", "h4", "h5", "h6"
]);
const POLYMER_WRAPPER_TAG = /^(?:ytd?-[a-z0-9-]*-renderer|ytd-video-meta-block|yt-formatted-string)$/u;

const WRAPPER_CLASS_WORDS = new Set([
  "div", "span", "row", "rows", "col", "cols", "column", "columns",
  "item", "items", "card", "cards", "result", "results", "search",
  "content", "contents", "body", "header", "head", "wrapper", "wrap",
  "container", "box", "stack", "layout", "grid", "flex", "group",
  "list", "inner", "outer", "panel", "slot", "block", "region",
  "section", "holder", "frame", "cell", "prc", "view", "tile"
]);

/** At most four whitespace-separated tokens and bounded total length so long sentences stay path-labelled. */
const COMPACT_BADGE_WORDS = /^(?=.{1,40}$)\S+(?:\s+\S+){0,3}$/u;
const OPAQUE_LEAF_STEP = /^[a-z][a-z0-9-]*(?::\d+)?$/u;

/** Splits camelCase, PascalCase, kebab-case, and snake_case tokens into lowercase words. */
function classWords(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/gu, "$1 $2")
    .split(/[-_\s]+/u)
    .map((word) => word.toLowerCase())
    .filter(Boolean);
}

function isWrapperStep(step: string): boolean {
  if (step.includes(":") || step.includes("[")) return false;
  const [rawTag, ...classes] = step.split(".");
  const lowerTag = rawTag?.toLowerCase();
  if (!lowerTag) return false;
  if (POLYMER_WRAPPER_TAG.test(lowerTag) && classes.length === 0) return true;
  if (!CONTAINER_STEP_TAGS.has(lowerTag)) return false;
  if (classes.length === 0) return true;
  return classes.every((name) => {
    const words = classWords(name);
    return words.length > 0 && words.every((word) => WRAPPER_CLASS_WORDS.has(word));
  });
}

/**
 * Collapses redundant leading structural wrapper steps on deep paths (`>= 5`
 * steps) while preserving short paths (`1..4` steps) and at least the last two
 * distinguishing steps.
 */
export function compactPathLabel(steps: readonly string[]): string {
  if (steps[4] === undefined) return steps.join(" > ");
  let start = 0;
  while (start + 2 < steps.length && isWrapperStep(steps[start]!)) {
    start += 1;
  }
  return start === 0 ? steps.join(" > ") : steps.filter((_, index) => index >= start).join(" > ");
}

/**
 * Returns the word-mark's constant chrome text as a semantic label only when
 * hashed/unclassed markup left an opaque positional leaf step (`div:1`, `span:1`)
 * and the chrome text is a short tag (`Sponsored`, `Best seller`, `Rollback`)
 * rather than an inline label ending with `:` (`Price:`) or prose. Authored
 * semantic classes like `span.flag` keep their path label (`word-marks.test.ts`).
 */
export function wordMarkBadgeLabel(words: string | undefined, pathLabel?: string): string | undefined {
  if (words === undefined || words.endsWith(":")) return undefined;
  if (pathLabel !== undefined && !OPAQUE_LEAF_STEP.test(pathLabel.split(" > ").at(-1)?.trim() ?? "")) return undefined;
  return COMPACT_BADGE_WORDS.test(words) ? words : undefined;
}
