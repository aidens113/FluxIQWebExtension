# t1134, environment phase 2, unit 1 (Core's environment path): supervisor report

`C/` = Core `packages/fluxiq/src/`, `K/` = Core `packages/contracts/src/`, `E/` = `C/framework/environments/`, `D/` = downstream. Nothing from the second round is committed. The second round is the last section; where it differs from an earlier one, it holds.

## Map: done versus left

| Phase 2 item | State |
|---|---|
| Items 1-5 (the chat creating FluxNode runs) | Done before this task by t1114/t1125, checked against the code (`briefs/t1134/_map.md`) |
| Core view: flags, header lines, per-value screen, node references (a cover as its Core id), collapse | Done (r1-a, r2-a, r3-e) |
| Ids kept across a host restart; ids named in prose and calls (`[n...]`) | Done (r1-b, r2-a) |
| Node parameters at any depth and bound to `$row` | Done (r2-b, r4-a) |
| Retries, stale re-find, no-effect, lost answers, person-needed, start gate, declared consequences, per-call check, draft facts | Done (r2-c, r3-b, r3-c, r3-d) |
| Route state, effect signatures, re-find, return to source place (environment host runtime) | Done (r2-c); no undo, see "Left" |
| Offline engine on recorded environment views; the act guard (a press already in its end state) | Done (r1-c, r2-e, r4-a) |
| An environment made with `defineEnvironment` returns data end to end | Done (r2-d, r3-a, r4-a; captures wired by me) |
| A lasting act is known again after its node moved, and is on record before it is sent | Done, live in the real attempt (r4-b; wired by me in `run-attempt.ts`) |
| A task that asks for no data completes without `core.set_result_processing` | Done for closed empty outputs (r2-f); undeclared outputs left, below |
| Dead `controlIntent` companion | Removed (r1-d) |
| The web definition and its proof on eight pages | Built, registered nowhere yet (r2-g) |
| **Web cutover** (capture sends nodes, `tN` handles, web scorer, domain renderer and evidence runtime go; no second path) | **Left: unit 2**, brief and exact paths in `briefs/t1134/unit2.md` |

## Outcome

Unit 1 is finished and proven provider-free on the made-up environments and the eight recorded pages. The task is **Partial** only because the web cutover is unit 2, as ruled.

The real attempt is proven in `C/framework/tests/environment-lasting-act.test.ts` (FluxNode runner, real act store, real gateway).

## Integration I did myself

