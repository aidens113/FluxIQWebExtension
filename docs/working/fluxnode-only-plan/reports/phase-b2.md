# Phase B2 report: phase B completed on merged code, phase C, docs (t1114), sub-supervisor

Date: 2026-12-01. Trees: Core `fxwork/t1114/!FluxIQ`, downstream `fxwork/t1114/!FluxIQWebExtension`, branch
`task/t1114-fluxnode-only` in both. Briefs: `briefs/phase-b2/`. Lane reports: `reports/phase-b2/`.

## Outcome

Done for the brief's six items, with the open items below. The merged tree builds and passes in every changed Core
package; the downstream domain build, extension check and both structure audits pass. Phase C is proven
provider-free inside real FluxNode runs, for the web domain and for environments defined with `defineEnvironment`.
The replay and offline building page is written and linked.

## What is true now (verified by me)

- **One door, narrowed in process too.** `fluxiq/automation`'s public `AutomationStudioService` type has no engine
  entry (`public/index.ts`, type test `public/tests/service-entry.test.ts`). Both audits pass with the engine-entry
  rule at zero.
- **Environment hand-overs.** T2: `environmentActConsequences` reads `FLUXNODE_ACT_CONSEQUENCES`. T1: every
  production FluxIQ binds the environment scope port; runtimes served by a registered environment fail closed; the
  process's own domain (the registry's fallback, how the web runs today) is an explicit, tested branch.
  `runtime.ts` passes `fluxiq.runtimeBundles` and binds the conversations' environments.
- **Home projects.** A person may name as a run's, import's or export's home only a project the panel's own
  `list-flows` decision lets them use (port in `service/fluxnode/homes/`, wired in `programs/_shared/project-access/`,
  tested through the real registry).
- **Carry-on.** `carriedOn()` restores only what the earlier segment published; the former `it.fails` case passes.
- **Replay without a model.** A saved Flow that can finish with no model call replays when no model is configured;
  a judged first replay still needs one.
- **Offline engine for every environment.** `registerEnvironment` now gives the engine a trace-state half built from
  the environment's declarations, and environment acts inside the engine reach the recording, never a client. Each
  environment command carries the screen its targets were found in (`metadata.environmentView`).
- **A run whose engine cannot run** ends with the engine's cause, its real cost and its attempt id.
- **Re-run row comparisons** read the captured rows (`runtime/llm/kept-rows/`), falling back to evidence for older
  recordings; the act gate reads them too (`answer-first/act-record/gate/read-answer.ts`).
- **Candidate leftovers** removed (`recoverStall`, `currentFlow`, the `fluxiq/automation/candidate-authoring` entry,
  dead activity words). `candidate/run-refused.ts` stays: live gates still emit `candidate.` codes.
- **Connection type.** `client-gateway-websocket`'s environment client uses `@fluxiq/contracts/connection`'s
  `FluxIQServerConnection`; the local copy is deleted; `allowUnencryptedConnection` is unchanged.
- **Downstream.** `domain:build` passes; the six domain test files run FluxNodes on a shared web fixture
  (`domain/src/tests/web-fluxnode/`); the e2e cancel and content specs compile against current Core; the Lab reads
  evidence `flowRuns` first; `live-launch.mjs` defaults to `answer-first`; `commands.ts` line 4 imports
  `./recovery-matrix/index.js` (the only line changed in that file).

## Measured model calls (provider-free tests)

| Path | Exploration | Offline engine | First replay | Later replay | Test |
|---|---|---|---|---|---|
| Web, job-board fixture | 4 | 0 (1 recording passed) | 0 | 0 (also 0 after import into a fresh instance) | `domain/src/runtime/offline-reads/state-domain/tests/ten-scenario-offline-proof.test.ts` |
| Chat turn, library lane | 3 (2 decisions + judge) | stage reached | 1 (the judged whole run) | 0 | `service/fluxnode/tests/phase-c/tests/chat-turn-runs.test.ts` |
| Kiosk environment | 5 decisions + judge | 0 | | 0, engine skipped | `framework/environments/offline/tests/engine-in-fluxnode-runs.test.ts` |
| Kiosk, two recordings repaired | +3 repair decisions + judge | 0 over 3 engine runs | | | same file |
| Kiosk, replaced recording deleted | | 0 over 3 engine runs | | | same file |
| Panel mount, signed in then paired client | 3 | | 1 | 0 | `apps/web/src/app/api/fluxnode/server/tests/panel-shows-person-flow.test.ts` |

