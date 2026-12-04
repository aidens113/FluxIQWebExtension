// Coverage of runs-of-attempts.ts: a page cursor Core gives twice is said, never read round again.

import assert from "node:assert/strict";
import test from "node:test";

import type { FluxNodeRunClient } from "../run-client";
import { runsOfAttempts } from "../runs-of-attempts";

test("a runs page cursor Core gives twice is an error naming it, not a loop", async () => {
  let pages = 0;
  const client = {
    async listRuns() {
      pages += 1;
      return { runs: [], nextCursor: "page-2" };
    },
    async getRun() {
      return {};
    }
  } as unknown as FluxNodeRunClient;
  await assert.rejects(runsOfAttempts(client, [{ attemptId: "attempt-1", startedAtMs: 0 }]), /Core gave the runs page cursor page-2 twice\./u);
  assert.equal(pages, 2);
});
