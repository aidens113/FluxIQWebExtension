import { webHostFailure, webHostThrownFailure } from "../runtime/host-failure";
import { webActionabilityFromPayload, webActionabilityProperty } from "../actions/actionability";
import type { FluxIQ, OutputDispatchRequest, OutputDispatchResult } from "fluxiq";
import type { JsonObject } from "fluxiq/core";
import { automationStudioEvidenceBuildScope, automationStudioDatasetCaptureData, readAutomationStudioDatasetCaptureRecords } from "fluxiq/automation";
import { ClientGatewayCommandContext, ClientGatewayRequiredCommandContext } from "fluxiq/client-gateway";
import { webAutomationClearedCheckWaitValue } from "../actions/cleared-check-wait";
import { webAutomationCommandLasting } from "../actions/action-effect";
import { webAutomationClearedLayersValue } from "../actions/cleared-layers";
import { webAutomationHumannessRecordValue } from "../actions/humanness-record";
import { webAutomationObstructionValue } from "../actions/obstruction";
import { webToggleOutput, webToggleSignatureValue } from "../actions/toggle-signature";
import { webAutomationClearedWayOutsOf, type WebAutomationClearedWayOutFlow } from "../cleared-way-outs";
import { webAutomationInterruptedDispatchReading, webAutomationUnansweredOutcome } from "../client/interrupted-action";
import { outputTargetFromPayload, webAutomationOutputNodeId } from "../output-nodes";
import { pickWebAutomationSession } from "../runtime/web-sessions";
import { webDefinitionFieldAdmission } from "../runtime/definition-fields";
import { webAutomationCaptureReceipts, webAutomationRecordsCaptureRef, webAutomationReadRequiresCapture, webAutomationCanonicalCapturePayload, webAutomationExtractListRequestValue, webAutomationSelectCapturedRead } from "../actions/extraction";
import { webAutomationDerivedRecordOutput } from "../output-nodes/extract-list";

