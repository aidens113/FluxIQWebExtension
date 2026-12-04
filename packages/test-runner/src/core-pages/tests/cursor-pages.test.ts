import assert from "node:assert/strict";
import test from "node:test";
import { readCursorPages } from "../cursor-pages.js";

const pageOf = (payload: unknown) => payload as Record<string, unknown>;

test("a list that ends is read to its end, however many pages", async () => {
  const pages = await readCursorPages(async (cursor) => {
    const index = cursor === null ? 0 : Number(cursor);
    return { hasMore: index < 499, nextCursor: index < 499 ? String(index + 1) : null };
  }, pageOf);
  assert.equal(pages.length, 500);
});

test("t1131 finding 22: a cursor handed back at once is a list that loops, and is said so", async () => {
  await assert.rejects(readCursorPages(async (cursor) => ({ hasMore: true, nextCursor: cursor ?? "a" }), pageOf), /loops/u);
});

test("t1131 finding 22: a cycle of cursors of any length ends with the error that says the list loops", async () => {
  const cycle = ["a", "b", "c", "d"];
  let reads = 0;
  await assert.rejects(
    readCursorPages(async (cursor) => {
      reads += 1;
      const at = cursor === null ? -1 : cycle.indexOf(cursor);
      return { hasMore: true, nextCursor: cycle[(at + 1) % cycle.length] };
    }, pageOf),
    /loops/u
  );
  assert.equal(reads, cycle.length + 1);
});
