import { webHostFailure } from "../../host-failure";
import { automationStudioDatasetCaptureData, type AutomationStudioDatasetCaptureDataValue } from "fluxiq/automation";
import { webNodeReadCaptureData } from "./read";
import { webAutomationResolvedActionEffect } from "../../../actions/action-effect";
import { webActionabilityFromPayload } from "../../../actions/actionability";
// Running the draft again as the Flow will run it, with no model attached.
//
// Core decides that a draft must be replayed before it may be proposed
// (`AS/runtime/flow-draft/dry-run.ts`); this is the web's half of carrying that
// out. Two calls arrive, both under the library verb the steps themselves ran
// under, both carrying the reserved `replay` key
// (`AS/runtime/llm/node-tools/replay.ts`):
//
//   reset -- put the page back where the draft's first step found it. That is
//            a navigation to the location that step recorded, which is the
//            cheapest reset this domain has: the page. It is not a fresh
//            browser context and not a fresh site session, because neither is
//            reachable from a gateway that can only run page actions, and the
//            difference is the one thing a reader of a verdict has to know.
//            A site that *remembers* a step -- a consent banner answered, a
//            soft check passed -- is not put back by this. The step that did
//            it finds its target gone from its own page and comes back
//            `remembered`, which passes; a target gone while the page is
//            somewhere else comes back `unreproducible` (`./missing-target.ts`).
//            Core also sends this to put the page back where one step found
//            it, when that step was looked for on another page first.
//
//   step  -- run one step again with the parameters the Flow keeps, which are
//            the resolved ones. The command that goes out is the command
//            `io/gateway-output-dispatcher.ts` sends, so what is being proved
//            is the Flow and not a rehearsal of it. Core sends back where the
//            step found the page (`from`), which is what tells `remembered`
//            from `unreproducible`. A step of a loop's body arrives with the
//            pass's row as `item`, and its control is scoped to that row
//            exactly as the Flow's For Each scopes it
//            (`output-nodes/targets/row-scope.ts`, t252); a list read answers
//            the rows it returned on `outputs.records`, which is what the test
//            loops over. A list read asks the page for the rows it kept
//            alone (`answer: "kept"`), as the Flow's dispatch does; a Next
//            page sends the request the Flow keeps, and a list with no next
//            page passes with `route: "ended"` at the answer's top level, which
//            ends the test's loop over the pages (`./replay-answer.ts`).
//
//   verify -- check a step whose effect lasts, and run nothing that acts: a
//            dry run never repeats a lasting effect (`./verify.ts`).
//
// The reset never clears site data and never logs the person out (decision
// D1): a navigation is all it is, so what the site remembers stays remembered,
// which is why a step whose effect lasts is checked rather than run again. It
// does ask the browser to close the tabs FluxIQ's own clicks opened, and to
// drive the tab they were opened from, so a test that follows a link into a new
// tab does not leave that tab behind for the next one
// (`../../../client/close-opened-tabs-parameter.ts`, t174-w104).
//
// A replayed press whose target the page read before it does not show, on the
// page the step acted on, answers `remembered` without pressing: the press
// would only wait out the node's own target wait and come back not found
// (cause 7 of `run-musp8nz1-dbd3905a`: 17.2 s of a 36.6 s test). Anything that
// read could be wrong about sends the press as before (`targetAbsentBefore`).
//
// **The gate is asked on every replayed step, with the step's own
// declaration.** A replay is an act on a real page and is no more exempt from
// the person's permission than the original was; Core's check arrives on the request
// like any other call's, because the replay goes through the same executor
// (`AS/runtime/flow-bootstrap/action-permissions.ts`).
//
// **Nothing here shows the model a page it has not earned.** A replayed step
// that failed carries the page, because that is the page a correction has to be
// made from; one that worked carries a line saying so and nothing else -- a
// list read's line says what it read, in counts, and beside it the rows it
// returned and the rows each condition removed by itself, by label, which the
// replay asks the page for as a Flow's playback does (t194 w55).

