// The answer turn's rows export: the whole file as the background sent it, saved through the host's download.
// Pure unit: the background is a scripted `request`.

import assert from "node:assert/strict";
import test from "node:test";
import { AUTOMATION_PANEL_MESSAGES } from "../../../../../../shared/protocol";
import type { PanelMessage, PanelResult, PanelStore } from "../../../../../state";
import { createExtensionChatTransport } from "../../../create-extension-chat-transport";

type Download = { fileName: string; contentType: string; body: string };

const ROWS = [{ product_name: "Blue kettle", unitPrice: 18.5 }, { product_name: "Glass jug", unitPrice: 9 }];

function exportReply(body: string, format: "json" | "csv" = "json"): PanelResult<unknown> {
  return { ok: true, value: { ok: true, payload: { export: { tooLarge: false, fileName: `rows.${format}`, contentType: format === "json" ? "application/json" : "text/csv", body } } } };
}

function setup(exported: PanelResult<unknown>) {
  const sent: PanelMessage[] = [];
  const downloads: Download[] = [];
  const request = (async (message: PanelMessage) => {
    sent.push(message);
    return message.type === AUTOMATION_PANEL_MESSAGES.exportDataset ? exported : { ok: false, sentence: "unexpected" };
  }) as PanelStore["request"];
  const transport = createExtensionChatTransport(request, () => () => undefined, (fileName, contentType, body) => {
    downloads.push({ fileName, contentType, body });
  });
  assert.ok(transport.results);
  return { results: transport.results, sent, downloads };
}

test("exporting saves the whole file as the background sent it", async () => {
  const csv = "Name,Price\r\nKettle,18.5\r\n";
  const t = setup(exportReply(csv, "csv"));
  const saved = await t.results.exportRows({ projectId: "p1", runId: "run-1", datasetId: "deals", format: "csv" });
  assert.deepEqual(saved, { ok: true, value: { fileName: "rows.csv" } });
  assert.deepEqual(t.downloads, [{ fileName: "rows.csv", contentType: "text/csv", body: csv }]);
  assert.deepEqual(t.sent, [{ type: AUTOMATION_PANEL_MESSAGES.exportDataset, runId: "run-1", datasetId: "deals", format: "csv" }]);
  const json = setup(exportReply(JSON.stringify(ROWS)));
  await json.results.exportRows({ projectId: "p1", runId: "run-1", datasetId: "deals", format: "json" });
  assert.deepEqual(json.downloads, [{ fileName: "rows.json", contentType: "application/json", body: JSON.stringify(ROWS) }]);
});

test("a dataset too large to send is a failed result that points to FluxIQ, and nothing is saved", async () => {
  const t = setup({ ok: true, value: { ok: true, payload: { export: { tooLarge: true } } } });
  const saved = await t.results.exportRows({ projectId: "p1", runId: "run-1", datasetId: "deals", format: "json" });
  assert.deepEqual(saved, { ok: false, sentence: "That file is too large to save here. Export it in FluxIQ." });
  assert.deepEqual(t.downloads, []);
});

test("a download that throws is a failed result, not a throw", async () => {
  const request = (async () => exportReply("[]")) as PanelStore["request"];
  const results = createExtensionChatTransport(request, () => () => undefined, () => { throw new Error("blocked"); }).results;
  const saved = await results?.exportRows({ projectId: "p1", runId: "run-1", datasetId: "deals", format: "json" });
  assert.equal(saved?.ok, false);
});
