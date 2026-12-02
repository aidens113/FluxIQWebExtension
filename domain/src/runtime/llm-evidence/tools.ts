// The web domain binds automatic current-view delivery and library actions into Core.
// Model tools cannot inspect, describe or capture. Only retained list previews
// can be expanded; complete private evidence still resolves actions and replay.

import type { FluxIQ } from "fluxiq";
import type { WebAutomationLlmEvidenceRuntime } from "./runtime-contract";
import { AUTOMATION_STUDIO_ACTION_CONSEQUENCES, automationStudioEvidenceBuildScope, readAutomationStudioDatasetCaptureRecords } from "fluxiq/automation";
import type { JsonObject, JsonValue } from "fluxiq/core";
import { WEB_AUTOMATION_DOMAIN_ID } from "../../constants";
import { isEligibleWebSession, leasedWebSessionId } from "../web-sessions";
import { WEB_AUTOMATION_STRUCTURE_DETECTION_CAPABILITY_ID } from "../capabilities";
import { webDefinitionFieldAdmission } from "../definition-fields";
import {
  assertActive,
  captureEvidence,
  pageRefusal,
  selectSession,
  toolExecution,
  toolMetadata,
  type WebLlmEvidenceGateway,
  withCallStates,
  withPersonNeeded,
  type WebLlmEvidenceToolExecution,
  type WebLlmEvidenceToolRequest
} from "./capture";
import {
  webAutomationExplorationRefusalClassifier,
  webAutomationRecoveryHarnessOptionBundle
} from "./harness-options";
import { WEB_LLM_DENIED_EVIDENCE_KEYS } from "./denied-keys";
import { projectWebJudgeEvidence } from "./judge-evidence";
import { WEB_LLM_VIEW_KEYS } from "./observed-state";
import { WEB_LLM_SYSTEM_INSTRUCTIONS } from "./system-instructions";
import { WEB_FLOW_SCRIPT_EXAMPLES } from "./script-examples";
import { WEB_FLOW_SCRIPT_GUIDANCE } from "./script-guidance";
import { evidenceLocation, safeEvidenceUrl } from "./location";
import { createWebNodeArrivals, createWebNodeHeldLiterals, createWebNodeOwnLayers, createWebNodeShownAddresses, createWebNodeStandingChoices, runWebOutputNode, webStandingChoiceAt, webLlmCallWords, webObservationNodeId, webRunnableNode, webRunnableNodeIds, WEB_NAVIGATION_ACTION } from "./node-run";
import {
  createWebLlmTargetPackets,
  resolveWebPlanNodeParameters,
  webLlmPrintedTargetHandles,
  WEB_LLM_ROW_CONTEXT_KEYS
} from "./plan-resolution";
import { publishedWebLlmPage, webLlmPageRetentionKey, webLlmResultRetentionKey, WEB_LLM_MODEL_VIEW_ALLOWANCE } from "./page-view";
import { createWebLlmRetainedViews } from "./page-view/retained";
import { present } from "./present";
import { webLlmFullPage } from "./full-page";
import { observeWebLlmResult } from "./result-observation";
import { observeWebStartState } from "./start-state";
import { webLlmClearedControlHandles } from "./way-out-handles";
import { createWebAutomationClearedWayOuts, webAutomationBuildStateSource, webAutomationClearedWayOutsOf, type WebAutomationClearedWayOuts } from "../../cleared-way-outs";
import { createWebNodeBuildStatePersistence, webNodeBuildOf, webNodeBuildSlot, webNodeBuildStateDiagnostic, type WebNodeBuildStateSource } from "./node-run/build-state";
import { createWebNodePrintedHandles } from "./node-run/printed-handles";
import { webFailureRepairParameters } from "./repairable-parameters";
import { webLlmTargetsUnchanged } from "./target";
import { canonicalWebLlmTargetHandle } from "./handle-spelling";
import { createWebLlmStableTargetHandles, WEB_LLM_TARGET_HANDLE_PATTERN } from "./stable-handles";
import {
  createWebLlmExtractionHandles,
  detectRepeatingStructure
} from "./structure";
import {
  sanitizeWebLlmSnapshotWithBindings,
  WEB_LLM_EVIDENCE_SCHEMA_VERSION,
  type WebLlmPageEvidence,
  type WebLlmSanitizeOptions,
  type WebLlmSnapshotBinding
} from "./sanitize";
import { projectWebRepairCandidates, validateWebRuntimeTargetOverrideEvidence } from "./target";
import { createWebLlmRepeatedRefusals } from "./repeated-refusal";
import { recoverable, RecoverableToolRejection, rejectionDetail, toolRejection } from "./tool-rejection";
import { boundedIdentifier, jsonRecord } from "./untrusted-json";
import { createWebNodeFrozenExecution, webNodeFinalGateway } from "./node-run/frozen-execution";
import { webPressSelfChangeWatch } from "./node-run/press-effect";
import {
  webLlmToolRejectionResultCode,
  WEB_LLM_DETECT_STRUCTURE_TOOL_ID,
  WEB_LLM_DESCRIBE_ELEMENT_TOOL_ID,
  WEB_LLM_RUN_NODE_TOOL_ID
} from "./vocabulary";

