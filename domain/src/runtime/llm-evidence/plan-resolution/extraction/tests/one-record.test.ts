// An extraction node over one record: the reply card named beside a run, and a
// label/value receipt detected as a list of one (t195 w20j; w19e cause 1, w19d C3).
//
// - The plan names the record's handle with two of its columns under its own
//   keys, and the node reads the card's own item and those two spans. Since
//   t982 (ba64bbf1c, `docs/architecture/retained-extraction.md`) the read also
//   retains the record's other detected column under its detected key, and the
//   two asked for are the answer's view (`recordOutput.process.columns`).
// - The Flow keeps that resolved request, and read back as a draft it is the
//   Flow's own list, not a guess (`../own-extraction-list.ts`).
// - A receipt's handle with `minItems` and `maxItems` of 1 builds an extract
//   node that reads exactly one row.

import assert from "node:assert/strict";
import test from "node:test";
import type { JsonObject, JsonValue } from "fluxiq/core";
import { webAutomationOutputNodeId } from "../../../../../output-nodes";
import {
  createWebAutomationLlmEvidenceRuntime,
  WEB_LLM_DETECT_STRUCTURE_TOOL_ID,
  WEB_LLM_RUN_NODE_TOOL_ID,
  type WebAutomationLlmEvidenceRuntime,
  type WebLlmRepeatingStructure
} from "../../..";
import { shownPageLines } from "../../../page-view/tests/shown-page-lines";
import { RECORD_DETECTIONS, REPLY_CARD, REPLY_CARD_LINK, type RecordDetectionName } from "../../../structure/tests/record-detections";

const SCOPE = { projectId: "project.one", flowId: "flow.one" };
const EXTRACT_LIST_NODE = webAutomationOutputNodeId("web.dom.extract_list");

function pageRuntime(name: RecordDetectionName, elements: JsonObject[]): WebAutomationLlmEvidenceRuntime {
  const capture = RECORD_DETECTIONS[name];
  return createWebAutomationLlmEvidenceRuntime({
    eligibleSessionIds: () => ["session.one"],
    structureDetectionSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      if (command.actionType !== "web.dom.capture_snapshot") return { status: "succeeded" };
      const snapshot: JsonObject = { url: capture.url, title: capture.title, interactiveElements: structuredClone(elements) };
      return { status: "succeeded", payload: command.parameters.detectStructure === undefined ? { snapshot } : { snapshot, structure: structuredClone(capture.structure) as JsonValue } };
    }
  });
}

async function resolve(runtime: WebAutomationLlmEvidenceRuntime, extractList: JsonObject) {
  return await runtime.resolvePlanNodeParameters({ ...SCOPE, nodeDefinitionId: EXTRACT_LIST_NODE, parameters: { extractList }, declaredConsequences: [] });
}

