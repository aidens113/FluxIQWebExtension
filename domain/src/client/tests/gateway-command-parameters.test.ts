// T1 coverage of the Wave 2 parameter lift: every structured parameter the
// action schemas define arrives on the field of `WebAutomationActionCommand`
// that the verb running it reads. A malformed one is refused rather than
// coerced into a request the page would then act on: an optional field is left
// absent, and a field the action requires refuses the whole command.

import assert from "node:assert/strict";
import type { JsonObject, JsonValue } from "fluxiq/core";
import {
  WEB_AUTOMATION_ACTION_TYPES,
  WEB_AUTOMATION_EXTRACT_MAX_ITEMS,
  WEB_AUTOMATION_EXTRACT_MAX_PAGES,
  WEB_AUTOMATION_UPLOAD_MAX_FILE_BYTES,
  type WebAutomationActionCommand,
  type WebAutomationActionType
} from "../../actions/types";
import { elementFingerprint } from "../../output-nodes";
import { WEB_AUTOMATION_FAILURE_CODES } from "../../runtime/failure";
import { webAutomationReadActionParameters } from "../gateway-action-parameters";
import { webAutomationActionFromGatewayCommand, type WebAutomationActionRejection } from "../gateway-mapping";

/** The mapped command, with the rejection branch ruled out so a field read below cannot be silently undefined. */
function mapped(actionType: WebAutomationActionType, parameters: JsonObject, extra: { target?: JsonObject; timeoutMs?: number } = {}): WebAutomationActionCommand {
  const command = webAutomationActionFromGatewayCommand({
    commandId: `command.${actionType}`,
    actionType,
    parameters,
    ...(extra.target !== undefined ? { target: extra.target } : {}),
    ...(extra.timeoutMs !== undefined ? { timeoutMs: extra.timeoutMs } : {})
  });
  assert.equal("status" in command, false, `${actionType} was rejected`);
  return command as WebAutomationActionCommand;
}

/**
 * The command is refused whole because a field its action requires could not
 * be read: the closed set's `INVALID_PARAMETER`, with a message that names the
 * action and the fields and nothing that was sent in them.
 */
function refusedWhole(actionType: WebAutomationActionType, parameters: JsonObject, fields: string[], why: string): void {
  const command = webAutomationActionFromGatewayCommand({ commandId: `command.${actionType}`, actionType, parameters });
  assert.equal("status" in command, true, `${actionType} was dispatched: ${why}`);
  const rejection = command as WebAutomationActionRejection;
  assert.equal(rejection.failure.code, WEB_AUTOMATION_FAILURE_CODES.INVALID_PARAMETER, why);
  assert.equal(rejection.message, `Not dispatched: ${actionType} requires ${fields.join(", ")}, and what was sent could not be read.`, why);
}

/** Base64 whose decoded size is exactly `bytes`, without building the bytes themselves. Multiples of 3 need no padding. */
function base64OfBytes(bytes: number): string {
  return "A".repeat((bytes / 3) * 4);
}

// -- The tab and frame an action runs in -------------------------------------
// `command-options.ts` reads `action.tabId`/`action.frameId` first and falls
// back to the raw `browserTabId`/`browserFrameId` parameters, so the lift has
// to answer both names. `0` is the top frame and must survive the lift.
assert.equal(mapped("web.dom.click", { browserTabId: 12, browserFrameId: 3, selector: "#go" }).tabId, 12);
assert.equal(mapped("web.dom.click", { browserTabId: 12, browserFrameId: 3, selector: "#go" }).frameId, 3);
assert.equal(mapped("web.dom.click", { tabId: 7, frameId: 0, selector: "#go" }).tabId, 7);
assert.equal(mapped("web.dom.click", { tabId: 7, frameId: 0, selector: "#go" }).frameId, 0, "frame 0 is the top frame, not an absent frame");
assert.equal(mapped("web.dom.click", { browserTabId: -1, browserFrameId: 1.5, selector: "#go" }).tabId, undefined);
assert.equal(mapped("web.dom.click", { browserTabId: -1, browserFrameId: 1.5, selector: "#go" }).frameId, undefined);
assert.equal(mapped("web.dom.click", { selector: "#go" }).tabId, undefined);

