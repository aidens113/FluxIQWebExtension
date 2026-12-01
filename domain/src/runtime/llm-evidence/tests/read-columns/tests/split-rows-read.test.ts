// A read of a detected list that names another handle's keys is told which name
// is not a column (t1020).
//
// Live run `run-mwuuo3zk-75b482b3` was shown, in one packet, a results list of
// cards (long class-path keys) and the same list read one row per link
// (`cells`, three short keys). Its first read named the list's handle with two
// of the cells' keys and was refused with codes alone; it then read the cells,
// whose rows lacked the columns it needed, for the rest of the run. The page
// here is written by hand in the shape the content script sent for that page
// (`apps/extension/src/content/extraction/cell-run/` no longer offers cells for
// it, t1020, which its own test proves); it is a rental catalog, never the
// recorded site, and holds no recorded page data.
//
// A read finds its own list (t1038, D13), and the model has no detection to call
// (t1103: the look and the tools that only describe the page are retired), so
// every read here names no list and reads the page's largest. The packet note a
// detection once printed around its handle reached the model only through that
// tool, and its test went with it (t1120); the cells' own handle is held in
// `../../../structure/tests/cells.test.ts`.
//
// What these prove:
// - a read of the list naming a cells key is refused with `next` naming that
//   key and saying where such a key belongs, and the name rides in `instead` so
//   the same refusal said again says the same;
// - the read naming the list's own keys runs.

import assert from "node:assert/strict";
import test from "node:test";
import { runWithAutomationStudioEvidenceBuildScope } from "fluxiq/automation";
import type { JsonObject, JsonValue } from "fluxiq/core";
import { webAutomationOutputNodeId } from "../../../../../output-nodes";
import { WEB_LLM_RUN_NODE_TOOL_ID, type WebAutomationLlmEvidenceRuntime } from "../../..";
import { createCapturedRuntimeFixture } from "../../../node-run/tests/capture-fixture";

const SCOPE = { projectId: "project.one", flowId: "flow.one" } as const;
const EXTRACT_NODE = webAutomationOutputNodeId("web.dom.extract_list");
const URL = "http://127.0.0.1:4173/scenarios/tool-rental/search";

/** The card list and its one-row-per-link cells, as the content script answered such a page before t1020. */
const STRUCTURE = {
  ok: true,
  proposal: {
    container: "div.grid",
    item: "div.grid > div.tile",
    itemCount: 5,
    fields: [
      { key: "a_tile-link_url", label: "a.tile-link url", spec: { kind: "link", selector: ":scope > a.tile-link", required: true }, coverage: 1 },
      { key: "a_tile-link_span_sr", label: "a.tile-link > span.sr", spec: { kind: "text", selector: ":scope > a.tile-link > span.sr", required: true }, coverage: 1 },
      { key: "div_price_span_sr_currency_amount", label: "div.price > span.sr (currency amount)", spec: { kind: "text", selector: ":scope > div.price > span.sr", required: true }, coverage: 1 },
      { key: "div_rating_span_value_number", label: "div.rating > span.value (number)", spec: { kind: "text", selector: ":scope > div.rating > span.value", required: true }, coverage: 1 },
      { key: "div_pickup_div_line", label: "div.pickup > div.line", spec: { kind: "text", selector: ":scope > div.pickup > div.line", required: true }, coverage: 1 }
    ],
    confidence: 0.51
  },
  cells: {
    container: "div.grid",
    item: "div.grid a",
    itemCount: 6,
    fields: [
      { key: "group_heading", label: "group heading", spec: { kind: "text", selector: ":scope > div.price > span.sr", group: "div.grid > div.tile", required: false }, coverage: 1 },
      { key: "item_url", label: "item url", spec: { kind: "link", selector: ":scope", required: true }, coverage: 1 },
      { key: "span_sr", label: "span.sr", spec: { kind: "text", selector: ":scope span.sr", required: false }, coverage: 0.83 }
    ],
    confidence: 0.4
  }
};

