// A record field's key, derived from the label a field is picked under (D16).
//
// The picker shows a label ("Product name", a column's header, a test id) and
// keeps it beside the key. The key is what names the column everywhere a record
// goes: the extraction node's output, Core's dataset schema, the saved table and
// its exports. This is the one function that turns a label into a key.
//
// It does not decide what a well-formed key is. That is
// `isWebAutomationExtractFieldKey` (`actions/extraction/field-key.ts`), the
// predicate the parameter lift refuses a request by, so the pattern and the
// prototype names are written once. Every key returned here passes it, and a
// label that would give a prototype name is caught by asking it.

import { isWebAutomationExtractFieldKey } from "../actions/extraction";

/** Core's bound on a dataset field id, which the key predicate enforces; a derived key is cut to fit it. */
const MAX_KEY_LENGTH = 100;

const FALLBACK_KEY = "field";

const RESERVED_KEY_SUFFIX = "_field";

/** A run of characters a key cannot hold, once the label is lower-cased. */
const OUTSIDE_KEY_CHARACTERS = /[^a-z0-9_-]+/u;

const COMBINING_MARKS = /\p{M}+/gu;

/**
 * The key for a field picked under `label`, distinct from every key in `taken`.
 *
 * The label is lower-cased and its accents dropped. Each run of characters a
 * key cannot hold becomes one `_`, with none left at either end. Multi-word
 * keys exceeding 100 characters drop redundant generic wrappers from the middle
 * and keep the trailing distinguishing tokens (rather than cutting off the end),
 * or return `field` when nothing is left. A prototype name gets `_field`
 * appended. A key already in `taken` gets the first free suffix: `price`,
 * then `price_2`, then `price_3`.
 */
export function webAutomationExtractionFieldKey(label: string, taken: ReadonlySet<string>): string {
  const words = label
    .toLowerCase()
    .normalize("NFKD")
    .replace(COMBINING_MARKS, "")
    .split(OUTSIDE_KEY_CHARACTERS)
    .filter((word) => word.length > 0);
  let key = compactKeyWords(words, label.includes(" > "));
  if (!isWebAutomationExtractFieldKey(key)) key = `${key}${RESERVED_KEY_SUFFIX}`;
  if (!taken.has(key)) return key;
  for (let ordinal = 2; ; ordinal += 1) {
    const suffix = `_${ordinal}`;
    const candidate = `${key.slice(0, MAX_KEY_LENGTH - suffix.length)}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
}

const GENERIC_PATH_WRAPPERS = new Set([
  "div", "span", "h1", "h2", "h3", "h4", "h5", "h6",
  "section", "article", "main", "header", "head", "body",
  "row", "col", "content", "contents", "resultrow", "resultcontent",
  "searchresults", "searchresult", "headerrow", "wrapper", "container",
  "stack", "box", "prc",
  "style-scope", "ytd-video-renderer", "ytd-item-section-renderer", "ytd-section-list-renderer",
  "ytd-video-meta-block", "yt-formatted-string", "yt-img-shadow"
]);

function compactKeyWords(words: readonly string[], pathLabel = false): string {
  if (words.length === 0) return FALLBACK_KEY;
  const trimmed = trimPathWrapperWords(words, pathLabel);
  const full = trimmed.join("_");
  if (full.length <= MAX_KEY_LENGTH) return full;
  if (trimmed.length === 1) return full.slice(0, MAX_KEY_LENGTH);

  // Drop inner generic wrapper tags (`div`/`span`) before sacrificing any distinguishing tail segments.
  const withoutMiddleWrappers = trimmed.filter(
    (word, index) => index === 0 || index === trimmed.length - 1 || !GENERIC_PATH_WRAPPERS.has(word)
  );
  const narrowed = withoutMiddleWrappers.length >= 2 ? withoutMiddleWrappers : trimmed;
  const narrowedJoined = narrowed.join("_");
  if (narrowedJoined.length <= MAX_KEY_LENGTH) return narrowedJoined;

  const tail: string[] = [];
  let tailLength = 0;
  for (let index = narrowed.length - 1; index >= 0; index -= 1) {
    const word = narrowed[index]!;
    const added = tail.length === 0 ? word.length : word.length + 1;
    if (tailLength + added > MAX_KEY_LENGTH) {
      if (tail.length === 0) return word.slice(-MAX_KEY_LENGTH);
      break;
    }
    tail.unshift(word);
    tailLength += added;
  }
  return tail.join("_");
}

function isPolymerScopeToken(word: string): boolean {
  return word === "style-scope" || /^ytd?-[a-z0-9-]+-renderer$/u.test(word);
}

function trimPathWrapperWords(words: readonly string[], pathLabel: boolean): readonly string[] {
  if (!pathLabel || words[5] === undefined) return words;
  let start = 0;
  while (start + 3 < words.length && (GENERIC_PATH_WRAPPERS.has(words[start]!) || isPolymerScopeToken(words[start]!))) {
    start += 1;
  }
  const rest = start === 0 ? words : words.filter((_, index) => index >= start);
  const compacted = rest.filter(
    (word, index) =>
      index === 0 ||
      index === rest.length - 1 ||
      (word !== "div" && word !== "span" && !isPolymerScopeToken(word))
  );
  return compacted.length >= 2 ? compacted : rest;
}
