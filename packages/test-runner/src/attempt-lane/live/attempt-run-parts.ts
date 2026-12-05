import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import type { AttemptStandIn, LlmExecutionProfile } from "@fluxiq-web-extension/test-contracts";
import { captureBrowserWindows } from "../../extension-chat-check/index.js";
import { beginLiveLlmRun, type LiveLlmRun } from "../../live-llm/index.js";
import type { ReplayDivergence } from "../../recorded-attempt-replay/index.js";
import type { ScriptedModelServer } from "../scripted-model/index.js";
import type { LiveAttemptEnded } from "./live-driver.js";
import { openLiveAttemptSession, type LiveAttemptSession } from "./attempt/index.js";
import { awaitPanelAnswerTurn } from "./panel-answer-port.js";
import type { AnswerTurnDom } from "./answer-turn-dom.js";

/** The same name as a run's (`run-scenario.ts`), which is what the spend ledger selects a paid run's folder by. */
export function attemptRunId(now: number): string {
  return `run-${now.toString(36)}-${randomBytes(4).toString("hex")}`;
}

/** How the run reaches a model: a scripted server and its fake key, or a real one planned and guarded as any live run is. */
export type ModelSide = {
  environment: NodeJS.ProcessEnv;
  args: readonly string[];
  standIns: readonly AttemptStandIn[];
  authorize: (session: Parameters<Parameters<typeof openLiveAttemptSession>[0]["authorize"]>[0], control: Parameters<Parameters<typeof openLiveAttemptSession>[0]["authorize"]>[1]) => Promise<void>;
  server?: ScriptedModelServer;
  live?: LiveLlmRun;
  configuredModel?: string;
  replay?: () => { divergence: ReplayDivergence | null; logicalCalls: number; externalUsd: 0; complete: boolean };
};

export async function liveSide(input: { repositoryRoot: string; environment: NodeJS.ProcessEnv; argv: readonly string[] }, llm: LlmExecutionProfile): Promise<ModelSide> {
  const live = await beginLiveLlmRun({ profile: llm, repositoryRoot: input.repositoryRoot, environment: input.environment, targetMode: "isolated", costCeilingSources: { args: input.argv, environment: input.environment } });
  live.assertChatBuildable();
  return {
    live, standIns: [], environment: input.environment, args: input.argv,
    authorize: (topology, control) => live.chatBuildAuthorizer(control, topology)(),
  };
}

/**
 * The picture of what a person sees, with the answer turn scrolled into the panel. It never decides the proof. It is
 * taken once the panel has drawn the attempt's answer turn, or has drawn none in the panel's draw window, as a person
 * reading the chat would see it; how long the turn took to draw, or that it never did, is kept in
 * `answer-turn-wait.json` (t897: read at once, every replay's turn read as none).
 */
export async function pictureOfAnswer(session: LiveAttemptSession, ended: Pick<LiveAttemptEnded, "outcome">, evidence: string, log: (line: string) => void): Promise<AnswerTurnDom | null> {
  const file = path.join(evidence, "answer-turn.jpg");
  const drawn = await awaitPanelAnswerTurn(session.browser, ended.outcome.attempt.attemptId);
  await writeFile(path.join(evidence, "answer-turn-wait.json"), JSON.stringify({ drawnAfterMs: drawn.drawnAfterMs, waitedMs: drawn.waitedMs }, null, 2));
  log(drawn.drawnAfterMs === null ? `[attempt] the panel drew no answer turn in ${Math.round(drawn.waitedMs / 1000)} s` : `[attempt] the panel drew the answer turn ${drawn.drawnAfterMs} ms after the attempt was read as ended`);
  const page = session.browser.panel?.page ?? session.browser.control;
  await page.evaluate(({ attemptId, viaViews }) => {
    const current = globalThis as unknown as Window & { chrome?: { extension: { getViews(): Window[] } } };
    const panel = viaViews ? current.chrome?.extension.getViews().find((view) => view !== (current as Window) && view.location.pathname === "/sidepanel/index.html") : current;
    Array.from(panel?.document.querySelectorAll("li.answer-turn") ?? []).find((turn) => turn.getAttribute("data-attempt-id") === attemptId)?.scrollIntoView({ block: "start" });
  }, { attemptId: ended.outcome.attempt.attemptId, viaViews: session.browser.panel?.page === undefined }).catch(/* best-effort: a picture never decides the run */ () => undefined);
  await new Promise((resolve) => setTimeout(resolve, 500));
  const taken = await captureBrowserWindows(session.browser.browser, session.browser.profileDir);
  if (taken.bytes) {
    await writeFile(file, taken.bytes);
    log(`[attempt] the picture of the answer is ${file}`);
  } else log(`[attempt] no picture of the answer: ${taken.reason ?? "the capture gave nothing"}`);
  await writeFile(path.join(evidence, "answer-turn.json"), JSON.stringify(drawn.dom, null, 2));
  return drawn.dom;
}

