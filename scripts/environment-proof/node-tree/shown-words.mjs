// An element's kind, its words, and the other words its author wrote on it, as
// the shown attributes of the web's definition. `text` is the first that says
// anything; each of the others is said only where it says something else.

import { ancestors, attributeWords, ownText, wordsUnder } from "../capture-tree.mjs";
import { controlKind, isControl, isField, textKind, writtenRole } from "./roles.mjs";

/**
 * @param {{ carrier: Map<object, object>, text: Map<object, string>, columns: Map<object, string>, list: boolean, pressesField: boolean }} facts
 */
export function shownWords(element, facts) {
  const { carrier, text, columns, list } = facts;
  const control = isControl(element) || facts.pressesField;
  const carried = carrier.has(element);
  const own = carried ? "" : text.get(element) ?? (element.tag === "select" ? "" : ownText(element));
  const authored = attributeWords(element, "aria-label");
  const alt = carried ? undefined : attributeWords(element, "alt");
  const title = attributeWords(element, "title");
  const words = [own, authored, alt, buttonValue(element, control), title].find(Boolean);
  const kind = element.frameUnavailable ? "frame" : control ? controlKind(element) : words === undefined ? undefined : textKind(element) ?? (own ? undefined : writtenRole(element) ?? element.tag);
  const others = { name: authored ?? alt, title, description: attributeWords(element, "aria-description"), placeholder: attributeWords(element, "placeholder") };
  return {
    ...(kind ?? (list ? "list" : undefined) ? { kind: kind ?? "list" } : {}),
    ...(words === undefined ? {} : { text: words }),
    ...Object.fromEntries(Object.entries(others).filter(([, said]) => said !== undefined && said !== words)),
    ...(words !== undefined && columns.has(element) ? { column: columns.get(element) } : {})
  };
}

/** The words on a button that is an input. */
function buttonValue(element, control) {
  if (!control || element.tag !== "input" || isField(element) || controlKind(element) !== "button") return undefined;
  return attributeWords(element, "value");
}

/** The group a control stands in: the nearest fieldset's legend, or named ARIA group. */
export function groupWords(element, tree) {
  for (const one of ancestors(element, tree.parents)) {
    const legend = one.tag === "fieldset" ? one.children.find((child) => child.tag === "legend") : undefined;
    const words = legend ? wordsUnder(legend) : ["group", "radiogroup"].includes(writtenRole(one)) ? attributeWords(one, "aria-label") : undefined;
    if (words) return words;
  }
  return undefined;
}