export type { WebAutomationLlmEvidenceRuntime, WebLlmFailureEvidenceRequest, WebLlmStateDigestRequest } from "./runtime-contract";

// A handle the authoring tools issue: numbered for the whole Flow, so up to six
// digits (`./stable-handles.ts`), and read in either spelling, `tN` or `target.N`.
const TARGET_HANDLE_PATTERN = WEB_LLM_TARGET_HANDLE_PATTERN;

/**
 * How many shown pages' structured packets are kept so a later repair can check
 * the handle it names against the elements the model was shown, and put the
 * selector hint back. Small on purpose: this is a convenience for the
 * in-flight diagnosis, not a store. Failure pages get a window of their own:
 * the target check always needs the failure page, while an exploration returns
 * any number of pages and Core carries only the newest to the repair, so the
 * oldest explored one is the one to let go.
 *
 * Since t223 the model reads a page as the compact view, which has no element
 * objects to check a handle against, so a page that was let go cannot be
 * checked at all and is refused as unrecognized rather than guessed at. The
 * window was 8 while a let-go packet still resolved on its own fingerprint; it
 * is now Core's default exploration budget of 24 actions
 * (`AS/runtime/recovery/exploration-budget.ts`), so a recovery of default
 * length can name a handle from any page it was shown.
 */
const RETAINED_SHOWN_PACKETS = 24;

