/** The input an issue is about: the first step of its pointer under `/secretInputs` or `/inputs`. */
const INPUT = /^\/(secretInputs|inputs)\/([^/]*)/u;

/**
 * A refused call's sentence, with what Core named wrong about the inputs given (`issues`, each at its pointer), each once:
 * the panel reads one sentence, and Core's says only that they do not fit. Core's words name inputs and hold no value.
 */
export function refusalWords(message: string, issues: unknown): string {
  const said = [message];
  for (const issue of Array.isArray(issues) ? issues : []) {
    const { path, message: words } = (issue ?? {}) as { path?: unknown; message?: unknown };
    const at = typeof path === "string" ? INPUT.exec(path) : null;
    if (at === null || typeof words !== "string" || words === "") continue;
    const line = at[1] === "inputs" ? `${(at[2] ?? "").replaceAll("~1", "/").replaceAll("~0", "~")}: ${words}` : words;
    if (!said.includes(line)) said.push(line);
  }
  return said.join(" ");
}
