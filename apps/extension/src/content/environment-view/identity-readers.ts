import type { EnvironmentNodeAttributeMap } from "@fluxiq/contracts/environment-nodes";
import { elementAttributes, sanitizeDescriptorAttribute } from "../descriptor-attributes";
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
import { isVolatileIdentifier, selectorFor, shadowHostChain } from "../selector";
import { isWithinSensitiveControl, textOutsideSensitiveControls } from "../sensitive-text";
import { composedParent } from "../shadow-dom";
import {
  cachedTagIndex,
  capturePageFlags,
  currentIdentityCache,
  fastSetApartClasses,
  isSetApartFromLikeSiblingsFast,
  isUniqueDocumentId,
  isVolatileIdCached,
  withIdentityCaptureCache,
  type CapturePageFlags,
  type EnclosingRecordEntry,
  type IdentityCaptureCache
} from "./identity-cache";
import { writtenRole } from "./roles";
import { stripSensitiveHtmlAttributes } from "./secrets";

export { capturePageFlags, isSetApartFromLikeSiblingsFast, withIdentityCaptureCache, type CapturePageFlags };

const TEST_ID_ATTRIBUTES = ["data-testid", "data-test-id", "data-test", "data-cy", "data-qa"] as const;
const VOLATILE_RUN_PATTERN = /^(?:[([{\s]*[+\-·•]?\s*(?:[$€£¥]?\s*\d[\d.,]*)\s*[)\]}]?|[·•|/])$/u;
const TRAILING_COUNT_PATTERN = /^(.+?)\s*(?:\(\s*\d[\d.,]*\s*\)|\[\s*\d[\d.,]*\s*\]|[·•]\s*\d[\d.,]*)$/u;
const THREE_LETTERS_PATTERN = /\p{L}.*\p{L}.*\p{L}/u;
const INTERNAL_ATTR_PREFIX = "data-fluxiq-";
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

const RECORD_TAGS = new Set(["tr", "li", "article"]);
const RECORD_ROLES = new Set(["row", "listitem", "option", "treeitem", "article"]);
const RECORD_KEY_ATTR = /^data-(?:[a-z0-9]+-)*(?:id|key|uid|uuid|guid)$/;
const ROW_CONTROL_TAGS = new Set(["button", "select", "textarea", "input", "summary"]);
const ROW_CONTROL_ROLES = new Set([
  "button", "link", "checkbox", "switch", "combobox", "radio", "menuitem",
  "tab", "spinbutton", "textbox", "searchbox", "slider"
]);
const NAME_FROM_CONTENT_TAGS = new Set([
  "a", "button", "summary", "h1", "h2", "h3", "h4", "h5", "h6",
  "th", "td", "li", "label", "legend", "option", "caption", "figcaption", "dt", "dd"
]);
const NAME_FROM_CONTENT_ROLES = new Set([
  "button", "link", "menuitem", "menuitemcheckbox", "menuitemradio", "option", "tab",
  "heading", "treeitem", "gridcell", "cell", "columnheader", "rowheader", "row",
  "switch", "checkbox", "radio", "tooltip", "listitem"
]);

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

  const accessibleName = isList ? authoredListName(element) : fastAccessibleNameFor(element, tag);
  const iconFallback = (!isList && !facts.sensitive && !accessibleName && !facts.shownText)
    ? iconOnlyControlFallbackLabel(element, tag, role)
    : undefined;
  const resolvedAccessibleName = accessibleName ?? iconFallback;
  if (resolvedAccessibleName) out.accessibleName = resolvedAccessibleName;
  if (iconFallback) {
    out.text = iconFallback;
  } else if (!isList && !facts.sensitive && !facts.shownText && accessibleName && isIconFallbackControl(tag, role)) {
    out.text = accessibleName;
  }

  const label = facts.sensitive
    ? undefined
    : (fastLabelText(element, tag)
      ?? facts.labelOverride
      ?? iconFallback
      ?? (isList
        ? (enclosingListHeading(element) ?? (!authoredNameAttribute(element) ? listStructuralSignature(element) : undefined))
        : proseStructuralLabel(element, tag, role, resolvedAccessibleName, facts.shownText)));
  if (label) out.label = label;

  const stableName = facts.sensitive || (isList && !authoredNameAttribute(element))
    ? undefined
    : stableNameFor(element, facts.shownText ?? resolvedAccessibleName);
  if (stableName) out.stableName = stableName;

  const testId = readTestId(element);
  if (testId) out.testId = testId;

  const rawId = element.getAttribute("id")?.trim();
  if (rawId && !isVolatileIdCached(rawId)) out.elementId = rawId;

  const selector = selectorWithShadowHosts(element);
  if (selector) out.selector = selector;

  const xpath = xpathForElement(element);
  if (xpath) out.xpath = xpath;

  if (facts.href) out.href = facts.href;

  const classes = nonStateClasses(element);
  if (classes.length > 0) out.classNames = classes;

  const htmlAttributes = safeHtmlAttributes(element, facts.sensitive);
  if (htmlAttributes) out.attributes = htmlAttributes;

  const drawing = canSkipElementDrawing(element, tag) ? undefined : elementDrawing(element);
  if (drawing) out.drawing = drawing;

  const recKey = fastFormattedRecordKey(element, tag, role, !isList);
  if (recKey) out.recordKey = recKey;

  const cache = currentIdentityCache();
  const dlgName = (!cache || cache.hasAnyDialog) ? dialogName(element) : undefined;
  if (dlgName) out.dialogName = dlgName;

  return out;
}

