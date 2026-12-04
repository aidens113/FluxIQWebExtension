// A rendered view read back as the model reads it: by the id at the start of each
// line and the quoted words on it, never by what the builder sent.

const NODE_LINE = /^ *\[(n[a-z0-9]+)\](?: |$)/u;
/** A quoted value, with the attribute name before it when it has one. */
const QUOTED = /(?:([A-Za-z]+)=)?("(?:[^"\\]|\\.)*")/gu;
/** Attributes that repeat another node's words, so finding a text in one says nothing of the node's own. */
const ELSEWHERE = new Set(["group", "column"]);

/** @returns {Map<string, string[]>} each id's lines (more than one only if an id is not unique) */
export function linesById(text) {
  const lines = new Map();
  for (const line of text.split("\n")) {
    const id = NODE_LINE.exec(line)?.[1];
    if (id !== undefined) lines.set(id, [...(lines.get(id) ?? []), line]);
  }
  return lines;
}

/**
 * The words a line says of its own node, each value apart, as they read once
 * unescaped. An address the line leads to is no words: it is quoted too when it
 * is more than one plain word, after the words.
 *
 * @param {string} line
 * @param {unknown} [address] what the line's node leads to
 */
export function wordsOnLine(line, address) {
  const words = [...line.matchAll(QUOTED)].filter(([, name]) => !ELSEWHERE.has(name)).map(([, name, quoted]) => ({ name, said: JSON.parse(quoted) }));
  const led = words.findLastIndex(({ name, said }) => name === undefined && said === address);
  return words.filter((_, index) => index !== led).map(({ said }) => said);
}