// -- navigate `newTab` --------------------------------------------------------
assert.equal(mapped("web.browser.navigate", { url: "https://example.test", newTab: true }).newTab, true);
assert.equal(mapped("web.browser.navigate", { url: "https://example.test", newTab: false }).newTab, false, "an explicit false is a decision, not an absence");
assert.equal(mapped("web.browser.navigate", { url: "https://example.test" }).newTab, undefined);
assert.equal(mapped("web.browser.navigate", { url: "https://example.test", newTab: "yes" }).newTab, undefined);

// -- `web.dom.check`: the state to leave the control in -----------------------
// `check.ts` reads `action.checked` and treats an absent one as "check it", so
// a `false` that failed to arrive would invert the step.
assert.equal(mapped("web.dom.check", { selector: "#terms", checked: false }).checked, false);
assert.equal(mapped("web.dom.check", { selector: "#terms", checked: true }).checked, true);
assert.equal(mapped("web.dom.check", { selector: "#terms", checked: "false" }).checked, undefined);
// `type.ts` sends the field's form after the text only on a literal `true` (t193 runs 36-38: queries typed and never sent).
assert.equal(mapped("web.dom.type", { selector: "#q", text: "napkins", submit: true }).submit, true);
assert.equal(mapped("web.dom.type", { selector: "#q", text: "napkins" }).submit, undefined);
assert.equal(mapped("web.dom.type", { selector: "#q", text: "napkins", submit: "yes" }).submit, undefined);

// -- `web.dom.assert`: kind, expected, timeout --------------------------------
assert.deepEqual(mapped("web.dom.assert", { assert: { kind: "text", expected: "Saved", timeoutMs: 2_000 } }).assert, { kind: "text", expected: "Saved", timeoutMs: 2_000 });
assert.deepEqual(mapped("web.dom.assert", { assert: { kind: "visible" } }).assert, { kind: "visible" });
for (const kind of ["exists", "absent", "text", "url", "visible", "enabled"]) {
  assert.deepEqual(mapped("web.dom.assert", { assert: { kind } }).assert, { kind }, kind);
}
refusedWhole("web.dom.assert", { assert: { kind: "contains" } }, ["assert"], "an unknown kind is no assertion");
refusedWhole("web.dom.assert", { assert: { expected: "Saved" } }, ["assert"], "an assertion with no kind claims nothing");
assert.equal(mapped("web.dom.assert", { assert: { kind: "text", expected: "Saved", timeoutMs: 0 } }).assert?.timeoutMs, undefined, "a zero timeout is not a timeout");