const STABLE_NAME_SIGNAL = /[\d·•|/]/u;

/** Extracts the non-volatile portion of a content-named control whose label embeds counts or badges. */
function stableNameFor(element: Element, baselineText: string | undefined): string | undefined {
  if (!baselineText || !STABLE_NAME_SIGNAL.test(baselineText) || authoredNameAttribute(element)) return undefined;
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
  const cache = currentIdentityCache();
  if (cache && (!cache.hasAnyShadowRoot || (typeof element.getRootNode === "function" && element.getRootNode() === cache.doc))) {
    return local;
  }
  const hosts = shadowHostChain(element);
  return hosts && hosts.length > 0 ? `${hosts.join(" >> ")} >> ${local}` : local;
}

/** Stable XPath for `element`, anchoring on non-volatile IDs and memoizing parent prefixes per capture. */
function xpathForElement(element: Element): string {
  const cache = currentIdentityCache();
  if (cache) {
    const existing = cache.xpath.get(element);
    if (existing !== undefined) return existing;
  }
  const rawId = element.getAttribute("id")?.trim();
  let result: string;
  if (rawId && !isVolatileIdCached(rawId) && isUniqueDocumentId(element, rawId)) {
    result = `//*[@id=${xpathString(rawId)}]`;
  } else {
    const step = `${element.tagName.toLowerCase()}[${cachedTagIndex(element)}]`;
    const parent = composedParent(element);
    result = parent ? `${xpathForElement(parent)}/${step}` : `/${step}`;
  }
  cache?.xpath.set(element, result);
  return result;
}

function readTestId(element: Element): string | undefined {
  for (const attr of TEST_ID_ATTRIBUTES) {
    const val = element.getAttribute(attr)?.trim();
    if (val) return val;
  }
  return undefined;
}

function nonStateClasses(element: Element): string[] {
  const raw = element.getAttribute("class") ?? "";
  if (!raw) return [];
  const apartList = fastSetApartClasses(element);
  const apart = apartList.length > 0 ? new Set(apartList) : undefined;
  const tokens = raw.split(/\s+/u).filter((token) => token.length > 0 && (!apart || !apart.has(token)));
  return [...new Set(tokens)];
}