import type { JsonObject, JsonValue } from "fluxiq/core";
import { WEB_AUTOMATION_CLOSE_OPENED_TABS_PARAMETER } from "../../../client";
import { WEB_AUTOMATION_FAILURE_CODES } from "../../failure";
import { WEB_AUTOMATION_EXTRACT_VALUE_PORT, webAutomationExtractListAloneRowsAsked, webAutomationScopedToRow } from "../../../output-nodes";
import { executeWebEvidenceAction, webActionNeedsPerson } from "../action-failure";
import { assertActive, toolMetadata, withNodeOutputs, withPersonNeeded, type WebLlmEvidenceToolExecution } from "../capture";
import { present } from "../present";
import { webActionPermission } from "../permission";
import { webNodeActVerb } from "./act-verb";
import { resolveWebPlanNode } from "../plan-resolution";
import { webNodeListPages, webNodeReadElsewhere } from "./list-pages";
import type { WebLlmSnapshotBinding } from "../sanitize";
import { webLlmHandleRejectionReason } from "../tool-rejection";
import { isJsonRecord } from "../untrusted-json";
import { webRunnableNode } from "./catalog";
import { webNodePassRowReason, webNodeRefusedBecause, webNodeReplayMissingTarget } from "./missing-target";
import { webNodeNamedControlShown } from "./named-control-shown";
import { webNodePageChanges, webNodePageNotice } from "./press-effect";
import {
  WEB_NODE_REPLAY_RESULT_CODES as REPLAY_RESULT_CODES,
  webNodeReplayAnswer as answer,
  webNodeReplayAnswerOnPage as answerOnPage,
  webNodeReplayAnswerWithPage as answerWithPage,
  webNodeReplayFlowRows as flowRows,
  webNodeReplayNextPage as nextPageSaid,
  webNodeReplayPage as replayPage,
  webNodeReplayPermissionReason as permissionReason,
  webNodeReplayReadRows as readRows,
  webNodeReplayReadSaid as readSaid,
  type WebNodeReplayFacts
} from "./replay-answer";
import type { WebNodeRun } from "./context";
import { webMovesThePage } from "./start-location";
import { webListReadFlowRefused, webListReadRecordSchema } from "./list-read";
import { webNodeReplayAsksToReach, webNodeReplayReach } from "./reach-page";
import { verifyWebOutputNode } from "./verify";
import { webNodeDispatchWithRetries, webNodeEffectCheck, webNodeFailureRefusal, webNodeLookUntilPresent, webNodeReplayedReads, webNodeReplayRowReacquire } from "./retries";

/** The reserved key Core marks a replay call with, and what it may ask for. */
export const WEB_LLM_REPLAY_KEY = "replay";

/** The one verb whose replay asks for the rows its conditions removed by themselves. */
const EXTRACT_LIST_ACTION = "web.dom.extract_list";

/** The single-value read, whose replay carries what it read on its `value` port (t646). */
const EXTRACT_ACTION = "web.dom.extract";

/** The verb that moves a list to its next page, whose end is a route rather than a failure. */
const NEXT_PAGE_ACTION = "web.dom.next_page";

/** What a pass answers when its own row's control is not on the page: nothing was pressed (`AS/runtime/llm/node-tools/replay/replay.ts`). */
const ROW_CONTROL_NOT_FOUND = "row_control_not_found";

/** The command a reset dispatches: the same move the Flow's own navigate makes. */
const RESET_ACTION = "web.browser.navigate";

/** How deep a payload is walked for the list a reading node read. */
const MAX_PRODUCED_DEPTH = 6;

/** What this domain writes onto a step so the step can be run again. */
export type WebNodeReplayStatement = { from?: JsonObject; produced?: JsonObject };

/**
 * What a step says about running it again: where it found the page, and how
 * much it read.
 *
 * `from` is written on every step and only the draft's first proposed step's
 * is ever used -- Core takes it from there, because that is where a replay
 * starts. `produced` is the size of the list a reading node read, which is the
 * one fact about a read that survives the values changing between runs: an
 * extraction that read sixteen rows while exploring and none on replay is the
 * defect this whole check exists for (`run-mudavyub-d34e3c9b`).
 *
 * For a list read, `produced` is the read's own account (`webNodeProduced`).
 */
export function webNodeReplayStatement(input: { location: string; payload: JsonValue | undefined; reads: boolean }): WebNodeReplayStatement {
  const produced = input.reads ? webNodeProduced(input.payload) : undefined;
  return present<WebNodeReplayStatement>({
    from: { location: input.location },
    produced: produced as JsonObject | undefined
  });
}

/**
 * What a step read, as the replay compares it: how many rows, and for a list
 * read how many items the list showed and whether its conditions were kept.
 */
type WebNodeProduced = {
  records: number;
  /** The items the list's selector matched before any condition: `0` is a list that was not there (`actions/extraction/summary.ts`). */
  itemsSeen?: number | undefined;
  /** Whether the read answered with rows its conditions rejected, because they kept none. Absent from a read with no conditions. */
  unfiltered?: boolean | undefined;
};

/**
 * What a step's payload says it read.
 *
 * **A list read is counted from its own account, never from the payload's
 * longest array.** A live `extract_list` payload always carries other lists --
 * `extraction.fieldNames`, `extraction.conditions.rejected`, and the snapshot's
 * `interactiveElements`, which is attached to every list read -- so the longest
 * one is at least the column count and usually the page's controls. t227's run
 * `run-muq310ht-ab80eed0` replayed a read on a "No results" page, `now` came
 * back as six, and the collapse to nothing was never seen; run 11's dry run
 * recorded 638 "records" for a read of 94 items (t194-d227). The account is
 * the page's own count (`recordCount`, `itemsSeen`, `conditions.unfiltered`).
 * Every other payload keeps the longest-list count it always had.
 */