`core.run_offline` costs no call beyond the call asking for it. API and SDK deliver the same events in the same order
(`server/fluxnode-api/tests/client-event-order.test.ts`). The Lab refuses a live run with either setting off
(`scripts/lab/live-guards/tests/rules.test.mjs`, 9 pass).

## Per-worker summary

| Lane | Tier | Outcome | My verification |
|---|---|---|---|
| c1 environment guards, T2 | Opus | Done | tsc 0; final Core run |
| c2 runtime wiring, assistant regeneration | Sonnet | Partial (scope inert) | fixed 2 audit violations myself; gap closed by c6 |
| c3 carry-on defects | Opus | Done | final Core run |
| c4 public barrel | Sonnet | Done | web tsc 0 |
| c5 candidate leftovers | Sonnet | Done | final Core run |
| c6 scope in production | Sonnet | Done | final Core run |
| c7 engine for every environment | Opus | Done | final Core run, audit (web-vocabulary) |
| c8 home access wiring | Sonnet | Done | final Core run |
| c9 re-run captured rows (lead's item) | Sonnet | Done | final Core run |
| s1 home access, engine-failure ending | Opus | Partial (wiring left to c8) | final Core run |
| p1a phase C Core | Opus | Partial (engine gap closed by c7) | final Core run |
| p1b phase C clients | Opus | Partial (same) | apps/web stock run |
| d1 domain build | Sonnet | Partial, escalated to p2 | domain:build exit 0 |
| p2 domain FluxNode proofs | Opus | Done | my domain run |
| d2 Lab and e2e | Sonnet | Done | live-guards 64 pass; diff of `commands.ts` |
| d3 red tests after merge | Sonnet | Partial (1 case) | not re-run by me |
| d4 extension e2e specs | Sonnet | Done | extension check exit 0 |
| e1 docs page | Sonnet | Done | I wrote the environment paragraph from c7 |

Escalation: d1 (Sonnet, part 2 needed a design) to p2 (Opus) with d1's report attached.

## Integration edits I made

- Core `programs/_shared/runtime.ts` (barrel import), `runtime-view/tests/environment-scope-binding.test.ts`
  (one statement per line).
- Core `runtime/answer-first/act-record/gate/read-answer.ts` reads the captured `records`, with
  `gate/tests/read-answer.test.ts`.
- Core `client-gateway-websocket/src/environment-client/{credential-token,index,server-url,types}.ts`, deleted
  `server-connection.ts`.
- Core `docs/fluxnodes/guides/replay-and-offline-building.md`, the environment paragraph.
- Downstream `packages/test-runner/src/loop-replay/read-steps.ts:202`, the new row reader's argument shape.

## Commands I ran and what they printed (final, after the lead's dev merge)

- Core `node scripts/structure-audit.mjs` -> `structure-audit: passed (445 warning(s), 1325 baselined).`
- Core `tsc --noEmit` in contracts, sdk, ui-components, cloud, fluxiq (8 GB), apps/web -> exit 0 each;
  client-gateway-websocket -> exit 0.
- Core build of contracts, sdk, fluxiq, client-gateway-websocket, ui-components -> all five steps built, exit 0.
- `npx vitest run src/framework/environments src/framework/automation-service src/framework/tests src/programs/_shared src/programs/automation-studio/api src/runtime/llm src/runtime/automation-activity src/runtime/conversations src/runtime/answer-first src/runtime/automation-runtimes src/server/fluxnode-api src/client-gateway`
  (packages/fluxiq) -> `Test Files 1227 passed (1227)`, `Tests 9087 passed | 1 skipped (9088)`.
- client-gateway-websocket `npx vitest run src/environment-client` -> 8 files, 67 passed.
- apps/web `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/app/api/fluxnode src/features/chat-widget src/features/automation-studio/conversation`
  -> `Test Files 35 passed (35)`, `Tests 260 passed (260)`.
- Downstream `node scripts/check/core-build.mjs` -> current; `node scripts/build-cache/cli.mjs domain:build` -> built,
  no errors; `node scripts/structure-audit.mjs` -> `passed (243 warning(s), 524 baselined)`.
- `cd apps/extension && pnpm check` -> exit 0.
- Domain `tsc -p tsconfig.json --noEmit` -> exit 0.
- `DOMAIN_TEST_BUILD_LABEL=b2-final2 node scripts/test-domain.mjs src/tests/safety src/tests/domain.test src/tests/web-panel-host runtime/tests/carried io/tests/gateway-output runtime/tests/paging-progress ten-scenario-offline-proof`
  -> 98 tests, 93 pass, 5 fail (all in files identical to dev; see below).
- test-runner `node --test` on `live-launch-default-mode.test.js` -> pass; `current-page.test.js` -> 6 pass after d3.
- `node --test scripts/lab/live-guards/tests/*.test.mjs` -> 64 pass, 0 fail.

## Not verified

- No live, Lab, browser or provider run (by brief).
- The domain `check` script: its test-config pass has 29 errors, all in files outside this brief's ownership that
  name Core exports phase B removed (candidate authoring, runtime patch and recovery exploration):
  `output-nodes/tests/trial-close-handler`, `runtime/failure/tests/codes`, `llm-evidence/{harness-options/tests/options,
  script-examples/tests/*, script-guidance/tests/guidance, target/tests/{equivalence,renamed-control},
  tests/control-intent/tests/host, tests/repair-proposal, tests/tools}`, `src/tests/opaque-target-execution`.
- The 5 failing domain tests above are in `domain/src/tests/domain.test.ts` and its safety cases, unchanged from dev:
  the output count assertions expect 20 outputs and the domain now has 21 (`web.dom.extract_hierarchy`, added
  2026-11-28), plus one recorded list-extraction case. Not caused by this work; not fixed (sweep's files).
- `recovery-selector-hints.test.ts` case "more than twenty-four pages never evicts the failure page": d3 traced it to
  each recovery navigation keeping two packets in `harness-options/execute.ts`, so the 24-packet window in `tools.ts`
  holds 12 pages. Those files are the sweep's.

## Open items for the lead

- **Run result contract.** A run whose offline engine cannot run carries its code on the failed step event and its
  cause in `offline.note`; the result has no failed status or ending code, so the chat's closing line still reads as
  a stop. A `failed` status or ending block in `@fluxiq/contracts/fluxnode` would fix it.
- **Screen on every environment command** (c7): a wire addition; t1119's trace tap could record the starting screen
  instead. Environment recordings made before it carry no starting screen.
- **Explore-mode drafts** start with the saved Flow's steps and add the new exploration's, so run as one they pay
  twice; the engine catches it and repair removes it (answer-first draft code).
- **Web offline engine and a toggled control** (p2): a press that flips its control's words carries
  `parameters.ensureState`, which the recording lacks, so the engine fails it on its own exploration.
- **Judge on a web lasting act** (p2): a judge's yes was held unconfirmed for missing before and after states in the
  fixture; not proven in production.
- `run-attempt.ts` `judgeMayBeAsked` duplicates the inverse of `automationStudioAnswerFirstEndsWithoutModel`.
- `docs/fluxnodes/reference/options.md` does not list `recordings` and `offlineEngine`.
- The `standing` principal kind (`apps/web/src/server/connect/key-principal-authority.ts:9`) was not in this brief.

## Packages whose public API changed in B2 (for versions)

- `fluxiq`: `fluxiq/automation` service type without the engine entry; `fluxiq/automation/candidate-authoring`
  removed; `FluxNodeServiceSource.projectAccess`; runtime bundle `environment`; replay with no model.
- `@fluxiq/client-gateway-websocket`: `FluxIQServerConnection` now the contracts type (same shape); environment
  commands carry `metadata.environmentView`.
- `@fluxiq/contracts`: unchanged in B2.