function fastAccessibleNameFor(element: Element, tag: string): string | undefined {
  const cache = currentIdentityCache();
  if (!cache) return accessibleNameFor(element);
  if (element.hasAttribute("aria-labelledby")) return accessibleNameFor(element);
  const ariaLabel = normalizedText(element.getAttribute("aria-label"));
  if (ariaLabel) return ariaLabel;
  if (mayHaveAssociatedLabel(element, tag, cache)) {
    const assoc = associatedLabel(element);
    if (assoc) return assoc;
  }
  const titleOrAlt = normalizedText(element.getAttribute("title") ?? element.getAttribute("alt"));
  if (titleOrAlt) return titleOrAlt;
  if (tag === "svg") return accessibleNameFor(element);
  const placeholder = normalizedText(element.getAttribute("placeholder"));
  if (placeholder) return placeholder;
  if (tag === "input") return accessibleNameFor(element);
  if (tag === "select" || tag === "textarea") return undefined;
  if (typeof HTMLElement !== "undefined" && element instanceof HTMLElement && element.isContentEditable) return undefined;
  const role = element.getAttribute("role")?.trim().toLowerCase();
  const takesContent = role ? NAME_FROM_CONTENT_ROLES.has(role) : NAME_FROM_CONTENT_TAGS.has(tag);
  if (!takesContent) return undefined;
  if (cache.svgAncestors.has(element)) return accessibleNameFor(element);
  if (!cache.hasTextBearingSensitiveHost && !isWithinSensitiveControl(element)) {
    return normalizedText(element.textContent);
  }
  return normalizedText(textOutsideSensitiveControls(element));
}

function mayHaveAssociatedLabel(element: Element, tag: string, cache: IdentityCaptureCache): boolean {
  if (tag === "input" || tag === "select" || tag === "textarea") return true;
  if (!cache.hasLabels) return false;
  const rawId = element.getAttribute("id");
  return (rawId !== null && rawId !== "" && cache.labelForIds.has(rawId)) || hasLabelAncestor(element, cache);
}

function fastLabelText(element: Element, tag: string): string | undefined {
  const cache = currentIdentityCache();
  if (!cache) return labelText(element);
  const labelable = tag === "input" || tag === "select" || tag === "textarea"
    || (typeof HTMLElement !== "undefined" && element instanceof HTMLElement && element.isContentEditable === true);
  if (!labelable) {
    if (!cache.hasLabels) return undefined;
    const rawId = element.getAttribute("id");
    if ((!rawId || !cache.labelForIds.has(rawId)) && !hasLabelAncestor(element, cache)) {
      return undefined;
    }
  }
  return labelText(element);
}

function hasLabelAncestor(element: Element, cache: IdentityCaptureCache): boolean {
  const cached = cache.labelAncestor.get(element);
  if (cached !== undefined) return cached;
  let result = element.tagName.toLowerCase() === "label";
  if (!result && element.parentElement) {
    result = hasLabelAncestor(element.parentElement, cache);
  }
  cache.labelAncestor.set(element, result);
  return result;
}

function canSkipElementDrawing(element: Element, tag: string): boolean {
  if (hasDirectNonWhitespaceText(element)) return true;
  const cache = currentIdentityCache();
  if (!cache) return false;
  if (tag === "svg" || cache.svgAncestors.has(element) || cache.notDrawnAncestors.has(element)) return false;
  return (element.textContent ?? "").trim() !== "";
}

function hasDirectNonWhitespaceText(element: Element): boolean {
  const nodes = element.childNodes;
  if (!nodes) return false;
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (node && node.nodeType === TEXT_NODE && (node.nodeValue ?? "").trim() !== "") return true;
  }
  return false;
}

