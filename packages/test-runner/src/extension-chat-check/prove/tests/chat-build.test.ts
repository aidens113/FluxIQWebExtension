import assert from "node:assert/strict";
import test from "node:test";
import { CHAT_BUILD_MESSAGE, proveChatBuild } from "../chat-build.js";

type Context = Parameters<typeof proveChatBuild>[0];
type Input = Parameters<typeof proveChatBuild>[1];

const evidenceOf = (runId: string) => ({
  runId, name: "earbuds", state: "waiting_for_person", startedAt: 1, cost: { usd: 0, calls: 0, inputTokens: 0, outputTokens: 0 }, events: [], attempts: [], gaps: [],
  result: { status: "waiting_for_person", waitingReason: "setup", waitingFor: "Add a model key in the panel so FluxIQ can work on this." },
});

test("the probe refuses to start when the chat is not open, before it reaches Core", async () => {
  const context = { session: { panel: undefined }, projectId: "project", log: () => undefined };
  const sdk = new Proxy({}, { get: () => { throw new Error("Core was reached"); } });
  await assert.rejects(proveChatBuild(context as unknown as Context, { control: {}, sdk, screenshot: async () => undefined } as unknown as Input), /The chat is not open/u);
});

test("a message typed into the chat is followed to the FluxNode run it started, which waits for its setup with no model key", async () => {
  const typed: string[] = [];
  let listed = 0;
  const sdk = {
    listRuns: async () => ({ runs: listed++ === 0 ? [{ runId: "run.before", name: "old" }] : [{ runId: "run.chat", name: "earbuds" }, { runId: "run.before", name: "old" }] }),
    follow: async function* (runId: string) { assert.equal(runId, "run.chat"); yield { type: "step" }; yield { type: "ended" }; },
    getRunEvidence: async (runId: string) => evidenceOf(runId),
  };
  const panel = { input: "trusted" as const, send: async (text: string) => { typed.push(text); }, text: async () => "FluxIQ needs a model key." };
  const context = { session: { panel }, projectId: "project", log: () => undefined };
  const observed = await proveChatBuild(context as unknown as Context, { control: {}, sdk, screenshot: async () => undefined } as unknown as Input);
  assert.deepEqual(typed, [CHAT_BUILD_MESSAGE]);
  assert.equal(observed.result.runId, "run.chat");
  assert.deepEqual(observed.checks, { aRunBeganFromTheMessage: true, theRunEnded: true, noModelMeansNoResult: true, theRunWaitsForItsSetup: true, fluxiqSaidWhy: true });
});
