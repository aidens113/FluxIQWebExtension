# t1156 — Environment Definition Phase 2, Unit 2 (The Web Cutover): Supervisor Report

**Outcome:** Done

All five ordered steps (`1 -> 2 -> (3 || 4) -> 5`) of the web cutover onto `defineEnvironment` / `registerEnvironment` are complete, integrated, and verified across the paired worktree `t1156`:
- Downstream: `C:\Users\osrs_\FluxStuff\fxwork\t1156\!FluxIQWebExtension` (branch `task/t1156-environment-phase2-unit2`)
- Core: `C:\Users\osrs_\FluxStuff\fxwork\t1156\!FluxIQ` (branch `task/t1156-environment-phase2-unit2`)

The web now runs solely through `registerEnvironment(fluxiq, webEnvironment)`: the extension sends environment node trees (`EnvironmentView`) via `web-automation.view` and acts by `<frameId>:<token>` ref (`web-automation.<action>`); Core mints IDs, matches, renders, reads, replays, and simulates. Legacy `tN` handles, the on-page web scorer, the domain renderer, and `runtime/llm-evidence/**` are completely deleted with zero backward compatibility and zero web words added to Core.

---

## Per-Worker Summary (7 workers total, 0 escalations)

| Step | Worker | Tier | Brief & Outcome | Independently Verified |
|---|---|---|---|---|
| 1 | `w1-port-tests` | `worker` (Gemini 4 Neon Medium) | Audited `r1-e` required-behaviour test inventory; ported W6 `core-identity-equivalence.test.ts` (zero legacy imports) and 18-file `identity-parity.test.ts` to `domain/src/environment/tests/`, plus 3 uncovered Core cases (`start-gate`, `replay`, `call-effect`). **Done.** Report: `reports/t1156/w1-port-tests.md` | Re-ran `test-domain.mjs src/environment/` -> 35/35 pass; Core `vitest-groups --groups=parallel` on the 3 Core test files -> 3 files, 49/49 pass. |
| 2 | `w2-web-definition` | `worker-heavy` (Gemini 4 Neon High) | Completed `webEnvironment` in `domain/src/environment/**`: `consequences: "declared"` (`click`/`keypress`/`dialog`) & `{ declaredWhen: "submit" }` (`type`), `offeredOn: "shown"` & `reads` on `read`, `state: "chosen"` / `state: true`, `coveredBy: { modelFormat: "node" }`, G24 client-side `wayOut`/`offer` (`WebLayerFlags`), G28 `stableName`, `check` (`navigate` shown addresses & `select` options), `scope.atStart`, `trace`, `recording` mappers over nodes, `[n...]` guidance/examples. **Done** (within owned paths; Core build awaited Step 5). Report: `reports/t1156/w2-web-definition.md` | Re-ran `test-domain.mjs src/environment/` -> 51/51 pass. |
| 3 | `w3-client-view-builder` | `worker-heavy` (Gemini 4 Neon High) | Built product client view builder (`apps/extension/src/content/environment-view/**`) emitting all `webEnvironment` attributes, F2 records, F3 wrapper folding, volatile author-ID stripping, frame-scoped ref registry, secrets, hidden subtrees, G24 `wayOut`/`offer`, `view.context`, and frame merging; wired `scripts/environment-proof/**` to prove the product builder on all 8 recorded pages plus synthetic hidden/layer/shadow/frame/secret cases. **Done.** Report: `reports/t1156/w3-client-view-builder.md` | Fixed barrel import in `identity-readers.ts`; re-ran `scripts/environment-proof/tests/*.test.mjs` -> 14/14 pass and `scripts/environment-proof/index.mjs --core dist` -> exit 0 (0 missing/shared/changed/lost across all 8 pages). |
| 4a | `w4a-content-acts` | `worker-heavy` (Gemini 4 Neon High) | Cut content actions (`actions/**`, `action-runtime/**`, `facts/dom-page.ts`, `message-handler.ts`, `recorder.ts`, `dom-events.ts`) over to ref-based resolution (`resolveEnvironmentRef`), `web-automation.*` actions, fresh `EnvironmentView` + `EnvironmentDataResult` + streamed `datasetCaptures`, `person_needed`, closed refusal codes + `effect: "unacted"`/`"ambiguous"`, immediate covered-press refusal + `own-layers` + `wayOut`-only clearing, and deleted the on-page scorer (`content/identity/` S/D rows). **Done** (content suite 1,864/1,864 pass). Report: `reports/t1156/w4a-content-acts.md` | Integrated with `w3` & `w4b`; verified `tsc -p apps/extension/tsconfig.json --noEmit` -> exit 0 and `extension build` -> Chrome/Firefox/e2e-chromium all 26 files verified. |
| 4b | `w4b-background-protocol` | `worker` (Gemini 4 Neon Medium) | Wired `domain/src/client/**`, `shared/protocol.ts`, `background/**`, `runtime/{action-runner,look-reuse,command-options,command-router,action-results}.ts` onto `web-automation.actions` capability, `web-automation.view` state updates, `web-automation.*` action routing, `person_needed`, `effect: "unacted"` on all pre-act/target refusals, `environmentNode` recording forwarding, and verified command-protocol items (a)–(f). **Done.** Report: `reports/t1156/w4b-background-protocol.md` | Fixed 5 integration type errors (`gateway-mapping.ts`, `execute-action-message.ts`, `action-runner.ts`, `domain/src/index.ts`); verified `domain check`, `extension build`, and `test-domain.mjs` 478/478 pass. |
| 5a | `w5a-downstream-cutover` | `worker-heavy` (Gemini 4 Neon High) | Switched `domain/src/host.ts` and `domain/src/web-panel-host.ts` exclusively to `registerEnvironment(fluxiq, webEnvironment)`; ported `ten-scenario-offline-proof`, `toggle-offline-proof`, and `judged-lasting-act` to `domain/src/environment/tests/`; deleted all legacy `llm-evidence`, `target-reacquire`, `offline-reads`, `element-fingerprint`, `target-normalization`, `output-nodes`, `io`, `cleared-way-outs`, `recording`, `web-panel`, `manifest.ts`, and superseded `runtime/*` modules; aligned `packages/test-runner` and `scripts/structure-audit/config.mjs`. **Done** (4 proofs awaited Core `viewOf` & arrival). Report: `reports/t1156/w5a-downstream-cutover.md` | Rebuilt Core, resolved arrival + `core-look` + toggle walker assertion, verified all 478/478 domain tests pass (4/4 proof tests pass), `domain check` exit 0, `extension build` exit 0, `test-runner build` exit 0, and absence grep 0 hits. |
| 5b | `w5b-core-cleanup` | `worker-heavy` (Gemini 4 Neon High) | Removed dead `view-channel` (`core.full_page`/`pageChannel`), 9 unused G2 hooks, and `tN` handle regexes in Core; added standalone saved-target contradiction gate in `resolve-saved.ts` (Step 1 finding); wired `fluxNodeEnvironments.viewOf` (`bundle.ts`, `registry.ts`, `register-environment.ts`, `framework/index.ts`); implemented the 3 authorized `service/answer-first/` edits. **Done** (within owned paths; flagged non-owned `service/fluxnode/run-context/tests/act-only.test.ts` contradiction). Report: `reports/t1156/w5b-core-cleanup.md` | Verified Core library build (all 5 packages), `typecheck-changed` (48 files, 0 errors), Core `vitest-groups` (`parallel` 6 files 49/49, `real-sql` 3 files 5/5 including `no-web-words.test.ts`), and Core `structure-audit.mjs` (0 violations). |

