// A recorded page's DOM tree (`scripts/page-input-measure/capture.mjs`), with the
// parent of each element, the document order and each id's element known.

import { readFile } from "node:fs/promises";
import path from "node:path";

/** Reads one recorded page. @param {string} directory holding its `capture.json` */
export async function readCapture(directory) {
  return JSON.parse(await readFile(path.join(directory, "capture.json"), "utf8"));
}

/**
 * The tree read once: its elements in order, and what each one's parent and id are.
 *
 * @param {object} root the capture's `tree`
 */
export function captureTree(root) {
  const parents = new Map();
  const byId = new Map();
  const elements = [];
  const visit = (element) => {
    elements.push(element);
    const id = element.attributes.id;
    if (id && !byId.has(id)) byId.set(id, element);
    for (const child of childElements(element)) {
      parents.set(child, element);
      visit(child);
    }
  };
  visit(root);
  return { root, elements, parents, byId };
}

/** The elements directly inside this one. */
export const childElements = (element) => element.children.filter((child) => child.text === undefined);

/** The element's own words: its text nodes, in order. */
export const ownText = (element) => element.children.filter((child) => child.text !== undefined).map((child) => child.text).join(" ");

/** Every word under an element, its own first. */
export const wordsUnder = (element) => [ownText(element), ...childElements(element).map(wordsUnder)].filter(Boolean).join(" ");

/** An attribute's words, or `undefined` when it says nothing. */
export function attributeWords(element, name) {
  const words = element.attributes[name]?.replace(/\s+/gu, " ").trim();
  return words ? words : undefined;
}

/** The elements around this one, nearest first. */
export function ancestors(element, parents) {
  const out = [];
  for (let one = parents.get(element); one; one = parents.get(one)) out.push(one);
  return out;
}
