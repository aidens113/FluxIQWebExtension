// `web.detect_repeating_structure` end to end inside the domain, driven by
// structure detections the real content script produced on Scenario Lab pages
// (`captured-detections.ts`).
//
// What these rows are really proving:
// - every real detection becomes a packet that carries no selector and no
//   value -- asserted on the serialized payload against a key allowlist, as the
//   evidence packet's own tests do -- and an extraction handle;
// - the handle resolves, through `resolveExtractionHandle` alone, to exactly
//   the `web.dom.extract_list` request the page proposed, which the request
//   reader accepts unchanged;
// - a target handle an inspect issued is bound through its selector, even one
//   every card shares, and is refused once the page or the element has moved on;
// - each way a page can have no readable list is its own refusal, carrying the
//   counts behind it and not one word of the page;
// - sensitive fields and a producer's stray keys reach the model as fewer
//   fields and nothing else;
// - unknown, foreign and stale handles are refused, and each is told apart;
// - a client that cannot detect is a fault, not a refusal.

import assert from "node:assert/strict";
import test from "node:test";
import type { JsonObject, JsonValue } from "fluxiq/core";
import { parseAutomationStudioRecordSchema } from "fluxiq/components/automation";
import { webAutomationExtractListRequestValue, WEB_AUTOMATION_EXTRACT_MAX_PAGES, type WebAutomationExtractFieldSpec } from "../../../../actions/extraction";
import { webAutomationStructureDetectionValue, type WebAutomationStructureDetection } from "../../../../extraction";
import { WEB_AUTOMATION_STRUCTURE_DETECTION_CAPABILITY_ID } from "../../../capabilities";
import {
  bindWebAutomationLlmEvidenceRuntime,
  createWebAutomationLlmEvidenceRuntime,
  RETAINED_EXTRACTION_HANDLES,
  WEB_LLM_DETECT_STRUCTURE_TOOL_ID,
  WEB_LLM_RUN_NODE_TOOL_ID,
  WEB_LLM_STRUCTURE_RESULT_CODE,
  type WebAutomationLlmEvidenceRuntime,
  type WebLlmEvidenceGateway,
  type WebLlmRepeatingStructure,
  type WebLlmStructurePaginationMode
} from "../..";
import { CAPTURED_DETECTIONS, type CapturedDetectionName } from "./captured-detections";
import { shownPageLines } from "../../page-view/tests/shown-page-lines";
import { webLlmExtractionListKey } from "../index";

const SCOPE: { projectId: string; flowId: string } = { projectId: "project.one", flowId: "flow.one" };

/** Every key the model-facing packet may carry, at any depth. Anything else is a leak. */
const PACKET_KEYS = new Set([
  "schemaVersion", "trust", "location", "extraction", "target", "list", "sample", "itemCount", "fields", "pagination", "confidence",
  "key", "label", "kind", "coverage", "at", "atNote", "nextPageNote",
  // The readable name a read keeps a column under where its key is a class path (t1038, `../column-names.ts`).
  "name",
  // How the handle is read, and how its read replaces one the draft holds (t1020, `../packet.ts`).
  "readNote",
  // What a column holds and what a list's rows carry (t800, CC1-CC3: `../column-type.ts`, `../list-items/`).
  "type", "parsed", "fieldMarks", "markNote", "id", "rowIdentity", "items", "itemKey", "marks", "itemsNote",
  // Each list's opaque key (a digest, no selector) and whether it pages, for Core's result (t1032, `../list-paging.ts`).
  "listPaging", "listKey", "pages"
]);

const EXPECTED_PAGINATION: Record<CapturedDetectionName, WebLlmStructurePaginationMode> = {
  "product-catalog-largest": "next_link",
  "data-table-largest": "none",
  "member-directory-largest": "none",
  "infinite-feed-largest": "infinite_scroll",
  "infinite-feed-load-more": "load_more_button"
};

/**
 * `structure` is the page's answer to a detection; `aroundTarget`, when set, is
 * its answer to a detection that names a selector, so a page can refuse around
 * a target and still hold a list elsewhere.
 */
type FakePage = { url: string; title?: string; elements?: JsonObject[]; structure?: unknown; aroundTarget?: unknown; evidence?: JsonObject; elementTotal?: number };

function fakeGateway(page: () => FakePage, declares = true): { gateway: WebLlmEvidenceGateway; commands: Array<{ actionType: string; parameters: JsonObject }> } {
  const commands: Array<{ actionType: string; parameters: JsonObject }> = [];
  const executeAction: WebLlmEvidenceGateway["executeAction"] = async (_sessionId, command) => {
    commands.push({ actionType: command.actionType, parameters: command.parameters });
    if (command.actionType !== "web.dom.capture_snapshot") return { status: "succeeded" };
    const current = page();
    const snapshot: JsonObject = { url: current.url, title: current.title ?? "Fixture", interactiveElements: current.elements ?? [] };
    // Written by name rather than spread, as every producer of this contract is.
    if (current.evidence !== undefined) snapshot.evidence = current.evidence;
    if (current.elementTotal !== undefined) snapshot.elementTotal = current.elementTotal;
    const request = command.parameters.detectStructure;
    const named = request !== undefined && request !== null && typeof request === "object" && !Array.isArray(request) && "selector" in request;
    const structure = named && current.aroundTarget !== undefined ? current.aroundTarget : current.structure;
    if (request === undefined || structure === undefined) return { status: "succeeded", payload: { snapshot } };
    return { status: "succeeded", payload: { snapshot, structure: structure as JsonValue } };
  };
  const gateway: WebLlmEvidenceGateway = declares
    ? { eligibleSessionIds: () => ["session.one"], structureDetectionSessionIds: () => ["session.one"], executeAction }
    : { eligibleSessionIds: () => ["session.one"], executeAction };
  return { gateway, commands };
}

function captured(name: CapturedDetectionName): FakePage {
  const capture = CAPTURED_DETECTIONS[name];
  return { url: capture.url, title: capture.title, structure: structuredClone(capture.structure) };
}

/** A captured page with the elements a test needs, every property written by name. */
function withElements(page: FakePage, elements: JsonObject[]): FakePage {
  const next: FakePage = { url: page.url, elements };
  if (page.title !== undefined) next.title = page.title;
  if (page.structure !== undefined) next.structure = page.structure;
  return next;
}

function proposalOf(structure: WebAutomationStructureDetection) {
  assert.equal(structure.ok, true);
  if (!structure.ok) throw new Error("not a detection");
  return structure;
}

