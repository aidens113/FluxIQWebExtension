// What tells one element from another, as the hidden attributes of the web's
// definition. A recorded page holds no computed accessible name, so it is what
// the markup says: the author's name, or the words inside.

import { ancestors, attributeWords, childElements, wordsUnder } from "../capture-tree.mjs";
import { roleOf, writtenRole } from "./roles.mjs";

const TEST_IDS = ["data-testid", "data-test", "data-cy", "data-qa"];
const IDENTIFYING = ["name", "type", "placeholder", "aria-label", "title", ...TEST_IDS];
const RECORD_KEYS = ["data-id", "data-key", "data-item-id", "id"];
const RECORD_TAGS = new Set(["li", "tr", "article"]);

/** @param {{ parents: Map<object, object> }} tree @param {string | undefined} labelWords the element's label, when it has one */
export function identityAttributes(element, tree, labelWords) {
  const { attributes, tag } = element;
  const around = ancestors(element, tree.parents);
  const classes = [...new Set((attributes.class ?? "").split(/\s+/u).filter(Boolean))];
  const kept = Object.fromEntries(IDENTIFYING.filter((key) => attributeWords(element, key)).map((key) => [key, attributeWords(element, key)]));
  const dialog = around.find((one) => one.tag === "dialog" || ["dialog", "alertdialog"].includes(writtenRole(one)));
  return present({
    tag,
    role: roleOf(element),
    accessibleName: attributeWords(element, "aria-label") ?? attributeWords(element, "alt") ?? labelWords ?? (wordsUnder(element) || undefined),
    label: labelWords,
    testId: TEST_IDS.map((key) => attributeWords(element, key)).find(Boolean),
    elementId: attributes.id || undefined,
    classNames: classes.length > 0 ? classes : undefined,
    attributes: Object.keys(kept).length > 0 ? kept : undefined,
    selector: selectorOf(element, tree.parents),
    xpath: xpathOf(element, tree.parents),
    recordKey: recordKeyOf([element, ...around]),
    dialogName: dialog && attributeWords(dialog, "aria-label")
  });
}

const present = (attributes) => Object.fromEntries(Object.entries(attributes).filter(([, value]) => value !== undefined));

function recordKeyOf(chain) {
  const record = chain.find((one) => RECORD_TAGS.has(one.tag) && RECORD_KEYS.some((key) => one.attributes[key]));
  const key = record && RECORD_KEYS.find((one) => record.attributes[one]);
  return record && key ? `${key}:${record.attributes[key]}` : undefined;
}

/** Its place among the siblings of its tag, when there are several. */
function placeOf(element, parents) {
  const parent = parents.get(element);
  const like = parent ? childElements(parent).filter((sibling) => sibling.tag === element.tag) : [element];
  return like.length > 1 ? like.indexOf(element) + 1 : undefined;
}

function selectorOf(element, parents) {
  const steps = [];
  for (let one = element; one; one = parents.get(one)) {
    if (one.attributes.id) return [`#${one.attributes.id}`, ...steps].join(" > ");
    const place = placeOf(one, parents);
    steps.unshift(place === undefined ? one.tag : `${one.tag}:nth-of-type(${place})`);
  }
  return steps.join(" > ");
}

function xpathOf(element, parents) {
  const steps = [];
  for (let one = element; one; one = parents.get(one)) {
    const place = placeOf(one, parents);
    steps.unshift(place === undefined ? one.tag : `${one.tag}[${place}]`);
  }
  return `/${steps.join("/")}`;
}
