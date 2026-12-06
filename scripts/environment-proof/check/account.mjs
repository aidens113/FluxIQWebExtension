// Where everything a recorded page holds went in its rendered view, one by one.
// Nothing is counted lost that is accounted for, and nothing is accounted for
// that cannot be pointed at: a text on a line of the first view, on a line of a
// collapsed run that `core.show_more` answers, withheld as shaped like a secret,
// or missing.
//
// A text is found once for each time the page holds it: a word of a line answers
// one text of that line's element, and no other. An authored word (an
// `aria-label`, an `alt`) is found when one of its line's values is it, whole,
// because a line says the same words once.

import { expectedAuthoredWords, expectedControls, expectedTexts, normalizedWords } from "./expected.mjs";
import { linesById, wordsOnLine } from "./lines.mjs";

/**
 * @param {object} page
 * @param {object} page.tree the capture's tree
 * @param {object} page.view the view built from it
 * @param {Map<object, object>} page.carrier the element whose node says another's words
 * @param {ReadonlyMap<object, string>} page.ids each node's id
 * @param {string} page.text the first view's text
 * @param {readonly string[]} page.more the text of every collapsed run, asked for
 * @param {(words: string) => string} page.screened Core's screen of a shown value
 */
export function accountFor(page) {
  const nodes = nodesByRef(page.view);
  const read = { first: linesById(page.text), later: linesById(page.more.join("\n")) };
  const nodeFor = (element) => {
    const rawTarget = page.carrier.get(element) ?? element;
    return nodes.get(page.refByRaw?.get(rawTarget) ?? rawTarget.handle);
  };
  const place = (expected, says) => placeOf(expected, nodeFor(expected.element), page, read, says);
  const addresses = new Map([...page.ids].map(([node, id]) => [id, node.attributes.link]));
  const saidOn = (line, id) => wordsOnLine(line, addresses.get(id));
  const unread = { first: spokenBy(read.first, saidOn), later: spokenBy(read.later, saidOn) };
  const longestFirst = [...expectedTexts(page.tree)].sort((a, b) => b.words.length - a.words.length);
  return {
    texts: longestFirst.map((expected) => place(expected, (where, id) => takeWords(unread[where].get(id), expected.words))),
    authored: expectedAuthoredWords(page.tree).map((expected) => place(expected, (where, id) => (read[where].get(id) ?? []).some((line) => saidOn(line, id).some((words) => normalizedWords(words) === expected.words)))),
    controls: expectedControls(page.tree).map((element) => placeOfControl(element, nodeFor(element), page.ids, read))
  };
}

/** How many of each place. @param {readonly { place: string }[]} accounted */
export function tally(accounted) {
  const counts = {};
  for (const { place } of accounted) counts[place] = (counts[place] ?? 0) + 1;
  return counts;
}

function placeOf(expected, node, page, read, says) {
  if (node === undefined) return { ...expected, place: "missing", why: "its element has no node" };
  const id = page.ids.get(node);
  if (says("first", id)) return { ...expected, id, place: "shown" };
  if (says("later", id)) return { ...expected, id, place: "in a collapsed run" };
  if (expected.source === "value" && node.secret?.includes("value")) return { ...expected, id, place: "withheld", why: "a secret's value is never sent" };
  if (withheld(node, expected.words, page.screened)) return { ...expected, id, place: "withheld", why: "shaped like a secret" };
  return { ...expected, id, place: "missing", why: read.first.has(id) || read.later.has(id) ? "its line does not say it" : "its node has no line" };
}

function placeOfControl(element, node, ids, read) {
  const id = node && ids.get(node);
  const lineOf = read.first.has(id) ? "shown" : read.later.has(id) ? "in a collapsed run" : "missing";
  if (element.tag === "option") return { element, id, place: lineOf !== "missing" && node.attributes.options !== undefined ? "an option of its select" : "missing" };
  if ((node?.actions ?? []).length > 0) return { element, id, place: lineOf };
  return { element, id, place: onlyFocusTarget(element) ? "not a control" : "missing", why: "it offers no action" };
}

/** Each id's words, once per line. */
function spokenBy(lines, saidOn) {
  return new Map([...lines].map(([id, all]) => [id, all.flatMap((line) => saidOn(line, id))]));
}

/** Takes one saying of the words out of what is left of a line's, and whether there was one. */
function takeWords(spoken, words) {
  const at = spoken?.findIndex((one) => one.includes(words)) ?? -1;
  if (at < 0) return false;
  const start = spoken[at].indexOf(words);
  spoken.splice(at, 1, spoken[at].slice(0, start), spoken[at].slice(start + words.length));
  return true;
}

function nodesByRef(view) {
  const nodes = new Map();
  const visit = (node) => {
    nodes.set(node.ref, node);
    node.children?.forEach(visit);
  };
  view.nodes.forEach(visit);
  return nodes;
}

function withheld(node, words, screened) {
  return Object.values(node.attributes).flat().some((value) => typeof value === "string" && value.includes(words) && screened(value) !== value);
}

/** It is only a place a script may put the focus: `tabindex="-1"` on a thing that is not a control otherwise. */
const onlyFocusTarget = (element) => Number(element.attributes.tabindex) < 0;
