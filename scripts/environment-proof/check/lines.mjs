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

/** The words a line says of its own node, each value apart, as they read once unescaped. */
export function wordsOnLine(line) {
  return [...line.matchAll(QUOTED)].filter(([, name]) => !ELSEWHERE.has(name)).map(([, , quoted]) => JSON.parse(quoted));
}