// -- `web.dom.extract_list`: item, fields, pagination, maxItems ---------------
assert.deepEqual(mapped("web.dom.extract_list", {
  extractList: { item: "tr.row", fields: { name: "td.name", href: "a@href", price: "column:Price" }, paginate: { next: "a.next", maxPages: 3 }, maxItems: 40 }
}).extractList, { item: "tr.row", fields: { name: "td.name", href: "a@href", price: "column:Price" }, paginate: { next: "a.next", maxPages: 3 }, maxItems: 40 });
assert.deepEqual(mapped("web.dom.extract_list", { extractList: { item: "li", fields: { title: "h3" } } }).extractList, { item: "li", fields: { title: "h3" } });
// `discloseText` reaches the page: the read presses each kept row's own text-disclosure control itself.
assert.equal(mapped("web.dom.extract_list", { extractList: { item: "li", fields: { title: "h3" }, discloseText: true } }).extractList?.discloseText, true);
// The domain's own page bound, the same one the page-side reader applies.
assert.deepEqual(mapped("web.dom.extract_list", { extractList: { item: "li", fields: { title: "h3" }, paginate: { next: "a.next", maxPages: 5_000 } } }).extractList?.paginate, { next: "a.next", maxPages: WEB_AUTOMATION_EXTRACT_MAX_PAGES });
refusedWhole("web.dom.extract_list", { extractList: { item: "li", fields: {} } }, ["extractList"], "no fields extracts nothing");
refusedWhole("web.dom.extract_list", { extractList: { item: "li", fields: { title: "" } } }, ["extractList"], "a field naming no selector would extract a column of nothing");
refusedWhole("web.dom.extract_list", { extractList: { fields: { title: "h3" } } }, ["extractList"], "no item selector selects no records");
// A paginate that is present but unusable leaves, and the read runs on the page
// shown. It refused the whole request until 2026-09-26, which is not a narrower
// answer but an extraction that cannot run: `run-muhubegx-9469de5e` authored
// `{ next: null, maxPages: 5 }` -- plainly "keep reading, I was never shown the
// control" -- and the old rule's answer to it was no rows at all. An author is
// still refused by name before the Flow runs
// (`output-nodes/extract-list/issues.ts`, `web.extract_list.invalid_paginate`).
assert.deepEqual(
  mapped("web.dom.extract_list", { extractList: { item: "li", fields: { title: "h3" }, paginate: { maxPages: 3 } } }).extractList,
  { item: "li", fields: { title: "h3" } },
  "a paginate with no next link"
);
// No record bound (t1106, `ed147b910`; user, 2026-11-28: "Preview limits never limit captured data"): an explicit
// maxItems is the author's own read limit and arrives as written, past the retired 1,000.
assert.equal(mapped("web.dom.extract_list", { extractList: { item: "li", fields: { title: "h3" }, maxItems: 5_000 } }).extractList?.maxItems, 5_000);
assert.ok(5_000 > WEB_AUTOMATION_EXTRACT_MAX_ITEMS, "the retired bound no longer applies");
// `minItems` (D4). Absent, the page applies 1, so a list matching nothing fails;
// 0 is how a Flow says an empty list is an answer, and it must survive the lift.
assert.deepEqual(mapped("web.dom.extract_list", { extractList: { item: "li", fields: { title: "h3" }, minItems: 0 } }).extractList, { item: "li", fields: { title: "h3" }, minItems: 0 }, "zero is a declaration, not an absent minimum");
assert.equal(mapped("web.dom.extract_list", { extractList: { item: "li", fields: { title: "h3" }, minItems: 3, maxItems: 3 } }).extractList?.minItems, 3, "a minimum equal to the maximum can be met");
// Unreadable, it leaves and the page applies the default of 1. It refused the
// whole request until 2026-09-26, on the grounds that the default would fail a
// read the Flow may have allowed to be empty -- but a refused request is a read
// the page never performs at all, which fails the same Flow harder and tells it
// less. A malformed value does not get to pick a different default (D4), and an
// author is still refused by name before the Flow runs
// (`web.extract_list.invalid_min_items`, `web.extract_list.min_items_exceed_max`).
const droppedMinimums: Array<[why: string, minItems: JsonValue, maxItems?: JsonValue]> = [
  ["a negative minimum", -1],
  ["a minimum sent as a string is not read as a number", "1"],
  ["a minimum above the maximum", 5, 3]
];
// A request naming no maximum reads unbounded (t1106), so no minimum is above its bound: past the retired 1,000 it stays.
assert.equal(mapped("web.dom.extract_list", { extractList: { item: "li", fields: { title: "h3" }, minItems: WEB_AUTOMATION_EXTRACT_MAX_ITEMS + 1 } }).extractList?.minItems, WEB_AUTOMATION_EXTRACT_MAX_ITEMS + 1);
for (const [why, minItems, maxItems] of droppedMinimums) {
  const lifted = mapped("web.dom.extract_list", {
    extractList: { item: "li", fields: { title: "h3" }, minItems, ...(maxItems === undefined ? {} : { maxItems }) }
  }).extractList;
  assert.notEqual(lifted, undefined, why);
  assert.equal(lifted?.minItems, undefined, why);
}