export function createWebAutomationLlmEvidenceRuntime(
  sessions: WebLlmEvidenceGateway,
  clearedWayOuts: WebAutomationClearedWayOuts = createWebAutomationClearedWayOuts(),
  // Core's durable build state, where each build's memories are written through
  // (`./node-run/build-state/`, t728). None: they live in this process alone.
  buildState: WebNodeBuildStateSource = () => undefined,
  viewOptions: { tokenAllowance?: number; estimateTokens?: (text: string) => { estimatedTokens: number; method: string } } = {}
): WebAutomationLlmEvidenceRuntime {
  // Every command a build sends goes out through this gateway, so a click or a
  // navigation the model runs carries the same room to wait out a robot check
  // that clears by itself as the Flow's own (`actions/check-wait.ts`).
  const gateway = webNodeFinalGateway(sessions);
  // The passive readers -- a result check, the start state, a post-failure
  // capture -- read a check page as a page: a failed one throws in Core's
  // engine, so they go out as they always did, without the check allowance
  // (`actions/check-wait.ts`).
  const passiveGateway = sessions;
  const frozenExecution = createWebNodeFrozenExecution();
  // Which node one free look runs, read from this domain's own definitions
  // rather than named here (`./node-run/catalog.ts`).
  const observationNode = webObservationNodeId();
  const arrivalNode = webRunnableNodeIds().find((id) => webRunnableNode(id)?.actionType === WEB_NAVIGATION_ACTION);
  const returnedEvidence = new Map<string, WebLlmSnapshotBinding>();
  // One model-view allowance for the page view's lists and a read's rows (`./page-view/lean/allowance.ts`, t1122).
  const viewAllowance = {
    tokenAllowance: viewOptions.tokenAllowance ?? WEB_LLM_MODEL_VIEW_ALLOWANCE.tokenAllowance,
    estimateTokens: viewOptions.estimateTokens ?? WEB_LLM_MODEL_VIEW_ALLOWANCE.estimateTokens
  };
  const retainedViews = createWebLlmRetainedViews(viewAllowance);
  const extractionHandles = createWebLlmExtractionHandles();
  // Every capture and act it records also feeds what the run sees a page change by itself (`./node-run/press-effect/self-change/`, t1043).
  const targetPackets = webPressSelfChangeWatch(createWebLlmTargetPackets({ publication: "explicit" }));
  // A handle keeps naming the control it named across recaptures of one page
  // (see ./stable-handles.ts). Every authoring capture goes through it, including
  // the ones the model is not shown, so a press's before-and-after comparison
  // and its target binding read the same numbering as the packet.
  const stableHandles = createWebLlmStableTargetHandles();
  // What this runtime last refused each (build, tool) with, so an answer that
  // repeats says so instead of arriving as a new one (`./repeated-refusal.ts`).
  const repeatedRefusals = createWebLlmRepeatedRefusals();
  // Each build is the one Core frames the call with (`./node-run/build-state/`),
  // and every memory below is written through to Core's store as it changes.
  const persistence = createWebNodeBuildStatePersistence(buildState);
  // The handles each build's model was shown, with their numbering, so a restarted host neither refuses one nor
  // lets one name another control (`./node-run/printed-handles/`, t1122).
  const printedHandles = createWebNodePrintedHandles(persistence, { stable: stableHandles, targets: targetPackets });
  // Whether each build told a start location has navigated there yet, so a tab
  // that was already open does not count as arrival (`./node-run/arrival.ts`).
  const arrivals = createWebNodeArrivals(persistence);
  // Where each build has been shown it can go, which is where it may navigate
  // (`./node-run/shown-addresses.ts`). Fed from every packet shown, below.
  const addresses = createWebNodeShownAddresses(persistence);
  // Which layers a press of each build opened, so closing one is a step of the
  // Flow and not an interruption (`./node-run/own-layers/memory.ts`).
  const layers = createWebNodeOwnLayers(persistence);
  // What the Flow each continuing round holds, which a rerun keeps without the model writing it (`./node-run/held-literals/`).
  const held = createWebNodeHeldLiterals(persistence);
  // The options each build has seen standing chosen on each page, by the page's typed state, so a press states those
  // standing as it found the page, out of view or not (`./node-run/standing-choices/`, t1023). Fed from every look below.
  const choices = createWebNodeStandingChoices(persistence);
  // What finds a control this look showed chosen again, as the look just remembered resolves it (t1030).
  const chosenAt = (input: WebLlmEvidenceToolRequest, snapshot: WebLlmSnapshotBinding) => (handle: string) =>
    webStandingChoiceAt(targetPackets.resolveObservedOn({ projectId: input.projectId, flowId: input.flowId }, handle, snapshot.evidence.location));
  const stable = (request: WebLlmEvidenceToolRequest, binding: WebLlmSnapshotBinding): WebLlmSnapshotBinding =>
    stableHandles.restamp({ projectId: request.projectId, flowId: request.flowId }, binding);
  // Every packet an authoring tool shows the model: kept for the next repair
  // (`retain`), for the next press or detection, and for resolving the plan.
  const shown = (input: WebLlmEvidenceToolRequest, sessionId: string, snapshot: WebLlmSnapshotBinding): void => {
    returnedEvidence.set(evidenceScope(input, sessionId), snapshot);
    targetPackets.remember({ projectId: input.projectId, flowId: input.flowId }, snapshot);
    addresses.saw(webNodeBuildOf(input).build, snapshot);
    choices.seen(webNodeBuildOf(input).build, snapshot.evidence, chosenAt(input, snapshot));
  };
  // The look a node run takes before it acts, which the model is not shown. Cut
  // short, its controls join the page's handles without forgetting any the
  // model was shown. A detection binds a handle through it as a press does,
  // where the last shown packet does not hold that handle (t903).
  const looked = (input: WebLlmEvidenceToolRequest, snapshot: WebLlmSnapshotBinding): void => {
    targetPackets.rememberLook({ projectId: input.projectId, flowId: input.flowId }, snapshot);
    addresses.saw(webNodeBuildOf(input).build, snapshot);
    choices.seen(webNodeBuildOf(input).build, snapshot.evidence, chosenAt(input, snapshot));
  };
  // Keyed by the page as the model read it (`./page-view/retention-key.ts`),
  // because Core hands that page back to `validateTargetOverrideEvidence`
  // without the project or flow it came from, and the page has no elements of
  // its own to check a handle against.
  const failurePackets = new Map<string, WebLlmSnapshotBinding>();
  const toolPackets = new Map<string, WebLlmSnapshotBinding>();
  // `shownAs` is the result the model read the packet through when it was not
  // the page itself -- a search's matches or one element's description -- so
  // a repair naming a handle from it finds the packet behind it.
  const retainIn = (window: Map<string, WebLlmSnapshotBinding>) => (binding: WebLlmSnapshotBinding, shownAs?: JsonObject): WebLlmSnapshotBinding => {
    keepNewest(window, webLlmResultRetentionKey(shownAs) ?? webLlmPageRetentionKey(publishedWebLlmPage(binding.evidence)), binding);
    return binding;
  };
  const retain = retainIn(toolPackets);
  const retainFailure = retainIn(failurePackets);
  // The structured packet behind a page, search or description as the model read it. Equal keys describe equal pages, so a packet from either window fits.
  const retainedFor = (evidence: JsonObject): WebLlmSnapshotBinding | undefined => {
    const key = webLlmResultRetentionKey(evidence);
    return key === undefined ? undefined : failurePackets.get(key) ?? toolPackets.get(key);
  };
  return {
    domainId: WEB_AUTOMATION_DOMAIN_ID,
    observeResult: (input) => observeWebLlmResult(
      (request) => captureEvidence(passiveGateway, selectSession(gateway.eligibleSessionIds()),
        { ...request, toolId: "web.result_observation", value: {} }, request.signal, undefined, { includeHidden: true }), input),
    clearedControlHandles: webLlmClearedControlHandles({ wayOuts: clearedWayOuts, stable: (scope, binding) => stableHandles.restamp(scope, binding), remember: (scope, binding) => targetPackets.rememberLook(scope, binding, "told") }),
    // The page a build began on and what differs from it now (t462): the same
    // passive capture, so nothing is restamped, retained or shown.
    startState: (input) => observeWebStartState(
      (request) => captureEvidence(passiveGateway, selectSession(gateway.eligibleSessionIds()),
        { ...request, toolId: "web.start_state", value: {} }, request.signal, undefined, { includeHidden: true }), input),
    // Declared once, in `./denied-keys.ts`, because what a reading node read
    // is held to the same list before it is ever returned.
    deniedEvidenceKeys: WEB_LLM_DENIED_EVIDENCE_KEYS,
    projectJudgeEvidence: projectWebJudgeEvidence,
    judgeEvidenceVersion: 1,
    // The page and a read's rows, each replaced only by a newer one of its kind (`./observed-state/`).
    observedStateKeys: WEB_LLM_VIEW_KEYS,
    // Deprecated internal host compatibility. Core never offers or invokes this callback as a model tool.
    pageChannel: {
      member: "pageView",
      fullPage: webLlmFullPage({
        capture: (request) => captureEvidence(gateway, selectSession(gateway.eligibleSessionIds()), { ...request, toolId: "core.full_page", value: {} }, request.signal, undefined, { includeHidden: true }),
        restamp: (request, binding) => stable({ ...request, toolId: "core.full_page", value: {} }, binding),
        keep: (request, binding, shownPage) => {
          retain(binding, shownPage);
          looked({ ...request, toolId: "core.full_page", value: {} }, binding);
          targetPackets.printed({ projectId: request.projectId, flowId: request.flowId }, shownPage);
        }
      })
    },
    // Core carries this domain's newest whole view through observedStateKeys.
    // A live read's kept rows, so a repair's rerun of a blamed read is compared
    // with the rows Core's check named, not only a replay's (R3-3, live run `run-mux6naez-6c20f26e`).
    readRowsKey: "read.extracted",
    // The card a press was built on, which a repeat replaces with each kept row (`./plan-resolution/row-context-keys.ts`).
    rowContextKeys: WEB_LLM_ROW_CONTEXT_KEYS,
    // Placed by Core in the system message of every model request (t237).
    systemInstructions: WEB_LLM_SYSTEM_INSTRUCTIONS,
    flowScriptExamples: WEB_FLOW_SCRIPT_EXAMPLES,
    flowScriptGuidance: WEB_FLOW_SCRIPT_GUIDANCE,
    // The options a runtime recovery may explore with, declared in full so
    // they carry their own availability, safety and stages and never reach
    // Flow authoring. `same_scope` is the safe default and matches what the
    // authoring `navigate` tool below already enforces; a per-run allowlist
    // is per-exploration, so threading one needs the coordinator, not this
    // line. Their captures are numbered by the run's stable handles, as every authoring capture is, so a recovery's
    // pages and `core.full_page` print the same handle for an element (t1042).
    harnessOptions: webAutomationRecoveryHarnessOptionBundle({
      gateway,
      scopePolicy: { kind: "same_scope" },
      retainSelectors: retain,
      extractionHandles,
      restamp: (scope, binding) => {
        const numbered = stableHandles.restamp(scope, binding);
        targetPackets.rememberLook(scope, numbered);
        return numbered;
      },
      authorizeTarget: (scope, target, location) => targetPackets.resolveOn(scope, target, location).ok,
      projectEvidence: (scope, sessionId, evidence, binding) => {
        const projected = retainedViews.project({ projectId: scope.projectId, flowId: scope.flowId, sessionId }, evidence, binding);
        targetPackets.printed(scope, projected);
        return projected;
      }
    }),
    // How Core reads a refusal without learning any of this domain's result
    // codes.
    classifyRefusal: webAutomationExplorationRefusalClassifier,
    // The chat's words for each call: the control a handle names, and what is typed or looked for.
    describeCall: (input) => webLlmCallWords(input, (scope, handle) => targetPackets.resolve(scope, handle, undefined)),
    // Preview expansion reads retained data only; legacy extraction detects its own list internally.
    tools: [{
      toolId: "web.show_more",
      description: "Show the next token-sized range of captured records from one shortened LIST. Use the data already shown first. Copy source, list and the next start cursor exactly from the current view. The new range replaces the previous one; any captured record is reachable by its zero-based start index. Reads retained data only, never recaptures the browser and never becomes a Flow step. Counts refer to captured records, not the site's total.",
      inputSchema: { type: "object", properties: { source: { type: "string" }, list: { type: "string", pattern: TARGET_HANDLE_PATTERN }, start: { type: "integer", minimum: 0 } }, required: ["source", "list", "start"], additionalProperties: false },
      effect: "observe"
    }],
    // One free look before the first paid decision, so the model's first
    // question is asked with the page already in front of it. The argument is
    // this domain's, not the model's, which is what makes it safe to take.
    // The library this domain answers for, and one free look before the first
    // paid decision so the model's first question is asked with the page
    // already in front of it. The look's argument is this domain's, not the
    // model's, which is what makes it safe to take. `runnable` is said on both
    // paths: a domain that offered no observation node still runs only these.
    // `arrival` is the node that moves the page, found by what it runs rather
    // than by name, and its `url` parameter: Core writes a build's start
    // location into it for the build's opening call.
    runsNodes: present<NonNullable<WebAutomationLlmEvidenceRuntime["runsNodes"]>>({
      initial: observationNode ? { node: observationNode, parameters: {}, consequences: [] } : undefined,
      arrival: arrivalNode ? { node: arrivalNode, parameter: "url" } : undefined,
      runnable: webRunnableNodeIds().filter((id) => webRunnableNode(id)?.actionType !== "web.dom.capture_snapshot")
    }),
    // Every call below reports the states it saw from its own captures
    // (`./capture.ts`, `withCallStates`), which is what makes this true.
    stateDigestsOnCalls: true,
    validateActionContinuation: (input) => retainedViews.validate({ projectId: input.projectId, flowId: input.flowId, sessionId: selectSession(gateway.eligibleSessionIds()) }, input),
    async executeTool(input) {
      assertActive(input.signal);
      boundedIdentifier(input.projectId, "projectId");
      boundedIdentifier(input.flowId, "flowId");
      boundedIdentifier(input.callId, "callId");
      const sessionId = selectSession(gateway.eligibleSessionIds());
      // The build Core frames this call with, and whether the call opens a round of it (`./node-run/build-state/`, t728).
      const { build, opening, coreMove } = webNodeBuildOf(input);
      // A new exploration's model has been told nothing yet, so no answer it
      // gets repeats one an earlier exploration's model got (`./repeated-refusal.ts`).
      // Every round opens with Core's opening call, fresh or continuing, scoped or not.
      if (opening !== undefined) repeatedRefusals.startedOver(webNodeBuildSlot(build));
      // A host restarted mid-build reads the build's memories back before any of them is consulted.
      await Promise.all([arrivals.restore(build), addresses.restore(build), layers.restore(build), held.restore(build), choices.restore(build), printedHandles.restore(build, { projectId: input.projectId, flowId: input.flowId })]);
      // Every way out of this call goes through here, because a refusal is
      // returned on one path and thrown on another: `node-run/run.ts` catches
      // its own and answers with it, while a detection and the resolver throw
      // past to the block below. A repeat that was only noticed on one of the
      // two would miss whichever half the next build spent itself on.
      //
      // It is also where the model reads every answer, so what the answer
      // printed -- a search's matches, a description, a node run's answer, a
      // detection's column `at` -- is what a candidate may name from it
      // (`./plan-resolution/target-packets.ts` `printed`, t378 W13). A refusal
      // hands back the handle the call named, which that does not print.
      //
      // The answer is also what carries, once this call's writes have gone out,
      // any build memory Core's store failed to keep (`finally`, below; t1124).
      const returned: { answer?: WebLlmEvidenceToolExecution } = {};
      const answered = (answer: WebLlmEvidenceToolExecution): WebLlmEvidenceToolExecution => {
        // A repeat is judged on what the call answered, before its page is
        // published under the capture's source: every capture has a source of
        // its own (`./page-view/retained/`), so the same refusal on the same
        // page would never read the same twice (t1120).
        const judged = repeatedRefusals.answered(webNodeBuildSlot(build), input.toolId, answer);
        returned.answer = judged;
        const binding = returnedEvidence.get(evidenceScope(input, sessionId));
        judged.evidence = retainedViews.project({ projectId: input.projectId, flowId: input.flowId, sessionId }, judged.evidence, binding);
        const evidence = judged.evidence;
        if (binding && typeof evidence === "object" && evidence !== null && !Array.isArray(evidence) && evidence.pageView !== null && evidence.pageView !== undefined) {
          retain(binding, judged.evidence as JsonObject);
        }
        targetPackets.printed({ projectId: input.projectId, flowId: input.flowId }, judged.evidence, judged.resultReason === undefined ? undefined : input.value);
        return judged;
      };
      // The page a detection read the state in, kept here because a detection
      // refuses by throwing, past the result it would have carried it on. A
      // node run reports its own states (`./node-run/run.ts`).
      let observed: WebLlmSnapshotBinding | undefined;
      try {
        const scope = automationStudioEvidenceBuildScope();
        const internal = scope === undefined || opening !== undefined || coreMove;
        const node = input.toolId === WEB_LLM_RUN_NODE_TOOL_ID ? webRunnableNode(input.value.node) : undefined;
        if (!internal && (input.toolId === WEB_LLM_DETECT_STRUCTURE_TOOL_ID || input.toolId === WEB_LLM_DESCRIBE_ELEMENT_TOOL_ID || input.toolId === "core.full_page" || node?.actionType === "web.dom.capture_snapshot")) {
          return answered(toolExecution({ ok: false, code: "web.look.retired", message: "Use the current view. Only a shortened LIST can be expanded with web.show_more." }, false, "web.look.retired"));
        }
        if (input.toolId === "web.show_more") {
          const scope = { projectId: input.projectId, flowId: input.flowId, sessionId };
          const evidence = retainedViews.expand(scope, input.value);
          const binding = retainedViews.binding(scope);
          if (evidence.ok === true && binding) retain(binding, evidence);
          return answered(toolExecution(evidence, false, evidence.ok === true ? "web.show_more.shown" : String(evidence.code)));
        }
        if (input.toolId === WEB_LLM_RUN_NODE_TOOL_ID) {
          return answered(await runWebOutputNode({
            gateway,
            sessionId,
            request: input,
            stores: { targets: targetPackets, extractions: extractionHandles },
            restamp: (binding) => retain(stable(input, binding)),
            shown: (binding) => shown(input, sessionId, binding),
            looked: (binding) => looked(input, binding),
            arrivals,
            addresses,
            layers,
            held,
            choices,
            frozenExecution,
            viewAllowance
          }));
        }
        if (input.toolId === WEB_LLM_DETECT_STRUCTURE_TOOL_ID) {
          const detected = await detectRepeatingStructure({
            gateway,
            sessionId,
            request: input,
            returned: returnedEvidence.get(evidenceScope(input, sessionId)),
            // A handle a page line or a description printed binds through the views and looks of this page, as a press's does (`./structure/detect.ts`, t903).
            targets: (handle, location) => targetPackets.resolve({ projectId: input.projectId, flowId: input.flowId }, handle, location),
            handles: extractionHandles,
            restamp: (page) => stable(input, page), // A stale handle's refusal names the element's current handle as shown (`./structure/detect.ts`, t477).
            observed: (page) => { observed = page; },
          });
          // It only observes, so the state it found is the state it left.
          return answered(withCallStates(detected, observed, observed));
        }
        throw new Error("web evidence tool is not registered");
      } catch (error) {
        if (error instanceof RecoverableToolRejection) {
          // A refusal the page caused carries the page: it is shown like any
          // other packet, so the handles on it -- the dialog's close button --
          // can be pressed next.
          const page = error.page === undefined ? undefined : retain(stable(input, error.page));
          if (page !== undefined) shown(input, sessionId, page);
          const refused = withCallStates(
            toolExecution(toolRejection(error.code, page?.evidence, error.detail), false, webLlmToolRejectionResultCode(error.code), undefined, undefined, undefined, error.failure, error.actionability),
            observed ?? page,
            page ?? observed
          );
          // A detection that met a robot check only looked, so it proposes
          // nothing: Core asks the person, and the model then looks afresh.
          return answered(error.personNeeded ? withPersonNeeded(refused, undefined) : refused);
        }
        throw error;
      } finally {
        printedHandles.saw(build, { projectId: input.projectId, flowId: input.flowId });
        // What this call changed in the build's memories is in Core's store before its answer is (never rejects).
        await persistence.settled();
        // A memory the store failed to keep, or would not give back, is said on the answer, where Core records the
        // call in the run (`./node-run/build-state/failure-diagnostic.ts`, t1124): the build's own, and the Flow's
        // cleared ways out (`../../cleared-way-outs/registry.ts`). A call that threw leaves them for the next call.
        const answer = returned.answer;
        if (answer !== undefined) {
          const failures = [...persistence.failed(build), ...clearedWayOuts.failed({ projectId: input.projectId, flowId: input.flowId })];
          const diagnostic = webNodeBuildStateDiagnostic(answer.diagnostic, failures);
          if (diagnostic !== undefined) answer.diagnostic = diagnostic;
        }
      }
    },
    async captureStateDigest(input) {
      assertActive(input.signal);
      boundedIdentifier(input.projectId, "projectId");
      boundedIdentifier(input.flowId, "flowId");
      boundedIdentifier(input.callId, "callId");
      const sessionId = selectSession(gateway.eligibleSessionIds());
      // A fresh capture, sanitized by the one path every packet goes through,
      // and then thrown away. It is deliberately not `retain`ed and not `shown`:
      // no model is ever given it, no handle it issues is ever resolvable, and
      // letting it into the packet windows would age out a packet the model
      // does read. No expected origin either -- an exploration action may
      // legitimately move the page, and this has to describe wherever it landed.
      const request = present<WebLlmEvidenceToolRequest>({
        referenceNow: undefined,
        projectId: input.projectId,
        flowId: input.flowId,
        callId: input.callId,
        toolId: input.toolId,
        value: {},
        permission: undefined,
        startLocation: input.startLocation,
        signal: input.signal,
      });
      // A build that was told where its Flow starts has had nothing opened for
      // it, so the state before its first step is no state at all. Answering
      // "nothing" leaves that step undigested, which the reduction reports;
      // throwing would make the step that goes there a recorded failure of
      // every such build, before the Flow had done anything wrong
      // (`AS/runtime/llm/evidence-loop.ts`: a hook that throws fails the step).
      //
      // The digest is the one every capture carries (`./state-digest/snapshot-states.ts`),
      // so what this answers and what a call reports on `stateDigests` for the
      // same page are one value by construction.
      //
      // A page behind a robot check is not a state anyone can read either, and
      // it is the person's to clear (`./capture.ts`), so it answers "nothing"
      // rather than failing the step it was asked about.
      try {
        return (await captureEvidence(gateway, sessionId, request, input.signal)).stateDigest;
      } catch (error) {
        if (error instanceof RecoverableToolRejection && error.personNeeded) return undefined;
        if (input.startLocation !== undefined && error instanceof RecoverableToolRejection && error.code === "page_unreadable") return undefined;
        throw error;
      }
    },
    async captureSanitizedFailureEvidence(input) {
      assertActive(input.signal);
      boundedIdentifier(input.projectId, "projectId");
      boundedIdentifier(input.flowId, "flowId");
      boundedIdentifier(input.runId, "runId");
      boundedIdentifier(input.failedAction.attemptId, "failedAction.attemptId");
      boundedIdentifier(input.failedAction.nodeId, "failedAction.nodeId");
      boundedIdentifier(input.failedAction.definitionId, "failedAction.definitionId");
      const sessionId = selectSession(gateway.eligibleSessionIds());
      const result = await passiveGateway.executeAction(sessionId, {
        actionType: "web.dom.capture_snapshot",
        parameters: {},
        metadata: {
          source: "llm-runtime-failure-evidence",
          domainId: WEB_AUTOMATION_DOMAIN_ID,
          projectId: input.projectId,
          flowId: input.flowId,
          runId: input.runId,
          attemptId: input.failedAction.attemptId,
          nodeId: input.failedAction.nodeId,
          definitionId: input.failedAction.definitionId,
        },
      });
      assertActive(input.signal);
      if (result.status !== "succeeded") throw new Error("web failure evidence snapshot capture failed");
      const payload = jsonRecord(result.payload, "web failure evidence action payload");
      // The whole page, as every packet is: a failure packet is no longer held
      // to a byte gate of its own (t200). It leaves as the compact view every
      // page leaves as (t223); the structured packet is retained under that
      // view's key, so the repair's target check reads the elements behind it.
      const binding = sanitizeWebLlmSnapshotWithBindings(payload.snapshot, present<WebLlmSanitizeOptions>({
        expectedOrigin: undefined,
        // Core's failed-action identity is an attempt, a node and a definition
        // id, and carries nothing about the control -- so this recapture marks
        // no target and says `failedTargetUnknown` rather than leaving the
        // model to read the silence as "the target is still there". What it
        // does carry is enough to name the parameters a repair fills, which
        // Core tells the model to fill from this packet; without them a correct
        // live repair was refused for guessing the key.
        failedAction: { repairParameters: webFailureRepairParameters({ definitionId: input.failedAction.definitionId }) },
      }));
      binding.evidence.repairCandidates = projectWebRepairCandidates(binding.evidence.elements, { definitionId: input.failedAction.definitionId });
      const publication = retainedViews.publish({ projectId: input.projectId, flowId: input.flowId, sessionId }, binding);
      retainFailure(binding, publication as unknown as JsonObject);
      return publication;
    },
    validateTargetOverrideEvidence(evidence, target, failedAction) {
      // A structured packet, as this domain handed them out before t223: its
      // own elements are what the handle is checked against, with no selector
      // hint, since no packet of that shape is retained any more.
      if (evidence.schemaVersion === WEB_LLM_EVIDENCE_SCHEMA_VERSION && Array.isArray(evidence.elements)) {
        return validateWebRuntimeTargetOverrideEvidence(evidence as WebLlmPageEvidence, target, failedAction, undefined);
      }
      // A page, search or description as the model read it. Judged before the
      // target: one this runtime did not retain is not one it can check,
      // whatever handles its text prints.
      const retained = retainedFor(evidence);
      if (retained === undefined) return { status: "absent", reason: "evidence_unrecognized" };
      const checked = validateWebRuntimeTargetOverrideEvidence(retained.evidence, target, failedAction, retained.selectors, retained.drawings);
      const printed = webLlmPrintedTargetHandles(evidence, new Set(retained.evidence.elements.map((element) => element.target)), "line_start");
      if (checked.status === "resolved" && Object.values(target.handles ?? {}).some((handle) => !printed.has(canonicalWebLlmTargetHandle(handle) ?? handle))) return { status: "absent", reason: "handle_not_issued" };
      return checked;
    },
    resolveExtractionHandle(input) {
      return extractionHandles.resolve({ projectId: input.projectId, flowId: input.flowId }, input.handle);
    },
    resolvePlanNodeParameters(input) {
      if (input.handleEvidence === undefined) return resolveWebPlanNodeParameters(input, { targets: targetPackets, extractions: extractionHandles });
      // A repair's step, from the one packet its model was shown (t429). A
      // packet this runtime did not keep -- let go, edited, or never issued --
      // gives its handles no meaning, and the step is refused, never saved raw.
      const retained = retainedFor(input.handleEvidence);
      if (retained === undefined) return Promise.resolve({ status: "refused", issueCodes: ["web.handle.unknown"] });
      const scope = { projectId: input.projectId, flowId: input.flowId };
      const targets = createWebLlmTargetPackets({ publication: "explicit" });
      targets.remember(scope, retained);
      targets.printed(scope, input.handleEvidence);
      return resolveWebPlanNodeParameters(input, { targets, extractions: extractionHandles });
    },
  };
}

