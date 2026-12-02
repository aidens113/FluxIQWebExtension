# p2 domain FluxNode proofs (t1114 phase B2/C): report

## Outcome

Done. A shared web FluxNode fixture, the six files rewritten to run FluxNodes, and the ten-scenario offline proof on
job-board. All of them pass, with none of their tsc errors left and no structure-audit violations. Two possible
product defects turned up on the way (see Open questions). I did not fix them, because the code involved is outside
my files.

## What changed and why

### Fixture (new test support): `domain/src/tests/web-fluxnode/`
- `lane.ts`, `webFluxNodeLane`, sets up the test world:
  - A real FluxIQ in a temporary root, with this domain registered exactly as the host registers it (`registerWebAutomationDomain`).
  - A paired synthetic browser client over Core's own gateway. Its answers can be overridden per test, including a lost answer and reconcile replies.
  - Core's `fluxiq.programs.fluxNodes`.
  - A scripted provider. It answers the instruction-authority call, then each evidence decision from a script, plus optional judge diagnoses. A call past the script is recorded in `unscripted` and the run is stopped at once, so no test hangs.
  - Helpers: `runNode` (drafts a step through the web evidence runtime the host bound), `savedStep`, `importFlow` (holds the fixture's digests to the ones Core's import returns), `run` (reads events to `ended` and passes the developer check on `check_needed`), and `evidence`.
- **Runtime selection.** A web FluxNode names runtime `web-automation`. No bundle names that runtime, so `runtimeBundles.forRuntime` answers the registry's fallback view, and the run goes on in the process's own domain. `runtimeView()` exposes this, and the proof asserts it, with `multiple === false`.
- `flow-export.ts`, `webFluxNodeFlowExport`, `webFluxNodeSpecHash` and `webFluxNodeStepsDigest`:
  - Core's public package exports neither digest function, so both are recomputed as Core computes them.
  - Both are checked against Core in two places: Core's import response, and Core's own `exportFlow` (the proof asserts the steps digest).
- `job-board-page.ts`: the job-board scenario's search page.
  - Searching lists two jobs, each with its own Save control, plus More jobs.
  - Each Save control's id is its position. The site can change: `site.reversed`, `site.search` (moved or renamed) and `site.gone`.
  - The client finds a press's target the way the extension's content script does (`content/action-runtime/resolve-target.ts`, `identity/record.ts`). It tries the selector first, then the recorded element's words and kind. A press carrying a row record acts in that record. When the record is gone, it answers `web.target.not_found`.
- `save-job-flow.ts`:
  - The fixture's Flow is two steps: press Search jobs, then save the first job listed. The second press is a `create_new` lasting act under scope `change`.
  - The steps are drafted by the real web evidence runtime from `core.run_node` calls.
  - It also holds the exploration script (an action-only declaration, the two presses, then complete).

### The six files: what each proves now
- **`io/tests/required-context.ts`**, `exerciseRequiredWebDispatch("io" | "runtime")`. The signature is kept for its two consumers.
  - It now runs a FluxNode replay of the imported fixture.
  - Both presses reach the browser once, in order, each as its own command, each through `automationStudioClientGateway.executeAction`.
  - The result is achieved by replay with `cost.calls: 0`, and the first job is saved once.
  - This holds for both dispatch owners: the IO selected session (no action types declared) and the runtime transport (action types declared).
- **`io/tests/gateway-output-dispatcher-definition.test.ts`**: tests 1 to 4 are unchanged (unit tests on the dispatcher). Test 5 is rewritten:
  - A saved `extract_list` step with a definition column, replayed by a FluxNode for a client without the definition-fields capability.
  - No `web.dom.extract_list` command reaches the browser.
  - The replay's flow-run record names `web.not_implemented`.
  - The run is not achieved.
- **`io/tests/gateway-output-dispatcher-durable-reconcile.test.ts`**: a FluxNode replay of the fixture, with the first press's answer lost.
  - The browser's kept result is used without pressing again.
  - `not_seen` presses again under a new attempt.
  - `unknown` presses once only, is not achieved, and the record names the unknown outcome.
  - An actionability payload stays unmutated.
  - Each case asks the browser exactly once.
