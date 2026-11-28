// What the click verb tells a person when it presses once more (t1099): the press
// made after a first press the page ignored is a `retrying` wait for an ignored
// press, ended when that press has been watched; a press the page answered the
// first time tells nothing. The page and the watches are the click harness's.

import assert from "node:assert/strict";
import { test } from "node:test";
import type { ActionProgressPort } from "../../../../../shared/action-progress";
import { click, CLICK, IGNORED } from "..";

function recordingPort(): { told: string[]; port: ActionProgressPort } {
  const told: string[] = [];
  return {
    told,
    port: {
      wait(kind, reason) {
        told.push(`${kind}/${reason ?? ""}`);
        return () => told.push("ended");
      },
      humanness: () => () => undefined
    }
  };
}

test("a press made once more after an ignored press is told as a retry for the ignored press", async (t) => {
  const { told, port } = recordingPort();
  const { result } = await click(t, { link: false, prevent: false }, undefined, CLICK, undefined, undefined, 1_000, { ...IGNORED, progress: port });
  assert.equal(result.status, "succeeded");
  assert.deepEqual(told, ["retrying/ignored_press", "ended"]);
});

test("a press the page answered the first time tells nothing", async (t) => {
  const { told, port } = recordingPort();
  await click(t, { link: false, prevent: false }, undefined, CLICK, undefined, undefined, 1_000, { progress: port });
  assert.deepEqual(told, []);
});
