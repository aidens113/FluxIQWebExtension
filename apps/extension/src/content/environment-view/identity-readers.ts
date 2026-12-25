import type { EnvironmentNodeAttributeMap } from "@fluxiq/contracts/environment-nodes";
import { elementAttributes, sanitizeDescriptorAttribute } from "../descriptor-attributes";
import { setApartClasses } from "../evidence";
import {
  accessibleNameFor,
  associatedLabel,
  authoredNameAttribute,
  dialogName,
  elementDrawing,
  implicitRole,
  labelText,
  normalizedText,
  recordIdentity
} from "../identity";
import { isVolatileIdentifier, selectorFor, shadowHostChain, siblingPosition } from "../selector";
import { textOutsideSensitiveControls } from "../sensitive-text";
import { composedParent } from "../shadow-dom";
import { writtenRole } from "./roles";
import { stripSensitiveHtmlAttributes } from "./secrets";

const TEST_ID_ATTRIBUTES = ["data-testid", "data-test-id", "data-test", "data-cy", "data-qa"] as const;
const VOLATILE_RUN_PATTERN = /^(?:[([{\s]*[+\-·•]?\s*(?:[$€£¥]?\s*\d[\d.,]*)\s*[)\]}]?|[·•|/])$/u;
const TRAILING_COUNT_PATTERN = /^(.+?)\s*(?:\(\s*\d[\d.,]*\s*\)|\[\s*\d[\d.,]*\s*\]|[·•]\s*\d[\d.,]*)$/u;
const THREE_LETTERS_PATTERN = /\p{L}.*\p{L}.*\p{L}/u;
const INTERNAL_ATTR_PREFIX = "data-fluxiq-";
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

type IdentityCaptureCache = {
  readonly doc: Document;
  readonly idCounts: ReadonlyMap<string, number>;
  readonly tagIndex: WeakMap<Element, number>;
  readonly indexedParents: WeakSet<object>;
  readonly xpath: WeakMap<Element, string>;
};

let activeIdentityCache: IdentityCaptureCache | undefined;

/** Scopes O(1) document `id` uniqueness, sibling-tag indexing, and XPath memoization to one capture. */
export function withIdentityCaptureCache<T>(doc: Document, elements: readonly Element[], fn: () => T): T {
  const prev = activeIdentityCache;
  const idCounts = new Map<string, number>();
  let counted = false;
  if (typeof doc.querySelectorAll === "function") {
    try {
      for (const el of doc.querySelectorAll("[id]")) {
        const rawId = el.getAttribute("id")?.trim();
        if (rawId) idCounts.set(rawId, (idCounts.get(rawId) ?? 0) + 1);
      }
      counted = true;
    } catch {
      counted = false;
    }
  }
  if (!counted) {
    for (const el of elements) {
      const rawId = el.getAttribute("id")?.trim();
      if (rawId) idCounts.set(rawId, (idCounts.get(rawId) ?? 0) + 1);
    }
  }
  activeIdentityCache = {
    doc,
    idCounts,
    tagIndex: new WeakMap(),
    indexedParents: new WeakSet(),
    xpath: new WeakMap()
  };
  try {
    return fn();
  } finally {
    activeIdentityCache = prev;
  }
}

export type IdentityFacts = {
  readonly href?: string | undefined;
  readonly labelOverride?: string | undefined;
  readonly sensitive: boolean;
  readonly shownText?: string | undefined;
  readonly isList?: boolean | undefined;
};