/**
 * The catalog page. A read that runs hands back a complete capture of what it
 * read, read back through the host's own reader (t1106); the fixture frames it so.
 */
function catalog(): { runtime: WebAutomationLlmEvidenceRuntime; reads: JsonObject[] } {
  const reads: JsonObject[] = [];
  const runtime = createCapturedRuntimeFixture({
    eligibleSessionIds: () => ["session.one"],
    structureDetectionSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      if (command.actionType === "web.dom.extract_list") reads.push(structuredClone(command.parameters));
      if (command.actionType !== "web.dom.capture_snapshot") return { status: "succeeded" };
      const snapshot: JsonObject = { url: URL, title: "Tool rental", interactiveElements: [] };
      return { status: "succeeded", payload: { snapshot, structure: structuredClone(STRUCTURE) as unknown as JsonValue } };
    }
  });
  return { runtime, reads };
}

function inBuild<T>(run: () => T, opening?: "fresh"): T {
  return runWithAutomationStudioEvidenceBuildScope(opening ? { ...SCOPE, buildId: "build.one", opening } : { ...SCOPE, buildId: "build.one" }, run);
}

/** The round's opening look, as Core's registry makes it. */
async function opened(runtime: WebAutomationLlmEvidenceRuntime): Promise<void> {
  await inBuild(() => runtime.executeTool({ ...SCOPE, callId: "call.look", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } }), "fresh");
}

const read = (runtime: WebAutomationLlmEvidenceRuntime, callId: string, extractList: JsonObject) =>
  inBuild(() => runtime.executeTool({ ...SCOPE, callId, toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: EXTRACT_NODE, parameters: { extractList }, consequences: [] } }));

type Refusal = { ok: false; detail: { reason: string; instead?: string[]; next?: string; repeatedAnswer?: number } };

test("a read of the list naming a cells key is told the key and where it belongs, and said again the same", async () => {
  const { runtime, reads } = catalog();
  await opened(runtime);
  const list = { fields: { url: "item_url", price: "div_price_span_sr_currency_amount", rating: "div_rating_span_value_number" }, minItems: 0 };
  const first = await read(runtime, "call.read.1", list);
  assert.equal(first.resultCode, "web.action.rejected.target_unobserved", JSON.stringify(first.evidence).slice(0, 400));
  const refusal = first.evidence as unknown as Refusal;
  assert.equal(refusal.detail.reason, "column_not_in_detected_list");
  assert.ok(refusal.detail.instead?.includes("web.handle.unknown_column.item_url"), JSON.stringify(refusal.detail.instead));
  // t1038 (D13): a read finds its own list, so the refusal names the list this read names, not a handle's list.
  assert.match(refusal.detail.next ?? "", /`item_url` is not a column of the list this read names/u);
  assert.match(refusal.detail.next ?? "", /cells or record is a column of their own handle/u);
  assert.equal(reads.length, 0, "nothing was read");

  const again = (await read(runtime, "call.read.2", list)).evidence as unknown as Refusal;
  assert.equal(again.detail.repeatedAnswer, 2);
  assert.equal(again.detail.next, refusal.detail.next, "the repeat says the same");
});

test("the read naming the list's own keys runs, with every column the instruction needs", async () => {
  const { runtime, reads } = catalog();
  await opened(runtime);
  const fields = { url: "a_tile-link_url", name: "a_tile-link_span_sr", price: "div_price_span_sr_currency_amount", rating: "div_rating_span_value_number", pickup: "div_pickup_div_line" };
  const answer = await read(runtime, "call.read", { fields, minItems: 0 });
  assert.equal(answer.resultCode, "web.inspect.succeeded", JSON.stringify(answer.evidence).slice(0, 400));
  const sent = reads.at(-1)?.extractList as { item: string; fields: Record<string, unknown> };
  assert.equal(sent.item, "div.grid > div.tile", "the card is the row");
  assert.deepEqual(Object.keys(sent.fields).sort(), Object.keys(fields).sort());
});