// -- `web.dom.extract_list` field specs (C1) ---------------------------------
// A field is today's string or a spec. Each kind lifts with exactly its own
// properties, and the recorded element is normalized by the one normalizer.
const specRows: Array<[kind: string, spec: JsonObject]> = [
  ["text", { kind: "text", selector: "h3" }],
  ["attribute", { kind: "attribute", selector: "a", attribute: "href" }],
  ["link", { kind: "link", selector: "a.product" }],
  ["value", { kind: "value", selector: "input[name=qty]" }],
  ["column", { kind: "column", header: "Price" }],
  ["a spec reading the item itself", { kind: "text" }],
  ["an optional included field", { kind: "text", selector: "p.note", required: false, handling: "include" }]
];
for (const [what, spec] of specRows) {
  assert.deepEqual(mapped("web.dom.extract_list", { extractList: { item: "li", fields: { field: spec } } }).extractList, { item: "li", fields: { field: spec } }, what);
}
// Strings and specs mix, and an excluded field beside an included one is a read.
assert.deepEqual(
  mapped("web.dom.extract_list", { extractList: { item: "tr", fields: { name: "td.name", card: { kind: "text", selector: "td.card", handling: "exclude" } } } }).extractList?.fields,
  { name: "td.name", card: { kind: "text", selector: "td.card", handling: "exclude" } }
);
const recordedField = { selector: "td.price", tagName: "td", testId: "price", unrelated: "dropped by the normalizer" };
assert.deepEqual(
  mapped("web.dom.extract_list", { extractList: { item: "tr", fields: { price: { kind: "text", element: recordedField } } } }).extractList?.fields.price,
  { kind: "text", element: elementFingerprint(recordedField) },
  "a field's element is the fingerprint normalizer's output"
);
assert.deepEqual(
  mapped("web.dom.extract_list", { extractList: { item: "tr.row", itemElement: { selector: "tr.row", tagName: "tr", testId: "row-1" }, fields: { name: "td.name" } } }).extractList?.itemElement,
  elementFingerprint({ selector: "tr.row", tagName: "tr", testId: "row-1" }),
  "the item element is the fingerprint normalizer's output"
);
// The lift reads an encrypt field: refusing it is `gateway-mapping.ts`'s
// decision (not implemented), not an unreadable parameter.
assert.deepEqual(
  webAutomationReadActionParameters({ extractList: { item: "li", fields: { card: { kind: "text", handling: "encrypt" } } } }).lifted.extractList?.fields,
  { card: { kind: "text", handling: "encrypt" } }
);
// A member the field's kind does not take is dropped and the field read by its
// kind, never refused (t194-w45): a rerun that changes a field's kind leaves the
// old kind's member behind, and the read the model chose still runs.
for (const [fields, read] of [
  [{ title: { kind: "text", selector: "h3", attribute: "title" } }, { title: { kind: "text", selector: "h3" } }],
  [{ title: { kind: "link", header: "Title" } }, { title: { kind: "link" } }]
] as Array<[JsonObject, JsonObject]>) {
  assert.deepEqual(webAutomationReadActionParameters({ extractList: { item: "li", fields } }).lifted.extractList?.fields, read, JSON.stringify(fields));
}
const malformedSpecs: Array<[why: string, fields: JsonObject]> = [
  ["an attribute field naming no attribute", { href: { kind: "attribute", selector: "a" } }],
  ["an attribute field naming an empty attribute", { href: { kind: "attribute", selector: "a", attribute: "" } }],
  ["a column field naming no header", { price: { kind: "column" } }],
  ["an unknown kind", { title: { kind: "html", selector: "h3" } }],
  ["a spec with no kind", { title: { selector: "h3" } }],
  ["an empty selector", { title: { kind: "text", selector: "" } }],
  ["a required flag that is not a boolean", { title: { kind: "text", required: "yes" } }],
  ["an unknown handling", { title: { kind: "text", handling: "mask" } }],
  ["an element with no identity signal", { title: { kind: "text", element: { unrelated: true } } }],
  ["an element that is not an object", { title: { kind: "text", element: "h3" } }],
  ["a field that is neither a string nor a spec", { title: 3 }],
  ["one malformed field among good ones", { name: "td.name", price: { kind: "column" } }],
  ["every field excluded, which reads nothing", { card: { kind: "text", handling: "exclude" }, cvc: { kind: "value", selector: "input", handling: "exclude" } }]
];
for (const [why, fields] of malformedSpecs) {
  refusedWhole("web.dom.extract_list", { extractList: { item: "li", fields } }, ["extractList"], why);
}
// An item element that is not an identity leaves rather than refusing the read.
// It is a hint about which element the selector was generalized from, and a read
// with no hint matches on the selector alone -- which is what every
// model-authored request does anyway. Refusing the read over a malformed hint
// costs every row for nothing.
for (const [why, itemElement] of [["an item element with no identity signal", { unrelated: true }], ["an item element that is not an object", "tr.row"]] as Array<[string, JsonValue]>) {
  const lifted = mapped("web.dom.extract_list", { extractList: { item: "tr", itemElement, fields: { name: "td.name" } } }).extractList;
  assert.notEqual(lifted, undefined, why);
  assert.equal(lifted?.itemElement, undefined, why);
}

