import assert from "node:assert/strict";
import test from "node:test";
import { readConversationTurns } from "../conversation-turns.js";

const page = (turnIds: string[], hasMore: boolean) => ({ conversation: { turns: turnIds.map((turnId) => ({ turnId })), hasMore } });

test("a thread that ends is read to its end", async () => {
  const turns = await readConversationTurns(async (request) => request.sinceTurnId === undefined ? page(["t1", "t2"], true) : page(["t3"], false));
  assert.deepEqual(turns.map((turn) => turn.turnId), ["t1", "t2", "t3"]);
});

test("t1131 finding 22: a thread whose last turn comes back at once is a thread that loops, and is said so", async () => {
  await assert.rejects(readConversationTurns(async () => page(["t1", "t2"], true)), /loops/u);
});

test("t1131 finding 22: a cycle of last turns of any length ends with the error that says the thread loops", async () => {
  const cycle = ["a", "b", "c"];
  let reads = 0;
  await assert.rejects(
    readConversationTurns(async (request) => {
      reads += 1;
      const at = request.sinceTurnId === undefined ? -1 : cycle.indexOf(request.sinceTurnId);
      return page([cycle[(at + 1) % cycle.length]!], true);
    }),
    /loops/u
  );
  assert.equal(reads, cycle.length + 1);
});
