import assert from "node:assert/strict";
import test from "node:test";
import { fixturePacket } from "../../tests/packet-fixture";
import { createWebLlmRetainedViews } from "..";
import type { JsonValue } from "fluxiq/core";
import type { WebLlmSnapshotBinding } from "../../../sanitize";
import { webLlmEvidencePageText } from "../../../evidence-summary";
import { publishedWebLlmPage } from "../../published-page";

const scope = { projectId: "project", flowId: "flow", sessionId: "client" };
function binding(records = 12): WebLlmSnapshotBinding {
  return { evidence: fixturePacket([{ target: "t1", tag: "ul", ownText: "" }, ...Array.from({ length: records }, (_, i) => ({ target: `t${i + 2}`, tag: "li", parent: "t1", text: `Record ${i + 1}` }))]), selectors: new Map<string, string>(), records: new Map<string, string>() };
}
const retainedViews = (tokenAllowance = 20_000) => createWebLlmRetainedViews({ tokenAllowance, estimateTokens: (text) => ({ estimatedTokens: Math.ceil(new TextEncoder().encode(text).length / 3), method: "test:utf8-bytes/3 estimate" }) });

test("expansion uses retained records, keeps its source stable and rejects replacement and cross-context reuse", () => {
  const views = retainedViews(200);
  const captured = binding();
  const page = views.publish(scope, captured);
  const source = page.pageView.source!;
  const expanded = views.expand(scope, { source, list: "t1", start: 11 });
  assert.equal(expanded.ok, true);
  assert.equal(expanded.shownRecords, 1);
  assert.equal(expanded.startIndex, 11);
  assert.equal(expanded.nextStart, null);
  assert.equal(webLlmEvidencePageText(expanded), ((expanded.pageView as { lines: Array<{ text: string }> }).lines).map((line) => line.text).join("\n"));
  assert.equal(views.publish(scope, captured).pageView.source, source);
  assert.equal(views.expand({ ...scope, projectId: "another" }, { source, list: "t1" }).code, "web.show_more.stale");
  assert.equal(views.expand({ ...scope, sessionId: "another" }, { source, list: "t1" }).code, "web.show_more.stale");
  assert.notEqual(views.publish(scope, binding()).pageView.source, source);
  assert.equal(views.expand(scope, { source, list: "t1" }).code, "web.show_more.stale");
});

test("private captures allow typed handle-looking text and reject changed documents, missing targets and raw target selectors", () => {
  const pair = (changed: "value" | "document" | "missing" | "raw_target") => {
    const views = retainedViews();
    const before = binding(), after = binding();
    for (const capture of [before, after]) {
      capture.evidence.navigation = { timeOrigin: 10 };
      capture.captureProvenance = { scope: { kind: "single-frame", sessionId: "client", browserTabId: 1, browserFrameId: 0, timeOrigin: 10 }, coverage: "complete", includesHidden: false };
    }
    if (changed === "document") after.evidence.navigation!.timeOrigin = 11;
    if (changed === "missing") after.evidence.elements = after.evidence.elements.filter((element) => element.target !== "t2");
    if (changed === "value") after.evidence.elements[1]!.value = "new value";
    const prior = views.publish(scope, before) as unknown as JsonValue;
    const next = views.publish(scope, after) as unknown as JsonValue;
    return views.validate(scope, { before: prior, after: next, remaining: [{ toolId: "core.run_node", input: { node: "web.output.dom-type", parameters: { target: changed === "raw_target" ? "#untrusted" : { handle: "t2" }, text: "t999" } } }] });
  };
  assert.deepEqual(pair("value"), { ok: true });
  assert.deepEqual(pair("document"), { ok: false, reason: "target_changed" });
  assert.deepEqual(pair("missing"), { ok: false, reason: "target_unavailable" });
  assert.deepEqual(pair("raw_target"), { ok: false, reason: "source_unavailable" });
});