let callCount = 0;
/**
 * One detection, without the states it saw. Those are a digest and a route
 * state of each fixture page, held to their own contracts in
 * `../../state-digest/tests/call-state-digests.test.ts` and
 * `../../tests/call-route-states.test.ts`; restating them for every fixture
 * here would test nothing about detection.
 */
async function detect(runtime: WebAutomationLlmEvidenceRuntime, value: JsonObject = {}, options: { scope?: typeof SCOPE } = {}) {
  callCount += 1;
  const scope = options.scope ?? SCOPE;
  const callId = `call.detect.${callCount}`;
  const result = await runtime.executeTool({ projectId: scope.projectId, flowId: scope.flowId, callId, toolId: WEB_LLM_DETECT_STRUCTURE_TOOL_ID, value });
  delete result.stateDigests;
  delete result.routeState;
  return result;
}

/**
 * The refusal as the model receives it, with the reason that says what to do
 * next -- and as the run's own record keeps it, which is the same reason said
 * once more beside the code.
 *
 * The second half is what makes a failed run readable afterwards. Core traces
 * `resultCode`, and every refusal of a kind reads the same there:
 * `run-mug776kx-0214b287` published 14 identical
 * `web.action.rejected.invalid_input` rows for what were several different
 * mistakes. `resultReason` is the word that tells them apart, so a refusal that
 * carries a reason for the model and not for the record is a defect, and these
 * expectations name both rather than either.
 */
/**
 * A stale handle's refusal (t477): the reason and handle, a `next` that says to
 * use a handle the current view prints -- or the handle in `instead` when one is
 * named -- and the page as this call captured it, at `location`. The whole-page
 * capture it once also named is no tool the model has (t1103).
 */
function assertStale(result: Awaited<ReturnType<typeof detect>>, reason: string, target: string, location: string, instead: string | undefined) {
  assert.equal(result.resultCode, "web.action.rejected.target_unobserved");
  assert.equal(result.resultReason, reason);
  const evidence = result.evidence as JsonObject;
  const detail = evidence.detail as JsonObject;
  assert.equal(detail.reason, reason);
  assert.equal(detail.target, target);
  assert.deepEqual(detail.instead, instead === undefined ? undefined : [instead]);
  assert.match(String(detail.next), instead === undefined ? /Use a handle printed in the current view of the page you are on/u : /handle in instead/u);
  assert.doesNotMatch(String(detail.next), /core\.full_page/u);
  assert.equal((evidence.page as JsonObject).location, location);
}

function rejection(code: string, detail?: JsonObject) {
  const evidence: JsonObject = detail === undefined
    ? { schemaVersion: "web-llm-tool-result.v1", ok: false, code }
    : { schemaVersion: "web-llm-tool-result.v1", ok: false, code, detail };
  const resultCode = `web.action.rejected.${code}`;
  const reason = detail?.reason;
  // A repeated refusal also says how many times in a row, as a count Core's
  // stall guard reads (`../repeated-refusal.ts`), beside the reason.
  const repeated = detail?.repeatedAnswer;
  const counted = typeof repeated === "number" ? { repeatedAnswer: repeated } : {};
  return typeof reason === "string"
    ? { kind: "llm_evidence_tool_execution", evidence, effectApplied: false, resultCode, resultReason: reason, ...counted }
    : { kind: "llm_evidence_tool_execution", evidence, effectApplied: false, resultCode };
}

/** Every key at every depth of a JSON value. */
function keysOf(value: unknown, into = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const entry of value) keysOf(entry, into);
  else if (value && typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      into.add(key);
      keysOf(entry, into);
    }
  }
  return into;
}

/** Every selector the page's detection holds: what must never reach the model. */
function selectorsOf(structure: WebAutomationStructureDetection): string[] {
  const detection = proposalOf(structure);
  const pagination = detection.proposal.pagination;
  const paginationSelectors = pagination === undefined ? [] : "next" in pagination ? [pagination.next] : "control" in pagination ? [pagination.control] : "pages" in pagination ? [pagination.pages] : [];
  return [
    detection.proposal.container,
    detection.proposal.item,
    ...detection.proposal.fields.flatMap((field) => field.spec.selector === undefined ? [] : [field.spec.selector]),
    ...paginationSelectors
  ];
}

/** Every string at every depth of a JSON value. */
function stringsOf(value: unknown, into: string[] = []): string[] {
  if (typeof value === "string") into.push(value);
  else if (Array.isArray(value)) for (const entry of value) stringsOf(entry, into);
  else if (value && typeof value === "object") for (const entry of Object.values(value)) stringsOf(entry, into);
  return into;
}