export async function dispatchWebAutomationOutput(
  fluxiq: FluxIQ,
  // `timeoutMs` is the time the client is given, sent as the gateway command's
  // own timeout when a caller has one: the runtime adapter passes its command's.
  // Core's IO output path has none, and a request without one sends none.
  request: OutputDispatchRequest<JsonObject> & { timeoutMs?: number }
): Promise<OutputDispatchResult<JsonObject>> {
  const required = Object.hasOwn(request, "commandContext");
  if (required) ClientGatewayRequiredCommandContext.assertRequired(request.commandContext!);
  const session = targetSession(fluxiq, request.metadata);
  const sessionId = session?.sessionId;
  if (!sessionId) { if (required) await ClientGatewayRequiredCommandContext.stop(request.commandContext!, "web.no_selected_session"); return { ok: false, outputId: request.outputId, error: "A single paired web-automation client must be selected before dispatching an output." }; }
  // A definition column the read only retains is left out for a client that cannot read it (`../runtime/definition-fields/admission.ts`).
  const admitted = webDefinitionFieldAdmission(request.outputId, request.payload, session);
  if (admitted.status !== "admitted") {
    if (required) await ClientGatewayRequiredCommandContext.stop(request.commandContext!, admitted.failure.code);
    return { ok: false, outputId: request.outputId, metadata: { sessionId }, status: admitted.status, error: admitted.message, payload: { status: admitted.status, message: admitted.message }, failure: admitted.failure };
  }
  const payload = admitted.parameters;
  try {
    const target = outputTargetFromPayload(payload);
    // Every command says whether its act can last, from this domain's effect floor (`../actions/action-effect/command-lasting.ts`).
    const command: { actionType: string; parameters: JsonObject; lasting: boolean; target?: JsonObject; timeoutMs?: number; metadata?: JsonObject } = {
      actionType: request.outputId,
      parameters: payload,
      lasting: webAutomationCommandLasting(request.outputId, payload)
    };
    if (webAutomationReadRequiresCapture(request.outputId)) command.metadata = { datasetCaptureRequired: true };
    if (target) command.target = target;
    if (request.timeoutMs !== undefined) command.timeoutMs = request.timeoutMs;
    const durable = required ? await fluxiq.programs.automationStudioClientGateway.executeAction(sessionId, command, { context: request.commandContext!, ...(request.signal ? { signal: request.signal } : {}) }) : undefined;
    if (durable && durable.status !== "completed") {
      await ClientGatewayRequiredCommandContext.stop(request.commandContext!, durable.status);
      // A required command whose outcome Core's ledger holds unknown -- its
      // answer never came and the browser could not say what became of it --
      // is reported with that record rather than thrown, so Core's run stops on
      // it as Outcome uncertain after checking the page (t427). A receipt whose
      // result is gone is not this dispatch's to read, and still throws.
      if (durable.status !== "outcome_unknown") throw new Error(`web.required_${durable.status}`);
      return unansweredResult(request.outputId);
    }
    const settled = durable ? durable.result : await fluxiq.programs.automationStudioClientGateway.executeAction(sessionId, command);
    const result = settled.payload === undefined ? settled : { ...settled, payload: webAutomationCanonicalCapturePayload(settled.payload) };
    // A command the browser lost in flight answers `interrupted` in its payload
    // (plan B3). It is restated in this domain's words as `unknown` and
    // uncertain, whatever the act: what it did is settled by Core looking at the
    // page, never here (`client/interrupted-action/`).
    const interrupted = webAutomationInterruptedDispatchReading(result.payload);
    const status = interrupted?.status ?? result.status;
    const reportedFailure = interrupted?.failure ?? result.failure;
    // Keep the existing invalid-original fallback path visible to the adapter;
    // an invalid supplied record must never become a new temporary admission.
    const failure = status === "succeeded" || status === "cancelled" ? undefined : webHostFailure(reportedFailure) ?? reportedFailure;
    const succeeded = status === "succeeded";
    const actionability = webActionabilityFromPayload(result);
    const targetControls: Pick<OutputDispatchResult<JsonObject>, "actionability"> = {};
    if (actionability !== undefined) targetControls.actionability = actionability;
    const message = interrupted?.message ?? stringValue(result.message);
    // A robot check that stood on the landed page and cleared by itself rides
    // the client's payload as `checkWait` (`actions/cleared-check-wait.ts`).
    // Core reads it as the result's own `clearedWait`, never off the payload, so
    // it is lifted here through the same bound; malformed or absent adds nothing.
    const clearedWait = webAutomationClearedCheckWaitValue(isRecord(result.payload) ? result.payload.checkWait : undefined);
    // A next-page step whose list has no next page answers `route: "ended"` on
    // the client's payload (`client/gateway-mapping.ts`). Core takes a
    // dispatched action's route from the top of the dispatch payload when the
    // node declares an output of that id (contract C1), so it is lifted there:
    // only that literal, and nothing otherwise. `runtime/adapter.ts` returns
    // this payload to Core as it is, so the runtime path carries it too.
    const route = isRecord(result.payload) && result.payload.route === "ended" ? "ended" : undefined;
    // A press with `ensureState` whose control already showed that state was not
    // pressed, and the client says `skipped: "already_in_state"` (t775). Core
    // reads it at the top of the dispatch payload it keeps as the attempt's
    // `outputs.result` (Core `executor/node-execution/already-in-state.ts`), so
    // it is lifted there like `route`: only a succeeded result, only that literal.
    // Left nested, Core never saw it and the skipped pass read as an ordinary press (t775-P).
    const skipped = succeeded && isRecord(result.payload) && result.payload.skipped === "already_in_state" ? "already_in_state" : undefined;
    // A press the client made in place that flipped its own control says what
    // it changed about it (`actions/types.ts` `toggle`, t787). Core records it
    // from a trial's attempt at the top of the attempt's `outputs.result`, as it
    // reads `skipped` (Core `flow-bootstrap/explored-toggles.ts`), so the Flow's
    // next revision of that step carries `ensureState` though its control was
    // never pressed while exploring. Lifted as `skipped` is, only on a success
    // that pressed, read through the signature's own reader, and told as an
    // explored press's toggle is (`actions/toggle-signature/output.ts`).
    const signature = succeeded && skipped === undefined && isRecord(result.payload) ? webToggleSignatureValue(result.payload.toggle) : undefined;
    const beforeSignature = signature !== undefined && isRecord(result.payload) ? webToggleSignatureValue(result.payload.toggleBefore) : undefined;
    const toggle = signature === undefined ? undefined : webToggleOutput(signature, beforeSignature);
    // What the extension's interference clearing pressed while this action ran
    // (`actions/cleared-layers.ts`). Core reads it from the top of the dispatch
    // payload, as it reads `route`, so it is lifted there: copied through its
    // closed vocabulary, never passed through. The way out each layer was
    // closed by stays here, kept under a reference Core carries instead
    // (`../cleared-way-outs/`, t470), and leaves the client's own result too.
    // Kept with the Flow the dispatch ran for, when it says which, so a restarted
    // host still names the way out for that Flow's trials and later runs (t728).
    const clearedLayers = coreClearedLayers(fluxiq, isRecord(result.payload) ? result.payload.clearedLayers : undefined, dispatchFlow(request));
    if (clearedLayers?.some((layer) => layer.wayOut !== undefined)) await webAutomationClearedWayOutsOf(fluxiq).settled();
    // What stood in the way (`actions/obstruction.ts`, CC7): lifted beside the
    // result so Core reads it from `outputs.result.obstruction`, with the node
    // definition a way out is pressed by named on each way that has a control.
    const obstruction = obstructionWithDefinition(isRecord(result.payload) ? result.payload.obstruction : undefined);
    // How the press was made above humanness 0 (`actions/humanness-record.ts`):
    // Core's Flow step log reads it at the top of the attempt's `outputs.result`
    // (Core `runtime/llm/step-log/flow-step.ts`), so it is lifted there as
    // `skipped` is, copied through its reader, on any status: a failed press
    // was still made that way. Left nested, no replay step ever recorded it
    // (t898). A result at level 0 carries none, and nothing is added.
    const humanness = isRecord(result.payload) ? webAutomationHumannessRecordValue(result.payload.humanness) : undefined;
    const outputPayload = compact({ status, message, result: isRecord(result.payload) && (clearedLayers || obstruction) ? { ...result.payload, ...(clearedLayers ? { clearedLayers } : {}), ...(obstruction ? { obstruction } : {}) } : result.payload, recordsCapture: isRecord(result.payload) ? webAutomationRecordsCaptureRef(result.payload.recordsCapture) : undefined, datasetCaptures: isRecord(result.payload) ? webAutomationCaptureReceipts(result.payload.datasetCaptures) : undefined, route, skipped, toggle, clearedLayers, obstruction, humanness });
    if (succeeded && webAutomationReadRequiresCapture(request.outputId)) {
      const owner = request.commandContext === undefined ? undefined : ClientGatewayCommandContext.owner(request.commandContext);
      const frame = automationStudioEvidenceBuildScope();
      if (owner !== undefined && frame !== undefined && owner.projectId !== frame.projectId) throw new Error("capture.not_authorized");
      const projectId = owner?.projectId ?? frame?.projectId;
      if (projectId === undefined) throw new Error("capture.trusted_scope_required");
      const recordsCapture = webAutomationRecordsCaptureRef(outputPayload.recordsCapture);
      const datasetCaptures = webAutomationCaptureReceipts(outputPayload.datasetCaptures);
      if (recordsCapture === undefined || !datasetCaptures?.length || datasetCaptures.some((receipt) => receipt.state !== "complete")) throw new Error("capture.complete_source_required");
      const reader = fluxiq.programs.automationStudio.runDatasets.datasetCaptureReader(projectId);
      const data = await readAutomationStudioDatasetCaptureRecords({ reader, recordsCapture, datasetCaptures, ...(request.signal === undefined ? {} : { signal: request.signal }) });
      if (data.sourceState !== "complete") throw new Error("capture.source_incomplete");
      if (request.outputId === "web.dom.extract_list") {
        const read = webAutomationExtractListRequestValue(payload.extractList);
        if (read === undefined) throw new Error("capture.read_request_required");
        const selected = webAutomationSelectCapturedRead(data, read, webAutomationDerivedRecordOutput(read).schema, read.now);
        automationStudioDatasetCaptureData.attach(outputPayload, selected.data, { records: selected.rows }, "read");
      } else automationStudioDatasetCaptureData.attach(outputPayload, data, {}, "read");
    }
    return {
      // `ok` stays the success flag; `status` is the command's own outcome, so
      // Core sees `timed_out` or `cancelled` rather than a bare failure.
      ok: succeeded,
      outputId: request.outputId,
      metadata: { sessionId },
      status,
      ...targetControls,
      payload: outputPayload,
      // Core's IO path builds the node message from `error` alone
      // (`failedDispatchResult`), so a command that failed with only a message
      // — the usual shape of a client-side timeout or cancellation — would
      // otherwise arrive with no reason. A success never gains an error.
      ...(result.error ? { error: result.error } : !succeeded && message ? { error: message } : {}),
      ...(failure ? { failure } : {}),
      ...(clearedWait ? { clearedWait } : {})
    };
  } catch (error) {
    if (required) { await ClientGatewayRequiredCommandContext.stop(request.commandContext!, "web.required_dispatch_failed"); throw error; }
    const result: OutputDispatchResult<JsonObject> = { ok: false, outputId: request.outputId, error: error instanceof Error ? error.message : "Web automation output dispatch failed." };
    const failure = webHostThrownFailure(error);
    if (failure !== undefined) result.failure = failure;
    const actionability = webActionabilityProperty(error);
    if (actionability !== undefined) result.actionability = actionability;
    return result;
  }
}

