import assert from "node:assert/strict";
import test from "node:test";
import { clientGatewayTraceStateEndCheck, clientGatewayTraceStateRecording, ClientGatewayTraceStateWalker, clientGatewayTraceStateVerdict, readClientGatewayTraceOperation, type ClientGatewayTraceStateAnswer, type ClientGatewayTraceStateGapCode } from "fluxiq/client-gateway";
import type { JsonObject } from "fluxiq/core";
import { webEnvironment } from "../index";
import { JOB_BOARD_SCENARIO, jobBoardSpec, shownId, togglingJobBoardWorld, webAction } from "./job-board-world";
import { webNodeLane, type WebEnvRunEvent, type WebEnvScriptedDecision } from "./web-lane";

type OfflineEvent = Extract<WebEnvRunEvent, { type: "offline" }>;

function toggleScript(): WebEnvScriptedDecision[] {
  return [
    { kind: "tool_call", callId: "declare.result-processing", toolId: "core.set_result_processing", input: { process: null, why: "The task saves a job; it asks for no data." } },
    (request) => webAction("explore.1", "click", { target: shownId(request, "Search jobs") }, []),
    (request) => webAction("explore.2", "check", { target: shownId(request, "Save job", "Junior data analyst"), checked: true }, ["create_new"]),
    { kind: "complete", result: { summary: "Searched the listings and saved the first job listed." } }
  ];
}

function said(answer: ClientGatewayTraceStateAnswer | undefined): JsonObject {
  if (answer === undefined) return { status: "none" };
  return answer.status === "answered" ? { status: answer.status, rule: answer.rule, entry: answer.entry } : { status: answer.status, code: answer.code, refusedEntry: answer.refusedEntry };
}

test(`${JOB_BOARD_SCENARIO}: a toggle control passes offline simulation on its own exploration and replays idempotently when already saved`, { timeout: 300_000 }, async (t) => {
  const lane = await webNodeLane({ label: "p2-env-toggle-proof", world: togglingJobBoardWorld() });
  const spec = jobBoardSpec("job-board.save-first-job-toggle", { checked: true, judge: "off" });

  try {
    const script = toggleScript();
    const explored = await lane.run({ spec, inputs: {} }, script);
    assert.deepEqual(lane.unscripted, [], `asked past script after ${JSON.stringify(explored.events.filter((event) => event.type === "offline"))}`);
    assert.equal(explored.result.status, "achieved", JSON.stringify(explored.result));
    assert.equal(explored.result.path, "explored");
    assert.ok(explored.result.cost.calls <= 4, `expected <= 4 build calls, got ${explored.result.cost.calls}`);
    assert.equal(lane.client.screen(), "saved");

    const offline = explored.events.filter((event): event is OfflineEvent => event.type === "offline" && event.scope === "after_draft");
    assert.deepEqual(offline.map((event) => event.phase), ["started", "ended"], JSON.stringify(offline));
    const [started, ended] = offline as [OfflineEvent, OfflineEvent];
    assert.deepEqual(ended.outcome, { passed: 1, failed: 0, notCovered: 0, verdict: "passed" });
    const engineCalls = lane.asked.filter((call) => call.at >= started.at && call.at <= ended.at).length;
    assert.equal(engineCalls, 0);
    assert.equal(explored.scriptedUsed, script.length);

    // Clean replay against fresh state: zero model calls.
    const cleanReplay = await webNodeLane({ label: "p2-env-toggle-replay", world: togglingJobBoardWorld(), rootDir: lane.rootDir });
    try {
      const replayed = await cleanReplay.run({ name: spec.name, inputs: {} });
      assert.equal(replayed.result.status, "achieved", JSON.stringify(replayed.result));
      assert.equal(replayed.result.path, "replayed");
      assert.equal(replayed.result.cost.calls, 0);
      assert.deepEqual(cleanReplay.asked, []);
      assert.equal(cleanReplay.client.screen(), "saved");

      // Already-saved replay: target stays saved, skipped as already_in_state, <= 1 model call, walked through Core traceStateDomain.
      const savedReplay = await webNodeLane({ label: "p2-env-toggle-saved", world: togglingJobBoardWorld({ alreadySaved: true }), rootDir: lane.rootDir });
      try {
        savedReplay.setTape(true);
        const again = await savedReplay.run({ name: spec.name, inputs: {} }, [{ kind: "complete", result: { summary: "Already saved." } }]);
        savedReplay.setTape(false);
        assert.ok(again.result.cost.calls <= 1, `expected <= 1 model calls on already-saved replay, got ${again.result.cost.calls}`);
        assert.equal(savedReplay.client.screen(), "saved", "replay never unsaves a job that is already saved");

        const calls = savedReplay.tapedCalls();
        const skippedIndex = calls.findIndex((call) => call.operation.actionType === `${webEnvironment.id}.check` && (call.answer?.payload as JsonObject | undefined)?.data && ((call.answer!.payload as JsonObject).data as JsonObject).skipped === "already_in_state");
        assert.ok(skippedIndex >= 0, `expected skipped check in trace calls: ${JSON.stringify(calls)}`);

        const walk = (commands: typeof calls) => {
          const recording = clientGatewayTraceStateRecording({ calls, domain: savedReplay.traceStateDomain });
          const walker = new ClientGatewayTraceStateWalker(recording, savedReplay.traceStateDomain);
          const answers = commands.map((cmd) => walker.answer(cmd.operation, cmd.before));
          const gaps = answers.flatMap((answer): ClientGatewayTraceStateGapCode[] => (answer.status === "gap" ? [answer.code] : []));
          return { answers, verdict: clientGatewayTraceStateVerdict({ recording, end: clientGatewayTraceStateEndCheck(recording, walker), gaps }) };
        };

        const own = walk(calls);
        assert.deepEqual(said(own.answers[skippedIndex]), { status: "answered", rule: "act_recorded_no_effect", entry: skippedIndex });
        assert.deepEqual(own.answers.filter((answer) => answer.status === "gap"), []);

        const flipped = calls.slice(0, skippedIndex + 1).map((call, index) => {
          if (index !== skippedIndex) return call;
          const parameters = { ...(call.operation.compared.parameters as JsonObject), checked: false };
          return { ...call, operation: readClientGatewayTraceOperation({ actionType: call.operation.actionType, target: call.operation.compared.target, parameters }) };
        });
        const wrongState = walk(flipped);
        // `checked` is part of `web-automation.check`'s canonical operation key, so flipping true -> false
        // is a distinct operation that the recorded `already_in_state` no-op never answers.
        assert.deepEqual(said(wrongState.answers[skippedIndex]), { status: "gap", code: "missing_transition", refusedEntry: null });

        const without = walk(calls.flatMap((call, index) => (index === skippedIndex ? [] : [call])));
        assert.deepEqual(without.answers.filter((answer) => answer.status === "gap"), []);
        assert.notEqual(without.verdict.verdict, "fail");

        t.diagnostic(JSON.stringify({ scenario: JOB_BOARD_SCENARIO, exploringRunModelCalls: explored.result.cost.calls, offlineEngine: ended.outcome, offlineEngineModelCalls: engineCalls, replayModelCalls: replayed.result.cost.calls, alreadySavedReplayModelCalls: again.result.cost.calls }));
      } finally {
        await savedReplay.close();
      }
    } finally {
      await cleanReplay.close();
    }
  } finally {
    await lane.close();
  }
});
