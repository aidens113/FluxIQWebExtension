// The size of a text as the model is charged for it, by two named estimates. No
// model tokenizer is installed, so neither is a provider's count.

/**
 * @param {string} text
 * @param {(bytes: number) => number} estimateTokensFromBytes Core's estimate, UTF-8 bytes over 3
 */
export function sizeOf(text, estimateTokensFromBytes) {
  return {
    characters: text.length,
    coreEstimate: estimateTokensFromBytes(new TextEncoder().encode(text).length),
    recordedEstimate: Math.ceil(text.length / 3.5)
  };
}

/** The characters of a rendered view spent on each part of its lines. */
export function spentOn(text) {
  const spent = { lines: 0, indents: 0, ids: 0, actions: 0, rest: 0 };
  for (const line of text.split("\n")) {
    const indent = /^ */u.exec(line)[0].length;
    const id = /^ *(\[[^\]]+\] ?)/u.exec(line)?.[1].length ?? 0;
    const actions = / · [a-z_]+(?:, [a-z_]+)*$/u.exec(line)?.[0].length ?? 0;
    spent.lines += 1;
    spent.indents += indent;
    spent.ids += id;
    spent.actions += actions;
    spent.rest += line.length - indent - id - actions;
  }
  return spent;
}
