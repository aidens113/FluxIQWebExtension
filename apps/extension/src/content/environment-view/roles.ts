import { hasClickHandler } from "../element-traits";
import { ownPressCursor } from "../evidence";
import { hasExplicitHoverHandler } from "./hover-targets";

const CONTROL_TAGS = new Set(["a", "button", "input", "select", "textarea", "summary"]);
const CONTROL_ROLES = new Set([
  "button", "link", "checkbox", "radio", "switch", "tab", "menuitem",
  "menuitemcheckbox", "menuitemradio", "option", "combobox", "textbox",
  "searchbox", "slider", "spinbutton", "listbox", "treeitem"
]);
const BUTTON_TYPES = new Set(["submit", "button", "reset", "image"]);
const SEARCH_FIELD_NAMES = new Set([
  "q", "search", "search_query", "query", "keyword", "keywords", "term", "s",
  "k", "text", "searchterm", "search_term", "searchtext", "search_text",
  "searchword", "query_text", "st", "str"
]);
const SEARCH_TEXT_CUE = /\b(?:search|find|lookup|look\s+up)\b|\bwhat\s+are\s+you\s+looking\s+for\b/iu;
const NON_SEARCH_TEXT_CUE = /\b(?:e-?mail|password|passcode|newsletter|subscrib(?:e|ing|er)|comment(?:s)?|coupon|promo(?:\s*code)?|voucher|zip(?:\s*code)?|postal(?:\s*code)?|postcode|address|phone|telephone|mobile|(?:first|last|full|your|user|contact|billing|shipping)\s+name|username)\b|^\s*name\s*$/iu;
const FIELD_ROLES = new Set(["textbox", "searchbox", "spinbutton"]);
const NON_TEXT_INPUT_TYPES = new Set(["checkbox", "radio", "range", "file", ...BUTTON_TYPES]);
const CHECK_KINDS = new Set(["checkbox", "radio", "switch"]);
const PRESS_ATTRIBUTE_PATTERN = /^on(?:click|change|input|submit|keydown)$/u;

const ROLE_KINDS: Readonly<Record<string, string>> = {
  link: "link",
  button: "button",
  checkbox: "checkbox",
  radio: "radio",
  switch: "switch",
  textbox: "field",
  searchbox: "field[search]",
  combobox: "combobox",
  spinbutton: "field",
  listbox: "listbox",
  tab: "tab",
  menuitem: "menuitem",
  menuitemcheckbox: "menuitem",
  menuitemradio: "menuitem",
  option: "option",
  slider: "slider",
  treeitem: "treeitem",
  img: "img"
};

/** Text elements whose tag names what their words mean; `p`, `div`, and `span` say nothing extra. */
const TEXT_KINDS = new Set([
  "li", "td", "th", "dt", "dd", "figcaption", "caption", "legend", "blockquote", "img", "time"
]);

/** First ARIA role token explicitly written by the page, lowercased. */
export function writtenRole(element: Element): string | undefined {
  const raw = element.getAttribute("role")?.trim().toLowerCase();
  if (!raw) return undefined;
  const first = raw.split(/\s+/u)[0];
  return first || undefined;
}

/** Input control type, defaulting to `"text"`. */
export function inputType(element: Element): string {
  const attr = element.getAttribute("type")?.trim().toLowerCase();
  if (attr) return attr;
  if (typeof HTMLInputElement !== "undefined" && element instanceof HTMLInputElement && element.type) {
    return element.type.toLowerCase();
  }
  return "text";
}

/** True when `element` accepts freeform rich/inline editing via `contenteditable`. */
export function isEditable(element: Element): boolean {
  const attr = element.getAttribute("contenteditable");
  if (attr !== null) return attr.trim().toLowerCase() !== "false";
  return typeof HTMLElement !== "undefined" && element instanceof HTMLElement && element.isContentEditable === true;
}

/** True when `element` can receive keyboard tab focus (`tabindex >= 0`), excluding script-only `tabindex="-1"`. */
function takesFocus(element: Element): boolean {
  const raw = element.getAttribute("tabindex");
  if (raw === null) return false;
  const parsed = Number(raw.trim());
  return Number.isFinite(parsed) && parsed >= 0;
}

/** True when `element` is an interactive control exposed in the web environment. */
export function isControl(element: Element, options: { allowOwnCursor?: boolean } = {}): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag === "input" && inputType(element) === "hidden") return false;
  if (CONTROL_TAGS.has(tag)) return true;
  const role = writtenRole(element);
  if (role && CONTROL_ROLES.has(role)) return true;
  if (isEditable(element) || takesFocus(element) || hasClickHandler(element)) return true;
  for (const attr of element.attributes) {
    if (PRESS_ATTRIBUTE_PATTERN.test(attr.name)) return true;
  }
  if (options.allowOwnCursor !== false && ownPressCursor(element) === "pointer") return true;
  return false;
}

