// T1 coverage of the checkpoint a read hands on before it follows a control:
// every member copied, and a count the read could not know left out.

import assert from "node:assert/strict";
import test from "node:test";
import { readCheckpoint, type ReadSoFar } from "../read-checkpoint";
import { readExtractionCheckpoint } from "../../../../shared/extraction-continuation";

const SO_FAR: ReadSoFar = {
  records: [{ name: "A", price: null }],
  pagesRead: 2,
  scrolls: 0,
  missing: new Set(["rating", "price"]),
  filtered: 1,
  itemsSeen: 3,
  conditions: undefined,
  refusals: { retries: 0, rateLimits: 0 },
  earlierPageRepeats: 1
};

test("the read so far becomes a checkpoint that shares nothing with it", () => {
  const conditions = { applied: 2, kept: 1, rejected: [1], seen: ["$5"], alone: [1] };
  const read: ReadSoFar = { ...SO_FAR, conditions, refusals: { retries: 1, rateLimits: 1 } };
  const checkpoint = readCheckpoint(read);
  assert.deepEqual(checkpoint, {
    records: [{ name: "A", price: null }],
    pagesRead: 2,
    scrolls: 0,
    missingFields: ["price", "rating"],
    filtered: 1,
    itemsSeen: 3,
    conditions,
    refusals: { retries: 1, rateLimits: 1 },
    earlierPageRepeats: 1
  });
  assert.notEqual(checkpoint.records[0], read.records[0]);
  assert.notEqual(checkpoint.conditions?.rejected, conditions.rejected);
  assert.notEqual(checkpoint.conditions?.seen, conditions.seen);
  assert.notEqual(checkpoint.refusals, read.refusals);
  assert.deepEqual(readExtractionCheckpoint(JSON.parse(JSON.stringify(checkpoint))), checkpoint, "the checkpoint reads back as it was written");
});

// Until t1122 a checkpoint also carried the rows each condition rejected, with their observations and marks, for the
// exploring model; the browser has not collected them since t1106, and none is carried now.
test("a count the read could not know, conditions it never had, refusals it never met and rejected rows are left out", () => {
  const checkpoint = readCheckpoint({ ...SO_FAR, itemsSeen: undefined, earlierPageRepeats: undefined });
  for (const member of ["itemsSeen", "earlierPageRepeats", "conditions", "rejectedSamples", "rejectedSamplesAlone", "rejectedObservations", "rejectedMarks", "refusals"]) {
    assert.equal(member in checkpoint, false, member);
  }
  assert.equal(readCheckpoint({ ...SO_FAR, earlierPageRepeats: 0 }).earlierPageRepeats, 0);
});
