// The rows a list read's conditions turned down, shown to the exploring model
// and to nothing else (`../rejected-rows.ts`).
//
// The case is `run-munq5s8x-6d620cdf`'s: an accessory rule written as `name not
// contains ["ear tips", "charging case"]` rejected true earbuds named "...
// Wireless Charging Case ...", and the model saw only the count. The page is a
// stub here that would answer with samples were the command to ask for them, as
// the list verb did before t1106. Since t1122 no command asks: a live read is a
// complete capture, and only a recorded pre-t1106 answer still carries samples.

import assert from "node:assert/strict";
import test from "node:test";
import { automationStudioRecordConditionHolds } from "fluxiq/components/automation";
import type { JsonObject, JsonValue } from "fluxiq/core";
import { webAutomationExtractListDispatch } from "../../../../output-nodes/extract-list";
import { webAutomationExtractionSummaryValue, type WebAutomationExtractItemCondition } from "../../../../actions/extraction";
import {
  WEB_LLM_RUN_NODE_TOOL_ID,
  type WebLlmEvidenceGateway
} from "../..";
import { WEB_LLM_EVIDENCE_RESULT_KEYS_CORE_READS } from "../../capture";
import { CAPTURED_DETECTIONS } from "../../structure/tests/captured-detections";
import { createCapturedRuntimeFixture } from "./capture-fixture";
import { WEB_NODE_REJECTED_ROWS_NOTE, webNodeReadWithRejectedRows } from "../rejected-rows";
import { WEB_LLM_WITHHELD_TEXT } from "../../withheld";

const CATALOG_CAPTURE = CAPTURED_DETECTIONS["product-catalog-largest"];
const PROJECT = { projectId: "project.one", flowId: "flow.one" };
const PERMITTED = async () => ({ permitted: true as const });
const TRUE_EARBUDS = "Pro Earbuds Wireless Charging Case";

/** The three rows the name condition rejected, one of them a true answer. */
const SAMPLED = [{ name: TRUE_EARBUDS, price: "$39" }, { name: "Foam ear tips", price: "$9" }, { name: "Charging case for earbuds", price: "$12" }];

/** The read's account, with the samples the page adds only when asked. */
function extraction(asked: boolean): JsonObject {
  const account: JsonObject = {
    recordCount: 1,
    pagesRead: 1,
    truncated: false,
    missingFields: [],
    fieldNames: ["name", "price"],
    conditions: { applied: 4, kept: 1, rejected: [0, 3], unfiltered: false }
  };
  if (asked) account.rejectedSamples = [[], SAMPLED];
  return account;
}

function stub(): { gateway: WebLlmEvidenceGateway; commands: Array<{ actionType: string; parameters: JsonObject }> } {
  const commands: Array<{ actionType: string; parameters: JsonObject }> = [];
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"],
    structureDetectionSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      commands.push({ actionType: command.actionType, parameters: command.parameters });
      if (command.actionType === "web.dom.extract_list") {
        const asked = command.parameters.rejectedSamples === true;
        return { status: "succeeded", payload: { extracted: [{ name: "Basic Earbuds", price: "$19" }], extraction: extraction(asked) } };
      }
      if (command.actionType !== "web.dom.capture_snapshot") return { status: "succeeded" };
      const snapshot: JsonObject = { url: CATALOG_CAPTURE.url, title: CATALOG_CAPTURE.title, interactiveElements: [] };
      return { status: "succeeded", payload: { snapshot, structure: structuredClone(CATALOG_CAPTURE.structure) as JsonValue } };
    }
  };
  return { gateway, commands };
}

const WHERE = [{ field: "price", lessThan: 50 }, { field: "name", contains: ["ear tips", "charging case"], not: true }];

async function explore() {
  const stubbed = stub();
  const runtime = createCapturedRuntimeFixture(stubbed.gateway);
  // The read detects its own list (the detection tool is retired, t1103): naming none, it reads the page's largest.
  const ran = await runtime.executeTool({
    ...PROJECT, callId: "call.run", toolId: WEB_LLM_RUN_NODE_TOOL_ID,
    value: { node: "web.output.dom-extract_list", parameters: { extractList: { fields: { name: "product-name", price: "product-price" }, where: WHERE } }, consequences: [] }
  });
  return { ran, runtime, stubbed };
}

