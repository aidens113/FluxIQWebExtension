// What the host keeps beside Core's state refs: no count and no clock ends it, and not the collector either.

import assert from "node:assert/strict";
import test from "node:test";
import { createWebStateRefMemory, type WebStateRef } from "../index";
import { collect } from "./collect";

const ref = (index: number): WebStateRef => ({ stateRef: `web.state.${index}` });

test("a ref's value is kept however many refs follow it, and found by the ref or by a copy of its id", () => {
  const memory = createWebStateRefMemory<number>();
  const refs = Array.from({ length: 500 }, (_unused, index) => ref(index));
  refs.forEach((given, index) => memory.keep(given, index));
  assert.equal(memory.of(refs[0]), 0);
  assert.equal(memory.of({ stateRef: "web.state.0" }), 0);
  assert.equal(memory.of({ stateRef: "web.state.9999" }), undefined);
  assert.equal(memory.of(undefined), undefined);
  memory.drop({ stateRef: "web.state.0" });
  assert.equal(memory.of(refs[0]), undefined);
  assert.equal(memory.of(refs[1]), 1);
});

test("t1131 finding 21: a held value does not depend on the collector, whole ref or copy of its ids", async () => {
  const memory = createWebStateRefMemory<{ page: string }>();
  memory.keep(ref(1), { page: "one" });
  // Nothing in this test holds the ref object it was kept under any more.
  await collect();
  assert.equal(memory.of({ stateRef: "web.state.1" })?.page, "one");
});
