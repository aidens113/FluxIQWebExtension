// A real-site task: one instruction, one https start address and what a reviewer checks the answer against
// (`lab real-attempt --task-file`). The file's shape is checked here, in the one place, imports nothing and
// uses only erasable TypeScript, because the Lab's `.mjs` launcher imports it from source (Node strips the
// types) to admit or refuse the run before it builds anything, as it does `../realistic-scenarios/index.ts`.

export type RealSiteTask = Readonly<{
  taskId: string;
  instruction: string;
  startUrl: string;
  /** Plain sentences a reviewer checks the shown answer against, including what the instruction leaves open. */
  expect: readonly string[];
  /** The run only reads: it never asks for a lasting act on the site. */
  readOnly: true;
}>;

const KEBAB_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const FIELDS = ["taskId", "instruction", "startUrl", "expect", "readOnly"];

/** The task the JSON text holds, or an `Error` naming the first thing wrong with it. */
export function parseRealSiteTask(text: string): RealSiteTask {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("A real-site task file is not JSON.");
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("A real-site task file holds one JSON object.");
  const record = value as Record<string, unknown>;
  const extra = Object.keys(record).filter((key) => !FIELDS.includes(key));
  if (extra.length > 0) throw new Error(`A real-site task file has no field ${extra.join(", ")}; it has ${FIELDS.join(", ")}.`);
  const { taskId, instruction, startUrl, expect, readOnly } = record;
  if (typeof taskId !== "string" || !KEBAB_ID.test(taskId)) throw new Error("taskId must be lowercase words joined by hyphens.");
  if (typeof instruction !== "string" || instruction.trim() === "") throw new Error("instruction must be the words typed into the chat.");
  if (readOnly !== true) throw new Error("readOnly must be true: a real-site run only reads.");
  if (!Array.isArray(expect) || expect.length === 0 || expect.some((line) => typeof line !== "string" || line.trim() === "")) throw new Error("expect must list the plain sentences a reviewer checks.");
  let url: URL;
  try {
    url = new URL(typeof startUrl === "string" ? startUrl : "");
  } catch {
    throw new Error("startUrl must be an https address.");
  }
  if (url.protocol !== "https:" || url.username !== "" || url.password !== "") throw new Error("startUrl must be an https address with no credentials.");
  return Object.freeze({ taskId, instruction: instruction.trim(), startUrl: url.href, expect: Object.freeze([...expect] as string[]), readOnly: true as const });
}
