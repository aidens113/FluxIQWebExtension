// A recorded page as the environment view its client would send: a node for each
// element that says something or offers something, in the page's own nesting,
// with the attributes the web's definition declares. An element that does neither
// is left out and its children take its place, as Core would fold it.
//
// A record of a list (one of several like elements side by side, or a row or an
// item holding more than one thing) is a node even when it says nothing itself:
// without one, every record's parts would stand side by side under the list, and
// neither the model nor Core's collapse could tell where one record ends.
//
// This is the proof's builder, not the product's: a recorded page holds no
// layout, no computed style, no listeners and nothing hidden, so what the
// extension reads from those (what covers what, a pointer drawn on a plain box,
// the part of a menu that is closed) is not here.

import { findListGroups } from "../../page-input-measure/index.mjs";
import { captureTree, childElements } from "../capture-tree.mjs";
import { nodeActions } from "./actions.mjs";
import { addressAttributes } from "./address.mjs";
import { identityAttributes } from "./identity.mjs";
import { inputType, isControl, roleOf, writtenRole } from "./roles.mjs";
import { groupWords, shownWords } from "./shown-words.mjs";
import { stateAttributes } from "./state.mjs";
import { tableColumns } from "./table-columns.mjs";
import { wordCarriers } from "./words.mjs";

/**
 * @param {{ tree: object, metadata: { title: string, finalUrl: string } }} capture
 * @param {{ environment: object, isSensitiveFieldSignature: (signature: object) => boolean }} rules the web's definition, and its rule for a control that holds a secret
 * @returns {{ view: object, carrier: Map<object, object>, tree: object }} the view, the element whose node says another's words, and the tree read
 */
export function buildView(capture, rules) {
  const tree = captureTree(capture.tree);
  const { carrier, text } = wordCarriers(tree);
  const lists = findListGroups(capture.tree);
  const records = new Set([...lists].flatMap(([parent, groups]) => groups.flatMap((group) => parent.children.slice(group.start, group.start + group.width * group.count))));
  const columns = tableColumns(tree);
  const pageUrl = capture.metadata.finalUrl;
  const shown = new Set(Object.entries(rules.environment.attributes).filter(([, declaration]) => declaration.showToModel !== false).map(([name]) => name));
  let frames = 0;

  const attributesOf = (element, frame, facts) => {
    const sensitive = holdsSecret(element, facts.labelWords, rules);
    const said = element.visible === false ? {} : { ...shownWords(element, { carrier, text, columns, ...facts }), ...stateAttributes(element, tree.parents.get(element), sensitive), ...addressAttributes(element, pageUrl) };
    if (element.visible !== false && isControl(element) && !carrier.has(element)) Object.assign(said, optional("group", groupWords(element, tree)));
    if (element.frameUnavailable) said.unavailable = true;
    const hasLine = facts.actions.length > 0 || Object.keys(said).some((name) => shown.has(name));
    return { sensitive, hasLine, attributes: { ...said, ...(frame > 0 && hasLine ? { frame } : {}), ...identityAttributes(element, tree, facts.labelWords) } };
  };

  const nodesOf = (element, frame) => {
    const pressesField = element.tag === "label" && Boolean(element.attributes.for) && !tree.byId.has(element.attributes.for);
    const list = lists.has(element);
    const actions = element.visible === false ? [] : nodeActions(element, { list, pressesField });
    const labelWords = ["input", "select", "textarea"].includes(element.tag) ? text.get(element) : undefined;
    const { sensitive, attributes, hasLine } = attributesOf(element, frame, { actions, labelWords, list, pressesField });
    const inside = element.tag === "iframe" ? (frames += 1) : frame;
    const children = element.tag === "select" ? [] : childElements(element).flatMap((child) => nodesOf(child, inside));
    const record = !hasLine && isRecord(element, children.length, records);
    if (!hasLine && !record) return children;
    const kind = record ? { kind: RECORD_TAGS.has(element.tag) ? element.tag : "item" } : {};
    return [{ ref: element.handle, attributes: { ...kind, ...attributes }, ...(sensitive ? { secret: ["value"] } : {}), ...(actions.length > 0 ? { actions } : {}), ...(children.length > 0 ? { children } : {}) }];
  };

  const address = new URL(pageUrl);
  const view = { nodes: nodesOf(capture.tree, 0), settled: true, context: { title: capture.metadata.title, url: `${address.origin}${address.pathname}` } };
  return { view, carrier, tree };
}

const RECORD_TAGS = new Set(["li", "tr", "article"]);

/** A record its page repeats, or a row or an item that holds more than one thing. */
function isRecord(element, parts, records) {
  if (element.visible === false) return false;
  return records.has(element) ? parts > 0 : parts > 1 && (RECORD_TAGS.has(element.tag) || ["listitem", "row", "article"].includes(writtenRole(element)));
}

const optional = (name, value) => (value === undefined ? {} : { [name]: value });

function holdsSecret(element, labelWords, { isSensitiveFieldSignature }) {
  const { attributes } = element;
  if (!["input", "textarea", "select"].includes(element.tag) && roleOf(element) !== "textbox") return false;
  return isSensitiveFieldSignature({
    inputType: element.tag === "input" ? inputType(element) : undefined,
    autocomplete: attributes.autocomplete,
    dataSensitive: attributes["data-sensitive"],
    names: [attributes.name, attributes.id],
    labels: [labelWords, attributes["aria-label"], attributes.placeholder]
  });
}