/** Computes all `webEnvironment` matched (`showToModel: false`) identity attributes for `element`. */
export function identityAttributes(
  element: Element,
  facts: IdentityFacts
): EnvironmentNodeAttributeMap {
  const out: EnvironmentNodeAttributeMap = {};
  const tag = element.tagName.toLowerCase();
  out.tag = tag;

  const isList = facts.isList === true;
  const role = writtenRole(element) ?? implicitRole(element) ?? (isList ? "list" : undefined);
  if (role) out.role = role;

  const accessibleName = isList ? authoredListName(element) : accessibleNameFor(element);
  if (accessibleName) out.accessibleName = accessibleName;

  const label = facts.sensitive
    ? undefined
    : (labelText(element)
      ?? facts.labelOverride
      ?? (isList
        ? (enclosingListHeading(element) ?? (!authoredNameAttribute(element) ? listStructuralSignature(element) : undefined))
        : proseStructuralLabel(element, tag, role, accessibleName, facts.shownText)));
  if (label) out.label = label;

  const stableName = facts.sensitive || (isList && !authoredNameAttribute(element))
    ? undefined
    : stableNameFor(element, facts.shownText ?? accessibleName);
  if (stableName) out.stableName = stableName;

  const testId = readTestId(element);
  if (testId) out.testId = testId;

  const rawId = element.getAttribute("id")?.trim();
  if (rawId && !isVolatileIdentifier(rawId)) out.elementId = rawId;

  const selector = selectorWithShadowHosts(element);
  if (selector) out.selector = selector;

  const xpath = xpathForElement(element);
  if (xpath) out.xpath = xpath;

  if (facts.href) out.href = facts.href;

  const classes = nonStateClasses(element);
  if (classes.length > 0) out.classNames = classes;

  const htmlAttributes = safeHtmlAttributes(element, facts.sensitive);
  if (htmlAttributes) out.attributes = htmlAttributes;

  const drawing = elementDrawing(element);
  if (drawing) out.drawing = drawing;

  const recKey = formattedRecordKey(element, !isList);
  if (recKey) out.recordKey = recKey;

  const dlgName = dialogName(element);
  if (dlgName) out.dialogName = dlgName;

  return out;
}

/** Extracts the non-volatile portion of a content-named control whose label embeds counts or badges. */
function stableNameFor(element: Element, baselineText: string | undefined): string | undefined {
  if (!baselineText || authoredNameAttribute(element)) return undefined;
  const runs = collectTextRuns(element);
  if (runs && runs.length >= 2) {
    const kept = runs.filter((run) => !VOLATILE_RUN_PATTERN.test(run));
    if (kept.length > 0 && kept.length < runs.length) {
      const candidate = normalizedText(kept.join(" "));
      if (candidate && candidate !== baselineText && THREE_LETTERS_PATTERN.test(candidate)) {
        return candidate;
      }
    }
  }
  const trailing = TRAILING_COUNT_PATTERN.exec(baselineText);
  const candidate = trailing?.[1] ? normalizedText(trailing[1]) : undefined;
  if (candidate && candidate !== baselineText && THREE_LETTERS_PATTERN.test(candidate)) {
    return candidate;
  }
  return undefined;
}

/** Full selector qualified with outermost-first `>>` shadow host selectors when inside an open shadow root. */
function selectorWithShadowHosts(element: Element): string {
  const local = selectorFor(element);
  const hosts = shadowHostChain(element);
  return hosts && hosts.length > 0 ? `${hosts.join(" >> ")} >> ${local}` : local;
}

/** Stable XPath for `element`, anchoring on non-volatile IDs and memoizing parent prefixes per capture. */
function xpathForElement(element: Element): string {
  const cache = activeIdentityCache;
  if (cache) {
    const existing = cache.xpath.get(element);
    if (existing !== undefined) return existing;
  }
  const rawId = element.getAttribute("id")?.trim();
  let result: string;
  if (rawId && !isVolatileIdentifier(rawId) && isUniqueDocumentId(element, rawId)) {
    result = `//*[@id=${xpathString(rawId)}]`;
  } else {
    const step = `${element.tagName.toLowerCase()}[${cachedTagIndex(element)}]`;
    const parent = composedParent(element);
    result = parent ? `${xpathForElement(parent)}/${step}` : `/${step}`;
  }
  cache?.xpath.set(element, result);
  return result;
}

function cachedTagIndex(element: Element): number {
  const parent = parentNodeOf(element);
  const cache = activeIdentityCache;
  if (!cache || !parent || !("children" in parent)) {
    return siblingPosition(element, parent, "tag-name").index;
  }
  const existing = cache.tagIndex.get(element);
  if (existing !== undefined) return existing;
  if (!cache.indexedParents.has(parent)) {
    cache.indexedParents.add(parent);
    const counts = new Map<string, number>();
    const children = (parent as { children: ArrayLike<Element> }).children;
    for (let i = 0; i < children.length; i += 1) {
      const child = children[i]!;
      const tag = child.tagName.toLowerCase();
      const next = (counts.get(tag) ?? 0) + 1;
      counts.set(tag, next);
      cache.tagIndex.set(child, next);
    }
    const computed = cache.tagIndex.get(element);
    if (computed !== undefined) return computed;
  }
  return siblingPosition(element, parent, "tag-name").index;
}

function readTestId(element: Element): string | undefined {
  for (const attr of TEST_ID_ATTRIBUTES) {
    const val = element.getAttribute(attr)?.trim();
    if (val) return val;
  }
  return undefined;
}