- **`runtime/tests/paging-progress/tests/playback.test.ts`**:
  - The canonical IO receipt test is kept, on the lane's instance.
  - Playback is now a FluxNode replay of search, then a saved `web.output.dom-next_page` step. Each playback is imported under its own name.
  - NO_EFFECT: one retry, then the listing advances exactly one page.
  - Five NO_EFFECTs: exactly 4 sends (the first try plus 3 retries), and no advance.
  - Four failures that must not be retried: sent once, even with the step saved as `effect: "observe"` (the forged annotation).
- **`runtime/tests/carried-row-service-repair.test.ts`**:
  - Replay after the site reverses the listing: the press carries the saved row's record and saves the same job (now second), never the job at the saved position, with 0 calls.
  - When the saved row's job left the listing: no other job is saved, and the run is not achieved.
- **`runtime/tests/carried-service-repair.test.ts`**:
  - **Moved control:** replays with 0 calls. The press carries the control's recorded words and kind.
  - **Replaced control:** a FluxNode repair. A scripted model presses the new control and Save, and drops the two stale draft steps. The developer check confirms the result.
    - The offline engine then runs the repaired Flow against the repair's recording: `passed 1, failed 0, notCovered 0`, with 0 model calls during the engine.
    - The next run replays with 0 calls.
  - The web evidence runtime's own permission gate keeps both its cases. A declined act gives `core.replay.failed` with `consequences_declined`. A lasting `verify` gives `core.replay.verified` with no claim that the act ran. Neither sends a browser command.

### Ten-scenario offline proof (new): `runtime/offline-reads/state-domain/tests/ten-scenario-offline-proof.test.ts`
- **The scenario is job-board.** The trace-state domain bound on the native runtime is `webTraceStateDomain`, and the runtime view is the fallback.
- **Exploring run.** The fixture's Flow, explored by a scripted model, with the developer check on:
  - The result is achieved by `explored` with 4 model calls.
  - Core's offline engine ran once after the draft, against that run's recording: `{passed: 1, failed: 0, notCovered: 0, verdict: "passed"}`.
  - **Offline engine model calls: 0.** None were made between the engine's `started` and `ended` events, and the last model call came before the engine started.
- **Export.** `exportFlow`'s steps digest equals the fixture's.
- **Replays.**
  - The next run: path `replayed`, **`cost.calls: 0`**.
  - The export imported into a fresh instance: `replayed`, **`cost.calls: 0`**, and the same job saved.

### Deleted cases and why
- **durable-reconcile, "an ordinary (not required) run on the same runtime path is reconciled too".** Core no longer has a separate required mode, so this case is now identical to the first case.
- **carried-row-service-repair, "actual saved row repair retains fresh listing and per-row mapping before judgement".** It proved Core's runtime-session repair loop: `build_and_adapt`, a judge refusal, a repair turn, a reset whole test and `repairedRerun`.
  - The row-identity half is now the two row tests.
  - The per-row mapping over a for-each of a list read is not re-proven (see Not verified).
- **carried-service-repair, four runtime-session cases.** Each proved the session repair loop on a hand-saved graph:
  - "ordinary repair freshly tests the untouched carried selector": its web half is now the replaced-control repair case.
  - "refuses a missing declaration": the session's `llm_evidence_loop.full_run_required` on a graph node without `declaredConsequences`.
  - "without a captured start tests where it stands": the session's whole-test reset token.
  - "refuses an unresolved current binding": an edit to the persisted graph mid-run, which no FluxNode door allows.

## Commands run and observed results
- `cd domain && DOMAIN_TEST_BUILD_LABEL=b2-p2 node scripts/test-domain.mjs io/tests/gateway-output runtime/tests/carried runtime/tests/paging-progress offline-reads ten-scenario-offline-proof` gave `# tests 128`, `# pass 128`, `# fail 0`, `# cancelled 0`, exit 0.
  - This run started before my last type-only edits: removing `as never` casts, and giving exportFlow `{ pin: false }` instead of `{}`.
  - Only the proof file changed at runtime. Re-running it alone on the final source gave `ok 1`, exit 0, and the diagnostic `{"scenario":"job-board","exploringRunModelCalls":4,"offlineEngine":{"passed":1,"failed":0,"notCovered":0,"verdict":"passed"},"offlineEngineModelCalls":0,"replayModelCalls":0}` and `{"importedReplayModelCalls":0}`.
