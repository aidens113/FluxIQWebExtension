import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { dispatchKeyEvent } from "../key-event";

class FakeKeyboardEvent extends Event {
  readonly key: string;
  readonly code: string;
  readonly keyCode: number;
  readonly which: number;
  readonly composed: boolean;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;

  constructor(type: string, init: KeyboardEventInit = {}) {
    super(type, { bubbles: init.bubbles, cancelable: init.cancelable });
    this.key = init.key ?? "";
    this.code = init.code ?? "";
    this.keyCode = init.keyCode ?? 0;
    this.which = init.which ?? 0;
    this.composed = init.composed ?? false;
    this.altKey = init.altKey ?? false;
    this.ctrlKey = init.ctrlKey ?? false;
    this.metaKey = init.metaKey ?? false;
    this.shiftKey = init.shiftKey ?? false;
  }
}

function withFakeKeyboardEvent(t: TestContext): void {
  const globals = globalThis as Record<string, unknown>;
  const prev = globals.KeyboardEvent;
  globals.KeyboardEvent = FakeKeyboardEvent;
  t.after(() => {
    if (prev === undefined) delete globals.KeyboardEvent;
    else globals.KeyboardEvent = prev;
  });
}

test("dispatchKeyEvent maps '/' and '?' to Slash / keyCode 191 with modifiers", (t) => {
  withFakeKeyboardEvent(t);
  const target = new EventTarget();
  const seen: FakeKeyboardEvent[] = [];
  target.addEventListener("keydown", (ev) => { seen.push(ev as FakeKeyboardEvent); });

  dispatchKeyEvent(target as unknown as Element, "keydown", "/");
  dispatchKeyEvent(target as unknown as Element, "keydown", "?", { shift: true });
  dispatchKeyEvent(target as unknown as Element, "keydown", "k", { ctrl: true, meta: false, alt: false });

  assert.equal(seen[0]?.key, "/");
  assert.equal(seen[0]?.code, "Slash");
  assert.equal(seen[0]?.keyCode, 191);
  assert.equal(seen[0]?.which, 191);
  assert.equal(seen[0]?.shiftKey, false);

  assert.equal(seen[1]?.key, "?");
  assert.equal(seen[1]?.code, "Slash");
  assert.equal(seen[1]?.keyCode, 191);
  assert.equal(seen[1]?.which, 191);
  assert.equal(seen[1]?.shiftKey, true);

  assert.equal(seen[2]?.key, "k");
  assert.equal(seen[2]?.code, "KeyK");
  assert.equal(seen[2]?.ctrlKey, true);
});
