import type { EnvironmentNodeAttributeMap } from "@fluxiq/contracts/environment-nodes";
import { textOutsideSensitiveControls } from "../sensitive-text";
import { normalizedText } from "./identity-readers";
import { controlKind, isControl, isField, textKind, writtenRole } from "./roles";
import { applyStateAttributes } from "./state";

export type CarrierMap = {
  /** Element whose words were carried -> carrier Element that says them. */
  readonly carrier: Map<Element, Element>;
  /** Carrier Element -> text resolved from associated label or single child. */
  readonly text: Map<Element, string>;
  /** Trimmed element `id` values present in `elements` for O(1) lookup. */
  readonly listedIds: ReadonlySet<string>;
};

const FORM_FIELD_TAGS = new Set(["input", "select", "textarea"]);
const PRESERVED_SEMANTIC_ROLES = new Set([
  "status", "alert", "progressbar", "combobox", "listbox", "tablist",
  "navigation", "main", "table", "row", "columnheader", "rowheader",
  "region", "dialog", "alertdialog"
]);

/** Computes word carriers so label-for, select options, and single-child controls do not repeat text. */
export function computeWordCarriers(
  elements: readonly Element[],
  childrenOf: (el: Element) => readonly Element[],
  doc: Document
): CarrierMap {
  const carrier = new Map<Element, Element>();
  const text = new Map<Element, string>();
  const byId = new Map<string, Element>();
  const listedIds = new Set<string>();
  for (const el of elements) {
    const id = el.getAttribute("id")?.trim();
    if (id) {
      listedIds.add(id);
      if (!byId.has(id)) byId.set(id, el);
    }
  }

  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag === "label") carryLabel(el, byId, doc, childrenOf, carrier, text);
    if (tag === "select") {
      for (const desc of collectDescendants(el, childrenOf)) carrier.set(desc, el);
    }
  }

  for (const el of elements) {
    if (!isControl(el)) continue;
    const tag = el.tagName.toLowerCase();
    if (tag === "select" || ownText(el) !== "" || text.has(el) || carrier.has(el)) continue;
    carryOnlyWords(el, childrenOf, carrier, text);
  }

  return { carrier, text, listedIds };
}

/** Builds shown text, authored labels, kind, column, group, and state attributes for `element`. */
export function shownAttributesFor(
  element: Element,
  parent: Element | undefined,
  facts: {
    readonly carriers: CarrierMap;
    readonly columns: ReadonlyMap<Element, string>;
    readonly control: boolean;
    readonly list: boolean;
    readonly pressesField: boolean;
    readonly sensitive: boolean;
    readonly unavailable: boolean;
    readonly frameId: number;
    readonly isHidden: boolean;
    readonly activeElement: Element | null;
    readonly childrenOf: (el: Element) => readonly Element[];
  }
): EnvironmentNodeAttributeMap {
  const out: EnvironmentNodeAttributeMap = {};
  const tag = element.tagName.toLowerCase();
  const isControlNode = facts.control || facts.pressesField;
  const isCarried = facts.carriers.carrier.has(element);
  const carriedText = isCarried ? "" : (facts.carriers.text.get(element) ?? (tag === "select" ? "" : ownText(element)));
  const authored = readAttr(element, "aria-label");
  const alt = isCarried ? undefined : readAttr(element, "alt");
  const title = readAttr(element, "title");
  const svgTitleText = authored || carriedText ? undefined : svgTitle(element);
  const buttonVal = buttonValueText(element, isControlNode);
  const rawWords = [carriedText, authored, alt, buttonVal, title, svgTitleText].find((part) => part !== undefined && part !== "");
  const words = rawWords !== undefined ? readableWords(element, rawWords) : undefined;

  const role = writtenRole(element);
  const semanticRoleKind = role !== undefined && PRESERVED_SEMANTIC_ROLES.has(role) ? role : undefined;
  const resolvedKind = facts.unavailable
    ? "frame"
    : tag === "iframe"
      ? "frame"
      : isControlNode
        ? controlKind(element)
        : words === undefined
          ? (facts.list ? "list" : semanticRoleKind)
          : textKind(element) ?? semanticRoleKind ?? (carriedText ? (facts.list ? "list" : undefined) : role ?? tag);

  if (resolvedKind) out.kind = resolvedKind;
  if (words !== undefined) out.text = words;

  if (tag === "time" && !facts.sensitive) {
    const datetime = readAttr(element, "datetime");
    if (datetime) out.datetime = datetime;
  }

  const explicitName = authored ?? alt ?? svgTitleText;
  if (explicitName && explicitName !== words) out.name = explicitName;
  if (title && title !== words) out.title = title;

  const description = readAttr(element, "aria-description");
  if (description && description !== words) out.description = description;

  const placeholder = readAttr(element, "placeholder");
  if (placeholder && placeholder !== words) out.placeholder = placeholder;

  if (words !== undefined) {
    const col = facts.columns.get(element);
    if (col) out.column = col;
  }

  if (isControlNode && !isCarried) {
    const group = groupWords(element);
    if (group && group !== words && group !== explicitName) out.group = group;
  }

  if (facts.unavailable) out.unavailable = true;
  if (facts.frameId > 0) out.frame = facts.frameId;

  applyStateAttributes(out, element, parent, facts);
  return out;
}