function nonStateClasses(element: Element): string[] {
  const apart = new Set(setApartClasses(element));
  const raw = element.getAttribute("class") ?? "";
  const tokens = raw.split(/\s+/u).filter((token) => token.length > 0 && !apart.has(token));
  return [...new Set(tokens)];
}

function formattedRecordKey(element: Element, allowText: boolean): string | undefined {
  const record = recordIdentity(element);
  if (!record) return undefined;
  if (record.key) {
    if (record.keyAttribute && sanitizeDescriptorAttribute(record.keyAttribute, record.key) === undefined) {
      return allowText ? record.text : undefined;
    }
    return record.keyAttribute ? `${record.keyAttribute}:${record.key}` : record.key;
  }
  return allowText ? record.text : undefined;
}

function safeHtmlAttributes(element: Element, sensitive: boolean): Record<string, string> | undefined {
  const raw = elementAttributes(element);
  const stripped = stripSensitiveHtmlAttributes(raw, sensitive);
  if (!stripped) return undefined;
  const entries: Array<[string, string]> = [];
  for (const [name, value] of Object.entries(stripped)) {
    const lower = name.toLowerCase();
    if (lower === "class") continue;
    if (lower.startsWith(INTERNAL_ATTR_PREFIX)) continue;
    if (lower === "id" && isVolatileIdentifier(value.trim())) continue;
    entries.push([name, value]);
  }
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

function collectTextRuns(element: Element): string[] | undefined {
  const runs: string[] = [];
  const visit = (node: Node): void => {
    if (node.nodeType === TEXT_NODE) {
      const value = normalizedText(node.textContent);
      if (value) runs.push(value);
      return;
    }
    if (node.nodeType !== ELEMENT_NODE) return;
    for (const child of node.childNodes) visit(child);
  };
  for (const child of element.childNodes) visit(child);
  return runs;
}

function authoredListName(element: Element): string | undefined {
  const labelledBy = listLabelledByName(element);
  if (labelledBy) return labelledBy;
  const authored = normalizedText(authoredNameAttribute(element));
  if (authored) return authored;
  return associatedLabel(element) ?? normalizedText(element.getAttribute("placeholder"));
}

const SECTION_CONTEXT_TAGS = new Set(["section", "aside", "article", "main", "nav"]);
const LIST_HEADING_SELECTOR = "h1,h2,h3,h4,h5,h6,[role='heading']";
const PROSE_IDENTITY_TAGS = new Set(["p", "pre", "code", "blockquote"]);
const NON_PROSE_ROLES = new Set([
  "button", "link", "checkbox", "radio", "switch", "menuitem", "tab", "option",
  "textbox", "combobox", "searchbox", "slider", "spinbutton"
]);

function proseStructuralLabel(
  element: Element,
  tag: string,
  role: string | undefined,
  accessibleName: string | undefined,
  shownText: string | undefined
): string | undefined {
  if (!PROSE_IDENTITY_TAGS.has(tag)) return undefined;
  if (accessibleName !== undefined || authoredNameAttribute(element)) return undefined;
  if (role !== undefined && NON_PROSE_ROLES.has(role)) return undefined;

  const tokens: string[] = [];
  const heading = nearestProseHeadingToken(element);
  if (heading) tokens.push(heading);

  const structural = proseStructuralTokens(element, heading);
  tokens.push(...structural);

  const isCodeBlock = tag === "pre" || tag === "code";
  const source = isCodeBlock
    ? (fullComposedProseText(element) ?? shownText)
    : (shownText ?? fullComposedProseText(element));
  if (source) {
    const words = source.toLowerCase().match(/[\p{L}\p{N}]+/gu);
    if (words) {
      for (const word of words.slice(0, isCodeBlock ? 6 : 3)) tokens.push(word);
    }
  }
  return tokens.length > 0 ? [...new Set(tokens)].join(" ") : undefined;
}

function proseStructuralTokens(element: Element, heading: string | undefined): string[] {
  const steps: string[] = [];
  let lastRegionIndex = -1;
  let hasIdAnchor = false;
  let current: Element | null = element;
  for (let depth = 0; current && depth < 7; depth += 1, current = composedParent(current)) {
    const tag = current.tagName.toLowerCase();
    if (tag === "html" || tag === "body") break;
    const cleanTag = tag.replace(/[^a-z0-9]/gu, "") || tag;
    const rawId = current.getAttribute("id")?.trim();
    if (rawId && !isVolatileIdentifier(rawId)) {
      const cleanId = rawId.toLowerCase().replace(/[^a-z0-9]/gu, "");
      if (cleanId) {
        if (isUniqueDocumentId(current, rawId)) {
          steps.unshift(cleanId);
          hasIdAnchor = true;
          break;
        }
        const index = cachedTagIndex(current);
        steps.unshift(`${cleanTag}${index}${cleanId}`);
        continue;
      }
    }
    const index = cachedTagIndex(current);
    steps.unshift(`${cleanTag}${index}`);
    if (SECTION_CONTEXT_TAGS.has(tag)) {
      if (lastRegionIndex === -1) lastRegionIndex = steps.length - 1;
      if (tag === "main") break;
    } else if (lastRegionIndex !== -1) {
      lastRegionIndex += 1;
    }
  }
  if (steps.length === 0) return [];
  const fullPath = steps.join("");
  const regionPos = lastRegionIndex >= 0 ? steps.length - 1 - lastRegionIndex : -1;
  const branchTail = hasIdAnchor && steps.length > 1
    ? steps.slice(1).join("")
    : (regionPos >= 0 && regionPos + 1 < steps.length
      ? steps.slice(regionPos + 1).join("")
      : fullPath);
  const selfStep = steps.at(-1)!;
  const parentStep = steps[steps.length - 2];
  const grandStep = steps[steps.length - 3];
  const out = [fullPath];
  if (heading !== undefined) {
    out.push(`${heading}${branchTail}`, branchTail);
  } else if (parentStep !== undefined) {
    const rootStep = steps[0]!;
    out.push(`${rootStep}${selfStep}`, `${parentStep}${selfStep}${rootStep}`);
    out.push(grandStep !== undefined ? `${grandStep}${parentStep}${selfStep}` : `blk${fullPath}`);
  } else {
    out.push(`body${selfStep}`, `prose${selfStep}`, `blk${selfStep}`);
  }
  return [...new Set(out)];
}

function nearestProseHeadingToken(element: Element): string | undefined {
  let cursor: Element | null = element;
  for (let depth = 0; cursor && depth < 6; depth += 1, cursor = composedParent(cursor)) {
    const tag = cursor.tagName.toLowerCase();
    if (tag === "body" || tag === "html") break;
    for (let sib = cursor.previousElementSibling; sib; sib = sib.previousElementSibling) {
      const candidate = headingTextFromBranch(sib);
      if (candidate) return candidate;
    }
  }
  const regionHeading = enclosingListHeading(element);
  return regionHeading ? compactHeadingToken(regionHeading) : undefined;
}

function headingTextFromBranch(node: Element): string | undefined {
  const tag = node.tagName.toLowerCase();
  if (/^h[1-6]$/u.test(tag) || writtenRole(node) === "heading") {
    return compactHeadingToken(normalizedText(textOutsideSensitiveControls(node)));
  }
  if (SECTION_CONTEXT_TAGS.has(tag) || writtenRole(node) === "region") return undefined;
  const nested = typeof node.querySelectorAll === "function"
    ? Array.from(node.querySelectorAll(LIST_HEADING_SELECTOR)).at(-1)
    : undefined;
  return nested ? compactHeadingToken(normalizedText(textOutsideSensitiveControls(nested))) : undefined;
}

function compactHeadingToken(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const compact = text.toLowerCase().replace(/[^a-z0-9]/gu, "");
  return compact ? `hd${compact}` : undefined;
}

function enclosingListHeading(element: Element): string | undefined {
  let cursor = composedParent(element);
  for (let depth = 0; cursor && depth < 6; depth += 1, cursor = composedParent(cursor)) {
    const section = cursor;
    const tag = section.tagName.toLowerCase();
    if (tag === "body" || tag === "html") break;
    const role = writtenRole(section);
    if (SECTION_CONTEXT_TAGS.has(tag) || role === "region") {
      const aria = normalizedText(authoredNameAttribute(section));
      if (aria) return aria;
      const headings = typeof section.querySelectorAll === "function" ? Array.from(section.querySelectorAll(LIST_HEADING_SELECTOR)) : [];
      const outside = headings.find((h) => !element.contains(h) && isDirectSectionHeading(h, section));
      const text = outside ? normalizedText(outside.textContent) : undefined;
      if (text && !/\d/.test(text) && text.length <= 80) return text;
      break;
    }
  }
  return undefined;
}

function isDirectSectionHeading(heading: Element, section: Element): boolean {
  for (let current = composedParent(heading); current; current = composedParent(current)) {
    if (current === section) return true;
    const tag = current.tagName.toLowerCase();
    if (SECTION_CONTEXT_TAGS.has(tag) || writtenRole(current) === "region") return false;
  }
  return false;
}

function listStructuralSignature(element: Element): string | undefined {
  const steps: string[] = [];
  let current: Element | null = element;
  for (let depth = 0; current && depth < 7; depth += 1, current = composedParent(current)) {
    const tag = current.tagName.toLowerCase();
    if (tag === "html" || tag === "body") break;
    const cleanTag = tag.replace(/[^a-z0-9]/gu, "") || tag;
    const rawId = current.getAttribute("id")?.trim();
    if (rawId && !isVolatileIdentifier(rawId)) {
      const cleanId = rawId.toLowerCase().replace(/[^a-z0-9]/gu, "");
      if (cleanId) {
        if (isUniqueDocumentId(current, rawId)) {
          steps.unshift(cleanId);
          break;
        }
        const index = cachedTagIndex(current);
        steps.unshift(`${cleanTag}${index}${cleanId}`);
        continue;
      }
    }
    const index = cachedTagIndex(current);
    steps.unshift(`${cleanTag}${index}`);
    if (tag === "main") break;
  }
  if (steps.length === 0) return undefined;
  const tokens = [steps.join("")];
  const selfStep = steps.at(-1);
  const parentStep = steps.length > 1 ? steps.at(-2) : undefined;
  if (parentStep !== undefined && selfStep !== undefined) {
    tokens.push(`${parentStep}${selfStep}`, parentStep);
  }
  if (selfStep !== undefined) tokens.push(selfStep);
  return [...new Set(tokens)].join(" ");
}

function fullComposedProseText(element: Element): string | undefined {
  const chunks: string[] = [];
  const collectShadow = (node: Element): void => {
    if (node.shadowRoot && node.shadowRoot.children) {
      for (const shadowChild of node.shadowRoot.children) {
        const text = normalizedText(textOutsideSensitiveControls(shadowChild));
        if (text) chunks.push(text);
        collectShadowDescendants(shadowChild);
      }
    }
  };
  const collectShadowDescendants = (root: Element): void => {
    if (!root.children) return;
    for (const child of root.children) {
      collectShadow(child);
      collectShadowDescendants(child);
    }
  };
  const light = normalizedText(textOutsideSensitiveControls(element));
  if (light) chunks.push(light);
  collectShadow(element);
  collectShadowDescendants(element);
  return chunks.length > 0 ? normalizedText(chunks.join(" ")) : undefined;
}

function parentNodeOf(element: Element): ParentNode | null {
  if (element.parentElement) return element.parentElement;
  const parent = element.parentNode;
  return parent && "children" in parent ? (parent as ParentNode) : null;
}

function isUniqueDocumentId(element: Element, rawId: string): boolean {
  const doc = element.ownerDocument;
  const cache = activeIdentityCache;
  if (cache && (!doc || cache.doc === doc)) {
    return (cache.idCounts.get(rawId) ?? 0) <= 1;
  }
  if (!doc || typeof doc.querySelectorAll !== "function") return true;
  const escaped = rawId.replace(/\\/gu, "\\\\").replace(/"/gu, '\\"');
  try {
    return doc.querySelectorAll(`[id="${escaped}"]`).length <= 1;
  } catch {
    return true;
  }
}

function listLabelledByName(element: Element): string | undefined {
  const doc = element.ownerDocument ?? (typeof document !== "undefined" ? document : undefined);
  if (!doc || typeof doc.getElementById !== "function") return undefined;
  const ids = (element.getAttribute("aria-labelledby") ?? "").split(/\s+/u).filter(Boolean);
  if (ids.length === 0) return undefined;
  const parts: string[] = [];
  for (const id of ids) {
    const target = doc.getElementById(id);
    const text = target && target !== element ? normalizedText(target.textContent) : undefined;
    if (text) parts.push(text);
  }
  return normalizedText(parts.join(" "));
}

function xpathString(value: string): string {
  if (!value.includes('"')) return `"${value}"`;
  if (!value.includes("'")) return `'${value}'`;
  const segments = value.split('"').map((part) => `"${part}"`);
  return `concat(${segments.join(', \'"\', ')})`;
}

export { accessibleNameFor, normalizedText };