---

## Authorized Edits in Core (`t1156\!FluxIQ`) — Reported Explicitly

### 1. Authorized `service/answer-first/` edits (Lead ruling 2)
1. **`attempt/round.ts`** (+ `offline-engine/check.ts`, `offline-engine/presented.ts`): removed `pageChannel` plumbing (kept `viewChars: undefined` in `offline-engine/check.ts` for non-owned `service/fluxnode/tests/failing-model/tests/last-decisions.test.ts`).
2. **`completion/refused-words.ts`**: verified retired `core.full_page` is absent and replaced `"site"`/`"the page"` in comments with neutral environment wording.
3. **Undeclared-outputs act-only completion per `r2-f`**:
   - `result-feed/readiness.ts`: added `undeclared?: true` to `"missing-evidence"`.
   - `result-feed/stage.ts`: set `undeclared: true` on `processing_declaration_missing` when `!requiresData`, and added `acceptActionOnly()` promoting undeclared declaration to `task: null` (`revision + 1`).
   - `result-feed/feed.ts`: exposed `acceptActionOnly()`.
   - `completion/check.ts`: bypassed `processing_declaration_missing` when `undeclared && !readsRan() && totalRows === 0 && landedAct && judge !== "off"`, requiring the confirming judge's `"yes"` before calling `acceptActionOnly()`.
   - `attempt/run-attempt.ts`: wired `readsRan` and `acceptActionOnly` into `automationStudioAnswerFirstCompletionCheck`.
   - Added unit + real-SQL tests: `completion/tests/undeclared-action-only.test.ts` and `tests/undeclared-action-only.test.ts`.

