/** Human-readable class label builder for inferred field path steps. */

const EMOTION_OR_SC_HASH = /^(?:css|sc)-[a-z0-9]{4,}$/iu;
const ATOMIC_X_HASH = /^x(?=[a-z0-9]*\d)[a-z0-9]{5,}$/iu;
const STYLED_COMPONENT_PREFIXED = /^([a-z][a-z0-9_-]*?)(?:__|-)sc-[a-z0-9-]+$/iu;
const PRIMER_COMPONENT_CLASS = /^prc-([a-z][a-z0-9]*)-([a-z][a-z0-9]*)-([a-z0-9-]{4,})$/iu;
const CSS_MODULE_TRIPLE = /^(.+?)___[a-z0-9_-]+$/iu;
const CSS_MODULE_DOUBLE = /^(.+?)__([a-z0-9_-]{4,})$/iu;
const TRAILING_HASH_TOKEN = /^(.+?)[-_]([a-z0-9]{5,})$/iu;

const FRAMEWORK_SCOPE_CLASSES = new Set(["style-scope"]);

/** Builds a clean selector/label step pair keeping raw CSS selectors while stripping generated hashes and framework scope tokens from labels. */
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
      if (FRAMEWORK_SCOPE_CLASSES.has(lower)) return false;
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

