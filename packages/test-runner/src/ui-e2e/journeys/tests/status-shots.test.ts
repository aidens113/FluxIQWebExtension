// The status line's photographs are keyed by its leading sentence, once each.

import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Page } from "@playwright/test";
import { leadingSentence, statusSlug, watchStatusLine } from "../status-shots.js";

test("a status's leading sentence is its first sentence, whitespace folded", () => {
  assert.equal(leadingSentence("Opening the store.  Waiting a moment to look natural."), "Opening the store.");
  assert.equal(leadingSentence("Reading the cart"), "Reading the cart");
  assert.equal(leadingSentence("  Step 2 of 4: clicking Search.\n"), "Step 2 of 4: clicking Search.");
  assert.equal(leadingSentence(""), "");
});

test("a sentence becomes a short file-name slug", () => {
  assert.equal(statusSlug("Opening the store."), "opening-the-store");
  assert.equal(statusSlug("..."), "status");
  assert.ok(statusSlug("a".repeat(200)).length <= 48);
});

test("every distinct status is photographed: no count of pairs ends the watch", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "status-shots-"));
  try {
    let shown = 0;
    const line = { count: async () => 1, innerText: async () => `Status number ${(shown += 1)}.`, screenshot: async () => undefined };
    const page = { locator: () => ({ first: () => line }), screenshot: async () => undefined } as unknown as Page;
    const watcher = watchStatusLine({ extensionPage: page, directory, pollMs: 1 });
    // Each poll reads a new sentence; wait until well past the old 20-pair limit has been read.
    while (shown < 45) await new Promise((resolve) => setTimeout(resolve, 5));
    const taken = await watcher.stop();
    assert.ok(taken.length > 20, `photographed ${taken.length} distinct statuses`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