/** Bind web-only evidence tools into Core's domain-neutral global LLM harness. */
export function bindWebAutomationLlmEvidenceRuntime(fluxiq: FluxIQ): void {
  fluxiq.programs.automationStudio.bindLlmEvidenceRuntime(createWebAutomationLlmEvidenceRuntime({
    readDatasetCaptureRecords: async (input) => {
      const actual = automationStudioEvidenceBuildScope();
      if (actual === undefined || actual.projectId !== input.projectId) throw new Error("capture.not_authorized");
      const reader = fluxiq.programs.automationStudio.runDatasets.datasetCaptureReader(actual.projectId);
      return await readAutomationStudioDatasetCaptureRecords(present<Parameters<typeof readAutomationStudioDatasetCaptureRecords>[0]>({ reader, recordsCapture: input.recordsCapture, datasetCaptures: input.datasetCaptures, signal: input.signal }));
    },
    eligibleSessionIds: () => eligibleWebSessionIds(fluxiq),
    structureDetectionSessionIds: () => eligibleWebSessionIds(fluxiq, WEB_AUTOMATION_STRUCTURE_DETECTION_CAPABILITY_ID),
    executeAction: async (sessionId, command) => {
      const session = fluxiq.programs.clientGateway.snapshot().sessions.find((candidate) => candidate.sessionId === sessionId);
      // A definition column the read only retains is left out for a client that cannot read it (`../definition-fields/admission.ts`).
      const admitted = webDefinitionFieldAdmission(command.actionType, command.parameters, session);
      if (admitted.status !== "admitted") return admitted;
      return await fluxiq.programs.automationStudioClientGateway.executeAction(sessionId, admitted.parameters === command.parameters ? command : { ...command, parameters: admitted.parameters });
    },
  }, webAutomationClearedWayOutsOf(fluxiq), webAutomationBuildStateSource(fluxiq)));
}