function webNodeProduced(payload: JsonValue | undefined): WebNodeProduced | undefined {
  const account = extractionAccount(payload);
  if (account) return account;
  if (isJsonRecord(payload) && isJsonRecord(payload.readPreview) && isCount(payload.readPreview.totalCount)) return { records: payload.readPreview.totalCount };
  const records = webNodeRecordCount(payload);
  return records === undefined ? undefined : { records };
}

/** The list read's own account of what it read, or nothing when the payload carries none. */
function extractionAccount(payload: JsonValue | undefined): WebNodeProduced | undefined {
  const extraction = isJsonRecord(payload) && isJsonRecord(payload.extraction) ? payload.extraction : undefined;
  if (!extraction || !isCount(extraction.recordCount)) return undefined;
  const conditions = isJsonRecord(extraction.conditions) ? extraction.conditions : undefined;
  return present<WebNodeProduced>({
    records: extraction.recordCount,
    itemsSeen: isCount(extraction.itemsSeen) ? extraction.itemsSeen : undefined,
    unfiltered: typeof conditions?.unfiltered === "boolean" ? conditions.unfiltered : undefined
  });
}

/** `produced` as a step recorded it: each count absent from a statement written before it was recorded. */
type RecordedProduced = { records: number | undefined; itemsSeen: number | undefined; unfiltered: boolean | undefined };

/** `produced` as the step recorded it, read back off the replay call. */
function recordedProduced(value: JsonValue | undefined): RecordedProduced {
  if (!isJsonRecord(value)) return { records: undefined, itemsSeen: undefined, unfiltered: undefined };
  return {
    records: typeof value.records === "number" ? value.records : undefined,
    itemsSeen: typeof value.itemsSeen === "number" ? value.itemsSeen : undefined,
    unfiltered: typeof value.unfiltered === "boolean" ? value.unfiltered : undefined
  };
}

/**
 * How a replayed read differs from the step's own run, in the one way that is
 * the step and not the page, or nothing.
 *
 * Read something, then read nothing: the step ran and the Flow would still
 * answer with an empty hand -- unless the list was there and its conditions
 * kept none of its items (`keptNoneOfItemsSeen`), which is a page with nothing
 * to collect, as a later page of a loop can be. A list that was there and now is not
 * (`itemsSeen` to 0) is the same defect seen one step earlier, and holds even
 * where the build's conditions kept no row. A read whose conditions kept rows
 * and now kept none, so it answered with the rows they rejected
 * (`unfiltered`), is a read whose answer is no longer the one the build
 * proposed: run 11's duplicate read passed its dry run returning eleven rows
 * every condition had turned down (`run-muq4oaof-464f5bce`). A list that is
 * shorter or in another order between two runs is the page, not the step, and
 * is not judged.
 */
function readChange(before: RecordedProduced, now: WebNodeProduced | undefined): string | undefined {
  if (now === undefined) return undefined;
  if (before.records !== undefined && before.records > 0 && now.records === 0 && !keptNoneOfItemsSeen(now)) return `the step read nothing where it read ${before.records}`;
  if (before.itemsSeen !== undefined && before.itemsSeen > 0 && now.itemsSeen === 0) return `the step found no list where it found ${before.itemsSeen} items`;
  if (before.unfiltered === false && before.records !== undefined && before.records > 0 && now.unfiltered === true) return "the step's conditions kept no row, so it answered with rows they rejected, where they kept rows before";
  return undefined;
}

/**
 * Whether a read found the list and its conditions, answered as asked, kept none
 * of its items: an honest page that held nothing to collect. It is the page and
 * not the step, as a later page of a loop is when every item on it costs more
 * than the ceiling (live run `run-mwaf6gnt-638d90a0`, pass 2 of a read whose
 * page 1 kept 10). A list that was not there (`itemsSeen` 0) or an answer of
 * rows the conditions rejected (`unfiltered`) is not this.
 */
function keptNoneOfItemsSeen(now: WebNodeProduced): boolean {
  return now.itemsSeen !== undefined && now.itemsSeen > 0 && now.unfiltered === false;
}

/** A non-negative whole number, as every count in a read's account is. */
function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/** What Core may ask of a replay call. */
export type WebNodeReplayKind = "reset" | "step" | "verify";

/** Whether a call is a replay Core asked for rather than a node the model named. */
export function webNodeReplayCall(value: JsonObject): WebNodeReplayKind | undefined {
  const asked = value[WEB_LLM_REPLAY_KEY];
  return asked === "reset" || asked === "step" || asked === "verify" ? asked : undefined;
}

