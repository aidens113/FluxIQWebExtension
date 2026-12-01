// t1122: the rows a read returns, as the model sees them: whole rows in order while they fit, then counts.

import assert from "node:assert/strict";
import test from "node:test";
import type { JsonObject } from "fluxiq/core";
import type { WebAutomationReadPreview } from "../../../../../actions/extraction";
import { WEB_LLM_MODEL_VIEW_ALLOWANCE } from "../../../page-view";
import { WEB_LLM_WITHHELD_TEXT } from "../../../withheld";
import { webNodeReadRowPreview } from "../row-preview";

const allowance = (tokenAllowance: number) => ({ ...WEB_LLM_MODEL_VIEW_ALLOWANCE, tokenAllowance });
/** The client's wire preview: counts only (`actions/extraction/capture/sample.ts`). */
function counts(totalCount: number, selectedCount?: number): WebAutomationReadPreview {
  const preview: WebAutomationReadPreview = { kind: "read_sample", countKind: "logical_rows", totalCount, sampledCount: 0, omittedCount: totalCount, values: [] };
  if (selectedCount !== undefined) preview.selectedCount = selectedCount;
  return preview;
}

test("every row is shown while the rows fit, with the client's counts kept and the estimate named as one", () => {
  const rows = [{ title: "First" }, { title: "Second" }];
  const preview = webNodeReadRowPreview(counts(3, 2), rows, allowance(20_000));
  assert.deepEqual(preview.values, rows);
  assert.equal(preview.kind, "read_sample");
  assert.equal(preview.totalCount, 3, "the source rows the capture holds");
  assert.equal(preview.selectedCount, 2, "the rows the read selected, which are the rows shown");
  assert.equal(preview.sampledCount, 2);
  assert.equal(preview.omittedCount, 0);
  assert.equal(Object.hasOwn(preview, "note"), false);
  assert.deepEqual(preview.estimate, { allowanceEstimatedTokens: 20_000, estimatedTokens: WEB_LLM_MODEL_VIEW_ALLOWANCE.estimateTokens(JSON.stringify(rows)).estimatedTokens, method: "core:utf8-bytes/3 (estimate)" });
});

test("a row that does not fit ends the preview whole: no row is cut, and the rows left out are counted", () => {
  const rows = Array.from({ length: 10 }, (_unused, index) => ({ title: `Row ${index} ${"words ".repeat(10)}` }));
  const preview = webNodeReadRowPreview(counts(10), rows, allowance(60));
  assert.ok(preview.sampledCount > 0 && preview.sampledCount < rows.length);
  assert.deepEqual(preview.values, rows.slice(0, preview.sampledCount));
  assert.equal(preview.omittedCount, rows.length - preview.sampledCount);
  assert.ok(preview.estimate.estimatedTokens <= 60);
  assert.match(preview.note ?? "", /Every row is captured and passed on whole/u);
  const tooLarge = webNodeReadRowPreview(counts(2), [{ title: "x".repeat(1_000) }, { title: "small" }], allowance(60));
  assert.equal(tooLarge.sampledCount, 0, "the first row alone is past the allowance, so none is shown rather than part of one");
  assert.equal(tooLarge.omittedCount, 2);
  assert.equal(rows.length, 10, "the rows given are untouched");
});

test("each shown row passes the read's screen: a denied key is left out and a card number withheld", () => {
  const rows: JsonObject[] = [{ title: "Lantern", selector: "#private", note: "4111 1111 1111 1111" }];
  const preview = webNodeReadRowPreview(counts(1), rows, allowance(20_000));
  const shown = preview.values[0] as JsonObject;
  assert.equal(shown.title, "Lantern");
  assert.equal(Object.hasOwn(shown, "selector"), false);
  assert.equal(shown.note, WEB_LLM_WITHHELD_TEXT);
});