/** The sessions every evidence tool may use, narrowed to those that also declare `alsoDeclaring` when it is named. */
function eligibleWebSessionIds(fluxiq: FluxIQ, alsoDeclaring?: string): string[] {
  const leased = leasedWebSessionId();
  return fluxiq.programs.clientGateway.snapshot().sessions
    .filter((session) => leased === undefined ? session.managedHostId === undefined : session.sessionId === leased)
    .filter((session) => isEligibleWebSession(session, alsoDeclaring))
    .map((session) => session.sessionId);
}

/**
 * Keep `binding` as the newest entry, re-inserted when shown again, and let the
 * oldest go past the bound. The key is the page as the model read it, so two
 * captures that read the same are one entry, the newer one; a page that was
 * recaptured differently is another key.
 */
function keepNewest(window: Map<string, WebLlmSnapshotBinding>, key: string, binding: WebLlmSnapshotBinding): void {
  window.delete(key);
  window.set(key, binding);
  for (const oldest of window.keys()) {
    if (window.size <= RETAINED_SHOWN_PACKETS) break;
    window.delete(oldest);
  }
}

function evidenceScope(input: WebLlmEvidenceToolRequest, sessionId: string): string {
  return `${sessionId}\0${input.projectId}\0${input.flowId}`;
}