/** Carry out one replay call. */
export async function replayWebOutputNode(run: WebNodeRun, kind: WebNodeReplayKind): Promise<WebLlmEvidenceToolExecution> {
  if (kind === "reset") return await resetPage(run);
  return kind === "verify" ? await verifyWebOutputNode(run) : await replayStep(run);
}

/**
 * Put the page back where the draft's first step found it.
 *
 * The location is the one this domain wrote on that step, so nothing is
 * inferred and nothing of the model's is trusted. A reset that cannot be made
 * answers `reset_failed`, and Core replays nothing: a verdict taken from a page
 * that was never put back would be a verdict about the wrong thing.
 */
async function resetPage(run: WebNodeRun): Promise<WebLlmEvidenceToolExecution> {
  const from = isJsonRecord(run.request.value.from) ? run.request.value.from : undefined;
  const location = typeof from?.location === "string" ? from.location : undefined;
  if (!location || !isHttpLocation(location)) return answer(REPLAY_RESULT_CODES.resetFailed, "the page could not be put back");
  // Moving about has no lasting consequence, and the gate is still asked:
  // every act a replay takes goes through it, with no exception made for the
  // one this module writes itself.
  const permission = await webActionPermission({ check: run.request.permission, declared: [], control: { name: undefined, kind: "page" }, verb: "go to", effect: "mutate", actionEffect: webAutomationResolvedActionEffect("web.browser.navigate") });
  if (permission.kind === "refused" || permission.kind === "invalid") {
    // A reset names no node of the library -- it is this module's own move --
    // so there is no catalog id to publish, only why it was not allowed.
    return answer(REPLAY_RESULT_CODES.resetFailed, "the reset was not permitted", false, { resultReason: permissionReason(permission), nodeId: undefined, assumed: undefined });
  }
  const parameters = { url: location, [WEB_AUTOMATION_CLOSE_OPENED_TABS_PARAMETER]: true };
  const result = await executeWebEvidenceAction(() => run.gateway.executeAction(run.sessionId, { actionType: RESET_ACTION, parameters, metadata: toolMetadata(run.request) }));
  assertActive(run.request.signal);
  const actionability = webActionabilityFromPayload(result);
  if (result.status === "succeeded") return answer(REPLAY_RESULT_CODES.replayed, "the page was put back", true, { resultReason: undefined, nodeId: undefined, assumed: undefined, actionability });
  const failed = answer(REPLAY_RESULT_CODES.resetFailed, "the page could not be put back", false, { resultReason: undefined, nodeId: undefined, assumed: undefined, failure: webHostFailure(result.failure), actionability });
  // A reset that landed on a robot check is the person's to clear, exactly as
  // the step that first went there was (`./run.ts`). The replay code stays
  // Core's own; `personNeeded` says why, and proposes nothing.
  return webActionNeedsPerson(result) ? withPersonNeeded(failed, undefined) : failed;
}

/**
 * Run one step again, exactly as the Flow will run it.
 *
 * The parameters are the ones the draft kept, which are already resolved, so
 * nothing is re-derived from a page that has since changed. The one exception
 * is the list an extraction reads, whose handle the draft keeps deliberately
 * and which is resolved here the same way the assembled plan's is.
 */