### 2. Supervisor Integration Edits Made Directly
- **Core (`t1156\!FluxIQ`):**
  - `packages/fluxiq/src/framework/environments/evidence/evidence-runtime.ts`: added neutral `environmentArrivalNode(environment, names)` deriving `runsNodes.arrival` whenever an environment declares `scope.atStart` and a single node-free non-lasting `"absolute"` `trace.viewMove` action with one required string parameter (zero web words).
  - `packages/fluxiq/src/runtime/llm/node-tools/run/node.ts`: allowed `core.run_node` to emit `initialObservation: { input: {}, arrival }` when `arrival` is supplied without `runsNodes.initial`.
  - `packages/fluxiq/src/runtime/llm/harness-options/binding.ts`: dropped `initialObservation` from `binding.tools` whenever `runNode` carries `initialObservation` so at most one tool declares an opening look (`tools.initial_observations`).
  - `packages/fluxiq/src/framework/environments/evidence/hooks/look/core-look.ts`: answered Core's `move: "core"` witness look (`before`/`after`) when invoked via `core.run_node` with empty `{}` (the opening tool when `arrival` is active) as well as `core.show_more`.
- **Downstream (`t1156\!FluxIQWebExtension`):**
  - `apps/extension/src/content/environment-view/identity-readers.ts`: collapsed 7 direct imports into barrel import `"../identity"`.
  - `domain/src/client/{gateway-mapping.ts,execute-action-message.ts}`, `apps/extension/src/runtime/action-runner.ts`, `domain/src/index.ts`: resolved `exactOptionalPropertyTypes` & duplicate `webAutomationClientCapabilities` export between Steps 3/4a/4b.
  - `domain/src/environment/tests/{job-board-world.ts,ten-scenario-offline-proof.test.ts,toggle-offline-proof.test.ts}`: added `navigate` start transitions to `jobBoardWorld`/`togglingJobBoardWorld`, declared `["create_new"]` on the toggle save act (matching the original proof), and aligned the flipped-checked trace-state walker expectation with `web-automation.check`'s canonical operation key (`missing_transition`).
  - `apps/extension/src/content/actions/tests/execute.test.ts`: fixed 2 test-mock type mismatches.
  - `packages/test-runner/src/attempt-lane/scripted-model/scripts/tests/current-page.test.ts`: removed retired `automationStudioLlmPageChannelProjection` import and tested `core.current_view` directly.
  - `scripts/structure-audit/bounds-register.json`, `docs/architecture/{extension-client,page-evidence,sensitive-values,web-capabilities}.md`, and `.structure-baseline.json`: pruned stale bounds entries, relocated moved client entries, fixed 21 broken architecture doc links, and regenerated `.structure-baseline.json` (42 removed entries; `working-docs` / `docs/working/README.md` intentionally untouched).

---

## Commands Run and Observed Results