test("an exploring list read tells the model how many rows each condition rejected, and shows it no row: the rows are private to the capture", async () => {
  const { ran, stubbed } = await explore();
  assert.equal(ran.resultCode, "web.inspect.succeeded", JSON.stringify(ran.evidence).slice(0, 400));
  // The one command that went out asked for no samples: nothing answers that request since t1106 (t1122).
  const dispatched = stubbed.commands.find((command) => command.actionType === "web.dom.extract_list");
  assert.ok(dispatched, "the read was dispatched");
  assert.equal(Object.hasOwn(dispatched.parameters, "rejectedSamples"), false);
  // An exploration read asks for every row, never the kept rows alone a replay asks for (`./replay.test.ts`).
  assert.equal(Object.hasOwn((dispatched?.parameters.extractList as JsonObject | undefined) ?? {}, "answer"), false);
  const read = (ran.evidence as JsonObject).read as JsonObject;
  // A captured read is shown counts and no values (`docs/architecture/dataset-captures.md`, "Model presentation"): the kept
  // rows and the rejected samples are removed before the model's view is projected, so it is told how many each
  // condition rejected (`where` 1 rejected 3) and never which rows.
  assert.equal(read.extracted, undefined);
  assert.equal(read.rejectedRows, undefined);
  assert.deepEqual((read.readCounts as JsonObject).conditions, { applied: 4, kept: 1, rejected: [0, 3], unfiltered: false });
  assert.equal(JSON.stringify(ran.evidence).includes(TRUE_EARBUDS), false);
  // Inside the evidence, never a new member of the execution result.
  for (const key of Object.keys(ran)) assert.equal(WEB_LLM_EVIDENCE_RESULT_KEYS_CORE_READS.includes(key), true, key);
});

test("the samples are never in what the Flow keeps, and a playback of it never asks for every rejected row", async () => {
  const { ran, runtime, stubbed } = await explore();
  // The exploring read's command asked for no samples (t1122), and neither the model's view of it...
  assert.equal(Object.hasOwn(stubbed.commands.find((command) => command.actionType === "web.dom.extract_list")?.parameters ?? {}, "rejectedSamples"), false);
  assert.equal(JSON.stringify(ran.evidence).includes(TRUE_EARBUDS), false);
  // ...nor anything else holds them. Not the draft statement: not its
  // parameters, not its replay record.
  assert.equal(JSON.stringify(ran.draft).includes(TRUE_EARBUDS), false);
  const kept = ran.draft?.ranWith?.parameters as JsonObject;
  assert.equal(Object.hasOwn(kept, "rejectedSamples"), false);
  assert.equal(Object.hasOwn(kept.extractList as JsonObject, "answer"), false, "the Flow's own dispatch adds the answer, so the kept call does not");
  // A sample list is three long; the read's own account says it returned one
  // row, and that is what the replay compares (t194-w35: until then this was
  // the payload's longest list, two -- the column names).
  assert.equal(ran.draft?.replay?.produced?.records, 1, "the replay counts the read's own rows, not the samples");
  // The playback's own dispatch of those parameters never asks for every rejected
  // row: at most for the rows each condition removed by itself, which the judge
  // is shown (`output-nodes/extract-list/dispatch.ts`, t194 w49).
  const playback = webAutomationExtractListDispatch(kept);
  assert.ok(playback.ok, "the kept parameters dispatch");
  assert.notEqual((playback.payload.parameters as JsonObject).rejectedSamples, true);
  // And Core's replay of the draft runs the same parameters, asking for none.
  const before = stubbed.commands.length;
  await runtime.executeTool({ ...PROJECT, callId: "dryrun.1.1", toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: PERMITTED, value: { replay: "step", node: "web.output.dom-extract_list", parameters: kept, consequences: [] } });
  const replayed = stubbed.commands.slice(before).find((command) => command.actionType === "web.dom.extract_list");
  assert.ok(replayed, "the replay dispatched the read");
  assert.notEqual(replayed.parameters.rejectedSamples, true);
});

