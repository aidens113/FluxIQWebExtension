// The status line's photographs are keyed by its leading sentence, once each.

import assert from "node:assert/strict";
import test from "node:test";
import { leadingSentence, statusSlug } from "../status-shots.js";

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
