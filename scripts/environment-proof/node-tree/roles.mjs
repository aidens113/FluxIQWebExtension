// What an element is: the role its author wrote or its tag implies, whether a
// person operates it, and the word the model reads for it.

import { attributeWords } from "../capture-tree.mjs";

const CONTROL_TAGS = new Set(["a", "button", "input", "select", "textarea", "summary"]);
const CONTROL_ROLES = new Set(["button", "link", "checkbox", "radio", "switch", "tab", "menuitem", "menuitemcheckbox", "menuitemradio", "option", "combobox", "textbox", "searchbox", "slider", "spinbutton", "listbox", "treeitem"]);
const PRESS_ATTRIBUTE = /^on(?:click|change|input|submit|keydown)$/u;
const IMPLIED_ROLES = {
  button: "button", select: "combobox", textarea: "textbox", summary: "button", img: "img", nav: "navigation", main: "main", header: "banner", footer: "contentinfo", aside: "complementary",
  ul: "list", ol: "list", li: "listitem", table: "table", tr: "row", td: "cell", th: "columnheader", form: "form", dialog: "dialog"
};
const BUTTON_TYPES = new Set(["submit", "button", "reset", "image"]);
const ROLE_KINDS = {
  link: "link", button: "button", checkbox: "checkbox", radio: "radio", switch: "switch", textbox: "field", searchbox: "field[search]", combobox: "field", spinbutton: "field",
  listbox: "listbox", tab: "tab", menuitem: "menuitem", menuitemcheckbox: "menuitem", menuitemradio: "menuitem", option: "option", slider: "slider", treeitem: "treeitem", img: "img"
};
/** Text elements whose tag says what their words are; `p`, `div` and `span` say nothing a reader needs. */
const TEXT_KINDS = new Set(["li", "td", "th", "dt", "dd", "figcaption", "caption", "legend", "blockquote"]);

/** The first role the author wrote. */
export const writtenRole = (element) => attributeWords(element, "role")?.split(" ")[0].toLowerCase();

/** An input's type. */
export const inputType = (element) => attributeWords(element, "type")?.toLowerCase() ?? "text";

/** The role written, or the one the tag implies. */
export function roleOf(element) {
  const { tag, attributes } = element;
  if (writtenRole(element)) return writtenRole(element);
  if (tag === "a") return attributes.href === undefined ? undefined : "link";
  if (/^h[1-6]$/u.test(tag)) return "heading";
  if (tag !== "input") return IMPLIED_ROLES[tag];
  const type = inputType(element);
  if (type === "checkbox" || type === "radio") return type;
  if (BUTTON_TYPES.has(type)) return "button";
  return type === "range" ? "slider" : type === "search" ? "searchbox" : "textbox";
}

/** Its words are what a person typed into it. */
export const isEditable = (element) => element.attributes.contenteditable !== undefined && element.attributes.contenteditable.trim().toLowerCase() !== "false";

/** A person can tab to it. `tabindex="-1"` only lets a script put the focus there. */
export const takesFocus = (element) => Number(element.attributes.tabindex ?? -1) >= 0;

/** A thing a person operates, as far as a page's markup says it: a listener bound in script is not in a recorded page. */
export function isControl(element) {
  if (element.visible === false) return false;
  return CONTROL_TAGS.has(element.tag) || CONTROL_ROLES.has(writtenRole(element)) || isEditable(element) || takesFocus(element) || Object.keys(element.attributes).some((name) => PRESS_ATTRIBUTE.test(name));
}

/** A control a person types into. */
export function isField(element) {
  if (element.tag === "textarea" || isEditable(element)) return true;
  if (element.tag === "input") return !["checkbox", "radio", "range", "file", ...BUTTON_TYPES].includes(inputType(element));
  return ["textbox", "searchbox", "spinbutton"].includes(writtenRole(element)) && element.tag !== "select";
}

/** The word the model reads for a control. */
export function controlKind(element) {
  if (element.tag === "select") return "select";
  if (element.tag === "input") return inputKind(element);
  const byRole = ROLE_KINDS[writtenRole(element)];
  if (byRole) return byRole;
  if (element.tag === "a") return element.attributes.href === undefined ? "clickable" : "link";
  if (element.tag === "button") return "button";
  if (element.tag === "textarea" || isEditable(element)) return "field";
  return element.tag === "summary" ? "toggle" : "clickable";
}

function inputKind(element) {
  const type = inputType(element);
  if (type === "checkbox" || type === "radio") return writtenRole(element) === "switch" ? "switch" : type;
  if (BUTTON_TYPES.has(type)) return "button";
  if (type === "search" || ["q", "search"].includes(attributeWords(element, "name")?.toLowerCase())) return "field[search]";
  return type === "text" ? "field" : `field:${type}`;
}

/** The word the model reads for a thing that is not a control, when its words need one. */
export function textKind(element) {
  if (/^h[1-6]$/u.test(element.tag)) return element.tag;
  const role = writtenRole(element);
  if (role === "heading") return `h${attributeWords(element, "aria-level") ?? 2}`;
  if (element.tag === "img" || role === "img") return "img";
  return TEXT_KINDS.has(element.tag) ? element.tag : undefined;
}
