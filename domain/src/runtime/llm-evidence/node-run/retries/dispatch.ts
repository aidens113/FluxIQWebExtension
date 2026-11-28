import { executeWebEvidenceAction } from "../../action-failure";
import { webAutomationReadRequiresCapture, webAutomationCanonicalCapturePayload } from "../../../../actions/extraction";
import { webNodeReadCaptureData, webNodeReadSelectionData } from "../read";
import { automationStudioDatasetCaptureData } from "fluxiq/automation";
import { readWebHostFailure, webHostAttemptFailure } from "../../../host-failure";
import { webAutomationResolvedActionEffect } from "../../../../actions/action-effect";
// A node a build runs against the live page -- while it explores, and while its
// own test runs replay the draft -- is dispatched under Core's default retries,
// the same ones a saved Flow's playback and a candidate trial get (t355).
//
// **The user's rule (2026-10-07):** every node retries automatically, even while
// exploring; a step must never fail on one too-early attempt or just give up.
// Until this file, `../run.ts` and `../replay.ts` sent each node once and handed
// the first answer to the model or the test. Lane A round 4
// (`run-muyrpbnk-fef374e7`, step 0014) is the case it was written against:
// crossborder's "Get coupons" press came back `page_busy_try_later` -- the page
// wrote "Network busy, please try again" -- and nothing tried again.
//
// **Two layers, one policy each, and neither is restated here.**
//
//  - Inside one attempt, the extension waits for the target to be actionable
//    after the page settles, and absorbs what was decided before anything was
//    dispatched -- a target not drawn yet, a layer over it, a disabled control
//    counting down -- bounded to about five seconds and never past the
//    command's own timeout (`apps/extension/src/content/action-runtime/recovery/`).
//  - Across attempts, Core's default: the first attempt and three retries, with
//    Core's waits and Core's act-twice gates
//    (`automationStudioDispatchWithNodeRetries`, reading
//    `AUTOMATION_STUDIO_DEFAULT_NODE_RETRY_POLICY`). This file only says how to
//    dispatch the node and how to read its answer.
//
// **A lasting act is checked, never blindly repeated, by the one definition
// playback uses (t361).** The node is described to Core as a saved Flow's web
// node is: a read says it reads (`effect: "observe"`), and a node that changes
// the page carries the consequences its call declared
// (`AUTOMATION_STUDIO_DECLARED_CONSEQUENCES_METADATA_KEY`), never a blanket
// "acts" marker. Each failure then carries this domain's statement about the
// act behind it (`../../../lasting-act-statement.ts`, the runtime adapter's
// own): a committing act -- a press, a key press, a dialog answer, typing that
// sends its form -- is `ambiguous` unless the failure shows nothing was
// dispatched. So Core holds back exactly what it holds back in playback: a
// committing act, or one whose call declared a lasting consequence, whose
// failure leaves its effect unknown. Plain typing, choosing, ticking,
// navigating and waiting keep the first attempt and three retries after any
// retryable failure, a read-back that did not match included; a press the page turned away before it landed
// (`effect: "unacted"` -- too fast, busy, not drawn yet, never delivered) is
// made again, because nothing happened to repeat. Until t361 every
// page-changing node was marked `effect: "mutate"` here, which held back
// typing and navigation too: a second definition, stricter than playback's.
//
// **An uncertain press says so (t359).** When a press's failure leaves its
// effect unknown, Core asks the caller's effect check when it gives one
// (`checkEffect`): a press that landed counts as done, one that did not is
// made again, and without an answer the press is not repeated and the result
// says `lastingAct: "uncertain"` so the caller can tell the model the step's
// outcome is uncertain rather than that it failed.
//
// **A stale target is found again, once (t786).** A caller that knows where
// its target came from passes `reacquire` (`./reacquire.ts`); Core asks it
// after the second failed retry on a target failure that never acted, and the
// remaining attempts go to what it found. Its outcome is on the answer.