test("the samples and the kept rows come back whole, with no byte budget, and the recorded payload holds no samples", () => {
  const row = (index: number) => ({ name: `${"x".repeat(70)} ${index}`, price: "$1" });
  const payload: JsonObject = {
    extracted: Array.from({ length: 40 }, (_unused, index) => row(index)),
    extraction: {
      recordCount: 40, pagesRead: 5, truncated: false, missingFields: [], fieldNames: ["name", "price"],
      conditions: { applied: 100, kept: 40, rejected: [20, 20, 20, 20], unfiltered: false },
      rejectedSamples: Array.from({ length: 4 }, (_unused, condition) => [row(condition), row(condition + 10), row(condition + 20)])
    }
  };
  const { read, recorded } = webNodeReadWithRejectedRows(payload);
  assert.equal(JSON.stringify(recorded).includes("rejectedSamples"), false);
  const whole = read as { extracted: unknown[]; rejectedRows: { conditions: Array<{ rows: unknown[] }> } };
  // Every kept row and every sampled row: nothing is dropped to fit (t200).
  assert.equal(whole.extracted.length, 40);
  assert.deepEqual(whole.rejectedRows.conditions.map((entry) => entry.rows.length), [3, 3, 3, 3]);
  // Nothing bounds what a page sends either (user, 2026-09-30): every rejected
  // row the page sent reaches the model, every value whole
  // (`actions/extraction/rejected-samples.ts`).
  const flooded = structuredClone(payload) as { extraction: { rejectedSamples: unknown[][] } };
  flooded.extraction.rejectedSamples[0] = Array.from({ length: 300 }, (_unused, index) => ({ name: `${index} ${"y".repeat(5_000)}` }));
  const all = webNodeReadWithRejectedRows(flooded as unknown as JsonObject).read as { rejectedRows: { fields: string[]; conditions: Array<{ rows: string[][] }> } };
  assert.equal(all.rejectedRows.conditions[0]?.rows.length, 300);
  assert.equal(all.rejectedRows.conditions[0]?.rows[299]?.[all.rejectedRows.fields.indexOf("name")], `299 ${"y".repeat(5_000)}`);
});

test("with every cap gone the screen still holds: a card number in a rejected row is withheld, and the rest of the row is whole", () => {
  const long = `Gift card ${"with a long description ".repeat(200)}`.trim();
  const payload: JsonObject = {
    extracted: [{ name: "Basic Earbuds", price: "$19" }],
    extraction: {
      recordCount: 1, pagesRead: 1, truncated: false, missingFields: [], fieldNames: ["name", "price"],
      conditions: { applied: 2, kept: 1, rejected: [1], unfiltered: false },
      rejectedSamples: [[{ name: long, price: "4111 1111 1111 1111" }]]
    }
  };
  const read = webNodeReadWithRejectedRows(payload).read as { rejectedRows: { fields: string[]; conditions: Array<{ rows: string[][] }> } };
  assert.deepEqual(read.rejectedRows.fields, ["name", "price"]);
  assert.deepEqual(read.rejectedRows.conditions[0]?.rows[0], [long, WEB_LLM_WITHHELD_TEXT]);
});

test("the model is shown, per condition, the rows it removed alone, and once for the read the rows more than one condition rejected, with one sentence on which to check", () => {
  // run-mup2u8o3-6697c4be: the accessory rule (where 1) rejected 4 rows here,
  // 2 of them alone -- a true pair and an accessory; the other 2 also failed price.
  const truePair = { name: "Ultra Earbuds with Wireless Charging Case", price: "$59" };
  const accessory = { name: "Charging Case Replacement for Ultra Earbuds", price: "$19" };
  const payload: JsonObject = {
    extracted: [{ name: "Basic Earbuds", price: "$19" }],
    extraction: {
      recordCount: 1, pagesRead: 2, truncated: false, missingFields: [], fieldNames: ["name", "price"],
      conditions: { applied: 7, kept: 1, rejected: [3, 4], unfiltered: false, alone: [1, 2] },
      rejectedSamples: [
        [{ name: "Studio Headphones", price: "$99" }, { name: "Premium ear tips", price: "$79" }, { name: "Deluxe charging case", price: "$89" }],
        [truePair, accessory, { name: "Premium ear tips", price: "$79" }, { name: "Deluxe charging case", price: "$89" }]
      ],
      rejectedSamplesAlone: [1, 2]
    }
  };
  const { read, recorded } = webNodeReadWithRejectedRows(payload);
  const shown = read as { rejectedRows: JsonObject; rejectedRowsNote?: string };
  // The two rows both conditions rejected are said once, under both; until
  // run 13 each was said under each condition.
  assert.deepEqual(shown.rejectedRows, {
    fields: ["name", "price"],
    conditions: [
      { where: 0, rejected: 3, alone: 1, rowsAlone: [["Studio Headphones", "$99"]] },
      { where: 1, rejected: 4, alone: 2, rowsAlone: [[truePair.name, truePair.price], [accessory.name, accessory.price]] }
    ],
    rowsWithOthers: [{ failed: [0, 1], rows: [["Premium ear tips", "$79"], ["Deluxe charging case", "$89"]] }]
  });
  assert.equal(shown.rejectedRowsNote, WEB_NODE_REJECTED_ROWS_NOTE);
  // Neither the rows nor their alone lead is in what the draft records; the count is, as a count.
  const kept = (recorded as JsonObject).extraction as JsonObject;
  assert.equal(Object.hasOwn(kept, "rejectedSamples"), false);
  assert.equal(Object.hasOwn(kept, "rejectedSamplesAlone"), false);
  assert.deepEqual((kept.conditions as JsonObject).alone, [1, 2]);
  // A page build that does not order its rows: every row, unsplit, and no sentence.
  const unordered = structuredClone(payload) as { extraction: JsonObject };
  delete unordered.extraction.rejectedSamplesAlone;
  const plain = webNodeReadWithRejectedRows(unordered as unknown as JsonObject).read as { rejectedRows: { conditions: JsonObject[] }; rejectedRowsNote?: string };
  assert.deepEqual(plain.rejectedRows.conditions[1], { where: 1, rejected: 4, alone: 2, rows: [[truePair.name, truePair.price], [accessory.name, accessory.price], ["Premium ear tips", "$79"], ["Deluxe charging case", "$89"]] });
  assert.equal(plain.rejectedRowsNote, undefined);
});