All heavy commands ran serially through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1156-u2 --`:

1. **Core 5-library build (`t1156\!FluxIQ`):**
   - `pnpm.cmd --filter @fluxiq/contracts --filter @fluxiq/sdk --filter fluxiq --filter @fluxiq/client-gateway-websocket --filter @fluxiq/ui-components build` -> **exit 0** (final rebuild of `fluxiq` & `ui-components` after `core-look.ts` fix -> **exit 0**).
2. **Core changed-files typecheck:**
   - `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:\Users\osrs_\FluxStuff\fxwork\t1156\!FluxIQ` -> **`48 file(s) in 1 project(s), 0 error(s)`**.
3. **Core vitest groups (`packages/fluxiq`):**
   - `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/framework/environments/evidence/tests/evidence-runtime.test.ts src/framework/environments/evidence/hooks/look/tests/core-look.test.ts src/runtime/llm/harness-options/tests/binding.test.ts src/framework/environments/targets/tests/resolve-saved.test.ts src/framework/environments/register/tests/scope-view.test.ts src/runtime/llm/provider-task/tests/no-web-words.test.ts src/framework/tests/environment-model-text-guard.test.ts src/framework/automation-service/service/answer-first/completion/tests/undeclared-action-only.test.ts src/framework/automation-service/service/answer-first/tests/undeclared-action-only.test.ts`
   - Observed: **exit 0** — `parallel`: **6 files, 49/49 passed** (`no-web-words.test.ts` 2/2 passed); `real-sql`: **3 files, 5/5 passed**.
   - Earlier Step 1 verification: `start-gate.test.ts`, `replay.test.ts`, `call-effect.test.ts` -> **3 files, 49/49 passed**.
4. **Core structure audit (`t1156\!FluxIQ`):**
   - `node scripts/structure-audit.mjs --update` -> `baseline already current, not rewritten: 1134 entries across 16 rules`.
   - `node scripts/structure-audit.mjs` -> **exit 0** (`passed (476 warning(s), 1134 baselined)`).
5. **Downstream changed-files typecheck:**
   - `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:\Users\osrs_\FluxStuff\fxwork\t1156\!FluxIQWebExtension` -> **`262 file(s) in 3 project(s), 0 error(s)`**.
6. **Downstream full domain test suite (including W6 equivalence, identity parity, and all 3 FluxNode proofs):**
   - `DOMAIN_TEST_BUILD_LABEL=t1156fin node domain/scripts/test-domain.mjs` -> **exit 0** (`# tests 478, # pass 478, # fail 0`).
   - Targeted proof run (`ten-scenario-offline-proof toggle-offline-proof judged-lasting-act`) -> **exit 0** (4/4 passed):
     - `judged-lasting-act`: confirmed by judge's yes (before & after views present) and refused by judge's no.
     - `ten-scenario-offline-proof`: `exploringRunModelCalls: 4`, `offlineEngine: { passed: 1, failed: 0, notCovered: 0, verdict: "passed" }`, `offlineEngineModelCalls: 0`, `replayModelCalls: 0`, `importedReplayModelCalls: 0`.
     - `toggle-offline-proof`: `exploringRunModelCalls: 4`, `offlineEngine: { passed: 1, failed: 0, notCovered: 0, verdict: "passed" }`, `offlineEngineModelCalls: 0`, `replayModelCalls: 0`, `alreadySavedReplayModelCalls: 0`.
7. **Product view builder 8-page proof against rebuilt Core `dist`:**
   - `node --test "scripts/environment-proof/tests/*.test.mjs"` -> **exit 0** (`14/14 passed`).
   - `node scripts/environment-proof/index.mjs --core dist` -> **exit 0** (0 missing texts, 0 missing authored words, 0 missing controls, 0 shared/changed IDs, 0 request projection losses across all 8 pages):

| page | missing text / words / controls | whole view (chars / est. tokens) | first view (20,000 allowance) | whole vs `all.txt` | runs collapsed | ids shared / changed again / another run |
|---|---|---|---|---|---|---|
| bbc | 0 / 0 / 0 | 20232 / 6786 | same | 93% | 0 | 0 / 0 / 0 |
| eldorado | 0 / 0 / 0 | 22318 / 7484 | same | 76% | 0 | 0 / 0 / 0 |
| hackernews | 0 / 0 / 0 | 20021 / 6742 | same | 83% | 0 | 0 / 0 / 0 |
| ikea | 0 / 0 / 0 | 79496 / 26729 | 58614 / 19709 | 88% | 2 | 0 / 0 / 0 |
| lobsters | 0 / 0 / 0 | 26617 / 8970 | same | 92% | 0 | 0 / 0 / 0 |
| nike | 0 / 0 / 0 | 46639 / 15707 | same | 80% | 0 | 0 / 0 / 0 |
| python | 0 / 0 / 0 | 33221 / 11166 | same | 86% | 0 | 0 / 0 / 0 |
| remoteok | 0 / 0 / 0 | 42178 / 14335 | same | 81% | 0 | 0 / 0 / 0 |