function requestedUrl(input: unknown): URL {
  try {
    return safeEvidenceUrl(input);
  } catch {
    return recoverable("invalid_input", why("not_a_url"));
  }
}

/** A target handle the model wrote, in the packets' spelling: `target.N` is read as `tN`. */
function boundedTargetHandle(input: unknown): string {
  const handle = canonicalWebLlmTargetHandle(input);
  if (handle === undefined) {
    return recoverable("invalid_input", rejectionDetail({ reason: "malformed_handle", target: typeof input === "string" ? input : undefined, instead: undefined, missing: undefined, requestId: undefined }));
  }
  return handle;
}

function exactToolKeys(input: JsonObject, allowed: string[]): void {
  const keys = new Set(allowed);
  const unexpected = Object.keys(input).some((key) => !keys.has(key));
  const missing = allowed.some((key) => !Object.prototype.hasOwnProperty.call(input, key));
  if (!unexpected && !missing) return;
  // The tool's own declared keys: what it takes, and all it takes.
  recoverable("invalid_input", rejectionDetail({
    reason: unexpected ? "unexpected_input_keys" : "missing_input_keys",
    target: undefined,
    instead: allowed,
    missing: undefined,
    requestId: undefined
  }));
}

/** A refusal whose reason is the whole of what the model needs. */
function why(reason: "another_origin" | "already_at_destination" | "not_a_url") {
  return rejectionDetail({ reason, target: undefined, instead: undefined, missing: undefined, requestId: undefined });
}