async function replayStep(run: WebNodeRun): Promise<WebLlmEvidenceToolExecution> {
  const value = run.request.value;
  const node = webRunnableNode(value.node);
  // Scoped to the pass's row before anything reads them, so the gate, the
  // resolution and the command all see the control the Flow's pass acts on.
  const parameters = isJsonRecord(value.parameters) ? webAutomationScopedToRow(value.parameters, value.item) : undefined;
  // Two different faults, and they were one answer until 2026-09-25: a step
  // naming a node this domain cannot run is a draft that should never have been
  // assembled, while a step whose parameters are not a record is a draft
  // statement written wrong. The node's id separates them for a reader, so the
  // one that has an id says it.
  if (!node) return answer(REPLAY_RESULT_CODES.failed, "the step names nothing this domain can run", false, { resultReason: "node_not_runnable_here", nodeId: undefined, assumed: undefined });
  if (!parameters) return answer(REPLAY_RESULT_CODES.failed, "the step carries no parameters to run with", false, { resultReason: undefined, nodeId: node.definitionId, assumed: undefined });
  const permission = await webActionPermission({
    check: run.request.permission,
    declared: value.consequences,
    control: { name: undefined, kind: "step" },
    verb: webNodeActVerb(node, parameters),
    // The node's own, so a replayed read is not gated on what the model wrote
    // about it -- the same rule the live run applies (`./run.ts`).
    effect: node.effect,
      actionEffect: webAutomationResolvedActionEffect(node.actionType, parameters)
  });
  if (permission.kind === "refused" || permission.kind === "invalid") {
    // Whether the declaration could not be read, whether the classes were not
    // permitted, or whether there was nobody to put the request to. All three
    // arrive as `core.replay.failed`, and they are three separate fixes.
    return answer(REPLAY_RESULT_CODES.failed, "the step was not permitted", false, {
      resultReason: permissionReason(permission),
      nodeId: node.definitionId,
      // Nothing had been resolved when this answered, so nothing was assumed.
      assumed: undefined
    });
  }
  // A forward run's step found on another page gets there first (`./reach-page/`); a step that moves the page goes where it goes.
  if (webNodeReplayAsksToReach(value) && !webMovesThePage(node)) await webNodeReplayReach(run);
  // `gatedByCaller`, because the step was put to the gate a few lines above,
  // against this replay’s own declaration. Resolution would otherwise ask the
  // same question a second time and raise a second request for one act.
  const { resolution: resolved, assumed } = await resolveWebPlanNode(
    { projectId: run.request.projectId, flowId: run.request.flowId, nodeDefinitionId: node.definitionId, parameters, gatedByCaller: true },
    run.stores
  );
  // A parameter that cannot be made real is a Flow that cannot run, which is
  // exactly what the replay exists to catch before it is proposed.
  if (resolved.status === "refused") {
    // Which way the handle stopped naming one control, read from the resolver's
    // own codes by the same table the live run reads them with
    // (`../tool-rejection.ts`). A handle that was never in a packet, one whose
    // page has been left and one the page now gives to several elements are
    // three defects, and `core.replay.failed` is one word for all three.
    return await answerWithPage(run, REPLAY_RESULT_CODES.failed, "the step's parameters could not be resolved", false, {
      resultReason: webLlmHandleRejectionReason(resolved.issueCodes),
      nodeId: node.definitionId,
      // A refusal resolved no name, so it assumed none: `assumed` is what the
      // resolution answered with, and is absent whenever it refused.
      assumed
    });
  }
  // A list read with conditions asks the page for the rows each removed by
  // itself, exactly as the Flow's playback will (`output-nodes/extract-list/
  // dispatch.ts`), so the judge of the build's test can be shown them; it reads
  // and keeps the same rows either way.
  const resolvedParameters = resolved.status === "resolved" ? resolved.parameters : parameters;
  // A read a Flow would refuse is not read: it would answer no rows, and nobody would be told why (`./list-read/flow-refused.ts`).
  const refusedRead = webListReadFlowRefused(node.actionType, resolvedParameters);
  if (refusedRead) return await answerWithPage(run, REPLAY_RESULT_CODES.failed, `a Flow cannot run this read as it is written (${refusedRead.join(", ")}), so the list was not read`, false, { resultReason: undefined, nodeId: node.definitionId, assumed });
  const ran = node.actionType === EXTRACT_LIST_ACTION ? webAutomationExtractListAloneRowsAsked(resolvedParameters) : resolvedParameters;
  // A step that changes the page in place -- a press, a type, a choice -- is
  // read as the same call is read while exploring (`./run.ts`, t174-w82): the
  // page before it, so a refusal can quote what the page then wrote and a step
  // that ran can say what it changed. Not shown to the model; only compared.
  const inPlace = node.effect === "mutate" && !webMovesThePage(node);
  // A target the read does not show is looked for again under the default
  // retries before the step is called remembered (`./retries/`, t355):
  // one look straight after the step before it decided on a page still drawing.
  const looked = inPlace
    ? await webNodeLookUntilPresent(run, node.definitionId, async () => await replayPage(run, false), (page) => page !== undefined && targetAbsentBefore(page, ran, run.request.value))
    : undefined;
  const before = looked?.seen;
  // A pass's own row's control that is not there is told apart for Core, whichever way it reads below.
  const onARow = isJsonRecord(value.item);
  if (looked?.absent === true) {
    return await webNodeReplayMissingTarget(run, "step", { resultReason: onARow ? ROW_CONTROL_NOT_FOUND : undefined, nodeId: node.definitionId, assumed }, "target_not_found");
  }
  // Under Core's default retries, as playback and a trial run the step
  // (`./retries/`, t355); a lasting act is never blindly repeated, and one
  // whose answer was lost is checked against the step's own expected state
  // first (`./retries/effect-check.ts`, plan B3). A pass whose row the page has
  // since redrawn re-reads the list it came from and is scoped to the same row,
  // fresh, for its last retries (`./retries/replay-row-reacquire.ts`, t786).
  const reacquire = webNodeReplayRowReacquire(run, { item: value.item, parameters: ran, metadata: toolMetadata(run.request), readRows: flowRows });
  const { result, lastingAct, failure: controlFailure } = await webNodeDispatchWithRetries(run, { definitionId: node.definitionId, effect: node.effect, declared: value.consequences }, { actionType: node.actionType, parameters: ran, metadata: toolMetadata(run.request) }, { found: before }, webNodeEffectCheck(run, ran), reacquire);
  const actionability = webActionabilityFromPayload(result);
  assertActive(run.request.signal);
  // One the check showed landed counts as done, whatever its lost answer said.
  if (result.status !== "succeeded" && lastingAct !== "landed") {
    // A lasting act Core left uncertain and did not repeat says so, reason
    // `outcome_uncertain`, rather than the failure's own (`./retries/uncertain-outcome.ts`, t361).
    const refused = webNodeFailureRefusal(result, lastingAct, { actionType: node.actionType, parameters: ran });
    const failure = refused.code;
    // The reason, where this domain has one for what the page answered
    // (`../action-failure/refusal.ts`), and nothing where it does not: a page
    // failure with no closed reason behind it must not be dressed up as one.
    // Until 2026-09-28 no reason was ever said here, and a replay that failed
    // because its read came back empty was recorded identically to one that
    // failed because the browser would not script the page. The node's id still
    // says which step of the draft it was.
    const rowMissing = onARow && lastingAct !== "uncertain" && result.failure?.code === WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND;
    const about: WebNodeReplayFacts = { resultReason: rowMissing ? ROW_CONTROL_NOT_FOUND : refused.detail?.reason, nodeId: node.definitionId, assumed, failure: controlFailure, actionability };
    // The one failure a page-level reset explains. A control that is simply not
    // there, on the very page the step worked on, is what a site that remembers
    // the step looks like -- a consent banner answered once stays answered --
    // and it answers `remembered`, which keeps the step: the Flow's playback
    // runs on a site that has not seen it (t195-w20b). Not there anywhere else
    // is `unreproducible` (`./missing-target.ts`). Every other failure is a
    // failure -- including a target that is now ambiguous, which the refusal
    // word folds into `target_not_found` (`../action-failure/refusal.ts`) but
    // which is a control that is there and cannot be told apart, not one that
    // is gone. So this reads the client's own code, not the merged word.
    // A press the page refused in words of its own (`refused_by_page`, busy
    // included, whose reason Core reads as "may work later") fails as it always
    // did, and quotes those words, as the exploration refusal does.
    // A list read whose list never appeared is told apart by where the page
    // stands, as a missing control is (`listNeverAppeared`).
    // A not-found press whose control the read before it showed by name, on
    // the page the step acted on, is a control the step could not find, not
    // one the site remembered (`./named-control-shown.ts`, run mux6n7m4).
    // A Next page whose list is not on the page is that, never a control the site remembered (t1013): it fails as such.
    const listAbsent = refused.detail?.reason === "list_not_on_page";
    const notFound = !listAbsent && result.failure?.code === WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND;
    const shownByName = notFound && before !== undefined && webNodeRefusedBecause(result) === undefined ? webNodeNamedControlShown(before, ran, value) : undefined;
    const answered = lastingAct === "uncertain"
      ? await failedOnPage(run, `the step was sent, and whether it took effect is uncertain (${failure}): it was not made again, since making it twice could do it twice`, about, undefined)
      : listAbsent
      ? await failedOnPage(run, "the list this Next page moves is not on the page, so nothing was pressed (list_not_on_page)", about, undefined)
      : shownByName !== undefined
      ? await failedOnPage(run, `the page shows a control named "${shownByName}" but the step could not find it (${failure})`, about, undefined)
      : notFound
      ? await webNodeReplayMissingTarget(run, "step", about, failure, "gone", webNodeRefusedBecause(result))
      : about.resultReason === "list_never_appeared"
        ? await listNeverAppeared(run, about, failure)
        : await failedOnPage(run, `the step did not run (${failure})`, about, failure === "refused_by_page" ? before : undefined);
    // A replayed step that landed on a robot check did not fail on its own
    // account: a person has to clear the check. Still `core.replay.failed`,
    // which is Core's closed vocabulary, and marked so Core can ask rather than
    // judge the draft on it. A replay answer is Core's to read, not the model's,
    // so it carries no draft statement.
    return refused.personNeeded ? withPersonNeeded(answered, undefined) : answered;
  }
  // What the step read then and what it reads now, each counted the same way:
  // from a list read's own account, and otherwise the longest list
  // (`webNodeProduced`). What counts as a change is `readChange`.
  const payload = result.payload as JsonValue | undefined;
  const captureData = await webNodeReadCaptureData(run, node.actionType, payload);
  // A saved read whose list does not stand on the page it read fails as that, naming the list and where it was made,
  // and none of the rows its selector matched there is answered or kept (`../plan-resolution/extraction/list-stands.ts`,
  // t1022). A list the Flow's own Next page moved stands wherever the pager took it (`./list-pages/`).
  const listPages = webNodeListPages(run);
  const elsewhere = webNodeReadElsewhere(listPages, node.actionType, parameters, payload, undefined)?.elsewhere;
  if (elsewhere !== undefined) {
    const madeOn = URL.canParse(elsewhere.madeAt) ? new URL(elsewhere.madeAt).pathname : "its own page";
    return await failedOnPage(run, `the list ${elsewhere.handle} this step reads is not on this page: it was detected on ${madeOn}, so nothing was kept (list_not_on_page)`, { resultReason: "list_not_on_page", nodeId: node.definitionId, assumed, failure: undefined, actionability }, undefined);
  }
  listPages.pagerAnswered(ran, payload);
  // A Next page reads nothing, so nothing it answers is a read that changed:
  // it says where the list went, or that the list ended (`./replay-answer.ts`).
  const moved = node.actionType === NEXT_PAGE_ACTION ? nextPageSaid(payload) : undefined;
  const changed = moved === undefined ? readChange(recordedProduced(value.produced), webNodeProduced(payload)) : undefined;
  if (changed !== undefined) {
    return await answerWithPage(run, REPLAY_RESULT_CODES.changed, changed, true, { resultReason: undefined, nodeId: node.definitionId, assumed, actionability });
  }
  // A step that replayed refuses nothing and tells nothing apart, so it says
  // neither of those; the answers above it are the ones a reader has to
  // separate. What its parameters assumed it does say, because that is as true
  // of a step that worked as of one that did not. A list read says what it
  // read, because its line is all the judge of a build's test sees of it
  // (`./replay-answer.ts`); every other step says only that it ran.
  // Its rows go beside the line, by label (`./replay-answer.ts`), and a row a
  // condition left out by itself with the value that condition tested, read
  // from the `where` the page ran (t195-w34, run `run-murwcaj0-40e56557` R6).
  const where = isJsonRecord(parameters.extractList) ? parameters.extractList.where : undefined;
  const ranWhere = isJsonRecord(resolvedParameters.extractList) ? resolvedParameters.extractList.where : undefined;
  const said = moved?.said ?? readSaid(payload, where) ?? "the step ran again";
  // What it changed on the page it stayed on, as an exploration press says it (`./press-effect/page-changes.ts`).
  const after = before === undefined ? undefined : await replayPage(run, false);
  const replayed = answer(moved?.route === "ended" ? REPLAY_RESULT_CODES.ended : REPLAY_RESULT_CODES.replayed, said, true, { resultReason: onARow ? webNodePassRowReason(result) : undefined, nodeId: undefined, assumed, actionability }, true, readRows(payload, where, ranWhere), webNodePageChanges(node, before, after), moved?.route);
  // A read's outputs, on the ports the Flow's own node fills, for the test's later steps to read (D6, t646).
  const outputs = replayedReadOutputs(node.actionType, resolvedParameters, payload, captureData);
  // A list read's rows and command, so a later pass whose row went stale can read it again (`./retries/replayed-reads.ts`, t786).
  const rows = node.actionType === EXTRACT_LIST_ACTION && Array.isArray(outputs?.records) ? outputs.records.filter((row): row is JsonObject => isJsonRecord(row)) : undefined;
  if (rows !== undefined) webNodeReplayedReads(run).remember({ command: { actionType: node.actionType, parameters: ran }, parameters: resolvedParameters, rows });
  const completed = webListReadRecordSchema(node.definitionId, resolvedParameters, withNodeOutputs(replayed, captureData === undefined ? outputs : undefined));
  return captureData === undefined ? completed : automationStudioDatasetCaptureData.attach(completed, captureData, outputs ?? {}, "read");
}