// -- Record field keys (D16) --------------------------------------------------
// A key is Core's field id: 1-100 of A-Z a-z 0-9 _ -, never a prototype name. A
// label such as "Product name" is the picker's, not a key.
assert.deepEqual(mapped("web.dom.extract_list", { extractList: { item: "li", fields: { "product-name_2": "h3", [`k${"x".repeat(99)}`]: "p" } } }).extractList?.fields, { "product-name_2": "h3", [`k${"x".repeat(99)}`]: "p" }, "a 100-character key is a key");
for (const key of ["Product name", "price.amount", "prix€", `k${"x".repeat(100)}`, "constructor", "prototype"]) {
  refusedWhole("web.dom.extract_list", { extractList: { item: "li", fields: { [key]: "h3" } } }, ["extractList"], `a field key Core would refuse: ${JSON.stringify(key)}`);
}
// An object literal's `__proto__` sets the prototype instead of a key, so the key arrives as JSON does.
refusedWhole("web.dom.extract_list", { extractList: { item: "li", fields: JSON.parse("{\"__proto__\":\"h3\"}") as JsonObject } }, ["extractList"], "the __proto__ key");

// -- Pagination modes (D14) ---------------------------------------------------
// An absent mode is `next`, and `next` leaves in today's shape. Every bound is the page bound.
const paginationRows: Array<[what: string, sent: JsonObject, lifted: JsonObject]> = [
  ["next, named", { mode: "next", next: "a.next", maxPages: 3 }, { next: "a.next", maxPages: 3 }],
  ["loadMore", { mode: "loadMore", control: "button.more", maxPages: 4 }, { mode: "loadMore", control: "button.more", maxPages: 4 }],
  ["scroll", { mode: "scroll", maxScrolls: 6 }, { mode: "scroll", maxScrolls: 6 }],
  ["numbered", { mode: "numbered", pages: "[data-testid^=pagination-page-]", maxPages: 2 }, { mode: "numbered", pages: "[data-testid^=pagination-page-]", maxPages: 2 }],
  ["loadMore past the bound", { mode: "loadMore", control: "button.more", maxPages: 5_000 }, { mode: "loadMore", control: "button.more", maxPages: WEB_AUTOMATION_EXTRACT_MAX_PAGES }],
  ["scroll past the bound", { mode: "scroll", maxScrolls: 5_000 }, { mode: "scroll", maxScrolls: WEB_AUTOMATION_EXTRACT_MAX_PAGES }]
];
for (const [what, sent, lifted] of paginationRows) {
  assert.deepEqual(mapped("web.dom.extract_list", { extractList: { item: "li", fields: { title: "h3" }, paginate: sent } }).extractList?.paginate, lifted, what);
}
const malformedPagination: Array<[why: string, paginate: JsonObject]> = [
  ["an unknown mode", { mode: "infinite", maxScrolls: 3 }],
  ["a mode that is not a string", { mode: 2, next: "a.next", maxPages: 3 }],
  ["loadMore with no control", { mode: "loadMore", maxPages: 3 }],
  ["numbered with no page controls", { mode: "numbered", maxPages: 3 }],
  ["scroll with no bound", { mode: "scroll" }],
  ["loadMore with no bound", { mode: "loadMore", control: "button.more" }],
  ["scroll carrying another mode's key", { mode: "scroll", maxScrolls: 3, next: "a.next" }],
  ["next carrying another mode's key", { next: "a.next", maxPages: 3, control: "button.more" }],
  ["scroll carrying a page bound", { mode: "scroll", maxScrolls: 3, maxPages: 3 }]
];
for (const [why, paginate] of malformedPagination) {
  // Each one leaves rather than refusing the read, for the reason above: the
  // request still reads, and it reads the page it was already on.
  const lifted = mapped("web.dom.extract_list", { extractList: { item: "li", fields: { title: "h3" }, paginate } }).extractList;
  assert.notEqual(lifted, undefined, why);
  assert.equal(lifted?.paginate, undefined, why);
}