/** Normalized direct text nodes belonging directly to `element`, excluding sensitive subtrees. */
export function ownText(element: Element): string {
  const raw = textOutsideSensitiveControls(element, "own");
  return raw.replace(/\s+/gu, " ").trim();
}

/** True when `element` is `<label for="...">` pointing outside listed nodes. */
export function isMissingForLabel(element: Element, listedIds: ReadonlySet<string>): boolean {
  if (element.tagName.toLowerCase() !== "label") return false;
  const targetId = element.getAttribute("for")?.trim();
  if (!targetId) return false;
  return !listedIds.has(targetId);
}

function carryLabel(
  label: Element,
  byId: ReadonlyMap<string, Element>,
  doc: Document,
  childrenOf: (el: Element) => readonly Element[],
  carrier: Map<Element, Element>,
  text: Map<Element, string>
): void {
  const forId = label.getAttribute("for")?.trim();
  const field = forId
    ? (byId.get(forId) ?? doc.getElementById?.(forId) ?? undefined)
    : collectDescendants(label, childrenOf).find((el) => FORM_FIELD_TAGS.has(el.tagName.toLowerCase()));
  if (!field || !FORM_FIELD_TAGS.has(field.tagName.toLowerCase())) return;
  if (readAttr(field, "aria-label") || text.has(field)) return;
  const speaking = [label, ...insidesOf(label, childrenOf)].filter((el) => ownText(el) !== "");
  if (speaking.length === 0) return;
  text.set(field, speaking.map(ownText).join(" "));
  for (const el of speaking) carrier.set(el, field);
}

function carryOnlyWords(
  control: Element,
  childrenOf: (el: Element) => readonly Element[],
  carrier: Map<Element, Element>,
  text: Map<Element, string>
): void {
  const inside = insidesOf(control, childrenOf);
  const speaking = inside.filter((el) => ownText(el) !== "" && !carrier.has(el));
  const pictures = inside.filter(
    (el) => el.tagName.toLowerCase() === "img" && Boolean(readAttr(el, "alt")) && !carrier.has(el)
  );
  if (speaking.length + pictures.length !== 1) return;
  const only = speaking[0] ?? pictures[0];
  if (!only) return;
  const words = speaking.length === 1 ? ownText(only) : readAttr(only, "alt");
  if (!words) return;
  const authored = readAttr(control, "aria-label");
  if (authored === undefined) text.set(control, words);
  else if (!authored.includes(words)) return;
  carrier.set(only, control);
}

function insidesOf(element: Element, childrenOf: (el: Element) => readonly Element[]): Element[] {
  const out: Element[] = [];
  for (const child of childrenOf(element)) {
    if (isControl(child)) continue;
    out.push(child, ...insidesOf(child, childrenOf));
  }
  return out;
}

function collectDescendants(element: Element, childrenOf: (el: Element) => readonly Element[]): Element[] {
  const out: Element[] = [];
  for (const child of childrenOf(element)) {
    out.push(child, ...collectDescendants(child, childrenOf));
  }
  return out;
}

function readableWords(element: Element, fallback: string): string {
  const readable = normalizedText(textOutsideSensitiveControls(element, "readable"));
  if (!readable || readable === fallback) return fallback;
  return readable.replace(/\s+/gu, "") === fallback.replace(/\s+/gu, "") ? readable : fallback;
}

function buttonValueText(element: Element, control: boolean): string | undefined {
  if (!control || element.tagName.toLowerCase() !== "input" || isField(element) || controlKind(element) !== "button") {
    return undefined;
  }
  return readAttr(element, "value");
}

function svgTitle(element: Element): string | undefined {
  if (element.tagName.toLowerCase() !== "svg") return undefined;
  for (const child of element.children) {
    if (child.tagName.toLowerCase() === "title") {
      const titleText = normalizedText(textOutsideSensitiveControls(child));
      if (titleText) return titleText;
    }
  }
  return undefined;
}

function groupWords(element: Element): string | undefined {
  for (let current = element.parentElement; current; current = current.parentElement) {
    if (current.tagName.toLowerCase() === "fieldset") {
      for (const child of current.children) {
        if (child.tagName.toLowerCase() === "legend") {
          const text = normalizedText(textOutsideSensitiveControls(child));
          if (text) return text;
        }
      }
    }
    const role = writtenRole(current);
    if (role === "group" || role === "radiogroup") {
      const named = readAttr(current, "aria-label");
      if (named) return named;
    }
  }
  return undefined;
}

function readAttr(element: Element, name: string): string | undefined {
  return normalizedText(element.getAttribute(name));
}