8. **Downstream package checks & builds:**
   - `pnpm.cmd --filter @fluxiq-web-extension/domain check` -> **exit 0** (`core-build` current, `domain:check` passed).
   - `pnpm.cmd --filter @fluxiq-web-extension/extension build` -> **exit 0** (Chrome 26 files, Firefox 26 files, e2e-chromium 26 files verified).
   - `pnpm.cmd --filter @fluxiq-web-extension/test-runner build` -> **exit 0** (2,794 emitted files) + `node --test packages/test-runner/dist/attempt-lane/scripted-model/scripts/tests/current-page.test.js` -> **6/6 passed**.
9. **Legacy symbol absence check (`domain/src` and `apps/extension/src`):**
   - `Select-String -Pattern "resolveHandle|StableHandles|scoreFingerprint|fullPage|pageChannel"` -> **`ABSENCE_CHECK_CLEAN (0 hits)`**.
10. **Downstream structure audit:**
    - `node scripts/structure-audit.mjs --update --rule <all 30 rules except working-docs>` -> `baseline written: 482 entries across 10 rules (0 lowered, 42 removed)`.
    - `node scripts/structure-audit.mjs` -> **0 code/bounds/docs/import/cycle/naming violations**; 1 pre-existing Must-Not-Touch violation remains: `FAIL [working-docs] docs/working/README.md is out of date`.

---

## Not Verified

- No live browser, Playwright e2e (`apps/extension/scripts/test-content.mjs`), or model-provider calls (per brief: zero live/provider calls; lead runs live run after merge).
- Full unfiltered `apps/extension` and `packages/test-runner` test suites (scoped suites were run by workers: `w4a` ran all 258 `src/content/**` test files 1,864/1,864 pass; `w4b` ran 125/125 background/runtime tests; `w5a` ran 353/353 touched extension tests and 286/286 `test-contracts`/touched `test-runner` tests; supervisor verified `current-page.test.js` 6/6 after final edit).
- Full Core `packages/fluxiq` 586-file parallel batch was run by `w5b` before the final 4-file supervisor arrival/`core-look` integration; supervisor verified the directly affected Core test files (9 files, 54 tests across `parallel` and `real-sql`) plus Core 5-library build and `typecheck-changed`.

---

## Open Questions / Follow-Ups for the Lead

1. **Must-Not-Touch `service/fluxnode/run-context/tests/act-only.test.ts:69-87` (Core):** With `r2-f`'s undeclared-outputs act-only completion active (Lead ruling 2), 3 cases in `act-only.test.ts` (`no outputs`, `outputs: {}`, `outputs: { type: "object" }`) now pass their landed act to the confirming judge and end `achieved` instead of `stopped` (the 4th case with `scope: { acts: [] }` still stops). Needs update by the `service/fluxnode/**` owner.
2. **Pre-existing unrelated Core failures (Core):** `service/answer-first/result/tests/output-group.test.ts:119` and `service/answer-first/tests/latest-read.test.ts:354` fail on stale change-line wording from earlier commit `153fc1056`.
3. **Core non-environment test leftovers kept intentionally (`w5b`):** `act-gate.ts` `admitsAtSend` fallback, `act-record/identity/target-keys.ts`, and `FluxIQRuntimeCommand.lasting?: boolean` remain until Core's remaining non-environment unit tests migrate off bare non-environment acts.
4. **Downstream `docs/working/README.md`:** Run `pnpm structure:baseline` on the lead after updating working docs to clear the single remaining `working-docs` audit finding.
5. **Downstream `domain/src/index.ts`:** Intentionally omits `export { webEnvironment }` (exported from `domain/src/environment/index.ts`) so `zod` types from `defineEnvironment` do not leak into `.d.ts` consumers like `packages/test-runner` that do not depend on `zod`.
