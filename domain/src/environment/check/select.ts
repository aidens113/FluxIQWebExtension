import type { EnvironmentActionCall, EnvironmentView } from "@fluxiq/contracts/environment-nodes";

type SortDirection = "asc" | "desc" | "newest" | "oldest";

type SemanticProfile = {
  readonly tokens: ReadonlySet<string>;
  readonly directions: ReadonlySet<SortDirection>;
};

const WRAPPED_QUOTES = /^(["'`])[\s\S]*\1$/u;
const HAS_LETTER = /\p{L}/u;
const SEPARATOR_PUNCTUATION = /[:,\-\u2013\u2014/()[\]]+/gu;
const FILLER_STOPWORDS = new Set(["by", "the", "of", "most", "sort", "order", "first"]);
const FOUR_PLUS_LETTERS = /^[a-z]{4,}$/u;
const FIVE_PLUS_LETTERS = /^[a-z]{5,}$/u;

const OPPOSITE_DIRECTION: Record<SortDirection, SortDirection> = {
  asc: "desc",
  desc: "asc",
  newest: "oldest",
  oldest: "newest"
};

const DIRECTION_PHRASES: ReadonlyArray<readonly [RegExp, SortDirection]> = [
  [/\b(?:lowest\s+(?:to\s+)?highest|low\s+(?:to\s+)?high|a\s+(?:to\s+)?z)\b/gu, "asc"],
  [/\b(?:highest\s+(?:to\s+)?lowest|high\s+(?:to\s+)?low|z\s+(?:to\s+)?a)\b/gu, "desc"],
  [/\bnew(?:est)?\s+(?:to\s+)?old(?:est)?\b/gu, "newest"],
  [/\bold(?:est)?\s+(?:to\s+)?new(?:est)?\b/gu, "oldest"],
  [/\b(?:ascending|asc|lowest|low)\b/gu, "asc"],
  [/\b(?:descending|desc|highest|high)\b/gu, "desc"],
  [/\b(?:newest|new|recent|recently|latest)\b/gu, "newest"],
  [/\b(?:oldest|old|earliest)\b/gu, "oldest"]
];

const CANONICAL_STEMS = new Map<string, string>([
  ["popular", "popular"],
  ["popularity", "popular"],
  ["relevance", "relevance"],
  ["relevant", "relevance"],
  ["rating", "rating"],
  ["ratings", "rating"],
  ["rated", "rating"],
  ["featured", "featured"],
  ["recommended", "featured"],
  ["alphabetical", "alphabetical"],
  ["alphabetically", "alphabetical"],
  ["alphabetic", "alphabetical"]
]);

const STEM_SUFFIXES: ReadonlyArray<readonly [string, string]> = [
  ["ically", "ic"],
  ["ance", "ant"],
  ["ence", "ent"],
  ["ity", ""],
  ["ies", "y"],
  ["ied", "y"],
  ["ing", ""],
  ["est", ""],
  ["ly", ""],
  ["ed", ""],
  ["es", ""],
  ["s", ""]
];

function normalizeLabel(raw: string): string {
  return raw.replace(/\s+/gu, " ").trim();
}

function stemToken(token: string): string {
  const canonical = CANONICAL_STEMS.get(token);
  if (canonical) return canonical;
  if (!/^[a-z]+$/u.test(token)) return token;
  let current = token;
  for (const [suffix, replacement] of STEM_SUFFIXES) {
    if (suffix === "s" && current.endsWith("ss")) continue;
    if (!current.endsWith(suffix)) continue;
    const base = current.slice(0, current.length - suffix.length) + replacement;
    if (FOUR_PLUS_LETTERS.test(base)) {
      current = base;
      break;
    }
    if (suffix === "ed") {
      const minusD = current.slice(0, current.length - 1);
      if (FOUR_PLUS_LETTERS.test(minusD)) {
        current = minusD;
        break;
      }
    }
  }
  if (current.endsWith("e") && FIVE_PLUS_LETTERS.test(current)) {
    current = current.slice(0, current.length - 1);
  }
  return CANONICAL_STEMS.get(current) ?? current;
}

function semanticProfile(raw: string): SemanticProfile {
  let working = normalizeLabel(raw).toLowerCase().replace(SEPARATOR_PUNCTUATION, " ");
  const directions = new Set<SortDirection>();
  for (const [pattern, direction] of DIRECTION_PHRASES) {
    pattern.lastIndex = 0;
    if (pattern.test(working)) {
      directions.add(direction);
      pattern.lastIndex = 0;
      working = working.replace(pattern, " ");
    }
  }
  const tokens = new Set<string>();
  for (const part of working.split(/\s+/u)) {
    if (!part || FILLER_STOPWORDS.has(part)) continue;
    tokens.add(stemToken(part));
  }
  return { tokens, directions };
}

function hasDirectionConflict(a: ReadonlySet<SortDirection>, b: ReadonlySet<SortDirection>): boolean {
  for (const dir of a) {
    if (b.has(OPPOSITE_DIRECTION[dir])) return true;
  }
  return false;
}

function coversProfile(wanted: SemanticProfile, candidate: SemanticProfile): boolean {
  if (hasDirectionConflict(wanted.directions, candidate.directions)) return false;
  for (const dir of wanted.directions) {
    if (!candidate.directions.has(dir)) return false;
  }
  for (const token of wanted.tokens) {
    if (!candidate.tokens.has(token)) return false;
  }
  return true;
}

function matchesUniqueSemanticOption(options: readonly string[], requested: string): boolean {
  const normalizedWanted = normalizeLabel(requested).toLowerCase();
  if (!normalizedWanted) return false;
  const caseInsensitive = options.filter((opt) => normalizeLabel(opt).toLowerCase() === normalizedWanted);
  if (caseInsensitive.length === 1) return true;

  const trimmed = requested.trim();
  if (WRAPPED_QUOTES.test(trimmed) || !HAS_LETTER.test(trimmed)) return false;
  const wanted = semanticProfile(trimmed);
  if (wanted.tokens.size === 0 && wanted.directions.size === 0) return false;
  if (hasDirectionConflict(wanted.directions, wanted.directions)) return false;

  let exactCount = 0;
  let coveredCount = 0;
  for (const option of options) {
    const label = normalizeLabel(option);
    if (!label) continue;
    const candidate = semanticProfile(label);
    if (!coversProfile(wanted, candidate)) continue;
    if (candidate.tokens.size === wanted.tokens.size && candidate.directions.size === wanted.directions.size) {
      exactCount += 1;
    } else {
      coveredCount += 1;
    }
  }
  return exactCount === 1 || (exactCount === 0 && coveredCount === 1);
}

/** Refuses `select` when the target control lacks listed options (except closed ARIA comboboxes) or `option` is unlisted. */
export function checkSelectAction(call: EnvironmentActionCall, _view: EnvironmentView): true | string {
  const requested = call.params.option;
  if (typeof requested !== "string") {
    return "Name the option to choose as text.";
  }

  const targetAttrs = call.nodes.target;
  const isCombobox = targetAttrs?.kind === "combobox" || targetAttrs?.role === "combobox";
  if (!targetAttrs || !Array.isArray(targetAttrs.options)) {
    return isCombobox ? true : "That control does not list any options.";
  }

  const options = targetAttrs.options.filter((item): item is string => typeof item === "string");
  if (options.length === 0) {
    return isCombobox ? true : "That control has no listed options.";
  }

  return options.includes(requested) || matchesUniqueSemanticOption(options, requested)
    ? true
    : "Choose one of the options listed on that control.";
}