// -- `web.dom.upload`: name, MIME type, bounded base64 ------------------------
assert.deepEqual(mapped("web.dom.upload", { selector: "input[type=file]", upload: { files: [{ name: "a.txt", mimeType: "text/plain", contentBase64: "aGk=" }] } }).upload, {
  files: [{ name: "a.txt", mimeType: "text/plain", contentBase64: "aGk=" }]
});
refusedWhole("web.dom.upload", { selector: "#f", upload: { files: [] } }, ["upload"], "an upload of no files");
refusedWhole("web.dom.upload", { selector: "#f", upload: { files: [{ name: "a.txt", mimeType: "text/plain" }] } }, ["upload"], "a file with no content is not a file");
refusedWhole("web.dom.upload", { selector: "#f", upload: { files: [{ name: "a.txt", mimeType: "text/plain", contentBase64: "not base64!" }] } }, ["upload"], "content that is not base64");
// One oversized file refuses the whole upload: dropping just that file would
// put a different set of files on the page than the Flow asked for.
const oversized = base64OfBytes(WEB_AUTOMATION_UPLOAD_MAX_FILE_BYTES + 2);
refusedWhole("web.dom.upload", { selector: "#f", upload: { files: [{ name: "big.bin", mimeType: "application/octet-stream", contentBase64: oversized }] } }, ["upload"], "a file past the per-file bound");
const nearLimit = { name: "part.bin", mimeType: "application/octet-stream", contentBase64: base64OfBytes(1_048_575) };
assert.equal(mapped("web.dom.upload", { selector: "#f", upload: { files: [nearLimit] } }).upload?.files.length, 1, "a file inside the per-file bound is carried");
refusedWhole("web.dom.upload", { selector: "#f", upload: { files: [nearLimit, nearLimit, nearLimit, nearLimit, nearLimit] } }, ["upload"], "five near-limit files exceed the total bound");

// -- `web.dom.dialog`: accept, dismiss, prompt text ---------------------------
assert.deepEqual(mapped("web.dom.dialog", { dialog: { response: "accept", promptText: "Ada" } }).dialog, { response: "accept", promptText: "Ada" });
assert.deepEqual(mapped("web.dom.dialog", { dialog: { response: "dismiss" } }).dialog, { response: "dismiss" });
assert.deepEqual(mapped("web.dom.dialog", { dialog: { response: "dismiss", promptText: "Ada" } }).dialog, { response: "dismiss" }, "a dismissal answers nothing, so it carries no reply");
refusedWhole("web.dom.dialog", { dialog: { response: "ignore" } }, ["dialog"], "a response that is neither accept nor dismiss");
assert.equal(mapped("web.dom.dialog", {}).dialog, undefined, "an absent field is not a refused one: the verb still decides what an empty request means");

// -- `web.browser.tab`: open, switch, close -----------------------------------
assert.deepEqual(mapped("web.browser.tab", { tab: { operation: "open", url: "https://example.test/report", active: true } }).tab, { operation: "open", url: "https://example.test/report", active: true });
assert.deepEqual(mapped("web.browser.tab", { tab: { operation: "switch", urlPattern: "/report" } }).tab, { operation: "switch", urlPattern: "/report" });
assert.deepEqual(mapped("web.browser.tab", { tab: { operation: "switch", tabId: 9 } }).tab, { operation: "switch", tabId: 9 });
assert.deepEqual(mapped("web.browser.tab", { tab: { operation: "close", tabId: 9 } }).tab, { operation: "close", tabId: 9 });
// Each operation carries only its own fields, so a switch cannot arrive holding a URL to open.
assert.deepEqual(mapped("web.browser.tab", { tab: { operation: "close", url: "https://example.test", active: true, tabId: 4 } }).tab, { operation: "close", tabId: 4 });
refusedWhole("web.browser.tab", { tab: { operation: "reload" } }, ["tab"], "an operation that is not open, switch or close");
// The tab an operation acts on stays inside `tab`; it is not the tab the action runs in.
assert.equal(mapped("web.browser.tab", { tab: { operation: "close", tabId: 9 } }).tabId, undefined);

// -- `web.browser.download`: filename and timeout -----------------------------
assert.deepEqual(mapped("web.browser.download", { download: { filename: "report.csv", timeoutMs: 30_000 } }).download, { filename: "report.csv", timeoutMs: 30_000 });
assert.deepEqual(mapped("web.browser.download", { download: {} }).download, {}, "waiting for whichever download finishes next is a request");
assert.equal(mapped("web.browser.download", {}).download, undefined);

