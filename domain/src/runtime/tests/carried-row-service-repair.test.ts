// A press a saved web Flow carries on one row of a list acts on that row again when the list has changed: the web
// domain finds the row by its own content (the element's `context.record`), never by the id or position the Flow
// saved, and never acts on another row. Proven through the one door into Core's engine (t1114): a FluxNode replay
// of the job-board fixture's saved Flow (`../../tests/web-fluxnode/`), with no model call. Real SQLite, service and
// gateway; no browser, provider or user data.
//
// Removed with the runtime session (t1114): "actual saved row repair retains fresh listing and per-row mapping before
// judgement". It proved Core's runtime-session repair loop on a hand-saved graph (a `build_and_adapt` session whose
// judge refuted the saved run, a repair turn that wrote a replacement, a reset whole test and a `repairedRerun`),
// none of which a FluxNode run has. Its web half, that a carried row press names one current row by its content and
// never the excluded one, is what the test below proves. Its per-row mapping over a for-each of a list read is not
// re-proven here: a list read's rows now arrive only as a complete browser capture (t1106), which this synthetic
// client does not produce.

import assert from "node:assert/strict";
import test from "node:test";
import { jobBoardSaveJobExport, webFluxNodeLane } from "../../tests/web-fluxnode";

test("a carried row press saves the same job after the site lists the jobs the other way round, with no model call", { timeout: 300_000 }, async () => {
  const lane = await webFluxNodeLane({ label: "fluxiq-carried-rows", actionTypes: ["web.dom.click", "web.dom.capture_snapshot", "web.browser.navigate"] });
  try {
    const { spec, flow, steps } = await jobBoardSaveJobExport(lane, "job-board.save-carried-row");
    // The press was saved on the first listed job, whose Save control was then `#save-1`.
    assert.equal((steps[1]!.ranWith as { parameters?: { selector?: unknown } }).parameters?.selector, "#save-1");
    await lane.importFlow(flow, spec);
    lane.page.site.reversed = true;
    const { result } = await lane.run({ name: spec.name, inputs: {} });
    assert.equal(result.status, "achieved", JSON.stringify(result));
    assert.equal(result.path, "replayed");
    assert.equal(result.cost.calls, 0);
    assert.deepEqual(lane.asked, []);
    // The press carries the record its control sat in when the Flow saved it, so the browser acts on that job, now
    // listed second, and never on the job now at the saved position.
    const presses = lane.commands.filter((command) => command.actionType === "web.dom.click");
    assert.equal(presses.length, 2);
    assert.deepEqual((presses[1]!.parameters.element as { context?: unknown }).context, { record: { text: "Junior data analyst Riverside page 1" } });
    assert.deepEqual(lane.page.state.saved, ["analyst"]);
  } finally {
    await lane.close();
  }
});

test("a carried row press whose job left the listing saves no other job, and the replay does not take it as done", { timeout: 300_000 }, async () => {
  const lane = await webFluxNodeLane({ label: "fluxiq-carried-row-gone", actionTypes: ["web.dom.click", "web.dom.capture_snapshot", "web.browser.navigate"] });
  try {
    const { spec, flow } = await jobBoardSaveJobExport(lane, "job-board.save-gone-row");
    await lane.importFlow(flow, spec);
    lane.page.site.gone = ["analyst"];
    // The replay cannot land the press, so the attempt goes on to explore; the lane stops it at its first decision.
    const { result } = await lane.run({ name: spec.name, inputs: {} });
    assert.notEqual(result.status, "achieved", JSON.stringify(result));
    assert.deepEqual(lane.page.state.saved, [], "the job now first in the listing was never saved");
  } finally {
    await lane.close();
  }
});