/** The thread page after the reply: look, then detect around the card the model was shown. */
async function threadPacket(runtime: WebAutomationLlmEvidenceRuntime): Promise<WebLlmRepeatingStructure> {
  const look = await runtime.executeTool({ ...SCOPE, callId: "call.look", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
  const [card] = shownPageLines(look.evidence);
  assert.ok(card, "the card link is shown");
  const detected = await runtime.executeTool({ ...SCOPE, callId: "call.detect", toolId: WEB_LLM_DETECT_STRUCTURE_TOOL_ID, value: { target: card.target } });
  return detected.evidence as WebLlmRepeatingStructure;
}

test("the record's handle with two of its columns resolves to the card's item and those two spans", async () => {
  const runtime = pageRuntime("photo-social-reply-card", [structuredClone(REPLY_CARD_LINK) as unknown as JsonObject]);
  const packet = await threadPacket(runtime);
  const record = packet.record;
  assert.ok(record, "the packet names the record");
  assert.notEqual(record.handle, packet.extraction);

  const resolved = await resolve(runtime, { handle: record.handle, fields: { item: "span_1", price: "span_2" } });
  // The note column's key is a class path, so the read keeps it under its readable name, `text` (t1038).
  assert.deepEqual(resolved, {
    status: "resolved",
    parameters: {
      extractList: {
        item: REPLY_CARD.item,
        askedFields: ["item", "price"],
        fields: {
          item: { kind: "text", selector: REPLY_CARD.name, required: false },
          price: { kind: "text", selector: REPLY_CARD.price, required: false },
          // Retained beside them, optional, under its readable name: its key is a class path (t1038, `structure/column-names.ts`).
          text: { kind: "text", selector: REPLY_CARD.note, required: false }
        },
        // One record reads one row, though the plan wrote no bound.
        selection: { version: 1, limit: 1 }
      },
      recordOutput: {
        datasetId: "extracted-list-item-price-text:72f515cd266c0e07",
        recordsPath: "result.extracted",
        schema: {
          schemaVersion: "0.1",
          fields: [
            { id: "item", label: "item", valueType: "string", required: false },
            { id: "price", label: "price", valueType: "string", required: false },
            // A column the plan names is labelled by that name (t1041); this one kept its detected key, which gives way to its readable name.
            { id: "text", label: "text", valueType: "string", required: false }
          ]
        },
        writeMode: "append",
        label: "Extracted list: item, price, text",
        // The answer is the one row, in the two columns the plan asked for.
        process: { columns: ["item", "price"] }
      }
    }
  });

  // The run's handle still names the thread rows, which carry no price, and
  // reads every one of them.
  const run = await resolve(runtime, { handle: packet.extraction });
  assert.equal(run.status, "resolved");
  const runList = (run as { parameters: JsonObject }).parameters.extractList as JsonObject;
  assert.equal(runList.item, "a.x1ui8mjl.x1unrdkg.x1xae3z8");
  assert.equal(runList.maxItems, undefined);

  // The Flow keeps the resolved request; read back as a draft, with each
  // selector withheld, it is the Flow's own list and gets them back.
  const kept = (resolved as { parameters: { extractList: JsonObject } }).parameters.extractList;
  const draft = { item: kept.item as string, fields: { item: { kind: "text", required: false }, price: { kind: "text", required: false }, text: { kind: "text", required: false } }, selection: kept.selection! };
  // It names all three columns, so all three are asked (t1033): the same request, with nothing kept only.
  const { askedFields: _kept, ...asAllAsked } = kept;
  assert.deepEqual(await resolve(runtime, draft), { status: "resolved", parameters: { extractList: asAllAsked } });
});

test("a receipt detected as a list of one builds an extract node that reads exactly one row", async () => {
  const runtime = pageRuntime("job-board-receipt", []);
  const detected = await runtime.executeTool({ ...SCOPE, callId: "call.detect", toolId: WEB_LLM_DETECT_STRUCTURE_TOOL_ID, value: {} });
  const packet = detected.evidence as WebLlmRepeatingStructure;
  assert.equal(packet.itemCount, 1);

  const resolved = await resolve(runtime, { handle: packet.extraction, fields: { role: "role", company: "company", reference: "reference" }, minItems: 1, maxItems: 1 });
  assert.deepEqual(resolved, {
    status: "resolved",
    parameters: {
      extractList: {
        item: "dl.tl-receipt",
        askedFields: ["role", "company", "reference"],
        fields: {
          role: { kind: "text", selector: ":scope > dd:nth-of-type(1)", required: false },
          company: { kind: "text", selector: ":scope > dd:nth-of-type(2)", required: false },
          reference: { kind: "text", selector: ":scope > dd:nth-of-type(3)", required: false },
          // The receipt's other detected column, retained beside the three asked for (t982).
          submitted: { kind: "text", selector: ":scope > dd:nth-of-type(4)", required: false }
        },
        minItems: 1,
        selection: { version: 1, limit: 1 }
      },
      recordOutput: {
        datasetId: "extracted-list-role-company-reference-submitted:a3bf9705abc97fc3",
        recordsPath: "result.extracted",
        schema: {
          schemaVersion: "0.1",
          fields: [
            { id: "role", label: "Role", valueType: "string", required: false },
            { id: "company", label: "Company", valueType: "string", required: false },
            { id: "reference", label: "Reference", valueType: "string", required: false },
            { id: "submitted", label: "Submitted", valueType: "string", required: false }
          ]
        },
        writeMode: "append",
        label: "Extracted list: role, company, reference, submitted",
        // Exactly one row is the answer, in the three columns asked for.
        process: { columns: ["role", "company", "reference"], minRows: 1 }
      }
    }
  });
});

// Supervisor, 2026-10-01: a handle the model chose as one record reads one row.
// A plan that wrote no bound, or a larger one, still gets one row: a second
// card that looks the same, appearing later, must not turn a one-row answer
// into two.
test("a one-record handle reads at most one row, whatever bound the plan wrote", async () => {
  const runtime = pageRuntime("job-board-receipt", []);
  const detected = await runtime.executeTool({ ...SCOPE, callId: "call.detect", toolId: WEB_LLM_DETECT_STRUCTURE_TOOL_ID, value: {} });
  const packet = detected.evidence as WebLlmRepeatingStructure;
  const fields = { role: "role", company: "company", reference: "reference" };

  for (const bound of [{}, { maxItems: 5 }, { maxItems: 1 }]) {
    const resolved = await resolve(runtime, { handle: packet.extraction, fields, ...bound });
    if (resolved.status !== "resolved") assert.fail(`the plan wrote ${JSON.stringify(bound)} and was refused: ${JSON.stringify(resolved)}`);
    const extractList = resolved.parameters.extractList as JsonObject;
    assert.deepEqual(extractList.selection, { version: 1, limit: 1 }, `the plan wrote ${JSON.stringify(bound)}`);
    assert.equal(extractList.maxItems, undefined);
  }
});