// -- A recorded tab switch's `urlPath`, and a child frame's `frameUrlPath` ----
// A recording names a tab and a child frame by exact pathname: ids do not
// survive to a replay, origins differ run to run, and a query may carry tokens.
// So a full URL is refused, never trimmed into a path.
assert.deepEqual(mapped("web.browser.tab", { tab: { operation: "switch", urlPath: "/scenarios/multi-tab/list" } }).tab, { operation: "switch", urlPath: "/scenarios/multi-tab/list" });
for (const urlPath of ["http://127.0.0.1:4173/scenarios/multi-tab/list", "/list?session=tok", "/list#top", "list", "", 7, null]) {
  refusedWhole("web.browser.tab", { tab: { operation: "switch", urlPath } }, ["tab"], `a switch path that is not a bare pathname: ${JSON.stringify(urlPath)}`);
}
assert.deepEqual(mapped("web.browser.tab", { tab: { operation: "close", urlPath: "/list" } }).tab, { operation: "close" }, "a close names no tab, so it carries no path");
const childFrameClick = mapped("web.dom.click", { browserFrameId: 4, browserFrameUrlPath: "/scenarios/iframe-checkout/payment", selector: "#pay" });
assert.equal(childFrameClick.frameUrlPath, "/scenarios/iframe-checkout/payment");
assert.equal(childFrameClick.frameId, 4, "the id still travels, as the tie-break");
assert.equal(mapped("web.dom.click", { browserFrameId: 0, selector: "#pay" }).frameUrlPath, undefined, "a top-frame command names no path");
assert.equal(mapped("web.dom.click", { frameUrlPath: "/payment", selector: "#pay" }).frameUrlPath, undefined, "only the recorded node's name is read");
for (const browserFrameUrlPath of ["", "http://127.0.0.1:5174/payment", "/payment?session=tok", "payment", 4, null]) {
  const command = mapped("web.dom.click", { browserFrameId: 4, browserFrameUrlPath, selector: "#pay" });
  assert.equal(command.frameUrlPath, undefined, `refused: ${JSON.stringify(browserFrameUrlPath)}`);
  assert.equal(command.frameId, 4, "a refused path does not take the frame id with it");
}

// -- The parameters the eleven older actions gained ---------------------------
assert.deepEqual(mapped("web.dom.select", { selector: "#country", option: { by: "label", label: "Ireland" } }).option, { by: "label", label: "Ireland" });
assert.deepEqual(mapped("web.dom.select", { selector: "#country", option: { by: "index", index: 0 } }).option, { by: "index", index: 0 }, "the first option is index 0");
assert.deepEqual(mapped("web.dom.select", { selector: "#country", option: { by: "value", value: "" } }).option, { by: "value", value: "" }, "an option's value may legitimately be empty");
// An unreadable option is not lifted, and a select left naming no option is refused at once, never dispatched to press on
// with whatever option stands (t1081, `e765f8bbe`).
for (const [option, why] of [[{ by: "label" }, "a label match with no label"], [{ label: "Ireland" }, "without `by`, nothing says how to match"]] as const) {
  const command = webAutomationActionFromGatewayCommand({ commandId: "command.select", actionType: "web.dom.select", parameters: { selector: "#country", option } });
  assert.equal("status" in command, true, why);
  const rejection = command as WebAutomationActionRejection;
  assert.equal(rejection.failure.code, WEB_AUTOMATION_FAILURE_CODES.INVALID_PARAMETER, why);
  assert.equal(rejection.message, "Not dispatched: this select names no option it can choose.", why);
}

assert.deepEqual(mapped("web.dom.scroll", { scroll: { mode: "by", y: 640 } }).scroll, { mode: "by", y: 640 });
assert.deepEqual(mapped("web.dom.scroll", { selector: "#row-40", scroll: { mode: "toElement" } }).scroll, { mode: "toElement" });
assert.deepEqual(mapped("web.dom.scroll", { scroll: { mode: "untilStable", maxScrolls: 12, y: 800 } }).scroll, { mode: "untilStable", maxScrolls: 12, y: 800 });
assert.equal(mapped("web.dom.scroll", { scroll: { mode: "untilStable" } }).scroll, undefined, "untilStable without maxScrolls would scroll forever");
assert.equal(mapped("web.dom.scroll", { scroll: { mode: "down" } }).scroll, undefined);
// Lane 3 (`run-mvcvzwk1-c1d869e4`): a key the request does not have refuses it
// whole, as the closed schema does at submit; nothing is run as a guess.
assert.equal(mapped("web.dom.scroll", { scroll: { mode: "by", y: 640, until: "stopsGrowing" } }).scroll, undefined, "an unknown key refuses the request");
assert.equal(mapped("web.dom.scroll", { scroll: { until: "stopsGrowing" } }).scroll, undefined, "no mode is no request");
assert.deepEqual(mapped("web.dom.scroll", { scroll: { until: "stopsGrowing" } }).options, { scroll: { until: "stopsGrowing" } }, "the unread request stays in options, where the verb refuses it");