- `E/register/register-environment.ts`: an environment's reads are captured in the project's dataset captures, so streamed rows are read whole and result rows come from captures.
- `E/evidence/run-node/{live-call,statement,data-evidence}.ts`: a call that worked says so whether it reads or acts, and can be run again (`replay`), in one place.
- `C/runtime/llm/harness-options/binding.ts`: `actTargets`, carried by the binding's snapshot as every callback is; `E/evidence/evidence-runtime.ts` loses its private hook type.
- `service/answer-first/attempt/run-attempt.ts:279` only (the lead's permission): passes the binding's `actTargets`. The test lives in `C/framework/tests/` because `attempt/tests/` is at the audit's 25-file limit.
- `K/environment-nodes/data/record-output-parameter.ts` (one owner of the name `recordOutput`), refused as a data action's parameter (`environment.invalid_params`, tested); `docs/architecture/environments.md`.
- `D/domain/src/environment/attributes/shown.ts`: `coveredBy` as a node reference.
- Earlier: `record.ts` (no node references in identity), `held-client-values.ts`, the `trace` definition, `ClientGatewayRuntimeTransport.acting()`, `passive-view.ts` moved, `show-more` opening note, `E/targets/row/data.ts` removed.
- r2-c's and r3-a's reports had placeholder sections (workers cut off); I completed them by pointing here. r3-b's report is a stub; its code and tests are in the final group below.

## Workers

Maps (worker-heavy; worker for items; Explore/haiku for items 1-5). Round 1: r1-a, b, c, e worker-heavy; r1-d worker. Rounds 2-4: worker-heavy. No capability escalations; re-dispatches only after logins, spend limits and crashes cut workers off. Per-worker detail is in `reports/t1134/*.md`; I re-ran every directory they own in the final group.

## Commands run and observed results (all through `heavy-slot.mjs run t1134-fin --need-gb 3|8|6 --`, one at a time)

- Core `node scripts/structure-audit.mjs` -> passed (456 warnings, 1322 baselined). Downstream -> passed (244 warnings, 524 baselined).
- contracts `tsc --noEmit` -> exit 0; `npx vitest run src/environment-nodes src/client-gateway` -> 14 files, 76 passed; build exit 0.
- fluxiq `tsc --noEmit` at 8 GB -> exit 0.
- client-gateway-websocket `npx vitest run src/outbox src/environment-client src/environment-test-client` -> 139 passed.
- fluxiq `vitest-groups --groups=parallel,real-sql` over `src/framework/environments`, `src/runtime/environment-nodes`, `trace-state`, `harness-options`, `act-record`, `automation-activity`, `activity`, `automation-host`, `flow-authoring/draft`, `judge-evidence`, `fluxnode/run-context`, `answer-first/{result-processing,offline-engine}`, the new lasting-act test, the parity and host-module tests -> parallel 272 files, 2300 passed; real-sql 11 files, 44 passed. After it: one test's `!` (typecheck) and the new test moved; that test again in its place -> 3 passed.
- All five Core libraries built -> exit 0.
- `DOMAIN_TEST_BUILD_LABEL=t1134s node domain/scripts/test-domain.mjs ten-scenario-offline-proof toggle-offline-proof judged-lasting-act runtime/offline-reads/ .../plan-resolution/ .../lineage .../press-effect/ element-fingerprint/tests/core-identity-equivalence src/environment/` -> 572 tests, 572 passed. Model calls unchanged: exploring run 4, offline engine 0, replay 0, already-saved replay 1 (still `stopped`).
- W6 (the web scorer's fixtures through Core's engine) is in that run and passes.
- `pnpm --filter @fluxiq-web-extension/domain check` -> exit 0 (Core build current; typechecks source and tests, the environment definition included).
- `node --test scripts/environment-proof/tests/*.test.mjs` -> 10 passed; `node scripts/environment-proof/index.mjs --core dist` -> exit 0:

| page | missing text / words / controls | whole view, est. tokens | recorded `all.txt` | whole against it | runs collapsed | ids shared / changed again / changed in another run |
|---|---|---|---|---|---|---|
| bbc | 0 / 0 / 0 | 6722 | 7258 | 93% | 0 | 0 / 0 / 0 |
| eldorado | 0 / 0 / 0 | 7481 | 9823 | 76% | 0 | 0 / 0 / 0 |
| hackernews | 0 / 0 / 0 | 6648 | 8160 | 81% | 0 | 0 / 0 / 0 |
| ikea | 0 / 0 / 0 (whole view; first view 19662 with 2 runs collapsed, 171 texts and 114 controls one `core.show_more` away) | 26712 | 30525 | 88% | 2 | 0 / 0 / 0 |
| lobsters | 0 / 0 / 0 | 8952 | 9725 | 92% | 0 | 0 / 0 / 0 |
| nike | 0 / 0 / 0 | 15588 | 19694 | 79% | 0 | 0 / 0 / 0 |
| python | 0 / 0 / 0 | 11143 | 12965 | 86% | 0 | 0 / 0 / 0 |
| remoteok | 0 / 0 / 0 | 14331 | 17683 | 81% | 0 | 0 / 0 / 0 |

Elements that only hold `tabindex="-1"` or an option of a shown select are not controls (31 in all, listed by the proof). Naming a page again takes 64 to 225 ms.

- Model calls on the made-up environments: explore 3,000 rows E3 J1; replay and replay after a host restart on moved rows 0; For Each over a read E6 J1, its replay 0; malformed, streamed-unread, empty and one-object answers never achieved, 0 judge calls.

## Needed from the lead at integration

1. `domain/package.json`: `"@fluxiq/contracts": "link:../../!FluxIQ/packages/contracts"` and an install, in the same commit as `domain/src/environment/`; without it the domain tests and check cannot resolve it. For my verification I made the equivalent junction `domain/node_modules/@fluxiq/contracts` (untracked); `pnpm install` replaces it.
2. Version bumps of contracts and fluxiq; merge of Core dev (t1130, t1131 also edits `answer-first/attempt/`).
3. Not in my paths: `answer-first/completion/refused-words.ts:18,51` tells the model to call `core.full_page`, retired in t1103; `answer-first/offline-engine` `notCoveredWhy` (r2-e line 3); undeclared-outputs act-only completion (r2-f's report has the change); `runtime-session/graph-options.ts:92` builds an act record without `targets`, but its `carryActs` has no caller outside tests.

## Not verified

- No browser, no live or provider call. Nothing web runs on this path yet.
- The recorded pages hold markup only: hidden nodes, today's lean view, covers, shadow roots and frames are unproven there (unit 2 recaptures).
- Extension package checks: no extension file changed in unit 1.
- r3-d: a person-needed pause reaching the card that links to the Flow was not followed to the UI.

## Open questions and limits

- G24: I kept layers client-side (way-out against offer as node attributes). Lead to confirm in unit 2.
- G9: an environment has no undo; a reset is honestly refused (`environment.reset_unavailable`).
- A control whose act renamed it and that has no exact attribute is another node across attempts; two alike controls that swap places and rows are held, never repeated (r4-b).
- `record.ts` is 796 of 800 lines: the next addition must split it. Trace files hold whole rows.
- G22: environments have no prior-node rerun producer; it costs no call today (r3-d).
- Seen while testing, in answer-first, not fixed here: a FluxNode run stopped while the offline engine runs after the draft ends with `cost: 0` and "before anything was done or spent" though it had made calls (AbortError path); and a provider that throws on every call in the last decisions is retried without end (398 refused calls in 120 s, $0 billed) since only the purse ends a task.
- I once tried `git fetch`; the hook refused it and nothing ran.

## Second round

**What holds now**

- Core decides whether a call lasts and says so on the command (`lasting` on `server.execute_action` and `server.reconcile_command`). The client refuses a command without it, keeps it with the command and answers by it. What any answer says a call did is read in one place (`E/call-outcome/`), by live calls, replays, saved Flows and the offline engine.
- A model's call is admitted to the act record where it is sent, with its targets resolved and its gated classes; the targets are found again after that, and nothing waits before the send. The judge's before-state is asked at the same point.
- Two like controls are one act unless the view shows them in things that read differently; the same control with other inputs asks for a look and then may act.
- What a model reads is built from shown attributes by each carrier; Core's and the person's words are sent as written. Proven on the eight recorded pages through the whole request: 0 lines missing, 0 requests changed.
- One reader of a data answer, with the project's captures, on every path. A streamed read replays with no call and passes the offline engine.
- A column's id comes from its key alone. Names a client gives columns are screened as its values are. The permission question names every target and shown parameter. A saved call is checked as a live one. One result shape carries the message on both paths.
- An act's effect is changed, nothing or unknown. A lost lasting act counts as done only on a sign tied to it. Every memory of a session ends with it.
- Views 1,000 and 10,000 levels deep and 10,000 nodes wide go through the live path in near linear time. A message too deep for the gateway is refused to its own client alone.
- `notCoveredWhy` is gone (nothing provided it).

Protocol and docs are in step: contracts, gateway, websocket client, `docs/architecture/{environments,automation-studio/client-gateway}.md`, `docs/fluxnodes/`, READMEs, downstream `domain` (one line, `effect-check.ts`). What the web client does at cutover is in `briefs/t1134/unit2.md` step 4. View digests are written in their own member order, so their values differ from before.

**Through `fluxiq.run` on made-up non-web environments** (model calls E exploration, J judge):

| Task | Test | Result |
|---|---|---|
| Act only | `fluxnode/run-context/tests/act-only.test.ts` | 4 decisions, 1 judge; replays 0 |
| Data, typed outputs | `E/tests/data-end-to-end.test.ts` | 3,000 rows E3 J1; streamed with a pass E4 J1; one act per row E6 J1; replays, moved rows and after a host restart 0 |
| Resumed run, client away and back, act whose answer never comes, pass over a landed act | `C/framework/tests/environment-lasting-act.test.ts` | each asks the client once in all |
| Offline engine, repair, two layouts, redesign | `E/offline/tests/engine-in-fluxnode-runs.test.ts` | 0 calls in the engine |

**Commands run and observed results** (all through `heavy-slot.mjs run <label> --need-gb <n>`)

- Core `node scripts/structure-audit.mjs` -> passed (464 warnings, 1322 baselined); downstream -> exit 0.
- contracts `tsc --noEmit` -> exit 0; whole vitest -> 167 files, 1458 passed. websocket `tsc --noEmit` -> exit 0; whole vitest -> 49 files, 376 passed. All five Core libraries built -> exit 0. fluxiq `tsc --noEmit` on the final tree -> exit 0.
- fluxiq `vitest-groups --groups=parallel,real-sql` over `framework/environments`, `runtime/{environment-nodes,answer-first,recording,result-verification,...}`, `client-gateway`, `llm/{harness-options,model-projection,act-admission}`, `service/{fluxnode,answer-first}`, `framework/tests` and the other touched directories -> parallel 701 of 702 files, 5868 of 5870 tests; real-sql 167 of 168 files, 1003 of 1004 tests. The three failures were two tests asserting what a decision of this round changed (`nodes/tests/saved-run.test.ts` over both paths, `framework/tests/environment-model-text-guard.test.ts`); each was changed to the decision and run again -> passed, and the guard fails with the projection removed.
- `DOMAIN_TEST_BUILD_LABEL=t1134s node domain/scripts/test-domain.mjs ... client/` -> 670 tests, 670 passed; model calls exploring 4, offline engine 0, replay 0, imported replay 0, already-saved replay 0 and `achieved` (it was 1 and `stopped`; whether `dev`'s merge or this round changed it was not traced).
- `pnpm --filter @fluxiq-web-extension/domain check` -> exit 0 after the one line in `effect-check.ts` (it failed before it).
- `node --test scripts/environment-proof/tests/*.test.mjs` -> exit 0; `node scripts/environment-proof/index.mjs --core dist` -> exit 0: 0 missing on all eight pages, whole view 76% to 93% of `all.txt` in estimated tokens (quoting adds 0.14%).
- My own removals, each restored: the lost-answer clause, the `lasting` on the command, the question at the send, the gate's refused-at-send return, the column digest, the projection -> each failed its tests. The workers' removals are recorded outside the repository.

**What a non-web client still cannot do**

1. Drop and return under a new session in the middle of an exploring run without the offline engine refusing that recording: the result is stored, and the run then ends `offline_engine_failed` (`ambiguous_context`). Existing behaviour of `trace-matcher/trace-admission.ts`; needs a decision.
2. Stream rows in a replayed run: no capture grant is issued there (`programs/_shared/runtime.ts`), so it answers inline.
3. Undo an act: an environment has no reset (`environment.reset_unavailable`), and no producer re-runs a source step inside one node (G22); re-find works from the view and the source place.
4. Have a lost lasting act settled without a look, unless its node declares a `chosen` state. A replayed step's recorded effect could be a second sign.
5. Skip the one processing declaration on a task that declares no outputs at all. With closed empty outputs it is skipped. The exact change is in `r2-f-act-only.md`; its files are not mine.
6. Have more than one ready client of one environment serve one run unnamed.
7. Send parameters or a command nested deeper than 64 levels.
8. Use a client library other than TypeScript's: another language implements the wire protocol itself.
9. Show a model anything but nodes: no hidden nodes, no images (by decision).
10. Be spoken of without any web word: `LOOK_FIRST_SAID` in `A/gate/act-gate.ts` and some existing step titles say "page", shared with the web until unit 2.

**Not verified:** no browser, live or provider call; the extension package; a host killed as a process (shown by the record at the send, an answer that never comes and a resumed attempt); `docs:reference` not regenerated; recordings with streamed reads made before the grant's own name do not verify offline (no compatibility, by rule).

**For the lead:** items 1 and 5 above; versions, if the public surface since the bump needs another; lines in files shared with t1131/t1138 are in `record.ts`, `record-data.ts`, `contracts.ts` (comment), `evidence-runtime.ts`, `run-attempt.ts` (one line), `round.ts` (two lines), `offline-engine/{engine,world,check}.ts`.

**Workers:** eight worker-heavy (Opus), six in parallel and then two; no escalation. All dispatched before the instruction to use another model; none after it.