- Consumers of `required-context.ts`: `DOMAIN_TEST_BUILD_LABEL=b2-p2-a node scripts/test-domain.mjs io/tests/gateway-output-dispatcher.test runtime/tests/adapter.test`.
  - Both `actual required io/runtime domain owner ...` tests passed.
  - Totals were 44 pass, 1 fail. The failure is `adapter.test.ts`, "a failed command carries the sanitized evidence packet, digest-bound to its own failure record". It is not my file, and it does not use the fixture.
- `cd domain && npx tsc -p tsconfig.test.json --noEmit` gave exit 2 with **0 errors in my files** and 29 errors elsewhere:
  - `output-nodes/tests/trial-close-handler.test.ts` (2), `runtime/failure/tests/codes.test.ts` (1), `llm-evidence/harness-options/tests/options.test.ts` (2).
  - `llm-evidence/script-examples/tests/*`: acceptance 2, act 4, candidate-schema 3, parity 2, records 1, saved 1, state 1, support 1.
  - `llm-evidence/script-guidance/tests/guidance.test.ts` (1).
  - `llm-evidence/target/tests/{equivalence,renamed-control}.test.ts` (1 each, known).
  - `llm-evidence/tests/control-intent/tests/host.ts` (1), `llm-evidence/tests/repair-proposal.test.ts` (3), `llm-evidence/tests/tools.test.ts` (1).
  - `src/tests/opaque-target-execution.test.ts` (1): `executeAutomationStudioRuntimePatch` is no longer exported. This one is not in d1's list.
- `node scripts/structure-audit.mjs` gave "structure-audit: passed (242 warning(s), 524 baselined)", exit 0, with no warning in my files. An earlier run failed 8 `as-never` violations in my files; I fixed them with typed requests.

## Not verified
- **Per-row mapping across a for-each over a list read**, from the deleted row repair case. Rows now arrive only as a complete browser dataset capture (t1106), which the synthetic client does not produce.
- **Live browser behaviour.** The client's row and fingerprint re-finding imitates the extension's content script, as described in the extension's own headers. The real content script was not run.
- **The judge path for the web's lasting acts.** I used the developer check rather than a judge, for the reason in Open questions 2.
- **Only job-board is covered.** The other nine scenarios have no offline proof here.
- **The domain's own `pnpm check`** was not run (it refuses while Core's build is stale, and I must not rebuild Core). Core's dist is from 08:17 today.

## Open questions or contradictions found
1. **The offline engine fails a web Flow on its own exploration when a control's words flip.**
   - When a press changes its control's words ("Save job" to "Saved"), the drafted Flow sends the press with `parameters.ensureState` (a stated toggle). The exploration's recording holds the plain press.
   - `canonical-operation.ts` deliberately never normalises `ensureState`. So on its own recording the engine reports `missing_transition at parameters.ensureState`, and a repair turn is asked for.
   - The fixture avoids this: its Save control keeps its words, and a "Saved jobs (n)" link appears instead.
   - Whether the draft or the trace rule should give way needs a decision. The code is in the domain's state-domain module and Core's draft. Neither is mine.
2. **A judge's yes on a web lasting act was held unconfirmed in a FluxNode exploration.**
   - With `judge: "auto"` and a scripted yes, the completion check said `answer_first.judged_unsure`: `witnesses.before (judge_evidence.before_state_missing); witnesses.after (judge_evidence.after_state_missing)`.
   - The run's evidence shows no `core.attempt_look` call. Core's end-view look (`service/end-view/look.ts`) apparently found no tool with an `initialObservation` among the attempt's harness options. Here the web opens through `runsNodes.initial`, the core.run_node navigate.
   - I have not proven the cause. If it holds in production, a judged web FluxNode with a lasting act cannot be confirmed by its judge.
3. **The failing `adapter.test.ts` case and the new `opaque-target-execution.test.ts` tsc error** are outside my files and are listed for the sweep.
