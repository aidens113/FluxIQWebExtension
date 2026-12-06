// The watcher's rolling counts for ONE attempt (one run's step log), and the
// patterns that turn them into alerts. No model, no I/O: it is fed the facts
// `readStep` returns, in step order, and answers with the alerts those steps
// raise. It only observes; nothing it returns stops or changes a run.
//
// Patterns, each alerted again only at a further multiple of its threshold:
//   no_act_after_loop    decisions with no act after a loop decision (or steer) fired
//   no_act               decisions in a row with no act at all
//   repeated_call        the same tool and input sent again and again with no act between
//   finish_not_ending    a `finish_with_best` decision and the build still going
//   approach_unchanged   calls after `change_approach` that stayed the kind the loop named
//   page_reset           the page landing on the start URL again after the first time (read from where it is)
//   rounds_without_decision  Core opening calls again and again with no model decision between
//   no_new_evidence          steps since a new page location, fingerprint or row count
//   judged_no_unchanged      consecutive `answer_first.judged_no` rejections with unchanged kept rows
//   identical_offline_failure identical offline-playback failure cycles with unchanged draft revision

import { WATCH_THRESHOLDS } from "./config.mjs";

const BOUNDARY_KINDS = new Set(["flow", "run", "judge", "test", "reset", "escalate", "repair", "offline_trial", "diagnose"]);
/** A step the model's own Flow run is made of: its `core.run_flow` decision, then the `core.replay.*` results of the steps it ran. */
const isFlowRunStep = (event) => event.decidedTool === "core.run_flow" || (event.kind === "tool" && event.resultCode?.startsWith("core.replay.") === true);
const PROGRESS_KINDS = new Set(["flow", "run", "judge", "test", "repair", "offline_trial"]);

