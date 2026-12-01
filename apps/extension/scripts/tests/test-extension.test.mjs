import assert from "node:assert/strict";
import test from "node:test";

import { loadTestEntries } from "../load-test-entries.mjs";

test("a file that throws while loading is registered as a failing test and the rest still load", async () => {
  const loaded = [];
  const registered = [];
  const previousExitCode = process.exitCode;
  const originalError = console.error;
  console.error = () => {};
  try {
    const failed = await loadTestEntries({
      entries: ["a", "b", "c"],
      relativeOf: (entry) => `src/${entry}/tests/${entry}.test.ts`,
      load: async (entry) => {
        if (entry === "b") throw new Error("boom");
        loaded.push(entry);
      },
      register: (name, error) => registered.push({ name, error })
    });
    assert.deepEqual(loaded, ["a", "c"]);
    assert.deepEqual(failed, ["src/b/tests/b.test.ts"]);
    assert.equal(registered.length, 1);
    assert.equal(registered[0].name, "src/b/tests/b.test.ts loads");
    assert.equal(registered[0].error.message, "boom");
    assert.equal(process.exitCode, 1);
  } finally {
    console.error = originalError;
    process.exitCode = previousExitCode;
  }
});

test("nothing is registered when every file loads", async () => {
  const registered = [];
  const failed = await loadTestEntries({
    entries: ["a"],
    relativeOf: (entry) => entry,
    load: async () => {},
    register: (name) => registered.push(name)
  });
  assert.deepEqual(failed, []);
  assert.deepEqual(registered, []);
});
