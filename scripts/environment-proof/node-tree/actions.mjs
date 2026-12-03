// The actions a node offers, by what it is.

import { controlKind, inputType, isControl, isField } from "./roles.mjs";

/** @param {{ list: boolean, pressesField: boolean }} facts whether its children repeat a record, and whether it is the label of a field the page does not draw */
export function nodeActions(element, facts) {
  const actions = isControl(element) ? controlActions(element) : facts.pressesField ? ["click"] : [];
  if (element.attributes["aria-haspopup"] !== undefined && actions.length > 0) actions.push("hover");
  if (facts.list) actions.push("read_list");
  return actions;
}

function controlActions(element) {
  if (element.tag === "input" && inputType(element) === "file") return ["upload"];
  if (element.tag === "select") return ["select"];
  if (isField(element)) return element.attributes.readonly !== undefined ? ["click"] : ["click", "type", "clear"];
  if (["checkbox", "radio", "switch"].includes(controlKind(element))) return ["click", "check"];
  return element.tag === "a" && element.attributes.download !== undefined ? ["click", "download"] : ["click"];
}