/** @param {typeof WATCH_THRESHOLDS} [thresholds] */
export function createWatchState(thresholds = WATCH_THRESHOLDS) {
  const state = {
    steps: 0, firstStep: null, lastStep: 0, costUsd: 0,
    noAct: 0, acts: 0, loops: 0, loopDecisions: 0,
    afterLoop: /** @type {null | { step: number, decisions: number }} */ (null),
    calls: new Map(), finish: /** @type {null | { step: number, steps: number }} */ (null),
    change: /** @type {null | { step: number, toolIds: string[], calls: number }} */ (null),
    startUrl: /** @type {string | null} */ (null), resets: 0, explainedResets: 0, boundary: false,
    landed: false, lastLocation: /** @type {string | null} */ (null), openings: 0,
    locations: new Set(), pages: new Set(), rows: 0, lastEvidence: 0,
    judgedNo: /** @type {{ count: number, rowsHash: string | null, fromStep: number | null }} */ ({ count: 0, rowsHash: null, fromStep: null }),
    draftRevision: /** @type {number | null} */ (null),
    activeFlowCycle: /** @type {null | { fromStep: number, failures: string[] }} */ (null),
    lastOfflineCycle: /** @type {null | { signature: string, draftRevision: number | null, count: number, fromStep: number }} */ (null),
    alerts: 0, lastAlerted: new Map(),
  };

  /** One alert per multiple of `every`, never the same multiple twice. */
  function crossed(pattern, count, every) {
    if (every <= 0 || count < every) return false;
    const multiple = Math.floor(count / every);
    if ((state.lastAlerted.get(pattern) ?? 0) >= multiple) return false;
    state.lastAlerted.set(pattern, multiple);
    return true;
  }

  /** @param {Awaited<ReturnType<typeof import("./read-step.mjs").readStep>> & {}} event */
  function observe(event) {
    const alerts = [];
    const raise = (pattern, fromStep, counts, message) => {
      state.alerts += 1;
      alerts.push({ pattern, fromStep, toStep: event.step, counts, costUsd: round(state.costUsd), message });
    };
    state.steps += 1;
    state.firstStep ??= event.step;
    state.lastStep = event.step;
    state.costUsd += event.costUsd;

    const draftRev = typeof event.draftRevision === "number" ? event.draftRevision : null;
    const draftEdited = event.draftRevisionChanged === true
      || (draftRev !== null && state.draftRevision !== null && draftRev !== state.draftRevision)
      || (event.kind === "answer" && event.decision === "amend_draft" && event.verdict === "applied")
      || (event.kind === "tool" && event.toolId === "core.amend_draft" && event.status !== "failed");
    if (draftEdited) {
      state.lastOfflineCycle = null;
      state.lastAlerted.delete("identical_offline_failure");
    }
    if (draftRev !== null) {
      if (state.lastOfflineCycle !== null && state.lastOfflineCycle.draftRevision === null) {
        state.lastOfflineCycle.draftRevision = draftRev;
      }
      state.draftRevision = draftRev;
    }

    if (event.kind === "flow") {
      state.activeFlowCycle ??= { fromStep: event.step, failures: [] };
      const failed = event.status === "failed" || (event.resultCode !== null && event.resultCode !== "ok");
      if (failed) {
        const failKey = `${event.nodeId ?? event.toolId ?? "step"}:${event.resultCode ?? event.status ?? "failed"}`;
        if (state.activeFlowCycle.failures.at(-1) !== failKey) {
          state.activeFlowCycle.failures.push(failKey);
        }
      }
    } else if (state.activeFlowCycle !== null) {
      const cycle = state.activeFlowCycle;
      state.activeFlowCycle = null;
      if (cycle.failures.length === 0) {
        state.lastOfflineCycle = null;
        state.lastAlerted.delete("identical_offline_failure");
      } else {
        const signature = cycle.failures.join("|");
        if (
          state.lastOfflineCycle !== null
          && state.lastOfflineCycle.signature === signature
          && state.lastOfflineCycle.draftRevision === state.draftRevision
        ) {
          state.lastOfflineCycle.count += 1;
        } else {
          state.lastOfflineCycle = { signature, draftRevision: state.draftRevision, count: 1, fromStep: cycle.fromStep };
          state.lastAlerted.delete("identical_offline_failure");
        }
        const everyOffline = thresholds.identicalOfflineFailures ?? WATCH_THRESHOLDS.identicalOfflineFailures;
        if (crossed("identical_offline_failure", state.lastOfflineCycle.count, everyOffline)) {
          raise(
            "identical_offline_failure",
            state.lastOfflineCycle.fromStep,
            { cycles: state.lastOfflineCycle.count, ...(state.draftRevision === null ? {} : { draftRevision: state.draftRevision }) },
            `${state.lastOfflineCycle.count} identical offline-playback failure cycles with unchanged draft revision (${signature})`
          );
        }
      }
    }

    if (event.kind === "answer" && event.resultCode === "answer_first.judged_no") {
      const rowsHash = typeof event.judgedRowsHash === "string" ? event.judgedRowsHash : null;
      if (state.judgedNo.count > 0 && rowsHash === state.judgedNo.rowsHash) {
        state.judgedNo.count += 1;
      } else {
        state.judgedNo = { count: 1, rowsHash, fromStep: event.step };
        state.lastAlerted.delete("judged_no_unchanged");
      }
      const everyJudged = thresholds.judgedNoUnchangedRows ?? WATCH_THRESHOLDS.judgedNoUnchangedRows;
      if (crossed("judged_no_unchanged", state.judgedNo.count, everyJudged)) {
        raise(
          "judged_no_unchanged",
          state.judgedNo.fromStep ?? event.step,
          { rejections: state.judgedNo.count },
          `${state.judgedNo.count} consecutive answer_first.judged_no rejections with unchanged kept rows`
        );
      }
    } else if (event.kind === "answer" && event.verdict !== "refused") {
      state.judgedNo = { count: 0, rowsHash: null, fromStep: null };
      state.lastAlerted.delete("judged_no_unchanged");
    } else if (event.act && state.judgedNo.rowsHash === null) {
      state.judgedNo = { count: 0, rowsHash: null, fromStep: null };
      state.lastAlerted.delete("judged_no_unchanged");
    }

    if (event.kind === "loop") {
      state.loops += 1;
      state.afterLoop = { step: event.step, decisions: 0 };
    } else if (event.kind === "loop_decision") {
      state.loopDecisions += 1;
      state.afterLoop = { step: event.step, decisions: 0 };
      if (event.decision === "finish_with_best") state.finish = { step: event.step, steps: 0 };
      else if (event.decision === "change_approach") state.change = { step: event.step, toolIds: event.toolIds, calls: 0 };
    } else if (event.kind === "decide") {
      state.openings = 0;
      state.lastAlerted.delete("rounds_without_decision");
      state.noAct += 1;
      if (state.afterLoop !== null) state.afterLoop.decisions += 1;
      if (state.afterLoop !== null && crossed("no_act_after_loop", state.afterLoop.decisions, thresholds.noActAfterLoopDecisions)) {
        raise("no_act_after_loop", state.afterLoop.step, { decisionsWithoutAct: state.afterLoop.decisions, loops: state.loops, loopDecisions: state.loopDecisions }, `${state.afterLoop.decisions} decisions with no act since the loop handling fired at step ${state.afterLoop.step}`);
      } else if (crossed("no_act", state.noAct, thresholds.noActDecisions)) {
        raise("no_act", state.firstStep, { decisionsWithoutAct: state.noAct, acts: state.acts }, `${state.noAct} decisions in a row with no act`);
      }
    }

    if (state.finish !== null && BOUNDARY_KINDS.has(event.kind)) state.finish = null;
    else if (state.finish !== null && event.kind === "decide") {
      state.finish.steps += 1;
      if (crossed("finish_not_ending", state.finish.steps, thresholds.unfinishedAfterFinish)) {
        raise("finish_not_ending", state.finish.step, { decisionsAfterFinish: state.finish.steps }, `${state.finish.steps} decisions after a finish_with_best decision and no Flow run or judged run followed`);
      }
    }

    if (event.kind === "tool" && !event.initial) {
      if (event.act) {
        state.acts += 1;
        state.noAct = 0;
        state.afterLoop = null;
        state.calls.clear();
        state.lastAlerted.delete("repeated_call");
        state.lastAlerted.delete("no_act_after_loop");
        state.lastAlerted.delete("no_act");
        state.change = null;
      } else if (event.callKey !== null) {
        const seen = (state.calls.get(event.callKey) ?? 0) + 1;
        state.calls.set(event.callKey, seen);
        if (seen >= thresholds.repeatedCalls && seen % thresholds.repeatedCalls === 0) {
          raise("repeated_call", event.step, { repeats: seen, tool: event.toolId ?? "" }, `the same ${event.toolId} call sent ${seen} times with no act between`);
        }
      }
      if (state.change !== null && !event.act) {
        if (state.change.toolIds.includes(event.toolId ?? "")) {
          state.change.calls += 1;
          if (crossed("approach_unchanged", state.change.calls, thresholds.unchangedAfterChange)) {
            raise("approach_unchanged", state.change.step, { callsAfterChange: state.change.calls, tool: event.toolId ?? "" }, `${state.change.calls} calls after change_approach stayed the kind the loop named (${event.toolId}) with no act`);
          }
        } else state.change = null;
      }
    }

    // A round Core opens (an `initial.*` call) with no model decision since the last opening: the
    // round never reached the model.
    if (event.kind === "tool" && event.initial) {
      state.openings += 1;
      if (crossed("rounds_without_decision", state.openings, thresholds.roundsWithoutDecision)) {
        raise("rounds_without_decision", event.step, { openings: state.openings }, `${state.openings} rounds opened in a row and no model decision ran since the last round opened`);
      }
    }

    // `startUrl` is only where the draft starts (a held navigate never runs). A reset is read from
    // where the page is after the step: landing on the start URL again after the first time, with no
    // Flow run (a boundary kind, or one the model sent with `core.run_flow`), judged run or test to explain it.
    if (event.startUrl !== null && state.startUrl === null) state.startUrl = event.startUrl;
    if (event.kind === "tool" && event.location !== null) {
      const here = sameUrl(event.location, state.startUrl);
      const arrived = here && state.lastLocation !== null && !sameUrl(state.lastLocation, state.startUrl);
      if (here && arrived && state.landed) {
        if (state.boundary) state.explainedResets += 1;
        else {
          state.resets += 1;
          if (state.resets >= thresholds.pageResets) raise("page_reset", event.step, { resets: state.resets, bySystem: event.initial ? 1 : 0 }, `the page was sent back to the start URL (${state.resets} time${state.resets === 1 ? "" : "s"} this attempt)`);
        }
      }
      if (here) {
        state.landed = true;
        state.boundary = false;
      }
      state.lastLocation = event.location;
    }
    if (BOUNDARY_KINDS.has(event.kind) || isFlowRunStep(event)) state.boundary = true;

    // Progress that is not a page change: an act, a Flow run, a judged run, an applied draft amendment.
    let fresh = event.act || PROGRESS_KINDS.has(event.kind) || (event.kind === "answer" && event.decision === "amend_draft" && event.verdict === "applied");
    if (event.location !== null && !state.locations.has(event.location)) {
      state.locations.add(event.location);
      fresh = true;
    }
    if (event.pageHash !== null && !state.pages.has(event.pageHash)) {
      state.pages.add(event.pageHash);
      fresh = true;
    }
    if (event.rows !== null && event.rows > state.rows) {
      state.rows = event.rows;
      fresh = true;
    }
    if (fresh) {
      state.lastEvidence = event.step;
      state.lastAlerted.delete("no_new_evidence");
    } else if (crossed("no_new_evidence", event.step - state.lastEvidence, thresholds.stepsWithoutEvidence)) {
      raise("no_new_evidence", state.lastEvidence, { stepsWithoutEvidence: event.step - state.lastEvidence, locations: state.locations.size }, `${event.step - state.lastEvidence} steps with no new page location, fingerprint or rows`);
    }
    return alerts;
  }

  function snapshot() {
    return {
      steps: state.steps, lastStep: state.lastStep, costUsd: round(state.costUsd), acts: state.acts, decisionsWithoutAct: state.noAct,
      loops: state.loops, loopDecisions: state.loopDecisions, pageResets: state.resets,
      stepsSinceEvidence: state.lastStep - state.lastEvidence, alerts: state.alerts,
    };
  }

  return { observe, snapshot };
}

function sameUrl(a, b) {
  if (a === null || b === null) return false;
  const bare = (url) => url.split("#")[0].replace(/\/$/, "");
  return bare(a) === bare(b);
}

function round(value) { return Math.round(value * 1e6) / 1e6; }