// Live run 36 (`run-muq3uozx-3153564b`, cause 10): told to confirm every
// request with at least five mutual friends, the model wrote a regex rather
// than `atLeast: 5`, and the regex dropped Jonas Weber, whose line says five
// the way only a numeric condition reads it. The rejected rows here are the
// ones the real condition matcher rejects off the scenario's four home cards.
const HOME_CARDS = [
  { name: "Tom Becker", mutual: "1 mutual friend" },
  { name: "Amara Osei", mutual: "23 mutual friends" },
  { name: "Priya Nair", mutual: "4 mutual friends" },
  { name: "Jonas Weber", mutual: "Aisha Khan and 4 other mutual friends" }
];

function filteredRead(condition: JsonObject): { read: { rejectedRows?: JsonObject; rejectedRowsNote?: string }; parameters: JsonObject } {
  const rejected = HOME_CARDS.filter((card) => !automationStudioRecordConditionHolds(condition as WebAutomationExtractItemCondition, card[condition.field as "name" | "mutual"]));
  const kept = HOME_CARDS.filter((card) => !rejected.includes(card));
  const payload: JsonObject = {
    extracted: kept,
    extraction: {
      recordCount: kept.length, pagesRead: 1, truncated: false, missingFields: [], fieldNames: ["name", "mutual"],
      conditions: { applied: HOME_CARDS.length, kept: kept.length, rejected: [rejected.length], unfiltered: false, alone: [rejected.length] },
      rejectedSamples: [rejected],
      rejectedSamplesAlone: [rejected.length]
    }
  };
  const parameters: JsonObject = { extractList: { item: ".request-card", fields: { name: ".name", mutual: ".mutual" }, where: [condition] } };
  return { read: webNodeReadWithRejectedRows(payload, parameters).read as { rejectedRows?: JsonObject; rejectedRowsNote?: string }, parameters };
}

test("a text condition that drops rows whose column reads as numbers says so, naming each row with the number a bound would read (run 36)", () => {
  const { read } = filteredRead({ field: "mutual", matches: "/(?:[5-9]|[1-9][0-9]+) mutual/" });
  const note = read.rejectedRowsNote ?? "";
  assert.ok(note.startsWith(WEB_NODE_REJECTED_ROWS_NOTE), note);
  assert.ok(note.includes("Jonas Weber: 5"), note);
  assert.ok(note.includes("Tom Becker: 1") && note.includes("Priya Nair: 4"), note);
  assert.ok(note.includes("where 0 tests the text of mutual") && note.includes("use atLeast or atMost"), note);
  assert.ok(!note.includes("Amara Osei"), "a kept row is not named");
});

