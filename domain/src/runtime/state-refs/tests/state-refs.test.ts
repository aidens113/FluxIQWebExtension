// What the host keeps beside Core's state refs: no count ends it, its owner does.

import assert from "node:assert/strict";
import test from "node:test";
import { createWebAttemptLife, createWebStateRefMemory, createWebWeakIndex, type WebStateRef } from "../index";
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

test("a ref's value goes when nothing holds the ref any more, and stays while something does", async () => {
  const memory = createWebStateRefMemory<{ page: string }>();
  const held = ref(1);
  let letGo: WebStateRef | undefined = ref(2);
  let value: { page: string } | undefined = { page: "two" };
  const seen = new WeakRef(value);
  memory.keep(held, { page: "one" });
  memory.keep(letGo, value);
  value = undefined;
  await collect();
  assert.equal(memory.of(letGo)?.page, "two", "its owner still holds the ref");
  letGo = undefined;
  await collect();
  assert.equal(seen.deref(), undefined);
  assert.equal(memory.of({ stateRef: "web.state.2" }), undefined);
  assert.equal(memory.of(held)?.page, "one");
});

test("a name given again is the newer object's, whenever the older one goes", async () => {
  const index = createWebWeakIndex<{ run: number }>();
  let first: { run: number } | undefined = { run: 1 };
  const second = { run: 2 };
  index.set("read.attempt.1", first);
  index.set("read.attempt.1", second);
  first = undefined;
  await collect();
  assert.equal(index.of("read.attempt.1"), second);
  index.delete("read.attempt.1");
  assert.equal(index.of("read.attempt.1"), undefined);
});

test("a page goes when its attempt was diffed and another begins, unless that attempt begins on it", () => {
  const dropped: string[] = [];
  const life = createWebAttemptLife(({ stateRef }) => dropped.push(stateRef));
  const [before, after, next] = [ref(1), ref(2), ref(3)];
  life.diffed(before, after);
  assert.deepEqual(dropped, [], "the attempt's own readers still have both");
  life.begun(after);
  assert.deepEqual(dropped, ["web.state.1"]);
  life.diffed(after, next);
  life.begun();
  assert.deepEqual(dropped, ["web.state.1", "web.state.2", "web.state.3"], "a page not offered on is over too");
  life.begun();
  assert.equal(dropped.length, 3);
});

test("an attempt not yet diffed keeps its page, however many attempts run and end inside it", () => {
  const dropped: string[] = [];
  const life = createWebAttemptLife(({ stateRef }) => dropped.push(stateRef));
  const outer = ref(0);
  life.begun();
  for (let inner = 1; inner <= 100; inner += 1) {
    life.begun();
    life.diffed(ref(inner * 2), ref(inner * 2 + 1));
  }
  assert.equal(dropped.includes(outer.stateRef), false);
});
