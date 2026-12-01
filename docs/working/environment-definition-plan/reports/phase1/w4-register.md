# W4 registerEnvironment: report

Worker: worker-heavy (Opus), task t1113, brief `briefs/phase1/w4-register.md`.

Paths:
- CORE = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`
- FLUX = `CORE/packages/fluxiq/src`
- New code: `FLUX/framework/environments/`, called E below.

## Outcome

**Partial.** Done:

- `registerEnvironment(fluxiq, environment)` compiles a contracts `Environment` into all six of Core's registrations, plus one runtime bundle.
- Every test the brief lists passes.
- All four acceptance checks pass.

Two parts of the frozen design cannot hold against the real code. I stopped each one and did not route around it:

- **C1:** a model tool `<id>.<action>` never becomes a step of a framework-drafted Flow.
- **C2:** a bundle per runtime id. One bundle per domain is enforced, so an environment with more than one runtime is refused.

Both are described below, each with a proposal. Acceptance 5 and 7 depend on the lead's decision about C1.

## Public API as built

These are exported from `fluxiq/automation`, through `FLUX/framework/automation-service/public/index.ts`:

```ts
export { registerEnvironment, EnvironmentRegistrationError } from "../../environments/index.ts";
export { defineEnvironment, environmentNodeId, EnvironmentDefinitionError } from "@fluxiq/contracts/environment-nodes";
export type { Environment, EnvironmentAction, EnvironmentActionCall, EnvironmentActionReply, EnvironmentActionResult,
  EnvironmentActions, EnvironmentDefinition, EnvironmentNode, EnvironmentNodeAttributeMap, EnvironmentNodeAttributeValue,
  EnvironmentNodeAttributes, EnvironmentNodeCompare, EnvironmentNodeIdentity, EnvironmentRecordingEvent,
  EnvironmentRecordingMapper, EnvironmentScope, EnvironmentView, EnvironmentWords } from "@fluxiq/contracts/environment-nodes";
