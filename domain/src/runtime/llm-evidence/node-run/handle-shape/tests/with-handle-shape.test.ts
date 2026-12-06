import assert from "node:assert/strict";
import test from "node:test";
import { webNodeWithHandleShape } from "../with-handle-shape";

test("shorthand extract string modes normalize to { mode } so live runs and Flow assembly agree", () => {
  for (const mode of ["text", "value", "html"]) {
    assert.deepEqual(webNodeWithHandleShape({ target: "t12", extract: mode }), {
      target: { handle: "t12" },
      extract: { mode }
    });
  }
  assert.deepEqual(webNodeWithHandleShape({ target: "t12", extract: "attribute" }), {
    target: { handle: "t12" },
    extract: "attribute"
  });
});

test("explicit ensureState: null is dropped before live dispatch and Flow assembly", () => {
  const shaped = webNodeWithHandleShape({ target: { handle: "t5" }, timeoutMs: 10_000, ensureState: null });
  assert.equal(Object.hasOwn(shaped, "ensureState"), false);
  assert.deepEqual(shaped, { target: { handle: "t5" }, timeoutMs: 10_000 });
});