function fastFormattedRecordKey(
  element: Element,
  tag: string,
  role: string | undefined,
  allowText: boolean
): string | undefined {
  const cache = currentIdentityCache();
  if (!cache) return formattedRecordKey(element, allowText);
  const enclosing = enclosingRecordInfo(element, cache);
  if (enclosing !== null && enclosing.depth < 12) {
    const rec = enclosing.record;
    let selfIdentity = cache.recordSelfIdentity.get(rec);
    if (selfIdentity === undefined) {
      selfIdentity = (hasRecordKeyAttribute(rec) || hasSameTagSibling(rec))
        ? (recordIdentity(rec) ?? null)
        : null;
      cache.recordSelfIdentity.set(rec, selfIdentity);
    }
    if (selfIdentity !== null) {
      return formatRecordIdentity(selfIdentity, allowText);
    }
  }
  return isRowControlFast(element, tag, role) ? formattedRecordKey(element, allowText) : undefined;
}

function isRowControlFast(element: Element, tag: string, role: string | undefined): boolean {
  const explicitRole = writtenRole(element);
  if (explicitRole) return ROW_CONTROL_ROLES.has(explicitRole);
  if (tag === "a") return element.hasAttribute("href");
  if (tag === "input") return (element.getAttribute("type") ?? "").toLowerCase() !== "hidden";
  return ROW_CONTROL_TAGS.has(tag) || (role !== undefined && ROW_CONTROL_ROLES.has(role));
}

function enclosingRecordInfo(element: Element, cache: IdentityCaptureCache): EnclosingRecordEntry | null {
  const cached = cache.enclosingRecord.get(element);
  if (cached !== undefined) return cached;
  let result: EnclosingRecordEntry | null;
  if (isSelfRecordElement(element)) {
    result = { record: element, depth: 0 };
  } else {
    const parent = element.parentElement;
    const parentEntry = parent ? enclosingRecordInfo(parent, cache) : null;
    result = parentEntry && parentEntry.depth + 1 < 12
      ? { record: parentEntry.record, depth: parentEntry.depth + 1 }
      : null;
  }
  cache.enclosingRecord.set(element, result);
  return result;
}

function isSelfRecordElement(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (RECORD_TAGS.has(tag)) return true;
  const role = writtenRole(element);
  if (role !== undefined && RECORD_ROLES.has(role)) return true;
  return hasRecordKeyAttribute(element);
}

function hasRecordKeyAttribute(element: Element): boolean {
  if (typeof element.getAttributeNames === "function") {
    for (const name of element.getAttributeNames()) {
      if (RECORD_KEY_ATTR.test(name) && normalizedText(element.getAttribute(name))) return true;
    }
  }
  return false;
}

function hasSameTagSibling(record: Element): boolean {
  const parent = record.parentElement;
  if (!parent) return false;
  const tag = record.tagName;
  const children = parent.children;
  for (let i = 0; i < children.length; i += 1) {
    const sibling = children[i]!;
    if (sibling !== record && sibling.tagName === tag) return true;
  }
  return false;
}

function formattedRecordKey(element: Element, allowText: boolean): string | undefined {
  const record = recordIdentity(element);
  return record ? formatRecordIdentity(record, allowText) : undefined;
}

function formatRecordIdentity(
  record: NonNullable<ReturnType<typeof recordIdentity>>,
  allowText: boolean
): string | undefined {
  if (record.key) {
    if (record.keyAttribute && sanitizeDescriptorAttribute(record.keyAttribute, record.key) === undefined) {
      return allowText ? record.text : undefined;
    }
    return record.keyAttribute ? `${record.keyAttribute}:${record.key}` : record.key;
  }
  return allowText ? record.text : undefined;
}