/**
 * The layers the client closed, as Core may hold them: each layer's two closed
 * words, its own name and the pressed control's name when the page gave them
 * (t516: what Core learns the interruption as a handler from), and in place of
 * the way out it pressed, the reference this domain kept it under (t470),
 * with the node definition a step pressing that way out runs
 * (`wayOutDefinitionId`, t516): Core names no domain's steps, and the handler
 * it learns presses the way out by that definition and the way out's handle.
 * Undefined when the client reported none.
 */
function coreClearedLayers(fluxiq: FluxIQ, reported: unknown, flow: WebAutomationClearedWayOutFlow | undefined): JsonObject[] | undefined {
  const wayOuts = webAutomationClearedWayOutsOf(fluxiq);
  return webAutomationClearedLayersValue(reported)?.map(({ kind, control, name, controlName, wayOut, id, controlRef }) => ({
    kind,
    control,
    ...(id === undefined ? {} : { id }),
    ...(name === undefined ? {} : { name }),
    ...(controlName === undefined ? {} : { controlName }),
    ...(wayOut === undefined ? {} : { wayOut: wayOuts.keep(wayOut, flow) }),
    // The durable target of the pressed way out (CC7, I1), only beside the node that presses it.
    ...(wayOut === undefined && controlRef === undefined ? {} : { wayOutDefinitionId: WAY_OUT_PRESS_DEFINITION_ID }),
    ...(controlRef === undefined ? {} : { controlRef: controlRef as JsonObject })
  }));
}

