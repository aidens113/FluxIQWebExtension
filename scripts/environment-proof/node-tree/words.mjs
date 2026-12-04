// Which node says each element's words, so every text is said once.
//
// - A control with no words of its own whose words are one element's inside it
//   says them, and that element says nothing: a link around one `span` is one
//   line. With two or more, each keeps its line beneath the control, so each can
//   be read and named, and the control repeats none of them. A control its author
//   named keeps that name, and the element says nothing when the name holds its words.
// - A field with no name of its own says its label's words, and the label says nothing.
// - An option's words are its select's.

import { attributeWords, childElements, ownText } from "../capture-tree.mjs";
import { isControl } from "./roles.mjs";

const isFormField = (element) => ["input", "select", "textarea"].includes(element.tag);

/**
 * @returns {{ carrier: Map<object, object>, text: Map<object, string> }} the element
 * that says another's words, and the words a control says that are not its own text
 */
export function wordCarriers(tree) {
  const carrier = new Map();
  const text = new Map();
  for (const element of tree.elements) {
    if (element.tag === "label") carryLabel(tree, element, carrier, text);
    if (element.tag === "select") for (const option of descendants(element)) carrier.set(option, element);
  }
  for (const element of tree.elements) {
    if (!isControl(element) || element.tag === "select" || ownText(element) !== "" || text.has(element) || carrier.has(element)) continue;
    carryOnlyWords(element, carrier, text);
  }
  return { carrier, text };
}

function carryOnlyWords(control, carrier, text) {
  const inside = insidesOf(control);
  const speaking = inside.filter((one) => ownText(one) !== "" && !carrier.has(one));
  const pictures = inside.filter((one) => one.tag === "img" && attributeWords(one, "alt") && !carrier.has(one));
  if (speaking.length + pictures.length !== 1) return;
  const [only] = [...speaking, ...pictures];
  const words = speaking.length === 1 ? ownText(only) : attributeWords(only, "alt");
  const authored = attributeWords(control, "aria-label");
  if (authored === undefined) text.set(control, words);
  else if (!authored.includes(words)) return;
  carrier.set(only, control);
}

function carryLabel(tree, label, carrier, text) {
  const named = label.attributes.for;
  const field = named ? tree.byId.get(named) : descendants(label).find(isFormField);
  if (!field || !isFormField(field) || attributeWords(field, "aria-label") || text.has(field)) return;
  const speaking = [label, ...insidesOf(label)].filter((one) => ownText(one) !== "");
  if (speaking.length === 0) return;
  text.set(field, speaking.map(ownText).join(" "));
  for (const one of speaking) carrier.set(one, field);
}

/** Every element under this one, in order. */
function descendants(element) {
  return childElements(element).flatMap((child) => [child, ...descendants(child)]);
}

/** The elements under this one that are not a control of their own, nor inside one. */
function insidesOf(element) {
  return childElements(element).flatMap((child) => (isControl(child) ? [] : [child, ...insidesOf(child)]));
}