function assertNothingAddressable(packet: unknown, structure: WebAutomationStructureDetection): void {
  const unexpected = [...keysOf(packet)].filter((key) => !PACKET_KEYS.has(key));
  assert.deepEqual(unexpected, [], "the packet carries only allowlisted keys");
  const wire = JSON.stringify(packet);
  for (const selector of selectorsOf(structure)) assert.equal(wire.includes(selector), false, `the packet does not quote ${selector}`);
  for (const text of stringsOf(packet)) assert.equal(/data-testid|[[\]#>=]/u.test(text), false, `the packet holds nothing selector-shaped: ${text}`);
}

function readableSpec(spec: WebAutomationExtractFieldSpec): WebAutomationExtractFieldSpec {
  const copy: WebAutomationExtractFieldSpec = { kind: spec.kind };
  if (spec.selector !== undefined) copy.selector = spec.selector;
  if (spec.attribute !== undefined) copy.attribute = spec.attribute;
  if (spec.header !== undefined) copy.header = spec.header;
  if (spec.required !== undefined) copy.required = spec.required;
  return copy;
}

test("every real detection becomes a selector-free packet and a handle that resolves to the request the page proposed", async () => {
  // The captures are what the page sent, and the wire copy keeps them exactly.
  for (const [name, capture] of Object.entries(CAPTURED_DETECTIONS)) {
    assert.deepEqual(webAutomationStructureDetectionValue(capture.structure), capture.structure, `${name} survives the wire copy unchanged`);
  }
  for (const name of Object.keys(CAPTURED_DETECTIONS) as CapturedDetectionName[]) {
    const page = captured(name);
    const detection = proposalOf(page.structure as WebAutomationStructureDetection);
    const { gateway, commands } = fakeGateway(() => page);
    const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
    const result = await detect(runtime);

    assert.equal(result.resultCode, WEB_LLM_STRUCTURE_RESULT_CODE, name);
    assert.equal(result.effectApplied, false, name);
    assert.deepEqual(commands, [{ actionType: "web.dom.capture_snapshot", parameters: { checkWaitMs: 15_000, detectStructure: {} } }], name);
    const packet = result.evidence as WebLlmRepeatingStructure;
    assertNothingAddressable(packet, page.structure as WebAutomationStructureDetection);
    assert.equal(packet.schemaVersion, "web-llm-structure.v1");
    assert.equal(packet.trust, "untrusted-page-evidence");
    assert.equal(packet.location, page.url, name);
    assert.match(packet.extraction, /^extraction\.[1-9][0-9]*$/u);
    assert.equal(packet.itemCount, detection.proposal.itemCount, name);
    assert.equal(packet.pagination, EXPECTED_PAGINATION[name], name);
    assert.equal(packet.confidence, detection.proposal.confidence, name);
    // A column's type is said beside it (t800, `../column-type.ts`): an address read is a `url` whatever was captured.
    const untyped = packet.fields.map((shown) => Object.fromEntries(Object.entries(shown).filter(([key]) => key !== "type" && key !== "parsed")));
    assert.deepEqual(untyped, detection.proposal.fields.map((field) => ({ key: field.key, label: field.label, kind: field.spec.kind, coverage: field.coverage })), name);
    for (const [index, field] of detection.proposal.fields.entries()) {
      if (field.spec.kind === "link" || field.spec.attribute === "href" || field.spec.attribute === "src") assert.equal(packet.fields[index]?.type, "url", `${name} ${field.key}`);
    }
    assert.equal(packet.target, undefined);
    assert.equal("fieldsTruncated" in packet, false, "nothing is cut, so nothing says it was");

    const resolved = runtime.resolveExtractionHandle({ ...SCOPE, handle: packet.extraction });
    assert.equal(resolved.ok, true, name);
    if (!resolved.ok) continue;
    const expectedPaginate = detection.proposal.pagination ?? (detection.infiniteScroll ? { mode: "scroll", maxScrolls: WEB_AUTOMATION_EXTRACT_MAX_PAGES } : undefined);
    const item = detection.proposal.item;
    const fields = Object.fromEntries(detection.proposal.fields.map((field) => [field.key, readableSpec(field.spec)]));
    const expected = expectedPaginate === undefined ? { item, fields } : { item, fields, paginate: expectedPaginate };
    const { recordSchema, ...bound } = resolved.binding;
    assert.deepEqual(bound, { handle: packet.extraction, location: page.url, extractList: expected, itemCount: detection.proposal.itemCount, listKey: webLlmExtractionListKey({ extractList: expected }) }, name);
    assert.equal(parseAutomationStudioRecordSchema(recordSchema).ok, true, name);
    assert.deepEqual(recordSchema?.fields.map((field) => field.id), detection.proposal.fields.map((field) => field.key), name);
    assert.ok(recordSchema?.fields.every((field) => field.valueType === "string"), name);
    for (const [index, shown] of packet.fields.entries()) {
      assert.equal(recordSchema?.fields[index]?.semanticType, shown.type, `${name} ${shown.key}`);
    }
    // Executable as it stands: the reader the parameter lift refuses a Flow by takes it unchanged.
    assert.deepEqual(webAutomationExtractListRequestValue(resolved.binding.extractList), resolved.binding.extractList, name);
  }
});

test("a target handle an inspect issued is bound through its selector, even one every card shares", async () => {
  const link = (frame?: number): JsonObject => frame === undefined
    ? { tagName: "a", selector: '[data-testid="product-link"]', accessibleName: "A product", attributes: { href: "/scenarios/product-catalog/products/a", "data-testid": "product-link" } }
    : { tagName: "a", selector: `frame[${frame}] >> [data-testid="product-link"]`, accessibleName: "A product", attributes: { href: "/p", "data-testid": "product-link", "data-fluxiq-frame-id": String(frame) } };
  const next: JsonObject = { tagName: "button", selector: '[data-testid="pagination-next"]', visibleText: "Next" };
  let page: FakePage = withElements(captured("product-catalog-largest"), [next, link(), link()]);
  const { gateway, commands } = fakeGateway(() => page);
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  const inspected = await runtime.executeTool({ ...SCOPE, callId: "call.inspect", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
  const handles = shownPageLines(inspected.evidence);
  assert.deepEqual(handles.map((line) => [line.target, line.kind]), [["t1", "button"], ["t2", "link"], ["t3", "link"]]);

  commands.length = 0;
  const around = await detect(runtime, { target: "t2" });
  assert.equal(around.resultCode, WEB_LLM_STRUCTURE_RESULT_CODE);
  assert.equal((around.evidence as WebLlmRepeatingStructure).target, "t2");
  assert.deepEqual(commands, [
    { actionType: "web.dom.capture_snapshot", parameters: { checkWaitMs: 15_000 } },
    { actionType: "web.dom.capture_snapshot", parameters: { checkWaitMs: 15_000, detectStructure: { selector: '[data-testid="product-link"]' } } }
  ]);
  assertNothingAddressable(around.evidence, page.structure as WebAutomationStructureDetection);

  // Written the old way, `target.2` is the same element as `t2`, and the packet
  // says it back the one way every packet does (t223).
  commands.length = 0;
  const legacy = await detect(runtime, { target: "target.2" });
  assert.equal(legacy.resultCode, WEB_LLM_STRUCTURE_RESULT_CODE);
  assert.equal((legacy.evidence as WebLlmRepeatingStructure).target, "t2");
  assert.deepEqual(commands, [
    { actionType: "web.dom.capture_snapshot", parameters: { checkWaitMs: 15_000 } },
    { actionType: "web.dom.capture_snapshot", parameters: { checkWaitMs: 15_000, detectStructure: { selector: '[data-testid="product-link"]' } } }
  ]);
  assert.deepEqual(await detect(runtime, { target: "target.8" }), rejection("target_unobserved", { reason: "handle_not_in_packet", target: "t8", next: notInPacketNext("t8") }));

  // A handle the model was never shown.
  assert.deepEqual(await detect(runtime, { target: "t9" }), rejection("target_unobserved", { reason: "handle_not_in_packet", target: "t9", next: notInPacketNext("t9") }));
  // The element has left the page. The refusal carries the page as it is now, and says to use its handles or the whole page (t477).
  page = { ...page, elements: [next] };
  assertStale(await detect(runtime, { target: "t2" }), "handle_no_longer_on_page", "t2", page.url, undefined);
  // The page itself has moved on. Two elements there have the old one's selector, so no handle is named for it.
  page = { ...page, url: "http://127.0.0.1:4173/scenarios/product-catalog/page/2", elements: [next, link(), link()] };
  assertStale(await detect(runtime, { target: "t2" }), "page_moved_since_packet", "t2", page.url, undefined);

  // An element in a child frame is detected in that frame, and the handle remembers it.
  // The handle is read out of the packet rather than assumed: a page keeps a
  // control's number across recaptures and never hands it to another, so a
  // control this page has not addressed before takes the next number it has
  // not spent, whatever position it is in (see ../../stable-handles.ts).
  page = withElements(captured("product-catalog-largest"), [link(7)]);
  const framedPacket = await runtime.executeTool({ ...SCOPE, callId: "call.inspect.frame", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
  const framedHandle = shownPageLines(framedPacket.evidence)[0]!.target;
  commands.length = 0;
  const framed = await detect(runtime, { target: framedHandle });
  assert.equal(framed.resultCode, WEB_LLM_STRUCTURE_RESULT_CODE);
  assert.deepEqual(commands[1], { actionType: "web.dom.capture_snapshot", parameters: { detectStructure: { selector: '[data-testid="product-link"]' }, browserFrameId: 7 } });
  const binding = runtime.resolveExtractionHandle({ ...SCOPE, handle: (framed.evidence as WebLlmRepeatingStructure).extraction });
  assert.equal(binding.ok && binding.binding.frameId, 7);
});

/**
 * t195 C2 (apply-quillmark): the confirmation is shown inside a frame served
 * from the Lab's other loopback port. A detection addressed to that frame
 * captures the frame's own document, whose address is the frame's, and was held
 * to the top page's origin -- "web DOM snapshot escaped the expected origin",
 * a fault, so the receipt could never be read. It is held to the origin of the
 * frame document the element was shown in, which is still a guard.
 */
// Lane C round 10 (`run-mv5uu9g1-9d80deea`, 0034-0044, t477): a trial moved the browser from the unfiltered results to a
// filtered page, and the model sent the handle of the first result's label from the page before four times, refused
// `page_moved_since_packet` with nothing more. The same place on the page now had its own handle, which was never named.
// Since page-diff D2 the same element keeps its handle across pages, and since t1036 a handle the page now still gives
// to an element binds to it there with no refusal; one the page gives to nothing is refused with the handle the same
// place has now.
const cardLabel = (name: string, href: string): JsonObject => ({ tagName: "a", selector: '[data-testid="card-label"]', accessibleName: name, attributes: { href, "data-testid": "card-label" } });
const pagerNext: JsonObject = { tagName: "button", selector: '[data-testid="pagination-next"]', visibleText: "Next" };
const MOVED = "http://127.0.0.1:4173/scenarios/product-catalog/?filter=rated";

/** A runtime shown a page with one card label, then moved to MOVED where `after` stands at the label's place; the label's handle. */
async function movedFrom(after: JsonObject) {
  let page: FakePage = withElements(captured("product-catalog-largest"), [pagerNext, cardLabel("Featured", "/p/a")]);
  const { gateway, commands } = fakeGateway(() => page);
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  const inspected = await runtime.executeTool({ ...SCOPE, callId: "call.inspect.before", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
  const old = shownPageLines(inspected.evidence).find((line) => line.kind === "link")!.target;
  page = withElements(captured("product-catalog-largest"), [pagerNext, after]);
  page.url = MOVED;
  commands.length = 0;
  return { runtime, commands, old };
}

test("a handle from a page the browser has left binds where the page now still gives it, with no refusal", async () => {
  const { runtime, commands, old } = await movedFrom(cardLabel("Featured", "/p/b"));
  const detected = await detect(runtime, { target: old });
  assert.equal(detected.resultCode, WEB_LLM_STRUCTURE_RESULT_CODE, JSON.stringify(detected.evidence).slice(0, 600));
  assert.equal((detected.evidence as WebLlmRepeatingStructure).target, old);
  // Bound through the page as it is now: the detection is aimed at the element's selector there.
  assert.deepEqual(commands.at(-1)?.parameters.detectStructure, { selector: '[data-testid="card-label"]' });
});

test("a handle the page now gives to no element is refused with the page now and the handle the same place has there", async () => {
  const { runtime, old } = await movedFrom({ tagName: "a", selector: '[data-testid="card-label"]', visibleText: "Clearance outlet", attributes: { href: "/outlet", "data-testid": "card-label", role: "tab" } });
  const refused = await detect(runtime, { target: old });
  const fresh = (((refused.evidence as JsonObject).detail as JsonObject).instead as string[] | undefined)?.[0];
  assert.ok(fresh !== undefined && fresh !== old, `another element stands at that place under its own handle, not ${old}`);
  assertStale(refused, "page_moved_since_packet", old, MOVED, fresh);
  // The handle named is the one the page carried with the refusal shows for that element.
  assert.equal(shownPageLines(refused.evidence).find((line) => line.target === fresh)?.kind, "link");

  // The refusal's page was shown like any other, so the handle it named binds: the detection runs.
  const detected = await detect(runtime, { target: fresh! });
  assert.equal(detected.resultCode, WEB_LLM_STRUCTURE_RESULT_CODE);
  assert.equal((detected.evidence as WebLlmRepeatingStructure).target, fresh);
});

test("a target in a cross-origin child frame is detected in that frame's document, held to the origin it was shown with", async () => {
  const top = "http://127.0.0.1:4173/scenarios/job-board/careers/quillmark/jobs/QM-4471";
  const frameUrl = "http://127.0.0.1:4999/scenarios/job-board/embed/confirmation?app=app-1";
  const receipt = (selector: string): JsonObject => ({ tagName: "a", selector, accessibleName: "Application TL-ABCD", visibleText: "Application TL-ABCD", attributes: { href: "/scenarios/job-board/embed/application/app-1" } });
  const shown = receipt('frame[7] >> [data-testid="product-link"]');
  shown.attributes = { href: "/scenarios/job-board/embed/application/app-1", "data-fluxiq-frame-id": "7", "data-fluxiq-frame-url": frameUrl };
  const structure = captured("product-catalog-largest").structure as JsonValue;
  /** Where frame 7's own capture says it is; the second half moves it to another origin. */
  let frameAnswersFrom = frameUrl;
  const commands: Array<{ actionType: string; parameters: JsonObject }> = [];
  const runtime = createWebAutomationLlmEvidenceRuntime({
    eligibleSessionIds: () => ["session.one"],
    structureDetectionSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      commands.push({ actionType: command.actionType, parameters: command.parameters });
      if (command.actionType !== "web.dom.capture_snapshot") return { status: "succeeded" };
      const snapshot: JsonObject = command.parameters.browserFrameId === 7
        ? { url: frameAnswersFrom, title: "Application received", interactiveElements: [receipt('[data-testid="product-link"]')] }
        : { url: top, title: "Careers", interactiveElements: [shown] };
      return { status: "succeeded", payload: command.parameters.detectStructure === undefined ? { snapshot } : { snapshot, structure } };
    }
  });
  const packet = await runtime.executeTool({ ...SCOPE, callId: "call.inspect.cross-origin", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
  const handle = shownPageLines(packet.evidence)[0]!.target;

  commands.length = 0;
  const detected = await detect(runtime, { target: handle });
  assert.equal(detected.resultCode, WEB_LLM_STRUCTURE_RESULT_CODE);
  assert.deepEqual(commands.map((command) => command.parameters.browserFrameId ?? null), [null, 7]);
  const binding = runtime.resolveExtractionHandle({ ...SCOPE, handle: (detected.evidence as WebLlmRepeatingStructure).extraction });
  assert.ok(binding.ok);
  assert.equal(binding.binding.frameId, 7);
  assert.equal(new URL(binding.binding.location).origin, "http://127.0.0.1:4999", "the list is where the frame's document is");
  assert.equal(new URL(binding.binding.location).pathname, "/scenarios/job-board/embed/confirmation");
  assert.equal(binding.binding.frameUrlPath, "/scenarios/job-board/embed/confirmation");

  // A frame capture from an origin other than the one the element was shown
  // with is still a capture that escaped where it was addressed: a fault.
  frameAnswersFrom = "http://127.0.0.1:5000/scenarios/job-board/embed/confirmation?app=app-1";
  await assert.rejects(detect(runtime, { target: handle }), /escaped the expected origin/u);
});

/** A control, with whatever the case under test needs the capture to say about it. */
function control(name: string, extra: JsonObject = {}): JsonObject {
  const element: JsonObject = { tagName: "button", selector: `#${name.toLowerCase().replaceAll(" ", "-")}`, accessibleName: name };
  for (const [key, value] of Object.entries(extra)) element[key] = value;
  return element;
}

/** A control the page put in a record -- a row, a card -- named by that record's own words. */
function inRecord(name: string, record: string): JsonObject {
  return control(name, { context: { record: { text: record } } });
}

/** A page whose detection refuses, with the elements and page facts the case needs. */
function refusing(refused: string, page: Omit<FakePage, "structure">): FakePage {
  const next: FakePage = { url: page.url, structure: { ok: false, refused } };
  if (page.title !== undefined) next.title = page.title;
  if (page.elements !== undefined) next.elements = page.elements;
  if (page.evidence !== undefined) next.evidence = page.evidence;
  if (page.elementTotal !== undefined) next.elementTotal = page.elementTotal;
  return next;
}

const LISTING = "https://example.test/list";

/**
 * The defect this pins is `run-mug25fdp-21ba8385`: 24 of 30 build decisions
 * were this tool answered `no_repeating_structure`, 85 bytes each and
 * identical, and the build ended having executed nothing. One word stood for
 * four situations with four different next moves, so a model that had just
 * been told "no" had nothing to change and asked again.
 */
test("each way a page can have no readable list is its own refusal, with the counts behind it", async () => {
  const cases: ReadonlyArray<readonly [string, FakePage, JsonObject]> = [
    // The page repeats -- its controls sit in two records -- and the detection
    // would read none of it. Naming one of those rows is the move.
    ["records", refusing("no_repeating_run", { url: LISTING, elements: [control("Search"), control("Filter"), inRecord("Open", "First listing"), inRecord("Open", "Second listing")] }),
      { reason: "repeating_groups_not_readable", instead: ["t3", "t4"], groupsSeen: 2, rowsSeen: 0, controlsSeen: 4 }],
    // The same answer from the other repetition signal: one control the page
    // says it drew twelve times.
    ["repeats", refusing("no_repeating_run", { url: LISTING, elements: [control("Search"), control("Filter"), control("Sort"), control("Open", { repeatCount: 12 })] }),
      { reason: "repeating_groups_not_readable", instead: ["t4"], groupsSeen: 0, rowsSeen: 12, controlsSeen: 4 }],
    // A working page with nothing on it that repeats: this is not where the list is.
    ["nothing repeats", refusing("no_repeating_run", { url: LISTING, elements: [control("Search"), control("Filter"), control("Sort"), control("Help")] }),
      { reason: "nothing_repeats_on_page", groupsSeen: 0, rowsSeen: 0, controlsSeen: 4 }],
    // The packet carries every rendered element, and a page of text is not a
    // page of controls: one control among a page of words is still a check.
    ["text is not controls", refusing("no_repeating_run", { url: LISTING, elements: [control("Verify you are human"), ...Array.from({ length: 12 }, (_, index) => ({ tagName: "p", selector: `#p${index}`, visibleText: `Paragraph ${index}` }))] }),
      { reason: "page_is_not_the_content", groupsSeen: 0, rowsSeen: 0, controlsSeen: 1 }],
    // Almost nothing on it at all: the shape of a robot check.
    ["bare", refusing("no_repeating_run", { url: LISTING, elements: [control("Verify you are human")] }),
      { reason: "page_is_not_the_content", groupsSeen: 0, rowsSeen: 0, controlsSeen: 1 }],
    // A modal stands over it, so nothing behind the modal was readable.
    ["modal", refusing("no_repeating_run", {
      url: LISTING,
      elements: [control("Search"), control("Filter"), control("Sort"), inRecord("Open", "First listing")],
      evidence: { dialogs: { open: [{ selector: "#consent", role: "dialog", modal: true, native: false, label: "Before you continue" }] } }
    }), { reason: "page_is_not_the_content", instead: ["t4"], groupsSeen: 1, rowsSeen: 0, controlsSeen: 4 }],
    // Something is painted over the controls, which is the same answer for the
    // same reason: what was captured is not the content.
    ["overlay", refusing("no_repeating_run", {
      url: LISTING,
      elements: [control("Search"), control("Filter"), control("Sort"), control("Help")],
      evidence: { overlays: { blockers: [{ selector: "#wall", role: "banner", label: "Checking your browser", blocks: 12, blocked: [] }] } }
    }), { reason: "page_is_not_the_content", groupsSeen: 0, rowsSeen: 0, controlsSeen: 4 }]
  ];
  for (const [name, page, detail] of cases) {
    const { gateway } = fakeGateway(() => page);
    const refusal = await detect(createWebAutomationLlmEvidenceRuntime(gateway));
    assert.deepEqual(refusal, rejection("no_repeating_structure", detail), name);
    // The counts are all a refusal may add: no word of the page rides with them.
    const wire = JSON.stringify(refusal);
    for (const word of ["listing", "Search", "Filter", "consent", "wall", "Checking", "Before you", "#"]) {
      assert.equal(wire.includes(word), false, `${name} refusal quotes ${word}`);
    }
  }
});

test("a page refusal about the target says which way the handle stopped naming one list, and a sensitive run stays a bare code", async () => {
  const card = (name: string): JsonObject => ({ tagName: "a", selector: '[data-testid="card-link"]', accessibleName: name, attributes: { href: "/listings/1", "data-testid": "card-link" } });
  let page: FakePage = refusing("no_repeating_run", { url: LISTING, elements: [control("Search"), control("Filter"), control("Sort"), card("A listing")] });
  const { gateway, commands } = fakeGateway(() => page);
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  const inspected = await runtime.executeTool({ ...SCOPE, callId: "call.inspect.refusals", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
  const target = shownPageLines(inspected.evidence).find((line) => line.kind === "link")!.target;

  // The page looked where the call pointed and found no repeating children
  // there, so it was asked again as a whole, and found none there either. The
  // refusal is then about the page, not the target, and says so.
  commands.length = 0;
  assert.deepEqual(await detect(runtime, { target }), rejection("no_repeating_structure", {
    reason: "nothing_repeats_on_page", target, groupsSeen: 0, rowsSeen: 0, controlsSeen: 4
  }), "no repeating run around the target, nor anywhere on the page");
  assert.deepEqual(commands.map((command) => command.parameters), [
    { checkWaitMs: 15_000 },
    { checkWaitMs: 15_000, detectStructure: { selector: '[data-testid="card-link"]' } },
    { checkWaitMs: 15_000, detectStructure: {} }
  ], "the page was searched as a whole before anything was refused");

  // The selector the handle stands for names nothing in the frame the capture
  // ran in, and the selector it names elements of several runs, are the two
  // reasons this domain already has for a handle that stopped naming one
  // control. Both were a bare `target_unobserved` until now.
  page = refusing("target_not_found", { url: LISTING, elements: page.elements! });
  const gone = await detect(runtime, { target });
  assert.deepEqual(gone, rejection("target_unobserved", { reason: "handle_no_longer_on_page", target, next: ((gone.evidence as JsonObject).detail as JsonObject).next! }));
  assert.match(String(((gone.evidence as JsonObject).detail as JsonObject).next), /Use a handle printed in the current view of the page you are on/u);
  page = refusing("ambiguous_target", { url: LISTING, elements: page.elements! });
  assert.deepEqual(await detect(runtime, { target }), rejection("target_unobserved", { reason: "handle_names_several_now", target }));

  // A run whose every field is a sensitive control: the code is the whole of
  // what the model can act on, and nothing is added to it.
  page = refusing("sensitive_region", { url: LISTING, elements: page.elements! });
  assert.deepEqual(await detect(runtime, { target }), rejection("sensitive_value"));
  // Asking a second time is answered the same, and now says that it is the same
  // answer. One thing is added to a bare code after all, and it is the one
  // thing the code cannot say: that the model has already been told this. A
  // detection refused identically four times in a row is what ended
  // `run-mulryg6h-ff241a12` (`../../repeated-refusal.ts`).
  assert.deepEqual(await detect(runtime), rejection("sensitive_value", { reason: "answered_the_same_again", repeatedAnswer: 2 }));
});

/**
 * The defect this pins is `run-mulum3x7-18ceeb75`: on the everything store's
 * cart the model aimed the detection at the heading, the subtotal, the rows and
 * the buttons in turn, was refused `nothing_repeats_around_target` a dozen
 * times, and the build ended with no Flow. A target is where the page starts
 * looking, not a condition of finding anything
 * (`docs/working/language-driven-flow-loop-plan/reports/cart-extraction.md`).
 */
test("a target with no list around it gets the page's list, which names no target, rather than a refusal", async () => {
  const heading: JsonObject = { tagName: "h1", selector: "main h1", accessibleName: "Shopping Cart" };
  const page: FakePage = withElements(captured("product-catalog-largest"), [heading]);
  page.aroundTarget = { ok: false, refused: "no_repeating_run" };
  const { gateway, commands } = fakeGateway(() => page);
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  const inspected = await runtime.executeTool({ ...SCOPE, callId: "call.inspect.outward", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
  const target = shownPageLines(inspected.evidence)[0]!.target;

  commands.length = 0;
  const found = await detect(runtime, { target });
  assert.equal(found.resultCode, WEB_LLM_STRUCTURE_RESULT_CODE);
  const packet = found.evidence as WebLlmRepeatingStructure;
  assert.equal(packet.target, undefined, "the list was found on the page, not around the target, and the packet does not claim otherwise");
  assert.equal(packet.itemCount, proposalOf(page.structure as WebAutomationStructureDetection).proposal.itemCount);
  assert.deepEqual(commands.map((command) => command.parameters), [
    { checkWaitMs: 15_000 },
    { checkWaitMs: 15_000, detectStructure: { selector: "main h1" } },
    { checkWaitMs: 15_000, detectStructure: {} }
  ]);
  assertNothingAddressable(packet, page.structure as WebAutomationStructureDetection);
  const binding = runtime.resolveExtractionHandle({ ...SCOPE, handle: packet.extraction });
  assert.equal(binding.ok && binding.binding.extractList.item, proposalOf(page.structure as WebAutomationStructureDetection).proposal.item);
});

test("a malformed call reaches no page and is told which way it was malformed", async () => {
  const { gateway, commands } = fakeGateway(() => captured("data-table-largest"));
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  // Each malformed call is told which way it was malformed, and a call whose
  // keys are wrong is told the keys the tool takes.
  const malformed: ReadonlyArray<readonly [JsonObject, JsonObject]> = [
    [{ extra: 1 }, { reason: "unexpected_input_keys", instead: ["target"] }],
    [{ target: "nope" }, { reason: "malformed_handle", target: "nope" }],
    [{ target: "target.0" }, { reason: "malformed_handle", target: "target.0" }],
    [{ target: 3 }, { reason: "malformed_handle" }],
    [{ target: "t1", extra: true }, { reason: "unexpected_input_keys", instead: ["target"] }]
  ];
  for (const [value, detail] of malformed) {
    assert.deepEqual(await detect(runtime, value), rejection("invalid_input", detail), JSON.stringify(value));
  }
  assert.deepEqual(commands, [], "a malformed call reaches no page");
});

test("sensitive fields are dropped from both halves, and a producer's stray text never reaches the model", async () => {
  const page = captured("data-table-largest");
  const structure = page.structure as { ok: true; proposal: { fields: Array<Record<string, unknown>> } & Record<string, unknown> } & Record<string, unknown>;
  const hostile = "Hostile sample value 4111 1111 1111 1111";
  structure.note = hostile;
  structure.proposal.sample = hostile;
  structure.proposal.fields[0]!.sample = hostile;
  structure.proposal.fields[1]!.label = `Category ${"x".repeat(300)}`;
  structure.proposal.fields.push({ key: "secret", label: "secret", spec: { kind: "value", selector: 'input[type="password"]', handling: "exclude", required: true }, coverage: 1 });
  const { gateway } = fakeGateway(() => page);
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  const result = await detect(runtime);
  const packet = result.evidence as WebLlmRepeatingStructure;

  assert.deepEqual(packet.fields.map((field) => field.key), ["product", "category", "price", "stock"]);
  assert.equal(JSON.stringify(result).includes("Hostile"), false);
  assert.equal(JSON.stringify(result).includes("secret"), false);
  // A label arrives whole: nothing on the packet is cut (t200).
  assert.equal(packet.fields[1]!.label, `Category ${"x".repeat(300)}`);
  const resolved = runtime.resolveExtractionHandle({ ...SCOPE, handle: packet.extraction });
  assert.equal(resolved.ok, true);
  if (resolved.ok) assert.deepEqual(Object.keys(resolved.binding.extractList.fields), ["product", "category", "price", "stock"]);

  // A run whose every field is sensitive is not a detection on the wire; the page refuses it as `sensitive_region` instead.
  const allSensitive = captured("data-table-largest");
  for (const field of (allSensitive.structure as { proposal: { fields: Array<{ spec: Record<string, unknown> }> } }).proposal.fields) field.spec.handling = "exclude";
  assert.equal(webAutomationStructureDetectionValue(allSensitive.structure), undefined);
  const faulty = createWebAutomationLlmEvidenceRuntime(fakeGateway(() => allSensitive).gateway);
  await assert.rejects(detect(faulty), /without a structure detection/u);
});

test("every readable field is listed, and the handle names exactly the fields listed", async () => {
  const page = captured("product-catalog-largest");
  const { gateway } = fakeGateway(() => page);
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  const result = await detect(runtime, {});
  const packet = result.evidence as WebLlmRepeatingStructure;
  const readable = (page.structure as { proposal: { fields: Array<{ key: string; spec: { handling?: string } }> } }).proposal.fields.filter((field) => field.spec.handling !== "exclude");
  assert.deepEqual(packet.fields.map((field) => field.key), readable.map((field) => field.key));
  const resolved = runtime.resolveExtractionHandle({ ...SCOPE, handle: packet.extraction });
  assert.equal(resolved.ok, true);
  if (resolved.ok) assert.deepEqual(Object.keys(resolved.binding.extractList.fields), packet.fields.map((field) => field.key));
});

test("unknown, foreign and stale handles are refused, and a resolved binding cannot be changed from outside", async () => {
  const { gateway } = fakeGateway(() => captured("infinite-feed-largest"));
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  const issued: string[] = [];
  for (let index = 0; index <= RETAINED_EXTRACTION_HANDLES; index += 1) {
    issued.push(((await detect(runtime)).evidence as WebLlmRepeatingStructure).extraction);
  }
  assert.equal(new Set(issued).size, issued.length, "every detection issues its own handle");
  const [oldest, ...kept] = issued;
  const newest = kept.at(-1)!;

  for (const handle of ["", "t1", "extraction.0", "extraction.01", "extraction.999", " extraction.1", 42, null]) {
    assert.deepEqual(runtime.resolveExtractionHandle({ ...SCOPE, handle: handle as string }), { ok: false, code: "unknown_handle" }, String(handle));
  }
  assert.deepEqual(runtime.resolveExtractionHandle({ ...SCOPE, handle: oldest! }), { ok: false, code: "stale_handle" });
  assert.equal(runtime.resolveExtractionHandle({ ...SCOPE, handle: newest }).ok, true);
  // Another Flow, or another project, is told nothing about this one's handles -- not even that one went stale.
  for (const scope of [{ ...SCOPE, flowId: "flow.two" }, { ...SCOPE, projectId: "project.two" }]) {
    assert.deepEqual(runtime.resolveExtractionHandle({ ...scope, handle: newest }), { ok: false, code: "unknown_handle" });
    assert.deepEqual(runtime.resolveExtractionHandle({ ...scope, handle: oldest! }), { ok: false, code: "unknown_handle" });
  }
  // A handle issued to another Flow is that Flow's alone.
  const foreign = ((await detect(runtime, {}, { scope: { ...SCOPE, flowId: "flow.two" } })).evidence as WebLlmRepeatingStructure).extraction;
  assert.deepEqual(runtime.resolveExtractionHandle({ ...SCOPE, handle: foreign }), { ok: false, code: "unknown_handle" });
  assert.equal(runtime.resolveExtractionHandle({ ...SCOPE, flowId: "flow.two", handle: foreign }).ok, true);

  const first = runtime.resolveExtractionHandle({ ...SCOPE, handle: newest });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  first.binding.extractList.item = "body";
  first.binding.extractList.paginate = undefined;
  const second = runtime.resolveExtractionHandle({ ...SCOPE, handle: newest });
  assert.equal(second.ok && second.binding.extractList.item, '[data-testid="feed-item"]');
  assert.deepEqual(second.ok && second.binding.extractList.paginate, { mode: "scroll", maxScrolls: WEB_AUTOMATION_EXTRACT_MAX_PAGES });
});

test("a client that cannot detect is a fault rather than a refusal", async () => {
  const undeclared = createWebAutomationLlmEvidenceRuntime(fakeGateway(() => captured("data-table-largest"), false).gateway);
  await assert.rejects(detect(undeclared), /does not declare repeating-structure detection/u);

  const silent = createWebAutomationLlmEvidenceRuntime(fakeGateway(() => ({ url: "https://example.test/list" })).gateway);
  await assert.rejects(detect(silent), /without a structure detection/u);
});

test("a page the client could not capture is a refusal the model can work around", async () => {
  const failing = createWebAutomationLlmEvidenceRuntime({
    eligibleSessionIds: () => ["session.one"],
    structureDetectionSessionIds: () => ["session.one"],
    executeAction: async () => ({ status: "failed" }),
  });
  // No page was read, so the answer says the view is unavailable rather than
  // leaving an earlier view standing as the current one (t1103, `page-view/retained/memory.ts`).
  const refused = rejection("page_unreadable");
  assert.deepEqual(await detect(failing), { ...refused, evidence: { ...refused.evidence, pageView: null, judgeState: null, viewStatus: "unavailable" } });
});

test("the production binding offers detection only to a client that declares it", async () => {
  let bound: WebAutomationLlmEvidenceRuntime | undefined;
  const actions = { id: "web.actions", actionTypes: ["web.dom.capture_snapshot"] };
  let capabilities: Array<Record<string, unknown>> = [actions];
  const fluxiq = {
    programs: {
      automationStudio: { bindLlmEvidenceRuntime: (runtime: WebAutomationLlmEvidenceRuntime) => { bound = runtime; } },
      clientGateway: { snapshot: () => ({ sessions: [{ sessionId: "web", status: "ready", clientType: "extension", capabilities }] }) },
      automationStudioClientGateway: {
        executeAction: async () => {
          const page = captured("data-table-largest");
          return { status: "succeeded", payload: { snapshot: { url: page.url, title: page.title, interactiveElements: [] }, structure: page.structure } };
        },
      },
    },
  };
  bindWebAutomationLlmEvidenceRuntime(fluxiq as never);
  await assert.rejects(detect(bound!), /does not declare repeating-structure detection/u);
  capabilities = [actions, { id: WEB_AUTOMATION_STRUCTURE_DETECTION_CAPABILITY_ID, kind: "snapshot" }];
  assert.equal((await detect(bound!)).resultCode, WEB_LLM_STRUCTURE_RESULT_CODE);
});

// The read reads one page (S4): a list that continues is told to the model as
// Next page on the same handle and a repeat, never as a `paginate` mode word
// and bound. Live run `run-mustvzvg-99695308` mistook `paginate: true` for
// every page while its retained bound was 1; the bound is gone from the packet.
test("a detected pager is told as Next page on the same handle, without exposing its control, while the binding keeps it", async () => {
  const page = captured("product-catalog-largest");
  const structure = proposalOf(page.structure as WebAutomationStructureDetection);
  structure.proposal.pagination = { next: "[data-testid=private-next]", maxPages: 1 };
  const { gateway } = fakeGateway(() => page);
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  const result = await detect(runtime);
  const packet = result.evidence as WebLlmRepeatingStructure & { paginationBound?: unknown; nextPageNote?: string };
  assert.equal("paginationBound" in packet, false, "no page bound: the read reads one page");
  assert.equal(packet.pagination, "next_link");
  assert.match(packet.nextPageNote ?? "", /Next page/u);
  assert.equal(packet.nextPageNote?.includes(`nextPage: {list: "${packet.extraction}"}`), true, "the note names this handle");
  assert.match(packet.nextPageNote ?? "", /repeat/u);
  assert.equal(/paginate|maxPages|maxScrolls/u.test(packet.nextPageNote ?? ""), false, "no word of the read's retired paging");
  assertNothingAddressable(packet, structure);
  const kept = runtime.resolveExtractionHandle({ ...SCOPE, handle: packet.extraction });
  assert.equal(kept.ok, true);
  if (kept.ok) assert.deepEqual(kept.binding.extractList.paginate, structure.proposal.pagination);

  structure.proposal.pagination = { mode: "scroll", maxScrolls: 4 };
  const scrolled = (await detect(runtime)).evidence as WebLlmRepeatingStructure & { paginationBound?: unknown; nextPageNote?: string };
  assert.equal("paginationBound" in scrolled, false);
  assert.equal(scrolled.nextPageNote?.includes(`nextPage: {list: "${scrolled.extraction}"}`), true);
  structure.proposal.pagination = undefined;
  const unpaged = (await detect(runtime)).evidence as object;
  assert.equal("paginationBound" in unpaged, false);
  assert.equal("nextPageNote" in unpaged, false, "a list that does not continue says nothing about pages");
});

test("an inferred scroll feed is told as Next page too, and its binding keeps the scroll", async () => {
  const page = captured("infinite-feed-largest");
  const structure = proposalOf(page.structure as WebAutomationStructureDetection);
  structure.proposal.pagination = undefined;
  structure.infiniteScroll = true;
  const { gateway } = fakeGateway(() => page);
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  const packet = (await detect(runtime)).evidence as WebLlmRepeatingStructure & { paginationBound?: unknown; nextPageNote?: string };
  assert.equal(packet.pagination, "infinite_scroll");
  assert.equal("paginationBound" in packet, false);
  assert.equal(packet.nextPageNote?.includes(`nextPage: {list: "${packet.extraction}"}`), true);
  assertNothingAddressable(packet, structure);
  const kept = runtime.resolveExtractionHandle({ ...SCOPE, handle: packet.extraction });
  assert.deepEqual(kept.ok && kept.binding.extractList.paginate, { mode: "scroll", maxScrolls: WEB_AUTOMATION_EXTRACT_MAX_PAGES });
});

/**
 * What a handle no view of this page printed is told (`../rejection-next/next-sentence.ts`, t1034): the current view,
 * since the whole-page capture is no tool the model has (t1103).
 */
function notInPacketNext(handle: string): string {
  return `Nothing was done: ${handle} is not a handle of this page's views. A handle names an element of the page view that printed it, and one printed on another page names nothing here. Use a handle printed in the current view. To read a list that another page shows, go to that page first and name the list there by a handle its own view prints.`;
}