/**
 * What a replayed read carries on its node's ports, as the Flow's run fills
 * them: a list read's rows on `records`, as its capture saves them (D6), and the
 * single-value read's value on `value` (t646), so a later step of the build's
 * test that reads `$step.<label>.value` resolves as it will when the Flow runs.
 *
 * The Flow's run copies that value from the dispatched answer at the port's
 * `resultPath`, `result.extracted` (`../../../output-nodes/extract/value-port.ts`);
 * the dispatch's `result` is the client's own answer, which is what a replay
 * holds here, so the value is its `extracted`. An answer with none -- a
 * sensitive control, whose value the gateway mapping drops -- carries nothing,
 * as the Flow's port is left empty. Every other step carries no outputs.
 */
function replayedReadOutputs(actionType: string, parameters: JsonObject, payload: JsonValue | undefined, data?: AutomationStudioDatasetCaptureDataValue): JsonObject | undefined {
  if (actionType === EXTRACT_LIST_ACTION) return flowRows(parameters, payload);
  if (actionType === EXTRACT_ACTION && data !== undefined) {
    const row = data.records[0];
    return row !== undefined && Object.hasOwn(row, "value") ? { [WEB_AUTOMATION_EXTRACT_VALUE_PORT.id]: row.value! } : undefined;
  }
  if (actionType !== EXTRACT_ACTION || !isJsonRecord(payload) || !Object.hasOwn(payload, "extracted")) return undefined;
  const value = payload.extracted;
  return value === undefined ? undefined : { [WEB_AUTOMATION_EXTRACT_VALUE_PORT.id]: value };
}

