// What an element's state is, as the shown attributes of the web's definition.

import { attributeWords, childElements, ownText } from "../capture-tree.mjs";
import { isField, writtenRole } from "./roles.mjs";

const isTrue = (element, name) => element.attributes[name]?.trim().toLowerCase() === "true";
const isFalse = (element, name) => element.attributes[name]?.trim().toLowerCase() === "false";
const eitherWay = (element, name) => (isTrue(element, name) ? true : isFalse(element, name) ? false : undefined);

/** @param {object | undefined} parent the element around it @param {boolean} sensitive what it holds is a secret */
export function stateAttributes(element, parent, sensitive) {
  const out = {};
  const checked = sensitive ? undefined : element.checked ?? eitherWay(element, "aria-checked");
  if (checked !== undefined) out[checked ? "checked" : "unchecked"] = true;
  const open = element.tag === "summary" && parent?.tag === "details" ? parent.attributes.open !== undefined : eitherWay(element, "aria-expanded");
  if (open !== undefined) out[open ? "open" : "closed"] = true;
  if (isTrue(element, "aria-selected")) out.selected = true;
  if (isTrue(element, "aria-pressed")) out.pressed = true;
  const current = attributeWords(element, "aria-current");
  if (current && current !== "false") out.current = true;
  if (element.disabled || isTrue(element, "aria-disabled")) out.disabled = true;
  if (element.attributes.required !== undefined || isTrue(element, "aria-required")) out.required = true;
  if (element.attributes.readonly !== undefined) out.readonly = true;
  if (isTrue(element, "aria-invalid")) out.invalid = true;
  if (element.tag === "dialog" || ["dialog", "alertdialog"].includes(writtenRole(element))) {
    out.layer = "dialog";
    if (isTrue(element, "aria-modal")) out.modal = true;
  }
  return { ...out, ...(sensitive ? {} : heldValue(element)) };
}

function heldValue(element) {
  if (element.tag === "select") {
    const options = optionsOf(element);
    const chosen = options.filter((option) => option.selected).map(ownText);
    return { ...(chosen.length > 0 ? { value: chosen.join(", ") } : {}), ...(options.length > 0 ? { options: options.map(ownText) } : {}) };
  }
  if (isField(element) && typeof element.value === "string") return { value: element.value };
  const now = attributeWords(element, "aria-valuetext") ?? attributeWords(element, "aria-valuenow");
  return now === undefined ? {} : { value: now };
}

const optionsOf = (select) => childElements(select).flatMap((child) => (child.tag === "optgroup" ? childElements(child) : [child]));