/** True when `element` is a fillable text/number/search control. */
export function isField(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag === "textarea" || isEditable(element)) return true;
  if (tag === "input") return !NON_TEXT_INPUT_TYPES.has(inputType(element));
  const role = writtenRole(element);
  return role !== undefined && FIELD_ROLES.has(role) && tag !== "select";
}

/** Shown `kind` string for an interactive control. */
export function controlKind(element: Element): string {
  const tag = element.tagName.toLowerCase();
  if (tag === "select") return "select";
  if (tag === "input") return inputKind(element);
  const role = writtenRole(element);
  const byRole = role ? ROLE_KINDS[role] : undefined;
  if (byRole) return byRole;
  if (tag === "a") return element.hasAttribute("href") ? "link" : "clickable";
  if (tag === "button") return "button";
  if (tag === "textarea" || isEditable(element)) return "field";
  return tag === "summary" ? "toggle" : "clickable";
}

/** Shown `kind` string for non-control semantic text elements. */
export function textKind(element: Element): string | undefined {
  const tag = element.tagName.toLowerCase();
  if (/^h[1-6]$/u.test(tag)) return tag;
  return TEXT_KINDS.has(tag) ? tag : undefined;
}

/** Executable `webEnvironment` action names offered on `element` (never includes shown-only `"read"`). */
export function elementActions(
  element: Element,
  facts: {
    readonly control: boolean;
    readonly list: boolean;
    readonly pressesField: boolean;
    readonly hasNextPage?: boolean | undefined;
    readonly nextPageControl?: boolean | undefined;
    readonly hoverReveal?: boolean | undefined;
  }
): string[] {
  const actions = facts.control
    ? controlActions(element)
    : facts.pressesField
      ? ["click"]
      : [];
  const canHover = facts.hoverReveal === true
    || (facts.hoverReveal === undefined && hasExplicitHoverHandler(element));
  if (canHover && actions.length > 0) {
    actions.push("hover");
  }
  if (facts.list) actions.push("read_list");
  if (((facts.list && facts.hasNextPage) || facts.nextPageControl) && !actions.includes("next_page")) {
    actions.push("next_page");
  }
  return actions;
}

function hasNonSearchCue(text: string | null | undefined): boolean {
  if (!text) return false;
  return NON_SEARCH_TEXT_CUE.test(text.replace(/[_-]+/gu, " "));
}

function hasSearchTextCue(text: string | null | undefined): boolean {
  return text !== null && text !== undefined && SEARCH_TEXT_CUE.test(text) && !hasNonSearchCue(text);
}

function inputKind(element: Element): string {
  const type = inputType(element);
  const role = writtenRole(element);
  if (type === "checkbox" || type === "radio") return role === "switch" ? "switch" : type;
  if (BUTTON_TYPES.has(type)) return "button";
  const name = element.getAttribute("name")?.trim().toLowerCase();
  const placeholder = element.getAttribute("placeholder");
  const ariaLabel = element.getAttribute("aria-label");
  const nonSearchHint = hasNonSearchCue(placeholder) || hasNonSearchCue(ariaLabel) || hasNonSearchCue(name);
  if (
    type === "search"
    || role === "searchbox"
    || (
      type === "text"
      && !nonSearchHint
      && (
        (name !== undefined && SEARCH_FIELD_NAMES.has(name))
        || hasSearchTextCue(placeholder)
        || hasSearchTextCue(ariaLabel)
      )
    )
  ) {
    return "field[search]";
  }
  return type === "text" ? "field" : `field:${type}`;
}

function controlActions(element: Element): string[] {
  const tag = element.tagName.toLowerCase();
  const role = writtenRole(element);
  if (tag === "input" && inputType(element) === "file") return ["upload"];
  if (tag === "select") return ["select"];
  if (role === "combobox") {
    const editable = (tag === "input" && !NON_TEXT_INPUT_TYPES.has(inputType(element))) || tag === "textarea" || isEditable(element);
    if (!editable) return ["click", "select"];
    const readOnlyAttr = element.hasAttribute("readonly");
    const readOnlyAria = element.getAttribute("aria-readonly")?.trim().toLowerCase() === "true";
    const readOnlyProp = (element as Element & { readOnly?: unknown }).readOnly === true;
    return readOnlyAttr || readOnlyAria || readOnlyProp ? ["click", "select"] : ["click", "type", "clear", "select", "keypress"];
  }
  if (isField(element)) {
    const readOnlyAttr = element.hasAttribute("readonly");
    const readOnlyAria = element.getAttribute("aria-readonly")?.trim().toLowerCase() === "true";
    const readOnlyProp = (element as Element & { readOnly?: unknown }).readOnly === true;
    return readOnlyAttr || readOnlyAria || readOnlyProp ? ["click"] : ["click", "type", "clear", "keypress"];
  }
  if (CHECK_KINDS.has(controlKind(element))) return ["click", "check"];
  if (tag === "a" && element.hasAttribute("download")) return ["click", "download"];
  return ["click"];
}