assert.deepEqual(mapped("web.dom.wait_for_selector", { selector: "#row", wait: { condition: "visible" } }).wait, { condition: "visible" });
assert.deepEqual(mapped("web.dom.wait_for_selector", { selector: "#row", wait: { condition: "url", url: "https://example.test/done" } }).wait, { condition: "url", url: "https://example.test/done" });
assert.deepEqual(mapped("web.dom.wait_for_text", { text: "Saved", wait: { condition: "stable", stableForMs: 500 } }).wait, { condition: "stable", stableForMs: 500 });
assert.equal(mapped("web.dom.wait_for_selector", { selector: "#row", wait: { condition: "settled" } }).wait, undefined);

assert.deepEqual(mapped("web.dom.keypress", { key: "Enter", modifiers: { ctrl: true, shift: false } }).modifiers, { ctrl: true, shift: false });
assert.equal(mapped("web.dom.keypress", { key: "Enter", modifiers: {} }).modifiers, undefined, "a modifier set naming nothing is no modifier set");
assert.deepEqual(mapped("web.dom.keypress", { key: "Enter", modifiers: { alt: true, meta: "yes" } }).modifiers, { alt: true }, "only the modifiers actually named are carried");

// -- What the lift must not disturb ------------------------------------------
// The raw parameters still travel in `options`: the background readers fall
// back to them, and a refused optional value has to remain visible to the verb.
const withBadScroll = mapped("web.dom.scroll", { scroll: { mode: "down" } });
assert.equal(withBadScroll.scroll, undefined);
assert.deepEqual(withBadScroll.options, { scroll: { mode: "down" } }, "a refused optional value stays in options rather than vanishing");

// The flat fields the mapping already lifted are unchanged, and a legacy dotted
// type still resolves, so nothing above changed the pre-Wave-2 contract.
assert.deepEqual(webAutomationActionFromGatewayCommand({ commandId: "command.type", actionType: "dom.type", target: { selector: "input[name=q]" }, parameters: { text: "ada" } }), {
  commandId: "command.type",
  actionType: "web.dom.type",
  selector: "input[name=q]",
  text: "ada",
  options: { text: "ada" }
});
// A command with no parameters at all gains no lifted field.
assert.deepEqual(webAutomationActionFromGatewayCommand({ commandId: "command.snapshot", actionType: "web.dom.capture_snapshot" }), {
  commandId: "command.snapshot",
  actionType: "web.dom.capture_snapshot",
  options: {}
});

// -- Which refusals refuse the whole command ---------------------------------
// A refused field refuses the command only when the action's schema requires
// it. Every parameter name the lift reads is sent unreadable to every action
// type, and the pairs refused whole must be exactly these five, so a schema
// that starts or stops requiring a lifted field shows up here, not on a page.
const LIFTED_PARAMETER_NAMES = ["browserTabId", "tabId", "browserFrameId", "frameId", "browserFrameUrlPath", "newTab", "option", "scroll", "wait", "modifiers", "checked", "submit", "assert", "extractList", "upload", "dialog", "tab", "download"];
// A select is sent a readable option beside the unreadable field, since a select naming no option is refused on its own
// (t1081, above); its unreadable option is therefore refused too, which is the sixth pair.
const matrixBase = (actionType: WebAutomationActionType): JsonObject => (actionType === "web.dom.select" ? { option: { by: "index", index: 0 } } : {});
const refusedPairs = WEB_AUTOMATION_ACTION_TYPES.flatMap((actionType) => LIFTED_PARAMETER_NAMES
  .filter((name) => "status" in webAutomationActionFromGatewayCommand({ commandId: "command.matrix", actionType, parameters: { ...matrixBase(actionType), [name]: "unreadable" } }))
  .map((name) => `${actionType} ${name}`));
assert.deepEqual(refusedPairs.sort(), ["web.browser.tab tab", "web.dom.assert assert", "web.dom.dialog dialog", "web.dom.extract_list extractList", "web.dom.select option", "web.dom.upload upload"]);

console.log("Web automation gateway command parameter tests passed.");
