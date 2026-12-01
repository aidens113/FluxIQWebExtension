// A task as a person starts one: its instruction typed into the extension's chat beside the page and sent. The chat
// hands it to Core, which runs it as a FluxNode (the only way any client uses Core); this follows that run to its end
// and reads back what it did. Nothing here starts a build or a run of its own: it types, then watches the person's runs.
//
// A question the run asks lands in the chat, and the Lab's person answers it there (`person-simulation/`), as the
// person at the panel would; the follow answers no event.

import type { FluxIQ } from "@fluxiq/sdk";
import { RunnerFailure } from "../../../failure.js";
import type { LabRunEvidence } from "../../fluxnode-run/index.js";

/** The chat window the person types in, as the stage drives it. */
export type CreatedFlowChat = {
  /** How the panel is typed into: Playwright's trusted input, or script in the panel's own document. */
  panelInput: "trusted" | "view-dom";
  /** Types `text` into the chat's composer and presses Send, as a person does. */
  type(text: string): Promise<void>;
  /** What the chat shows now, for a failure that has to say what the person saw. */
  shows(): Promise<string>;
  /** A picture of the chat at one of the stage's moments. It must not throw. */
  picture?(moment: "sent" | "started" | "ended"): Promise<void>;
};

/** The part of the SDK client the chat stage reads with; a test hands in a stand-in. */
export type CreatedFlowChatSdk = Pick<FluxIQ, "listRuns" | "follow" | "getRunEvidence">;

/**
 * Clocks. `startMs` is how long after Send the run Core starts for the message may take to appear: the chat's relay and
 * Core's reading of the message, not the run, which is followed to its own end however long it takes.
 */
export type CreatedFlowChatWait = { now?: () => number; sleep?: (ms: number) => Promise<void>; pollMs?: number; startMs?: number };

/** What the chat started: the FluxNode run, and its evidence once it ended. `shown` is what the chat said at the end. */
export type CreatedFlowChatRun = Readonly<{ runId: string; name: string; evidence: LabRunEvidence; shown: string }>;

const POLL_MS = 500;
const START_MS = 60_000;

/**
 * Types the instruction into the chat, sends it, finds the FluxNode run that began after Send, follows it to its
 * `ended` event and reads its evidence. Throws only when no run began from the message, or the run's stream closed
 * without ending; every ending of the run itself (achieved, budget out, stopped, waiting for a person) is evidence.
 */
export async function followChatFluxNodeRun(sdk: CreatedFlowChatSdk, chat: CreatedFlowChat, input: { instruction: string }, wait: CreatedFlowChatWait = {}): Promise<CreatedFlowChatRun> {
  const now = wait.now ?? Date.now;
  const sleep = wait.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const before = new Set((await sdk.listRuns({ limit: 200 })).runs.map((run) => run.runId));
  const sentAt = now();
  await chat.type(input.instruction);
  await chat.picture?.("sent");
  const deadline = sentAt + (wait.startMs ?? START_MS);
  let started: { runId: string; name: string } | undefined;
  for (;;) {
    started = (await sdk.listRuns({ limit: 50 })).runs.find((run) => !before.has(run.runId));
    if (started || now() >= deadline) break;
    await sleep(Math.min(wait.pollMs ?? POLL_MS, Math.max(0, deadline - now())));
  }
  if (!started) {
    const shown = await chat.shows().then((text) => text.slice(-300), (error: unknown) => `(the chat could not be read: ${error instanceof Error ? error.message : String(error)})`);
    throw new RunnerFailure("runtime.behavior", `No FluxNode run began within ${Math.round((wait.startMs ?? START_MS) / 1000)} s of sending the task in the extension's chat; the chat showed: ${JSON.stringify(shown)}`, { details: { stage: "chat.run_start", panelInput: chat.panelInput } });
  }
  await chat.picture?.("started");
  let ended = false;
  for await (const event of sdk.follow(started.runId)) {
    if (event.type !== "ended") continue;
    ended = true;
    break;
  }
  if (!ended) throw new RunnerFailure("runtime.behavior", `The event stream of FluxNode run ${started.runId} closed before the run ended`, { details: { stage: "chat.run_follow", runId: started.runId } });
  await chat.picture?.("ended");
  const evidence = await sdk.getRunEvidence(started.runId);
  const shown = await chat.shows().catch((error: unknown) => `(the chat could not be read: ${error instanceof Error ? error.message : String(error)})`);
  return Object.freeze({ runId: started.runId, name: started.name, evidence, shown });
}
