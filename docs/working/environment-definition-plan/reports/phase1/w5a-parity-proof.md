# W5a: parity proof (acceptance 5 and 7)

Worker: worker-heavy (Opus), task t1113, brief `briefs/phase1/w5a-parity-proof.md`.
CORE = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`, FLUX = `CORE/packages/fluxiq/src`.

## Outcome

**Partial: one engine blocker (B1).** Proofs 1, 3, 4 and 5 pass. Proof 2 is blocked. The parity table has 16 web-only pieces met on the path. None of them blocked anything. B1 is not a web-only piece: it is a defect in how `registerEnvironment` declares a node-id parameter, and it stops every later attempt from reusing the saved Flow.

The run goes through the real engine with no stand-ins:
1. A real `FluxIQ` (real SQLite) is opened with `registerEnvironment(fluxiq, kioskEnvironment)`.
2. The FluxNode runner is `createFluxNodeService({ service: fluxiq.programs.automationStudio, domainId: fluxiq.activeDomainId })`, built exactly as `server/cli/run-command.ts:66` builds it.
3. That runner calls `runFluxNode`, which calls `generateFlowBootstrapAdaptation`, which runs the Answer First attempt. This is the same entry the chat uses.
4. A scripted model is bound through `bindLlmExecutionProvider`.
5. The client is `createTestEnvironmentClient` from `@fluxiq/client-gateway-websocket` (imported from source by relative path). It is attached to Core's real client gateway and paired.

## Files (all new; no non-test source touched)

- `FLUX/framework/tests/environment-fluxnode-parity.test.ts` (real-sql, 4 tests): proofs 1 to 4.
- `FLUX/framework/tests/kiosk-fluxnode-lane.ts`: test-only support. It sets up the instance, runner, scripted model and gateway-attached test client. It also provides `shownId()`, which reads a node's id off the newest view the model was sent.
- `FLUX/framework/tests/kiosk-ticket-screens.ts`: the kiosk selling a ticket.
  - The screens are a list, a checkout and a receipt.
  - The first visit shows the original layout. Every later visit shows a moved layout: the rows are reordered, Pay and Done are at new places, every ref is new, and a notice is added above the list.
- `FLUX/tests/environment-host-module.test.ts` (real-sql) and `FLUX/tests/kiosk-host-module.ts` (`export default kioskEnvironment`): proof 5.

I did not touch `made-up-environment.ts`, `vitest.config.ts` or `tsconfig.json`. The ticket screens went into their own support file so that `made-up-environment.ts` stays within its exported-values budget. The client package is imported by relative static path, which the audit's `package-exports` rule allows, so no alias or `paths` entry was needed.

## What each test proves (model calls counted from the provider's own request log)

### Proof 1: explores to `achieved`, judged, and the framework-drafted Flow is saved

The run ends `achieved`, `path: "explored"`, `flowPath: "nodes/kiosk/night-ferry"`, with verdict `confirmed` by the judge.

**Model calls: 6** (`result.cost.calls` = 6).
- 5 decisions:
  - `core.set_result_processing` with `process: null`;
  - three `core.run_node` calls: `kiosk.tap`, `kiosk.pay`, `kiosk.tap`;
  - `complete`.
- 1 judge call (`loop_verification`, `answerFirstJudge`).

Each act names its node by an id the model read off the view (for example `"target":"nwbvw"`), never by a ref. The client received its own refs on the screens it showed:
- `r-ticket-ferry` on `list`;
- `r-pay` with `amount: 18` on `checkout`;
- `r-done` on `receipt`.

The saved Flow was read back with `exportFlow(..., { pin: false })`. Its kept steps are `kiosk.tap`, `kiosk.pay`, `kiosk.tap`, and each `ranWith.target` is the full identity attribute record (role, text, handle, path, area). The saved steps contain no run id and no ref. `amount: 18` is kept.

### Proof 2: zero-call reuse after the targets moved (BLOCKED)

This test is written as `it.fails` with the blocker named in a comment. It holds the intended assertions:
1. A later run with default options is `achieved` / `replayed`, with 0 decisions and 1 judge call. That is the judged whole run.
2. A run with `options: { judge: "off" }` is `achieved` / `replayed` with `cost` 0 / 0 / 0 and no model request at all.
3. The client sees `r-ticket-ferry-moved`, `r-pay-moved`, `r-done-moved`, twice.

**What actually happens today.** The later attempt's saved-Flow stage cannot assemble the saved steps. The model's first request carries this attempt note:

`flowRun.happened: "The saved steps could not be made into a Flow on this site as it stands..."`, with issues `[environment.node.unknown × 3]`.

The attempt then goes back to rounds and asks the model again: 1 decision, and the run ends `stopped` when the script is empty.

**How far the run got:** exploration, the judge, and the draft saved with identity records. It stops at the later attempt's assembly of the saved steps.

**Cause (B1), traced:**
1. `FLUX/framework/environments/nodes/definition.ts:53` declares every node-id parameter `valueType: "any"`.
2. The draft writes the saved identity record as JSON text: `FLUX/runtime/llm/node-tools/draft-step.ts:58` takes `ranWith.parameters`, and `:102` does `JSON.stringify`.
3. `FLUX/runtime/flow-authoring/bootstrap/authoring/values.ts:68` reads an `any` value back as that text. Only `object`/`json` parse JSON (`:66-67`).
4. `FLUX/framework/environments/evidence/plan-parameters.ts:37-41` then treats the string as a shown id and resolves it against this run's views. The answer is `environment.node.unknown`.

The web domain declares its target object-typed: downstream `domain/src/output-nodes/definitions.ts:363` has `element`, `valueType: "object"`. That is why the same path works for the web.

**The fix is shown to work.** I ran a throwaway diagnostic test (deleted) that `vi.mock`ed `environmentNodeDefinition` to declare node-id parameters `object`. Everything else was the same instance, runner and client.
- Run 2 was `achieved` / `replayed`, verdict confirmed by the judge, with 1 call (the judge) and 0 decisions.
- Run 3, with `judge: "off"`, was `achieved` / `replayed` with `cost` `{calls: 0, tokens: 0, usd: 0}` and no request.
- The client performed `r-ticket-ferry-moved`, `r-pay-moved`, `r-done-moved` in each run. Every target was found by identity after it moved and got a new ref.
- The replayed `pay` passed the Flow's start-time permission check under the scope's `money` grant.

The fix is one line in non-test source: `definition.ts:53`, `"any"` to `"object"`. It is not mine to make. Once it is made, flip `it.fails` to `it`.

### Proof 3: the permission path

**Granted.** The spec scope is `acts: ["money"]`.
- `kiosk.pay` is dispatched once (`r-pay`, `amount 18`).
- The result's `outputs.acts` holds `{ classes: ["move_money"], state: "landed" }`. That is the gate reading the declaration and the act record keeping it.

**Denied.** A spec named `kiosk.night-ferry-unpaid` with `scope.acts: []`. Model calls: 6 decisions, 0 judge calls. The run ends `stopped` when the script runs out. It never ends `achieved`.
- The model calls `pay` declaring nothing. The environment's own `lasting: "money"` reaches `input.permission`, which the scope gate's `withinGrant` refuses. The model reads the refusal from `live-call.ts:139`: `{"code":"permission_required","message":"kiosk.pay needs permission to move_money.","missing":["move_money"]}`.
- The model then calls `pay` declaring `["move_money"]`. The scope gate refuses it before the environment hears of it, with `answer_first.outside_scope` (`caller/scope-gate.ts:45`).
- In this run the client saw only the tap that opened the checkout. No `pay` was dispatched.

A FluxNode asks no person: its scope is its standing grant. So "asked" here means the gate is consulted with the declaration, then grants or refuses.

### Proof 4: a recorded event maps to the right action node

1. A project is created with domain `kiosk`.
2. The client's own gateway session sends `client.start_recording`, then `client.recording_event` with `eventType "pressed"` and `payload.node` set to the Night ferry node from the client's view (ref included), then `client.stop_recording`.
3. `createRecordingFlowProposals` returns 1 proposal with 1 candidate: `outputId: "kiosk.tap"`, `parameters.target` = the identity attributes. No ref appears anywhere in the proposal.

Model calls: 0.

The test client has no recording hook of its own, so the events are sent through the same gateway link it is attached with. The real `createEnvironmentClient` has `record()`.

### Proof 5: a host module's default export registers through the real `registerEnvironment`

1. `loadPlatformHostModules({ value: <path of kiosk-host-module.ts> })` runs with the real `importHostModule`, which is a dynamic import by file URL. It yields 1 instance registration.
2. `applyHostInstanceRegistrations` registers it on a real `FluxIQ`. After that:
   - the domain outputs are `kiosk.tap`, `kiosk.type`, `kiosk.pay`, `kiosk.read`;
   - `runtimeBundles.forRuntime("kiosk")` has `core.show_more` and the four runnable nodes;
   - the native runtime is bound with 4 definitions and 1 recording mapper;
   - the recording domain has the event `pressed`.
3. A second apply throws `environment.register.instance_taken`. That is the real function's own refusal, which a stub would not give.

Model calls: 0.

## Web-only pieces met on the path (acceptance 7)

Paths are under FLUX unless marked CORE. "Passed through" means it was on the path, did not block, and is not worked around.

| # | Piece | File:line | Effect here | Phase |
|---|---|---|---|---|
| 1 | Task key from the address origin | `framework/automation-service/service/answer-first/task-key/task-key.ts:29-33` | Passed through: a FluxNode brings `callerKey` (`:19`), so the origin is unused; `start: "ticket list"` would not parse anyway | 2 |
| 2 | Scope by sites; the location read from evidence `location`/`url` | `answer-first/caller/scope-gate.ts:46-52,77-84`; `answer-first/caller/held.ts:32-33` | Passed through: no `sites`, so `bySite` is false | 3 |
| 3 | `checkWebStart` and `sites` in the spec contract | CORE `packages/contracts/src/fluxnode/spec/definition.ts:65,79-88`; `spec/scope.ts:29-39,60-69` | Passed through: runtime `kiosk`; `apps` is not enforced | 3 |
| 4 | Runtime-to-environment selection | `fluxnode/run-fluxnode.ts:74-75`; `fluxnode/create-fluxnode-service.ts:200,207,217`; `environments/register/register-environment.ts:51` | Passed through: `spec.runtime` is only compared with a host pool; the run uses the instance's single bound domain; `runtimeBundles.forRuntime` has no production caller | 2 |
| 5 | Web words in the `core.run_node` description ("handle the evidence printed", "A page that needs a person...never press") | `runtime/llm/node-tools/run/node.ts:73,80` | Passed through: sent to the model on every decision | 4 |
| 6 | Answer First guidance wraps the environment's guidance with web text ("acting on the page", "the handle the page printed", "every page they asked for") | `runtime/answer-first/guidance/guidance.ts:24` (via `answer-first/attempt/round.ts:146`) | Passed through: it is in `domainInstructions.text` ahead of the kiosk's own guidance | 4 |
| 7 | Completion notes schema "What worked on this site" / "Anything odd about the site" | `answer-first/completion/schema.ts:15-17` | Passed through: in the decision and completion schemas | 4 |
| 8 | Attempt note "could not be made into a Flow on this site" | `answer-first/attempt/round-note.ts:20` | Passed through: the model read it under B1 | 4 |
| 9 | Act-record rule "Check the page for one that may have landed" | `runtime/answer-first/act-record/record.ts:159` | Passed through | 4 |
| 10 | Tried rule "another page or another reading of what the page shows" | `answer-first/loop-signal/told-fresh-round.ts:15` | Passed through | 4 |
| 11 | Draft instruction "for each item or page" | `runtime/flow-authoring/draft/entry.ts:78` | Passed through | 4 |
| 12 | Judge question and trail note ("acts really done on the site", "every look at a page") | `runtime/result-verification/flow-less/question.ts:19`; `runtime/result-verification/run-trail/note.ts:20` | Passed through: in every judge request | 4 |
| 13 | FluxNode result `outputs.acts[].where: "On the site"` | `runtime/answer-first/act-record/words.ts:22` (also `act-record/carried-words.ts:13`, `answer-first/result/carried-acts.ts:18`) | Passed through: the program receives it in the result | 4 |
| 14 | FluxNode step events labelled "Clicking on the page" for a `kiosk.tap` | `ui/activity-status/wording.ts:98` (`tap` matched into "Clicking on the page"); `runtime/automation-activity/wording/action.ts:64` | Passed through: the program receives it in `step` events. I did not trace which of the two produces this event | 4 |
| 15 | Reset | `environments/evidence/run-node/replay-call.ts` (answers `reset_failed`); `answer-first/flow-run/flow-run.ts:160` (`start: "not_reset"`) | Passed through: the replay never asked for a reset (diagnostic run) | 2 |
| 16 | Stop observation names the page from `location`/`title` | `answer-first/flow-run/stop-observed.ts:61-69` | Not reached: no stop during a Flow run | 4 |

**Not reached at all.** The offline simulation and the domain's offline target resolver were not reached. The default Answer First path explored and then, in the diagnostic run, replayed. No simulation ran. This matches the path map's note.

**Not web-only, but parity gaps found:**
- **B1.** `environments/nodes/definition.ts:53`, described above. It blocked proof 2. It is phase 1 work, not phase 2.
- **H1. The server CLI host loader refuses an environment module.** `server/host-module/import-registration.ts:28-35` and `server/host-module/load-registration.ts:4-8` accept only a function. A default-exported `Environment` throws `FLUXIQ_HOST_MODULE must export registerFluxIQHost() or a default registration function`. I verified this with a throwaway probe, since deleted. It affects `fluxiq dev` (`server/cli/run-dev.ts:43`) and the storage commands (`server/cli/storage/run-storage-command.ts:62`). Only the panel's loader (`platform/panel/host-modules/`) registers environments. Proof 5 uses the panel path.

**Not provable here:** scope fail-closed at FluxNode start (t1114, T1).

## Commands run and observed results

1. `cd CORE/packages/fluxiq && pnpm.cmd exec vitest run src/framework/tests/environment-fluxnode-parity.test.ts src/tests/environment-host-module.test.ts src/framework/environments`: "Test Files 8 passed (8)", "Tests 35 passed (35)". That includes the parity file's 4 tests (one of them `it.fails`) and the host-module test. It was run twice, the second time after the final edit.
2. `cd CORE && pnpm.cmd --filter fluxiq check`:
   - First run: exit 2, `environment-fluxnode-parity.test.ts(55,88) TS2345` (`exportFlow` requires `pin`). I fixed it with `{ pin: false }`.
   - Second run: exit 0. This was a real build, not cache reuse: `"build-cache":"build" ... "no stamp"`, 69.6 s.
3. `cd CORE && node scripts/structure-audit.mjs`: exit 0, `structure-audit: passed (591 warning(s), 1747 baselined)`. No line names my files, and `git diff --stat -- .structure-baseline.json` is empty.
4. Web-term grep (`page|site|url|dom|selector|click|browser|tab|scroll|element|xpath`, whole words) over my 5 files: no hits. The one `new URL` in the host-module test was replaced by `import.meta.dirname`.
5. Diagnostic probes: the `vi.mock` valueType patch, the denied-path evidence dump and the CLI loader probe. All have been deleted, and none are among the files listed above.

## Not verified

- Proof 2 in the real code. It is blocked by B1 and only demonstrated under a mocked node definition.
- That with B1 fixed the `it.fails` test passes as written. Its assertions match what the diagnostic observed, but the diagnostic ran the same three runs, not this exact file.
- Which of the two wording tables (row 14) produces the step label.
- Simulation or offline trials. They were not on this path.
- `createEnvironmentClient` over a real socket. The proof uses the test client.
- Scope fail-closed at start (T1).

## Open questions or contradictions found

1. **B1** needs a one-line change in `environments/nodes/definition.ts:53`, which belongs to the lead. Then flip `it.fails` to `it` in `environment-fluxnode-parity.test.ts`.
2. **H1:** the CLI host loader should accept a default-exported environment, as the panel loader does.
3. **A FluxNode with no check and judge `auto` pays one judge call on every replay** (diagnostic, runs 2 and 3). Zero model calls needs `judge: "off"` or a program check. That is Core's design for web as well, but acceptance 5's phrase "zero model calls" holds only under one of those two.
4. **An action-only task must call `core.set_result_processing` with `process: null`, or completion is refused** (`answer_first.processing_declaration_missing`). This is generic, not web-only, but a model on any environment must know to do it.
5. **The test client has no recording hook.** Recording events were sent over its gateway link instead.
