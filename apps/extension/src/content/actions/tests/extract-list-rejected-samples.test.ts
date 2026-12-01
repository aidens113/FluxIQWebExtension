// T1 coverage that a list read's summary stays free of page values. Until t1106
// a command that asked (`rejectedSamples: true`, or `"alone"` on a Flow's
// playback) got the rows each `where` condition rejected on the summary, inline.
// A read now keeps every row in the private capture and sends only counts and
// neutral receipts ("Full values never become an inline gateway array or model
// evidence", `../extract/list.ts`), so however the command asks, the summary
// carries each condition's counts (the alone counts included) and no rejected
// row, observation or mark, and the read is never asked to collect samples.

import assert from "node:assert/strict";
import test from "node:test";
import { webAutomationActionResultPayload } from "@fluxiq-web-extension/domain/client";
import { extractListAction } from "../extract";
import { capturedRead } from "./captured-read";
import type { ActionResultEvidence } from "../../action-runtime";
import type { ListExtractionOptions, ListExtractionOutcome } from "../../extraction";
import type { ContentActionDependencies } from "../types";
import type { BrowserActionCommand, BrowserActionResult } from "../../types";

const COMMAND: BrowserActionCommand = {
  commandId: "cmd-extract-list",
  actionType: "web.dom.extract_list",
  extractList: { item: ".row", fields: { name: ".name" }, where: [{ field: "name", contains: ["charging case"], not: true }] }
};

/** The row a condition rejected, carrying a value that must never leave the capture. */
const REJECTED = { name: `Pro Earbuds Wireless Charging Case ${"x".repeat(200)}` };

/**
 * What a reader that still sampled its rejected rows answered with: one kept row, one rejected, and the samples,
 * marks and observations beside them. The reader collects none since t1122, so these members are no part of its
 * outcome's type; they are added here so a stray one is still proven never to leave the verb.
 */
function outcome(): ListExtractionOutcome {
  const read: ListExtractionOutcome = {
    records: [{ name: "Basic Earbuds" }],
    pagesRead: 1,
    truncated: false,
    timedOut: false,
    missingFields: [],
    filtered: 1,
    conditions: { applied: 2, kept: 1, rejected: [1], alone: [1], unfiltered: false }
  };
  const stray = {
    rejectedSamples: [[REJECTED]],
    rejectedSamplesAlone: [1],
    rejectedObservations: [[{ conditionIndex: 0, state: "present", value: "charging case", source: "field", page: 1, item: 2 }]],
    rejectedMarks: [[[{ kind: "outside", said: "Join club", entity: "Chess Circle" }]]]
  };
  return Object.assign(read, stray);
}

/** Runs the verb, recording the options the read was given and the evidence the result was built from. */
async function run(command: BrowserActionCommand): Promise<{ options: ListExtractionOptions | undefined; evidence: ActionResultEvidence | undefined }> {
  let options: ListExtractionOptions | undefined;
  let evidence: ActionResultEvidence | undefined;
  const result = (): BrowserActionResult => ({ commandId: command.commandId, actionType: command.actionType, status: "succeeded", validation: { status: "none", reason: "evidence-only" }, startedAt: 1, finishedAt: 2 });
  const deps = {
    ...capturedRead(async (_request: unknown, given?: ListExtractionOptions) => {
      options = given;
      return outcome();
    }),
    captureSnapshot: () => ({ url: "https://example.test/", title: "Example", viewport: { width: 1, height: 1, scrollX: 0, scrollY: 0 }, interactiveElements: [] }),
    success: (_action: unknown, _startedAt: unknown, _message: unknown, _validation: unknown, built?: ActionResultEvidence) => {
      evidence = built;
      return result();
    },
    failure: (_action: unknown, error: unknown) => { throw error; }
  } as unknown as ContentActionDependencies;
  await extractListAction(command, deps, 1);
  return { options, evidence };
}

const ASKS: Array<[string, BrowserActionCommand["options"]]> = [
  ["no options", undefined],
  ["every rejected row", { extractList: {}, rejectedSamples: true }],
  ["the alone rows, as a Flow's playback does", { extractList: {}, rejectedSamples: "alone" }]
];

for (const [label, options] of ASKS) {
  test(`a read asked for ${label} sends the condition counts and no rejected row, observation or mark, through the wire copy`, async () => {
    const { options: given, evidence } = await run({ ...COMMAND, ...(options === undefined ? {} : { options }) });
    assert.equal(Object.hasOwn(given ?? {}, "sampleRejected"), false, "the read is never asked to collect samples");
    const wire = webAutomationActionResultPayload({
      commandId: COMMAND.commandId,
      actionType: COMMAND.actionType,
      status: "succeeded",
      validation: { status: "none", reason: "evidence-only" },
      ...(evidence?.extraction ? { extraction: evidence.extraction } : {}),
      startedAt: 1,
      finishedAt: 2
    }).extraction as Record<string, unknown> & { conditions?: { alone?: number[]; rejected?: number[] } } | undefined;
    for (const summary of [evidence?.extraction as Record<string, unknown> | undefined, wire]) {
      assert.deepEqual((summary?.conditions as { alone?: number[] } | undefined)?.alone, [1]);
      assert.deepEqual((summary?.conditions as { rejected?: number[] } | undefined)?.rejected, [1]);
      for (const member of ["rejectedSamples", "rejectedSamplesAlone", "rejectedObservations", "rejectedMarks"]) assert.equal(summary?.[member], undefined, member);
      assert.equal(JSON.stringify(summary).includes("Charging Case"), false, "no rejected row's value rides on the summary");
    }
    // The kept rows are the read's records, whole in the private capture rather than inline.
    assert.equal(evidence?.extraction?.recordCount, 1);
  });
}