/**
 * A replayed step that failed, on the page it failed on, quoting what that page
 * wrote since `before` when there is a `before` to compare with
 * (`./press-effect/notice.ts`).
 */
async function failedOnPage(run: WebNodeRun, said: string, about: WebNodeReplayFacts, before: Parameters<typeof webNodePageNotice>[0]): Promise<WebLlmEvidenceToolExecution> {
  const page = await replayPage(run);
  return answerOnPage(run, page, { code: REPLAY_RESULT_CODES.failed, said, acted: true, about, notice: webNodePageNotice(before, page) });
}

/**
 * A replayed list read whose list never appeared: `unreproducible` when the
 * page stands somewhere other than the page the read read, as a missing
 * control is (`./missing-target.ts`), and `failed` on its own page or where
 * either page is unknown, exactly as before.
 *
 * Live run `run-muwao5n4-44977b2a` (lane D, D2-2): an amend decision dropped
 * both navigations to the requests page, the test ran the request listing on
 * the home feed, and the answer `failed` told the model to correct the read's
 * argument -- where the fault was the steps before it, which no longer reach
 * the page it read. On its own page a list that never appeared is the read's
 * own fault, and it fails. Never `remembered`: a read changes nothing a site
 * could remember.
 */
async function listNeverAppeared(run: WebNodeRun, about: WebNodeReplayFacts, failure: string): Promise<WebLlmEvidenceToolExecution> {
  const page = await replayPage(run);
  const from = isJsonRecord(run.request.value.from) ? run.request.value.from : undefined;
  const readOn = typeof from?.location === "string" && from.location !== "" ? from.location : undefined;
  if (page !== undefined && readOn !== undefined && page.evidence.location !== readOn) {
    return answerOnPage(run, page, {
      code: REPLAY_RESULT_CODES.unreproducible,
      said: `the step did not run (${failure}): its list never appeared, and this is not the page it read, so the steps before it no longer reach that page`,
      acted: true,
      about
    });
  }
  return answerOnPage(run, page, { code: REPLAY_RESULT_CODES.failed, said: `the step did not run (${failure})`, acted: true, about, notice: webNodePageNotice(undefined, page) });
}

