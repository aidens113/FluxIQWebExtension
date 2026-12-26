/** Human-readable class label builder for inferred field path steps. */

const EMOTION_OR_SC_HASH = /^(?:css|sc)-[a-z0-9]{4,}$/iu;
const ATOMIC_X_HASH = /^x(?=[a-z0-9]*\d)[a-z0-9]{5,}$/iu;
const STYLED_COMPONENT_PREFIXED = /^([a-z][a-z0-9_-]*?)(?:__|-)sc-[a-z0-9-]+$/iu;
const PRIMER_COMPONENT_CLASS = /^prc-([a-z][a-z0-9]*)-([a-z][a-z0-9]*)-([a-z0-9-]{4,})$/iu;
const CSS_MODULE_TRIPLE = /^(.+?)___[a-z0-9_-]+$/iu;
const CSS_MODULE_DOUBLE = /^(.+?)__([a-z0-9_-]{4,})$/iu;
const TRAILING_HASH_TOKEN = /^(.+?)[-_]([a-z0-9]{5,})$/iu;

const FRAMEWORK_SCOPE_CLASSES = new Set(["style-scope"]);

const VARIANT_PREFIX = /^(?:sm|md|lg|xl|2xl|xs|hover|focus|focus-visible|focus-within|active|visited|disabled|checked|first|last|odd|even|group-hover|group-focus|peer-hover|peer-focus|dark|print|motion-safe|motion-reduce|aria-[a-z-]+|data-[a-z-]+):/iu;

const SCOPED_FRAMEWORK_TOKEN = /^(?:data-v-(?:app|[a-f0-9]+)|data-svelte-[a-z0-9]+)$/iu;

const EXACT_UTILITY_CLASSES = new Set([
  "flex", "grid", "block", "inline", "inline-flex", "inline-grid", "inline-block",
  "hidden", "visible", "invisible", "collapse",
  "relative", "absolute", "fixed", "sticky", "static",
  "sr-only", "not-sr-only", "group", "peer",
  "truncate", "grow", "shrink", "contents", "flow-root",
  "border", "rounded", "shadow", "transition"
]);

const UTILITY_CLASS_PATTERN = /^-?(?:flex-(?:row|col|wrap|nowrap|1|auto|initial|none|grow|shrink)(?:-\w+)?|grid-(?:cols|rows|flow)-[\w-]+|col-(?:span|start|end|auto)(?:-[\w-]+)?|row-(?:span|start|end|auto)(?:-[\w-]+)?|(?:overflow|items|justify|self|place|gap|space|w|h|min-w|min-h|max-w|max-h|p|px|py|pt|pb|pl|pr|ps|pe|m|mx|my|mt|mb|ml|mr|ms|me|text|font|leading|tracking|bg|border|rounded|shadow|opacity|z|transition|duration|cursor|select|inset|top|right|bottom|left|basis|order|object|aspect|whitespace|ring|outline|ease|delay|animate)-.+|content-(?:none|normal|center|start|end|between|around|evenly|baseline|stretch))$/iu;

const SEMANTIC_FIELD_TOKEN = /(?:^|[-_])(?:title|name|price|rating|review|reviews|brand|sku|stock|availability|available|url|href|image|img|thumb|thumbnail|desc|description|spec|specs|author|date|time|category|cat|summary|subtitle|headline|heading|label|status|badge|count|score|total|discount|sale|cost|amount|currency|quantity|qty|variant|color|size|id|code|model|vendor|seller|store|merchant|location|address|phone|email)(?:$|[-_])/iu;

/** True for standard atomic/utility CSS class tokens (e.g. Tailwind layout/spacing/color utilities) that carry no record-field semantics. */
export function isUtilityCssClass(name: string): boolean {
  const lower = name.toLowerCase();
  if (VARIANT_PREFIX.test(lower) || SCOPED_FRAMEWORK_TOKEN.test(lower)) return true;
  if (EXACT_UTILITY_CLASSES.has(lower)) return true;
  if (SEMANTIC_FIELD_TOKEN.test(lower)) return false;
  return UTILITY_CLASS_PATTERN.test(lower);
}

/** Builds a clean selector/label step pair keeping raw CSS selectors while stripping generated hashes, utility tokens, and framework scope tokens from labels. */
export function cleanClassFieldStep(
  element: Element,
  tag: string,
  classSelector: string,
  plainClasses: readonly string[]
): { selector: string; label: string } {
  const scopeTags = ancestorCustomTagSet(element);
  const cleaned = plainClasses
    .map(stripGeneratedClassHash)
    .filter((name): name is string => {
      if (name === undefined || name === "") return false;
      const lower = name.toLowerCase();
      if (FRAMEWORK_SCOPE_CLASSES.has(lower) || isUtilityCssClass(name)) return false;
      return !(lower.includes("-") && scopeTags.has(lower));
    });
  const suffix = [...new Set(cleaned)].map((name) => `.${name}`).join("");
  return {
    selector: `${tag}${classSelector}`,
    label: suffix !== "" ? `${tag}${suffix}` : unhashedSiblingLabel(element, tag)
  };
}

function ancestorCustomTagSet(element: Element): ReadonlySet<string> {
  const tags = new Set<string>();
  for (let current: Element | null = element; current; current = current.parentElement ?? null) {
    const tag = current.tagName.toLowerCase();
    if (tag.includes("-")) tags.add(tag);
  }
  return tags;
}

function unhashedSiblingLabel(element: Element, tag: string): string {
  const siblings = Array.from(element.parentElement?.children ?? []).filter((child) => child.tagName === element.tagName);
  const index = siblings.indexOf(element) + 1;
  return siblings.length > 1 && index > 0 ? `${tag}:${index}` : tag;
}

function stripGeneratedClassHash(name: string): string | undefined {
  if (EMOTION_OR_SC_HASH.test(name) || ATOMIC_X_HASH.test(name)) return undefined;
  const scPrefixed = STYLED_COMPONENT_PREFIXED.exec(name);
  if (scPrefixed?.[1]) return stripGeneratedClassHash(scPrefixed[1]);
  const primer = PRIMER_COMPONENT_CLASS.exec(name);
  if (primer && isGeneratedHashToken(primer[3]!)) {
    const left = primer[1]!;
    const right = primer[2]!;
    return left.toLowerCase() === right.toLowerCase() ? left : `${left}-${right}`;
  }
  const triple = CSS_MODULE_TRIPLE.exec(name);
  if (triple?.[1]) return stripGeneratedClassHash(triple[1]);
  const doubleMatch = CSS_MODULE_DOUBLE.exec(name);
  if (doubleMatch && isGeneratedHashToken(doubleMatch[2]!)) {
    return stripGeneratedClassHash(doubleMatch[1]!);
  }
  const trailing = TRAILING_HASH_TOKEN.exec(name);
  if (trailing && isGeneratedHashToken(trailing[2]!)) {
    return trailing[1]!;
  }
  return name;
}

function isGeneratedHashToken(token: string): boolean {
  if (/\d/u.test(token) && /[a-z]/iu.test(token) && token.length >= 4) return true;
  if (/[A-Z]/u.test(token) && /[a-z]/u.test(token) && token.length >= 5 && !/^(?:[A-Z][a-z]+)+$/u.test(token)) return true;
  return token.length >= 5 && !/[aeiouy]/iu.test(token);
}