```

- `registerEnvironment(fluxiq: FluxIQ, environment: Environment): void`. It throws `EnvironmentRegistrationError`, whose message starts with a stable code. Every check runs before anything is registered, so a refusal leaves the instance as it was. The codes are:
  - `environment.register.several_runtimes`
  - `invalid_runtime`
  - `instance_taken`
  - `other_active_domain`
  - `domain_taken`
  - `io_taken`
  - `recording_taken`
  - `adapter_taken`
- `FluxIQ.runtimeBundles: AutomationStudioRuntimeBundles` is a new member in `FLUX/framework/index.ts`. It is one per instance and empty by default. The class's API is unchanged.
- `environmentScopeAllows(environment, view, scope): boolean` is exported from `E/index.ts` for t1114's use, not from `fluxiq/automation`.

## File map

All paths are under E. Every directory has an `index.ts` barrel. The largest source file is 102 lines.

| Directory | Files and what they hold |
| --- | --- |
| `names/` | `names.ts`: every id derived from `environment.id`, as `environmentNames`. |
| `client/` | `port.ts`: the `EnvironmentClientPort` type (sessions, events, execute).<br>`fluxiq-port.ts`: the port over `fluxiq.programs.clientGateway` and `automationStudioClientGateway`. |
| `views/` | `view-store.ts`: `EnvironmentViewStore`. It reads the gateway's `client.state_update` and `client.recording_event`, checks each view on arrival (shape, then `checkEnvironmentView`), keeps the newest good view per session, and forgets a session when it disconnects.<br>`client-session.ts`: picks the one ready session that has sent a view, and refuses when there are none or several.<br>`without-secrets.ts`: drops secret attribute values.<br>`view-digest.ts`<br>`is-view.ts`<br>`action-reply.ts`: `client.action_result` read into `EnvironmentActionReply`. |
| `targets/` | `saved-node.ts`: the identity-record reader.<br>`saved-parameters.ts`: node parameters converted to identity records.<br>`resolve-saved.ts`: saved targets found in a view by `matchEnvironmentNode`.<br>`action-command.ts`: builds `server.execute_action`. |
| `permission/` | `act-consequences.ts`: act class to Core consequences.<br>`lasting-acts.ts`: `action.lasting` plus `lastingAct(call)`.<br>`declaration.ts`: the gate's `AutomationStudioActionDeclaration`. |
| `dispatch/` | `dispatcher.ts`: the shared, no-model replay path for the IO outputs and the runtime adapter. |
| `domain/` | `domain-registration.ts`<br>`output-definition.ts`<br>`domain-io.ts` |
| `recording/` | `recording-domain.ts`<br>`recorded-act.ts`<br>`recording-mapper.ts` |
| `nodes/` | `definition.ts`: one node per action.<br>`matcher.ts`: the `ElementMatcher` over the identity engine.<br>`runtime.ts`: the `AutomationStudioNativeNodeRuntime`. |
| `adapter/` | `runtime-adapter.ts` |
| `evidence/` | `evidence-runtime.ts`: the binding.<br>`action-tools.ts`<br>`action-call.ts`<br>`show-more-call.ts`<br>`plan-parameters.ts`<br>`run-views.ts`: per-Flow `EnvironmentNodeIds` and `EnvironmentViewSession`.<br>`system-instructions.ts`<br>`refusal.ts`<br>`call-context.ts` |
| `scope/` | `scope-allows.ts` |
| `register/` | `register-environment.ts`<br>`registration-error.ts` |
| `tests/` | `made-up-environment.ts`: the kiosk fixture W5 extends. It has `kioskEnvironment`, `kioskNode`, `paymentScreen` and `receiptScreen`, with zod taken from `@fluxiq/sdk` because `fluxiq` has no zod dependency.<br>`fake-client.ts`<br>`kiosk-context.ts` |
| tests beside each part | `evidence/tests/action-call.test.ts`<br>`dispatch/tests/dispatcher.test.ts`<br>`recording/tests/recording-mapper.test.ts`<br>`nodes/tests/matcher.test.ts`<br>`scope/tests/scope-allows.test.ts`<br>`register/tests/register-environment.test.ts`: real-sql, a real FluxIQ and gateway. |

Outside E, I changed only two things:
- the `runtimeBundles` member, and its import, in `FLUX/framework/index.ts`;
- three export lines in `public/index.ts`.

## How each registration is produced

Ids:
- An action's output, native node and model tool share one id, `<id>.<action>`.
- The view input is `<id>.view`.
- A recorded input is `<id>.recorded.<action>`.

### 1. `registerDomain`: `environmentDomainRegistration`

**Inputs:**
- `<id>.view`, with role `state`.
- When the environment declares `recording`, one action-role input per action, `<id>.recorded.<action>`, whose `outputId` is `<id>.<action>`.

**Outputs:** one per action. Each output's schema is `environmentActionInputSchema(action)`, and its safety follows `lasting`:

| `lasting` | Output safety |
| --- | --- |
| absent | `safe` |
| `money`, `delete` | `destructive`, `reversible: false` |
| `send`, `change` | `review`, `reversible: false` |

### 2. `registerDomainIo`: `environmentDomainIo`

- **View stream:** the view arrives from `client.state_update { state: { view }, metadata: { domainId, inputId: "<id>.view" } }`. Its envelope carries the view with secret values dropped.
- **Recorded inputs:** each streams the acts that the environment's own `recording` mapper maps to that action, as `{ action, parameters }`. Each input has an `outputBinding` to its action with `confirmation: false`.
- **Outputs:** each action is a request output whose `dispatch` and `dispatchWithCommandContext` both run the dispatcher.
- `validateDomainIo("kiosk")` returns `[]` in the real-sql test.

### 3. `registerRecordingDomain`: `environmentRecordingDomain`

- There is one event type per `recording` key, so the gateway accepts exactly the events the environment can map.
- The mapper (part 4) reads a timeline `domain_event` in the shape Core stores it: `{ eventType, payload: { target?, payload? } }`.
- Node-valued parameters become identity records: `{ attributes }`, never `ref`, never a secret attribute.
- The mapped candidate is `{ outputId: "<id>.<action>", parameters, sourceInputIds: ["<id>.recorded.<action>"], confidence: 0.9 }`.
- An environment with no `recording` registers no recording domain, recorded inputs or mapper, because Core's registry requires at least one event.

### 4. Native node runtime bundle: `environmentNodeRuntime`

**Nodes.** There is one importer node per action, `<id>.<action>`, with these properties:
- `outputAction.fixedOutputId` is the node's own output.
- Its parameters come from the action's JSON schema. A node parameter is `valueType: "any"` with `targetRefresh: true`.
- `actionEffect` follows the action:

| Action | `actionEffect` |
| --- | --- |
| lasting | `commit`, with `permissionConsequences` from its class |
| `returns: "data"`, not lasting | `observe` |
| any other | `state` |

**Implementations.** Each one returns `policy.output.dispatch { outputId, parameters }` with the saved parameters. Core's io-policy then dispatches through part 2 or part 5, both of which run the dispatcher.

**Matcher.** The bundle's `elementMatcher` is `environmentNodeMatcher(rules)`, an `ElementMatcher` whose scores come from `scoreEnvironmentNode`. That keeps Core at one scorer. Its weights are the environment's weighted attributes. `candidatesFromStateSnapshot` returns `[]`, because a view is not a state snapshot.

### 5. Runtime adapter: `environmentRuntimeAdapter`

- `adapterId` is `<id>.environment` and the transport is `direct`.
- One capability, `<id>.actions`, carries `actionTypes` and `outputIds`.
- `execute` and `executeWithCommandContext` both run the dispatcher.

### 6. `bindLlmEvidenceRuntime`: `environmentEvidenceRuntime`

**Binding fields:**
- `domainId` is the environment id.
- `deniedEvidenceKeys` is `["ref"]`.
- `observedStateKeys` is `["view"]`.
- `systemInstructions` holds `guidance.instructions`, then `Examples:` and the examples. Its version is `<id>.<12-hex sha256>`.
- `tools`: one per action, `<id>.<action>`, with the input schema from `environmentActionInputSchema`. Its effect is `observe` for a data action that is not lasting, and `mutate` otherwise. Then `core.show_more`.
- `executeTool`
- `captureStateDigest`
- `resolvePlanNodeParameters`

**Opening view (a decision).** Core opens a loop only through a tool's `initialObservation`, which needs a tool. There is no look tool:
- `core.show_more` carries `initialObservation: { input: {} }`.
- Core's opening call, recognised by `automationStudioLlmEvidenceIsOpeningCallId`, answers with the current view rendered with the run's ids.
- A model call of `core.show_more` must name a run and a range.

**Action call (`action-call.ts`).** Steps run in this order:
1. `action.params.safeParse`.
2. Exactly one client session.
3. Every node-id parameter is resolved through `EnvironmentRunViews.resolve`. That uses `EnvironmentViewSession.resolve(id, lookup, action)` against what the model was shown, plus a check against the newest view. Ids are re-assigned to the newest view first, so a node gone since it was shown is refused as gone. It refuses with these codes:
   - `environment.node.unknown`
   - `.gone`
   - `.not_shown`
   - `environment.action_not_offered`: the shown node, or the node in the newest view, does not list the action.
4. Lasting acts are `action.lasting` together with `lastingAct(call)`, where `call.nodes` holds each node's full non-secret attributes. If there are any, Core's `permission` check runs with the matching consequences, a control name and kind from the shown attributes (the first `quoted` one, and the first `value` one), and the verb. A refusal returns `permission_required`, and nothing is sent.
5. `server.execute_action { actionType: "<id>.<action>", target: { ref }, parameters }` goes out, with every node parameter replaced by its node's current ref.
6. The reply's `view` is kept if it passes the shape and definition checks, then the newest view is presented.

The answer has three parts:
- **Evidence:** `{ view, settled, data?, ok/code on failure }`.
- **`stateDigests`:** before and after, from a digest of the view with secrets left out.
- **`draft`:** `{ actionId: "<id>.<action>", input, ranWith: { node, parameters: identity records, consequences }, effect, proposes }`.

**Plan parameters (`plan-parameters.ts`).** A shown id becomes the node's identity record, and an existing record stands; anything else is refused. A lasting step asks permission and answers `needs_permission` when refused.

### Runtime bundle

`fluxiq.runtimeBundles.register({ runtime: environment.runtimes[0], domainId, evidence, nodes, nodesIdentity: null })`.

### Replay: the dispatcher, with no model

1. Pick the one session and take its newest view.
2. Refuse a view the client has not reported `settled`. The failure is retryable and `transient`; nothing waits.
3. Find each saved target with `matchEnvironmentNode`. It acts only on an unambiguous match, and the match must offer the action.
4. Send the client's refs, read the reply through `environment.result`, keep the reply's view, and return `{ data }` only. A view never leaves the environment, because it can carry secret values.

Every refusal before the send is a failure record with `effect: "unacted"`, `certainNoEffect`, and `stage: "target_resolution"` where it applies:

| Refusal | Category |
| --- | --- |
| ambiguous match | `target_ambiguous` |
| no match | `target_not_found` |
| match does not offer the action | `unexpected_state` |
| unknown action, or a saved target that is not a record | `graph_validation_or_unknown_node` |
| no client, or several | `blocked_by_capability_or_policy` |

Core's existing recovery takes it from there. With a required command context, a refusal calls `ClientGatewayRequiredCommandContext.stop(context, code)`, as the web dispatcher does.

## Decisions

1. **Opening view.** It arrives as `core.show_more`'s `initialObservation`, so no look tool is offered. This is not stated in the plan; please confirm.
2. **One instance, one environment.** The service has one evidence slot and one native-node slot (`service.ts:488`, `:522`), so `registerEnvironment` binds them and refuses a second environment on the same instance (`instance_taken`).
   - When `activeDomainId` is null, it binds the IO runtime to the environment's domain (`fluxiq.programs.automationStudio.bindIoRuntime`).
   - It refuses an instance running another domain, because Core's executor looks outputs up under the active domain (`framework/index.ts:232`).
3. **Consequence table.** I copied the act-class to consequences table from `service/fluxnode/caller-options.ts:29`, which does not export it. See t1114 need T2.
4. **Session choice.** There must be exactly one ready session that has sent this environment a view; none and several are both refused. Choosing among hosts or leases is phase 2.
5. **Mapper errors propagate.** A `recording` mapper that throws is not swallowed. The structure audit's `failure-as-empty` rule forbids returning null for it.
   - Through the IO stream, such an error reaches the gateway event bus (`client-gateway/service/event-bus.ts`), which uses `Promise.all` over a `map`. A synchronous throw stops later handlers for that event; the recording bridge subscribes earlier, so it still runs.
6. **Node parameters.** They are `valueType: "any"` with `targetRefresh: true`. I did not verify how Core's refresh write-set treats them.

## Conflicts with the frozen design

### C1: a model tool per action cannot draft a Flow

**The conflict.** `automationStudioFlowBootstrapDraftStepIsWritable` (`FLUX/runtime/llm/node-tools/draft-step.ts:125-127`) writes a draft step into a Flow only when `step.toolId` is `core.run_node` or `core.run_part`. A call through a tool named `<id>.<action>` is never written.

So the plan's model tool shape ("Each action becomes a model tool `<id>.<action>`") does not reach acceptance 7's framework-drafted Flow through Core's real engine.

**What already holds:**
- The tools act correctly.
- Every result carries `draft.ranWith = { node: "<id>.<action>", parameters: identity records, consequences }`.
- Matching native nodes exist.
- A Flow holding those nodes replays through Core's runtime engine with no model; the real-sql test shows it.

**What does not:** the Flow is never drafted from those tool calls.

**Proposals. Option A needs a Core runtime change, so it is the lead's call:**

- **A. Change Core's draft step.** Keep the plan's tools. In `draft-step.ts`, treat a step as writable when `ranWith.node` names a node registered for the binding's domain, and write `node: ranWith.node` with `ranWith.parameters`. That is roughly 10 lines in `runtime/llm/node-tools/draft-step.ts` plus its test. That file is not in t1114's list or mine, so the lead must own it.
- **B. Use Core's node library.** Change what the model sees: offer the actions through `core.run_node` (`runsNodes: { runnable: [<id>.<action>...] }`), the way the web domain does today. The view would be the opening through an internal node kept out of `runnable`. That needs no Core change, but it replaces the plan's tool names, so I did not do it.

### C2: one bundle per runtime id

**The conflict.** `validateAutomationStudioRuntimeBundles` rejects a second bundle with the same `domainId` (`FLUX/runtime/automation-runtimes/validation.ts:17`, `runtime_bundle.duplicate_domain`) and one that shares a `nodes` object (`:33`, `runtime_bundle.shared_object`). So "a runtime bundle per `runtimes` id" fails for any environment with two runtimes.

**What I did.** `registerEnvironment` refuses `runtimes.length !== 1` with `environment.register.several_runtimes`, before changing anything.

**Proposal.** Either the bundle registry keys by runtime and lets one domain serve several runtimes with one shared `nodes` object, or a definition takes one runtime. That decision belongs to phase 2's routing.

## t1114 needs

Not done; I edited none of their files.

- **T1. Scope fails closed.**
  - The FluxNode start path must refuse a run whose scope restricts where it runs, meaning any list beside `acts`, on an environment without `scope.allows`, or where `allows` says no. `environmentScopeAllows(environment, view, scope)` in `E/scope/` implements the rule and is tested.
  - The call belongs where a FluxNode run is started for a non-web runtime, alongside today's web-only `checkWebStart` (`contracts/src/fluxnode/spec/definition.ts:65`), in `framework/automation-service/service/fluxnode/**`.
  - `scope.start` validation belongs there too.
- **T2. Shared consequence table.** Export `fluxNodePermittedConsequences`, or the `CONSEQUENCES` table, from `service/fluxnode/index.ts` (today it sits at `caller-options.ts:29`). Then `E/permission/act-consequences.ts` can import it rather than repeat it.

## Web-only pieces of Core met (for acceptance 7)

- `FLUX/runtime/llm/node-tools/draft-step.ts:125-127`: a draft only writes `core.run_node` or `core.run_part` steps (C1). This is the shape the web domain uses.
- `FLUX/runtime/automation-runtimes/validation.ts:17,33`: one bundle per domain and no shared `nodes` (C2).
- `FLUX/framework/automation-service/service.ts:488,522`: one evidence slot and one native-node slot per service. Phase 2 routes by runtime.
- `FLUX/framework/index.ts:232`: the IO runtime is bound to one active domain.
- `CORE/packages/contracts/src/failure/adaptive-class.ts:34,38`: the failure classes `navigation_unexpected` and `page_changed` are web words in Core's failure taxonomy. I used neither.
- `CORE/packages/contracts/src/fluxnode/spec/definition.ts:65,79` (`checkWebStart`), and `FLUX/framework/automation-service/service/fluxnode/caller-options.ts:71`: FluxNode scope `sites`, which is web-only (T1). This is phase 3.
- `FLUX/runtime/native-nodes/native-node-runtime.ts:45-46,221` and `FLUX/runtime/target-matching/contracts.ts:4-78`: the matcher slot is `ElementMatcher`, `ElementFingerprint` and `candidatesFromStateSnapshot`, so its names and shape are web-derived. My adapter satisfies it, and `candidatesFromStateSnapshot` returns `[]`. The rename is phase 3.
- `FLUX/runtime/llm/evidence-loop.ts:531-547`: the opening view needs a tool with `initialObservation`, which is why `core.show_more` carries it (decision 1). The web domain instead hides its look node from `runsNodes.runnable`.
- `FLUX/runtime/recording/client-gateway/bridge.ts:437-440`: a recording event goes to IO inputs only with `metadata.inputId`. The plan's wire sends none, so recorded acts reach proposals as domain events through the mapper. That works, but the recorded IO inputs are only a live mirror.

## Commands run and observed results

All were run from the paths given.

1. **Acceptance 1.** `cd CORE/packages/fluxiq && pnpm.cmd exec vitest run src/framework/environments`
   - Final run: "Test Files 6 passed (6), Tests 26 passed (26)".
   - The real-sql file passed its 3 tests in about 2 s, including "replays a saved step through Core's runtime engine after its target moved, by identity, with no model".
   - Earlier runs had failures that I fixed:
     - the control name came out as "button"; it now comes from the first `quoted` attribute, with the kind from the first `value` attribute;
     - one test asserted that the draft `input` had no id; `input` is the model's own words by Core's design, so the test now checks `ranWith`.
2. **Acceptance 2.** `cd CORE && pnpm.cmd --filter fluxiq check`
   - Exit 0. Last line: `{"build-cache":"build","step":"fluxiq:check","reason":"inputs changed: packages/fluxiq; ...","ms":24756}`.
   - The first plain tsc run had one error: `AutomationStudioPlanNodeResolution` is not exported from `runtime/llm`. I fixed it with a derived type.
3. **Acceptance 3.** `cd CORE && node scripts/structure-audit.mjs`
   - Final: `structure-audit: passed (591 warning(s), 1747 baselined).`
   - The first run failed 6 checks, all in E: `as-never` ×4 files, `failure-as-empty` in `recorded-act.ts`, `statement-packing` in `fake-client.ts`. I fixed all six with a typed fake, a schema-guarded reply reader and the mapper error propagating.
   - `git diff --stat -- .structure-baseline.json` printed nothing.
   - No warning names E.
4. **Acceptance 4.** `grep -rniwE "pages?|sites?|urls?|dom|selectors?|click(s|ed|ing)?|browsers?|tabs?|scroll(s|ed|ing)?|elements?|xpath" FLUX/framework/environments` printed nothing (exit 1).
   - A substring pass finds only "domain…", "table", "stable", "executable", and Core's existing `Element*` matcher API names, which are phase 3 renames.

## Not verified

- End to end through a model build. No scripted-model build ran, so this is not shown: exploration with these tools, the framework draft, a judged whole run, and later attempts with zero calls. C1 blocks the draft as things stand; that proof is W5's.
- A recording made through the real gateway into a proposal: start, `client.recording_event`, then generate the proposal. The mapper is tested on the timeline shape I read from `recording-domain.ts:186-196` and `proposal-candidates.ts:30-37`, not through a live recording.
- The `not_shown` refusal through a collapsed run. The code path is W3b's, and there was no test view large enough to collapse.
- Core's target-refresh and re-find recovery after a `target_not_found` refusal. Only the failure record is asserted.
- A required-mode run through `executeWithCommandContext`. The replay test used the default mode.
- `pnpm build` was not run, as the brief says, and neither were the full suites nor `vitest related`.

## Open questions or contradictions found

- C1 and C2 above.
- Decision 1, the opening through `core.show_more`, needs the lead's confirmation.
- The plan's `EnvironmentDefinition` says `runtimes` is plural, but Core's bundles can serve only one runtime per domain (C2).

## Return contract

```text
Outcome: Partial
Changed: FLUX/framework/environments/** (new); FLUX/framework/index.ts (runtimeBundles member + import); FLUX/framework/automation-service/public/index.ts (3 export lines)
Validation: `pnpm.cmd exec vitest run src/framework/environments` -> 6 files, 26 tests passed; `pnpm.cmd --filter fluxiq check` -> exit 0; `node scripts/structure-audit.mjs` -> passed (591 warning(s), 1747 baselined), baseline untouched; web-term grep -> no output
Not verified: model-driven build/draft end to end (blocked by C1); live recording into a proposal; refresh/re-find recovery after a target refusal; required-mode replay
Report: DS/docs/working/environment-definition-plan/reports/phase1/w4-register.md
Notes: C1: Core drafts Flow steps only from core.run_node/run_part (draft-step.ts:125), so the plan's per-action tools act but never become Flow steps; needs the lead's call (A: change draft-step.ts; B: actions via core.run_node).
C2: bundles allow one per domain (validation.ts:17), so registerEnvironment refuses more than one runtime.
t1114: call environmentScopeAllows at FluxNode start (fail closed); export the act-class consequence table.
```