/**
 * Whether the page read before a replayed press shows, beyond doubt this
 * domain can see, that the press's target is gone from the page the step acted
 * on.
 *
 * Every condition leans towards pressing, because pressing is today's answer
 * and costs only the wait: the read must be whole (`truncated` false), stand at
 * the location the step recorded, carry a selector no element of the read has,
 * and, where the step's identity names its words, show no element with those
 * words -- the extension finds a control by its identity when the selector has
 * moved (`content/action-runtime/resolve-target.ts`), so the same words under
 * another selector may still be the target. A step with no identity, an
 * identity with no words, or a step with no selector, is pressed: with no words
 * to rule the target out by, a read that names selectors differently (a shadow
 * host, a list that moved) would answer `remembered` for a target still there,
 * and the test would pass a step it never pressed.
 */
function targetAbsentBefore(before: WebLlmSnapshotBinding, parameters: JsonObject, value: JsonObject): boolean {
  const from = isJsonRecord(value.from) ? value.from : undefined;
  if (before.evidence.truncated || typeof from?.location !== "string" || before.evidence.location !== from.location) return false;
  const selector = parameters.selector;
  if (typeof selector !== "string" || selector === "" || [...before.selectors.values()].includes(selector)) return false;
  if (!isJsonRecord(parameters.element)) return false;
  const identity = parameters.element;
  const words = [identity.visibleText, identity.accessibleName, identity.label].filter((entry): entry is string => typeof entry === "string").map(spoken).filter((entry) => entry !== "");
  if (words.length === 0) return false;
  return !before.evidence.elements.some((element) =>
    [element.name, element.label, element.text, element.ownText, element.readable].some((shown) => typeof shown === "string" && words.includes(spoken(shown))));
}

/** Words as compared: case and spacing aside. */
function spoken(words: string): string {
  return words.replace(/\s+/gu, " ").trim().toLowerCase();
}

/** How many rows a reading node's payload holds: the longest list it carries. */
export function webNodeRecordCount(payload: JsonValue | undefined, depth = 0): number | undefined {
  if (payload === undefined || payload === null || depth > MAX_PRODUCED_DEPTH) return undefined;
  if (Array.isArray(payload)) return payload.length;
  if (typeof payload !== "object") return undefined;
  let longest: number | undefined;
  for (const entry of Object.values(payload)) {
    const found = webNodeRecordCount(entry as JsonValue, depth + 1);
    if (found !== undefined && (longest === undefined || found > longest)) longest = found;
  }
  return longest;
}

/** Whether a recorded location is one this domain will navigate back to. */
function isHttpLocation(location: string): boolean {
  try {
    const url = new URL(location);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
