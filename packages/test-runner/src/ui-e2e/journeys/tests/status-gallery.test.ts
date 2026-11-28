// The gallery names one shot per status kind, with the texts Core words.

import assert from "node:assert/strict";
import test from "node:test";
import { STATUS_GALLERY } from "../status-gallery.js";

test("the gallery has one entry per kind and each kind's slug is a file-name word", () => {
  const kinds = STATUS_GALLERY.map(entry => entry.kind);
  assert.equal(new Set(kinds).size, kinds.length);
  for (const kind of ["thinking", "humanness", "page_loading", "site_pace", "retrying", "model_service", "person", "acting", "starting"]) assert.ok(kinds.includes(kind), kind);
  for (const entry of STATUS_GALLERY) assert.match(entry.kind, /^[a-z_-]+$/u);
});