function safeHtmlAttributes(element: Element, sensitive: boolean): Record<string, string> | undefined {
  const attrs = element.attributes;
  if (!attrs || attrs.length === 0) return undefined;
  if (attrs.length === 1 && attrs[0]!.name.toLowerCase() === "class") return undefined;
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
const NON_HEADING_WRAPPER_TAGS = new Set([
  "section", "aside", "article", "main", "nav", "ul", "ol", "dl", "table", "tbody", "thead", "tfoot"
]);
const CARD_OR_BODY_SELECTOR = "p, article, li, tr, table, ul, ol, dl";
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
  const cache = currentIdentityCache();
  if (cache) {
    const cached = cache.proseHeading.get(element);
    if (cached !== undefined) return cached ?? undefined;
  }
  let result: string | undefined;
  let cursor: Element | null = element;
  for (let depth = 0; cursor && depth < 6; depth += 1, cursor = composedParent(cursor)) {
    const tag = cursor.tagName.toLowerCase();
    if (tag === "body" || tag === "html") break;
    for (let sib = cursor.previousElementSibling; sib; sib = sib.previousElementSibling) {
      const candidate = headingTextFromBranch(sib);
      if (candidate) {
        result = candidate;
        break;
      }
      if (cache && depth === 0) {
        const sibProse = cache.proseHeading.get(sib);
        if (sibProse !== undefined) {
          cache.proseHeading.set(element, sibProse);
          return sibProse ?? undefined;
        }
      }
    }
    if (result !== undefined) break;
  }
  if (result === undefined) {
    const regionHeading = enclosingListHeading(element);
    result = regionHeading ? compactHeadingToken(regionHeading) : undefined;
  }
  cache?.proseHeading.set(element, result ?? null);
  return result;
}

function headingTextFromBranch(node: Element): string | undefined {
  const cache = currentIdentityCache();
  if (cache) {
    const cached = cache.branchHeading.get(node);
    if (cached !== undefined) return cached ?? undefined;
  }
  const tag = node.tagName.toLowerCase();
  let result: string | undefined;
  if (/^h[1-6]$/u.test(tag) || writtenRole(node) === "heading") {
    result = compactHeadingToken(normalizedText(textOutsideSensitiveControls(node)));
  } else if (!SECTION_CONTEXT_TAGS.has(tag) && writtenRole(node) !== "region") {
    const nested = typeof node.querySelectorAll === "function"
      ? Array.from(node.querySelectorAll(LIST_HEADING_SELECTOR)).at(-1)
      : undefined;
    result = nested ? compactHeadingToken(normalizedText(textOutsideSensitiveControls(nested))) : undefined;
  }
  cache?.branchHeading.set(node, result ?? null);
  return result;
}

function compactHeadingToken(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const compact = text.toLowerCase().replace(/[^a-z0-9]/gu, "");
  return compact ? `hd${compact}` : undefined;
}

function tableCaption(element: Element): string | undefined {
  const tag = element.tagName.toLowerCase();
  const table = tag === "table" ? element : (tag === "tbody" ? element.parentElement : null);
  if (!table || table.tagName.toLowerCase() !== "table") return undefined;
  for (const child of table.children) {
    if (child.tagName.toLowerCase() === "caption") {
      const text = normalizedText(textOutsideSensitiveControls(child));
      if (text && text.length <= 80) return text;
      break;
    }
  }
  return undefined;
}

function headingLabelFromBranch(node: Element): string | undefined {
  const tag = node.tagName.toLowerCase();
  if (/^h[1-6]$/u.test(tag) || writtenRole(node) === "heading") {
    const text = normalizedText(textOutsideSensitiveControls(node));
    return text && !/\d/.test(text) && text.length <= 80 ? text : undefined;
  }
  if (NON_HEADING_WRAPPER_TAGS.has(tag) || writtenRole(node) === "region") return undefined;
  if (typeof node.querySelectorAll !== "function") return undefined;
  const headings = Array.from(node.querySelectorAll(LIST_HEADING_SELECTOR));
  if (headings.length !== 1) return undefined;
  if (typeof node.querySelector === "function" && node.querySelector(CARD_OR_BODY_SELECTOR) !== null) return undefined;
  const text = normalizedText(textOutsideSensitiveControls(headings[0]!));
  return text && !/\d/.test(text) && text.length <= 80 ? text : undefined;
}