test("caller-authored source claims cannot authorize action continuation", () => {
  const views = retainedViews();
  views.publish(scope, binding());
  assert.deepEqual(views.validate(scope, { before: { pageView: { source: "invented" } }, after: { pageView: { source: "invented" } }, remaining: [] }), { ok: false, reason: "source_unavailable" });
});

test("an unreadable replacement invalidates expansion and continuation authority", () => {
  const views = retainedViews();
  const shown = views.publish(scope, binding());
  const unavailable = views.project(scope, { ok: true, pageUnreadable: true }) as { pageView?: JsonValue; judgeState?: JsonValue; viewStatus?: JsonValue };
  assert.equal(unavailable.pageView, null);
  assert.equal(unavailable.judgeState, null);
  assert.equal(unavailable.viewStatus, "unavailable");
  assert.equal(views.binding(scope), undefined);
  assert.equal(views.expand(scope, { source: shown.pageView.source!, list: "t1" }).code, "web.show_more.stale");
  assert.deepEqual(views.validate(scope, { before: shown as unknown as JsonValue, after: { pageView: null }, remaining: [] }), { ok: false, reason: "source_unavailable" });
});

test("a refusal promotes its fresh view without duplicating nested text or changing historical metadata", () => {
  const views = retainedViews();
  const prior = views.publish(scope, binding());
  const fresh = binding();
  const nested = publishedWebLlmPage(fresh.evidence);
  const receipt = { ok: false, code: "blocked_by_dialog", failure: { category: "unexpected_state" }, detail: { reason: "covered_by_layer" }, page: nested } as unknown as JsonValue;
  const original = JSON.stringify(receipt);
  const projected = views.project(scope, receipt, fresh) as { pageView: { source: string }; judgeState: JsonValue; page: { pageView?: JsonValue; viewSource: string; location: string }; code: string; failure: JsonValue; detail: JsonValue };
  assert.equal(projected.code, "blocked_by_dialog");
  assert.deepEqual(projected.failure, { category: "unexpected_state" });
  assert.deepEqual(projected.detail, { reason: "covered_by_layer" });
  assert.equal(projected.page.pageView, undefined);
  assert.equal(projected.page.viewSource, projected.pageView.source);
  assert.equal(projected.page.location, fresh.evidence.location);
  assert.deepEqual(projected.judgeState, nested.judgeState);
  assert.notEqual(projected.pageView.source, prior.pageView.source);
  assert.equal(views.expand(scope, { source: prior.pageView.source!, list: "t1" }).code, "web.show_more.stale");
  assert.equal(JSON.stringify(receipt), original);
});

test("successive bounded ranges reach every retained record and can revisit earlier ranges", () => {
  const views = retainedViews(500);
  const captured = binding(200);
  const original = JSON.stringify(captured.evidence);
  const first = views.publish(scope, captured);
  const source = first.pageView.source!;
  const seen = new Set<number>();
  let range = first.pageView.preview!.lists[0]!;
  while (true) {
    for (let index = range.startIndex; index < range.endIndexExclusive; index += 1) seen.add(index);
    if (range.nextStart === null) break;
    const next = views.expand(scope, { source, list: range.list, start: range.nextStart });
    assert.equal(next.ok, true);
    const view = next.pageView as { source: string; preview: typeof first.pageView.preview };
    assert.equal(view.source, source);
    assert.equal(view.preview!.overflow, false);
    range = view.preview!.lists[0]!;
    assert.ok(range.shownRecords >= 1 && range.shownRecords < 200);
  }
  assert.equal(seen.size, 200);
  assert.equal(views.expand(scope, { source, list: "t1" }).code, "web.show_more.no_more");
  const revisited = views.expand(scope, { source, list: "t1", start: 0 });
  assert.equal(revisited.startIndex, 0);
  const legacyNext = views.expand(scope, { source, list: "t1" });
  assert.equal(legacyNext.startIndex, revisited.nextStart);
  assert.equal(JSON.stringify(captured.evidence), original);
});
