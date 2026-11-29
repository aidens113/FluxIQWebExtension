import assert from "node:assert/strict";
import test from "node:test";
import { watchWebListCapture } from "../list-watch";
import { capturedListFixture } from "./fixture";

test("observer setup refusal closes both the new document observer and original source watch", () => {
  const fixture = capturedListFixture();
  const Constructor = document.defaultView!.MutationObserver;
  let disconnected = 0, closed = 0;
  try {
    Object.assign(document.defaultView!, { MutationObserver: class {
      observe(): void { throw new Error("fixture observer setup refused"); }
      disconnect(): void { disconnected += 1; }
    } });
    assert.throws(() => watchWebListCapture([], [], { item: ".row", fields: { name: "@data-name" } }, {
      check: () => undefined,
      close: () => { closed += 1; },
      excluded: () => false,
      attributeBlocked: () => false,
      stateBlocked: () => false
    }), /fixture observer setup refused/u);
    assert.equal(disconnected, 1);
    assert.equal(closed, 1);
  } finally {
    Object.assign(document.defaultView!, { MutationObserver: Constructor });
    fixture.restore();
  }
});