/** The obstruction the client reported, copied through its bounds, each way out that has a control naming the node that presses it. */
function obstructionWithDefinition(reported: unknown): JsonObject | undefined {
  const obstruction = webAutomationObstructionValue(reported);
  if (obstruction === undefined) return undefined;
  return {
    ...obstruction,
    dismiss: obstruction.dismiss.map((way) => (way.controlRef !== undefined && way.definitionId === undefined ? { ...way, definitionId: WAY_OUT_PRESS_DEFINITION_ID } : way))
  } as unknown as JsonObject;
}

/**
 * The Flow a dispatch ran for, when Core says: the owner of a required
 * command's context (a run's step), or the build Core frames an evidence call
 * with. Otherwise none, and a way out is kept in this process alone.
 */
function dispatchFlow(request: OutputDispatchRequest<JsonObject>): WebAutomationClearedWayOutFlow | undefined {
  if (request.commandContext !== undefined) {
    const owner = ClientGatewayCommandContext.owner(request.commandContext);
    return { projectId: owner.projectId, flowId: owner.flowId };
  }
  const scope = automationStudioEvidenceBuildScope();
  return scope === undefined ? undefined : { projectId: scope.projectId, flowId: scope.flowId };
}

/** The node definition the clearing's own press is, as a Flow step: the extension pressed the way out as a click does. */
const WAY_OUT_PRESS_DEFINITION_ID = webAutomationOutputNodeId("web.dom.click");

/** The dispatch result of a required command whose outcome stayed unknown (`../client/interrupted-action/unanswered-outcome.ts`). */
function unansweredResult(outputId: string): OutputDispatchResult<JsonObject> {
  const unanswered = webAutomationUnansweredOutcome();
  return {
    ok: false,
    outputId,
    status: unanswered.status,
    payload: { status: unanswered.status, message: unanswered.message },
    error: unanswered.message,
    failure: unanswered.failure
  };
}

/** The session an output is sent to: the requested one when it is eligible, else the only eligible one (`../runtime/web-sessions/pick-web-session.ts`). */
function targetSession(fluxiq: FluxIQ, metadata: JsonObject | undefined) {
  return pickWebAutomationSession(fluxiq.programs.clientGateway.snapshot().sessions, stringValue(metadata?.sessionId) || undefined);
}

function compact(value: Record<string, unknown>): JsonObject {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as JsonObject;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}