test("a text condition on a column that does not read as numbers adds no sentence", () => {
  const { read } = filteredRead({ field: "name", contains: "a" });
  assert.equal(read.rejectedRowsNote, WEB_NODE_REJECTED_ROWS_NOTE);
});

test("a numeric condition, and a read given no parameters, add no sentence", () => {
  assert.equal(filteredRead({ field: "mutual", atLeast: 5 }).read.rejectedRowsNote, WEB_NODE_REJECTED_ROWS_NOTE);
  const condition: JsonObject = { field: "mutual", matches: "/(?:[5-9]|[1-9][0-9]+) mutual/" };
  const rejected = HOME_CARDS.filter((card) => !automationStudioRecordConditionHolds(condition as WebAutomationExtractItemCondition, card.mutual));
  const payload: JsonObject = { extracted: [], extraction: { recordCount: 1, pagesRead: 1, truncated: false, missingFields: [], fieldNames: ["name", "mutual"], conditions: { applied: 4, kept: 1, rejected: [3], unfiltered: false }, rejectedSamples: [rejected], rejectedSamplesAlone: [3] } };
  assert.equal((webNodeReadWithRejectedRows(payload).read as { rejectedRowsNote?: string }).rejectedRowsNote, WEB_NODE_REJECTED_ROWS_NOTE);
});

test("the sentence never quotes a value the screen withheld", () => {
  const card = "4111 1111 1111 1111";
  const payload: JsonObject = {
    extracted: [],
    extraction: { recordCount: 0, pagesRead: 1, truncated: false, missingFields: [], fieldNames: ["name", "mutual"], conditions: { applied: 1, kept: 0, rejected: [1], unfiltered: false }, rejectedSamples: [[{ name: card, mutual: "4 mutual friends" }]], rejectedSamplesAlone: [1] }
  };
  const parameters: JsonObject = { extractList: { item: ".card", fields: { name: ".name", mutual: ".mutual" }, where: [{ field: "mutual", contains: "5 mutual" }] } };
  const note = (webNodeReadWithRejectedRows(payload, parameters).read as { rejectedRowsNote?: string }).rejectedRowsNote ?? "";
  assert.ok(!note.includes("4111"), note);
  assert.ok(note.includes("(4)"), note);
});

// Live run `run-muqk713g` (C1): the note told the explorer to check each alone row against the instruction, and it
// still kept `name not contains "charging case"`, which removed three earbuds sold "with Wireless Charging Case":
// it read a row that mentions the excluded thing as the excluded thing. The note now draws that line, in general words.
test("the rejected-rows note says a row that only mentions an excluded thing is not that thing", () => {
  assert.match(WEB_NODE_REJECTED_ROWS_NOTE, /is the excluded kind of thing, not one whose text only mentions it/u);
  assert.match(WEB_NODE_REJECTED_ROWS_NOTE, /an item sold with or including an excluded part is still the item/u);
  assert.doesNotMatch(WEB_NODE_REJECTED_ROWS_NOTE, /earbud|charging/iu);
});

test("the recorded payload leaves the observations out with their samples, so its summary stays readable (t1038)", () => {
  // run-mwvsd9t9-bb5ae1fe: observations left behind without the samples they are indexed by made the whole summary
  // unreadable, and the judge held the read as `web_judge.read_invalid`.
  const payload: JsonObject = {
    extracted: [{ name: "kept one", rating: "4.9" }],
    extraction: {
      recordCount: 1, pagesRead: 1, truncated: false, missingFields: [], fieldNames: ["name", "rating", "ad"],
      conditions: { applied: 3, kept: 1, rejected: [2, 0], unfiltered: false },
      rejectedSamples: [[{ name: "sponsored one", rating: "4.1", ad: "Sponsored" }, { name: "sponsored two", rating: "4.0", ad: "Sponsored" }], []],
      rejectedSamplesAlone: [2, 0],
      rejectedObservations: [[{ conditionIndex: 0, state: "present", source: "field", page: 1, item: 2, readKind: "text", value: "Sponsored" }, { conditionIndex: 0, state: "present", source: "field", page: 1, item: 3, readKind: "text", value: "Sponsored" }], []]
    }
  };
  const { recorded } = webNodeReadWithRejectedRows(payload);
  const extraction = (recorded as JsonObject).extraction as JsonObject;
  assert.equal(Object.hasOwn(extraction, "rejectedObservations"), false);
  assert.notEqual(webAutomationExtractionSummaryValue(extraction), undefined);
});
