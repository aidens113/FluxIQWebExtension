import type { EnvironmentNodeAttributeMap } from "@fluxiq/contracts/environment-nodes";
import { elementAttributes } from "../descriptor-attributes";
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
import { writtenRole } from "./roles";
import { stripSensitiveHtmlAttributes } from "./secrets";

const TEST_ID_ATTRIBUTES = ["data-testid", "data-test", "data-cy", "data-qa"] as const;
const VOLATILE_RUN_PATTERN = /^(?:[([{\s]*[+\-·•]?\s*(?:[$€£¥]?\s*\d[\d.,]*)\s*[)\]}]?|[·•|/])$/u;
const TRAILING_COUNT_PATTERN = /^(.+?)\s*(?:\(\s*\d[\d.,]*\s*\)|\[\s*\d[\d.,]*\s*\]|[·•]\s*\d[\d.,]*)$/u;
const THREE_LETTERS_PATTERN = /\p{L}.*\p{L}.*\p{L}/u;
const INTERNAL_ATTR_PREFIX = "data-fluxiq-";
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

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
    : (labelText(element) ?? facts.labelOverride ?? (isList ? (enclosingListHeading(element) ?? (!authoredNameAttribute(element) ? listStructuralSignature(element) : undefined)) : undefined));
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

/** Stable XPath for `element`, anchoring on non-volatile IDs and falling back cleanly on stub DOMs. */
function xpathForElement(element: Element): string {
  const parts: string[] = [];
  let current: Element | null = element;
  let anchored = false;
  while (current) {
    const rawId = current.getAttribute("id")?.trim();
    if (rawId && !isVolatileIdentifier(rawId)) {
      parts.unshift(`*[@id=${xpathString(rawId)}]`);
      anchored = true;
      break;
    }
    const { index } = siblingPosition(current, current.parentElement, "tag-name");
    parts.unshift(`${current.tagName.toLowerCase()}[${index}]`);
    current = current.parentElement;
  }
  return `${anchored ? "//" : "/"}${parts.join("/")}`;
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

function enclosingListHeading(element: Element): string | undefined {
  let cursor = element.parentElement;
  for (let depth = 0; cursor && depth < 4; depth += 1, cursor = cursor.parentElement) {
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
  for (let current = heading.parentElement; current; current = current.parentElement) {
    if (current === section) return true;
    const tag = current.tagName.toLowerCase();
    if (SECTION_CONTEXT_TAGS.has(tag) || writtenRole(current) === "region") return false;
  }
  return false;
}

function listStructuralSignature(element: Element): string | undefined {
  const steps: string[] = [];
  let current: Element | null = element;
  for (let depth = 0; current && depth < 5; depth += 1, current = current.parentElement) {
    const tag = current.tagName.toLowerCase();
    if (tag === "html" || tag === "body") break;
    const rawId = current.getAttribute("id")?.trim();
    if (rawId && !isVolatileIdentifier(rawId)) {
      const cleanId = rawId.toLowerCase().replace(/[^a-z0-9]/gu, "");
      if (cleanId) {
        steps.unshift(cleanId);
        break;
      }
    }
    const { index } = siblingPosition(current, current.parentElement, "tag-name");
    steps.unshift(`${tag}${index}`);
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