import { AUTOMATION_STUDIO_DECLARED_CONSEQUENCES_METADATA_KEY, automationStudioDispatchWithNodeRetries, type AutomationStudioFailureRecord, type AutomationStudioLastingActCheck, type AutomationStudioNodeRetryReading } from "fluxiq/automation";
import type { JsonObject, JsonValue } from "fluxiq/core";
import { WEB_AUTOMATION_ACTION_TYPES, type WebAutomationActionType } from "../../../../actions/types";
import { webLastingActStatement } from "../../../lasting-act-statement";
import type { WebLlmEvidenceGateway } from "../../capture";
import { webAutomationExtractListReferenceNow } from "../../../../output-nodes/extract-list";
import { present } from "../../present";
import type { WebNodeRun } from "../context";
import { webNodeRetriedAnswer } from "./answer";
import { webNodeRetryReacquire, type WebNodeReacquire } from "./reacquire";
import { webNodeRetryWait } from "./wait";
import { webNodePageEffectCheck } from "./page-effect";
import type { WebLlmSnapshotBinding } from "../../sanitize";
import type { WebNodeDispatchCapture } from "../frozen-execution";

/** What the gateway answers one command with. */
export type WebNodeDispatchResult = Awaited<ReturnType<WebLlmEvidenceGateway["executeAction"]>>;

/**
 * The node's answer after its retries, how many times it was dispatched, and
 * how a lasting act whose effect the failure left unknown was settled: `landed`
 * (it counts as done) or `uncertain` (it was not made again). Absent otherwise.
 */
export type WebNodeRetriedDispatch = {
  result: WebNodeDispatchResult;
  attempts: number;
  /** Host control facts preserving uncertainty across every requested attempt. */
  failure?: AutomationStudioFailureRecord;
  lastingAct?: "landed" | "uncertain";
  /** What finding a stale target again came to, when Core asked (t786). */
  reacquire?: "found" | "gone" | "unmatched" | "unavailable";
};

/**
 * Dispatches one node command, and dispatches it again after each fault Core's
 * default policy absorbs. The answer is the last attempt's own, except where
 * an earlier attempt the site refused for now caused the later ones' failures
 * (`./answer.ts`, t741 C1): then it is that refusal, with the total attempts.
 *
 * `node` is the catalog's description of the node: its definition id,
 * whether running it changes the page, and the consequences the call declared
 * (`declared`, as the call wrote them: `[]` for none; absent on a read and on a
 * call that declared nothing). `noted`, when given, is the call's own record: it
 * is told how many attempts there were, and the page it holds as `found`, read
 * before the command went out, is what a lasting act whose answer was lost is
 * checked against when its declared check cannot say (`./page-effect.ts`, t1096);
 * `turns`, the lists whose page the command turns (`../list-pages/turned-lists.ts`),
 * makes a press on a list's Next a page turn there, as a Next page step is.
 * `reacquire`, when given, finds the node's stale target again (header, t786).
 */
export async function webNodeDispatchWithRetries(
  run: Pick<WebNodeRun, "gateway" | "sessionId" | "request">,
  node: { definitionId: string; effect: "observe" | "mutate"; declared?: JsonValue | undefined },
  command: { actionType: string; parameters: JsonObject; metadata: JsonObject },
  noted?: { attempts?: number; found?: WebLlmSnapshotBinding | undefined; turns?: readonly string[] | undefined },
  checkEffect?: AutomationStudioLastingActCheck<WebNodeDispatchResult>,
  reacquire?: WebNodeReacquire,
  capture?: WebNodeDispatchCapture
): Promise<WebNodeRetriedDispatch> {
  if (webAutomationReadRequiresCapture(command.actionType)) command = { ...command, metadata: { ...command.metadata, datasetCaptureRequired: true } };
  if (command.actionType === "web.dom.extract_list") {
    command = { ...command, parameters: webAutomationExtractListReferenceNow(command.parameters, run.request.referenceNow) };
  }
  // Every attempt's answer, in order, so a refusal that caused the later failures can answer for the node (`./answer.ts`).
  const answers: WebNodeDispatchResult[] = [];
  const outcome = await automationStudioDispatchWithNodeRetries<WebNodeDispatchResult>({
    node: { id: node.definitionId, definitionId: node.definitionId, metadata: nodeMetadata(node) },
    actionEffect: webAutomationResolvedActionEffect(command.actionType, command.parameters),
    // Core sends nothing more once the build is cancelled between attempts.
    dispatch: async () => {
      const send = () => run.gateway.executeAction(run.sessionId, command);
      const answer = await executeWebEvidenceAction(() => capture === undefined ? send() : capture.dispatch(command, send));
      if (answer.payload !== undefined) answer.payload = webAutomationCanonicalCapturePayload(answer.payload);
      if (answer.status === "succeeded") {
        const data = await webNodeReadCaptureData(run, command.actionType, answer.payload);
        if (data !== undefined) {
          const selected = command.actionType === "web.dom.extract_list" ? webNodeReadSelectionData(data, command.parameters, run.request.referenceNow) : { data, rows: data.records };
          automationStudioDatasetCaptureData.attach(answer, selected.data, { records: selected.rows }, "read");
          if (answer.payload !== undefined) automationStudioDatasetCaptureData.attach(answer.payload, selected.data, { records: selected.rows }, "read");
        }
      }
      answers.push(answer);
      return answer;
    },
    read: (result) => webNodeRetryReading(result, command),
    // The step's declared check first; where it cannot say, the page the call found against the page the act left (t1096).
    checkEffect: webNodePageEffectCheck(run, { actionType: command.actionType, pager: (noted?.turns?.length ?? 0) > 0 }, () => noted?.found, checkEffect),
    reacquire: reacquire === undefined ? undefined : webNodeRetryReacquire(run, command, reacquire, answers, capture),
    delay: webNodeRetryWait,
    signal: run.request.signal
  });
  // On the call's own record too, when one is given, so a refusal raised after the retries says how many there were.
  if (noted) noted.attempts = outcome.attempts;
  // A lasting act Core settled keeps the answer it settled on.
  const result = outcome.lastingAct === undefined ? webNodeRetriedAnswer(answers, outcome.result) : outcome.result;
  return present<WebNodeRetriedDispatch>({ result, attempts: outcome.attempts, failure: webHostAttemptFailure(answers, result, outcome.lastingAct), lastingAct: outcome.lastingAct, reacquire: outcome.reacquire });
}

