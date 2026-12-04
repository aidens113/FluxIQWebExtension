import assert from "node:assert/strict";
import test from "node:test";
import { threadReader } from "../thread-reader.js";

/** A control whose thread gains a turn every `everyMs` of real time, `count` times. */
function growing(everyMs: number, count: number): Parameters<typeof threadReader>[0] {
  const startedAt = Date.now();
  return {
    automationStudioCall: async () => {
      const turns = Math.min(count, Math.floor((Date.now() - startedAt) / everyMs) + 1);
      return { conversation: { turns: Array.from({ length: turns }, (_, index) => ({ turnId: `t${index}`, ordinal: index, author: "core", text: "x", ask: null, attachment: null })), hasMore: false } };
    },
  } as unknown as Parameters<typeof threadReader>[0];
}

test("t1131 finding 16: a thread that keeps gaining turns is waited on past the bound, one that stands still is not", async () => {
  const reader = threadReader(growing(120, 8), "project", "domain");
  const found = await reader.waitFor("conversation", "eight turns", (turns) => (turns.length >= 8 ? turns.length : undefined), 400);
  assert.equal(found, 8);
  const still = threadReader(growing(120, 1), "project", "domain");
  await assert.rejects(still.waitFor("conversation", "two turns", (turns) => (turns.length >= 2 ? turns.length : undefined), 300), /no change in the thread/u);
});
