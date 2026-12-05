import type { AttemptContinuation } from "@fluxiq-web-extension/test-contracts";
import type { RealSiteTask } from "../../real-site-task/index.js";
import type { AnswerTurnDom } from "./answer-turn-dom.js";

/** What the review keeps of one real-site attempt: the chat's answer as shown, and what the attempt was and cost. */
export type RealSiteReviewAttempt = Readonly<{
  ordinal: number;
  status: string;
  waitingFor?: string;
  path: string;
  flowId: string | null;
  /** Core's count of the attempt's model calls, and the two the chat and the judge made that it leaves out. */
  modelCalls: number;
  interpretationCalls: number;
  judgeCalls: number;
  usd: number;
  ms: number;
  shown: AnswerTurnDom | null;
  /** The attempt's own evidence folder and picture, relative to the run folder. */
  folder: string;
  /** Each step the attempt logged, with the files worth opening, relative to the run folder. */
  steps: readonly { step: string; files: readonly string[] }[];
}>;

const cell = (value: string): string => value.replace(/\|/gu, "\|").replace(/\s*\n\s*/gu, " ").trim();
const seconds = (ms: number): string => `${(ms / 1000).toFixed(1)} s`;

function shownLines(shown: AnswerTurnDom | null): string[] {
  if (shown === null) return ["The panel drew no answer turn for this attempt."];
  const lines = [`Kind: ${shown.kind || "none"}${shown.visible ? "" : " (not visible on screen)"}`, shown.headline ? `Headline: ${shown.headline}` : "", shown.note ? `Note: ${shown.note}` : "", shown.text ? `Text: ${shown.text}` : ""].filter((line) => line !== "");
  if (shown.columns.length > 0) {
    lines.push("", `Rows shown: ${shown.rows.length}`, "", `| ${shown.columns.map(cell).join(" | ")} |`, `| ${shown.columns.map(() => "---").join(" | ")} |`, ...shown.rows.map((row) => `| ${row.map(cell).join(" | ")} |`));
  }
  if (shown.siteLines.length > 0) lines.push("", ...(shown.siteTitle ? [shown.siteTitle] : []), ...shown.siteLines.map((line) => `- ${line}`));
  return lines;
}

/**
 * `review.md`: what a reviewer needs to judge a real-site run, in one file. The Lab never scores it (`needs_review`): it
 * puts the instruction, what to check it against, the answer as the person read it, each attempt's path, Flow, calls, cost
 * and time, the continuation proof, and where each step's model request and page view are kept.
 */
export function renderRealSiteReview(input: { task: RealSiteTask; verdict: string; runId: string; attempts: readonly RealSiteReviewAttempt[]; continuations: readonly AttemptContinuation[]; notes: readonly string[] }): string {
  const { task } = input;
  const out: string[] = [
    `# Review: ${task.taskId}`, "",
    `Run ${input.runId}. The Lab's verdict is \`${input.verdict}\`: it never passes a real-site run, a reviewer does.`, "",
    `Start: ${task.startUrl} (read only)`, "",
    "## Instruction", "", `> ${task.instruction}`, "",
    "## Check the answer against", "", ...task.expect.map((line) => `- ${line}`), "",
  ];
  if (input.notes.length > 0) out.push("## Notes from the run", "", ...input.notes.map((line) => `- ${line}`), "");
  out.push("## Attempts", "", "| Attempt | Ended | Path | Flow | Model calls | Billed | Time |", "| --- | --- | --- | --- | --- | --- | --- |");
  for (const a of input.attempts) out.push(`| ${a.ordinal} | ${a.status}${a.waitingFor ? ` (for ${a.waitingFor})` : ""} | ${a.path} | ${a.flowId ?? "none"} | ${a.modelCalls} (chat reading ${a.interpretationCalls}, judge ${a.judgeCalls}) | $${a.usd.toFixed(4)} | ${seconds(a.ms)} |`);
  out.push("", "## Continuation proof", "");
  if (input.continuations.length === 0) out.push("One attempt: nothing to prove.");
  for (const proof of input.continuations) out.push(`- Attempt ${proof.toAttempt} from attempt ${proof.fromAttempt}: ${proof.held ? "held" : `refused (${proof.refused.join(", ")})`}`);
  for (const a of input.attempts) {
    out.push("", `## Attempt ${a.ordinal}`, "", `Evidence: ${a.folder}/ (the chat picture is answer-turn.jpg, the answer's DOM answer-turn.json)`, "", "### The answer as the chat shows it", "", ...shownLines(a.shown), "", "### Steps", "");
    if (a.steps.length === 0) out.push("No step was logged for this attempt.");
    for (const step of a.steps) out.push(`- ${step.step}: ${step.files.length === 0 ? "no request or page file" : step.files.map((file) => `[${file.split("/").at(-1)}](${file})`).join(", ")}`);
  }
  return `${out.join("\n")}\n`;
}