function enclosingListHeading(element: Element): string | undefined {
  const caption = tableCaption(element);
  if (caption) return caption;

  let cursor: Element | null = element;
  for (let depth = 0; cursor && depth < 6; depth += 1, cursor = composedParent(cursor)) {
    const tag = cursor.tagName.toLowerCase();
    if (tag === "body" || tag === "html") break;
    const role = writtenRole(cursor);
    if (depth > 0 && (SECTION_CONTEXT_TAGS.has(tag) || role === "region")) {
      const section = cursor;
      const aria = normalizedText(authoredNameAttribute(section));
      if (aria) return aria;
      const headings = typeof section.querySelectorAll === "function" ? Array.from(section.querySelectorAll(LIST_HEADING_SELECTOR)) : [];
      const outside = headings.find((h) => !element.contains(h) && isDirectSectionHeading(h, section));
      const text = outside ? normalizedText(outside.textContent) : undefined;
      if (text && !/\d/.test(text) && text.length <= 80) return text;
      break;
    }
    for (let sib = cursor.previousElementSibling; sib; sib = sib.previousElementSibling) {
      const preceding = headingLabelFromBranch(sib);
      if (preceding) return preceding;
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

const ICON_FALLBACK_TAGS = new Set(["button", "a", "summary"]);
const ICON_FALLBACK_ROLES = new Set(["button", "link"]);
const ICON_CONTROL_ATTRS = ["aria-controls", "data-testid", "data-test-id", "data-action", "id", "name", "class"] as const;
const ICON_SVG_ATTRS = ["href", "xlink:href", "id", "class", "data-icon", "data-name", "data-testid"] as const;

function isIconFallbackControl(tag: string, role: string | undefined): boolean {
  return ICON_FALLBACK_TAGS.has(tag) || (role !== undefined && ICON_FALLBACK_ROLES.has(role));
}

function tokenizeIconSignal(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw.replace(/([a-z])([A-Z])/gu, "$1 $2").toLowerCase().split(/[^a-z0-9]+/u).filter(Boolean);
}

function matchGenericIconLabel(tokens: readonly string[]): string | undefined {
  if (tokens.length === 0) return undefined;
  const set = new Set(tokens);
  if (set.has("close") || set.has("dismiss")) return "Close";
  if ((set.has("search") || set.has("searchbar") || set.has("searchbox")) && !set.has("clear") && !set.has("reset")) {
    return "Search";
  }
  if (set.has("menu") || set.has("hamburger") || (set.has("nav") && set.has("toggle"))) return "Menu";
  if (set.has("filter") || set.has("facet")) return "Filter";
  if (set.has("sort")) return "Sort";
  return undefined;
}

/** Last-resort semantic label fallback for icon-only buttons/links with no accessible name or visible text. */
function iconOnlyControlFallbackLabel(element: Element, tag: string, role: string | undefined): string | undefined {
  if (!isIconFallbackControl(tag, role) || isWithinSensitiveControl(element)) return undefined;
  for (const attr of ["aria-label", "aria-labelledby", "title", "alt", "placeholder"] as const) {
    if (element.getAttribute(attr)?.trim()) return undefined;
  }
  const tokens: string[] = [];
  let visited = 0;
  const collectNested = (node: Element, depth: number, inSvg: boolean): void => {
    if (depth > 4 || visited >= 24) return;
    for (const child of node.children) {
      if (++visited > 24) return;
      const cTag = child.tagName.toLowerCase();
      if (inSvg && cTag === "title") {
        tokens.push(...tokenizeIconSignal(normalizedText(child.textContent)));
      } else if (cTag === "svg" || cTag === "use" || inSvg) {
        for (const attr of ICON_SVG_ATTRS) tokens.push(...tokenizeIconSignal(child.getAttribute(attr)));
        collectNested(child, depth + 1, true);
      } else {
        if (cTag === "i" || cTag === "span") tokens.push(...tokenizeIconSignal(child.getAttribute("class")));
        collectNested(child, depth + 1, false);
      }
    }
  };
  collectNested(element, 0, false);
  for (const attr of ICON_CONTROL_ATTRS) tokens.push(...tokenizeIconSignal(element.getAttribute(attr)));
  return matchGenericIconLabel(tokens);
}

export { accessibleNameFor, normalizedText };