/**
 * One answer as Core's policy reads it: success, or a failure carrying the
 * client's own record when it sent a well-formed one. A failure without one --
 * a bare `timed_out`, a dropped channel with no record -- is not guessed at,
 * so it is the answer.
 */
function webNodeRetryReading(result: WebNodeDispatchResult, command: { actionType: string; parameters: JsonObject }): AutomationStudioNodeRetryReading {
  if (result.status === "succeeded") return { ok: true };
  const failure = failureRecord(result.failure);
  if (!failure) return { ok: false };
  // With this domain's statement about the act behind it, as the runtime adapter states it for playback.
  const actionType = webActionType(command.actionType);
  return { ok: false, failure: actionType === undefined ? failure : webLastingActStatement(actionType, command.parameters, failure, failure) };
}

/**
 * The node as Core's act-twice gates read it, written as a saved Flow's web
 * node is: a read says it reads, and a node that changes the page carries only
 * the consequences its call declared -- the plain strings, `[]` for none --
 * under Core's own key. Never `effect: "mutate"`, which would make every
 * page-changing node a lasting act (`automationStudioNodeActLasts`).
 *
 * The trusted resolved actionEffect is passed separately to Core above; this
 * compatibility metadata cannot lower that floor.
 *
 * A call that declared nothing carries no key at all: `[]` is the author's
 * statement that nothing outlasts the step, and writing it for a call that
 * never said so put words in its mouth (1ea9b038). Neither ever unlocks a
 * second press: which acts commit is this domain's statement on the failure
 * record (`../../../lasting-act-statement.ts`), and Core holds a committing act
 * whose answer was lost whatever the step declared (t430).
 */
function nodeMetadata(node: { effect: "observe" | "mutate"; declared?: JsonValue | undefined }): JsonObject {
  if (node.effect === "observe") return { effect: "observe" };
  if (!Array.isArray(node.declared)) return {};
  const declared = node.declared.filter((entry): entry is string => typeof entry === "string" && entry !== "");
  return { [AUTOMATION_STUDIO_DECLARED_CONSEQUENCES_METADATA_KEY]: declared };
}

/** The command's verb when it is one of this domain's, which is when the domain can state anything about it. */
function webActionType(actionType: string): WebAutomationActionType | undefined {
  return (WEB_AUTOMATION_ACTION_TYPES as readonly string[]).includes(actionType) ? actionType as WebAutomationActionType : undefined;
}

/**
 * The client's record, taken only when it has the three fields the policy
 * decides on. It crossed the WebSocket from the browser, so it is read field by
 * field rather than trusted as a type.
 */
function failureRecord(value: unknown): AutomationStudioFailureRecord | undefined {
  return readWebHostFailure(value);
}
