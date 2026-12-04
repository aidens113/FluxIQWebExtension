# r4-a-data-end-to-end

`C/` = Core `packages/fluxiq/src/`, `E/` = `C/framework/environments/`.

## Outcome
Points 1 to 6 proven provider-free through the real FluxNode runner (`E/tests/data-end-to-end.test.ts`, 10 tests, real-sql). Two lines outside my paths are still needed (below): without them it works, but a read's whole rows are not captured, and a read that answers one object is drafted as "did not work".

## Model calls observed (E decisions, J judge, of all requests)
| Run | Calls |
| --- | --- |
| Explore 3,000 rows to `achieved` (read, declare processing, complete; offline engine `passed`, 1 recording) | E3 J1 of 4 |
| Replay; replay after a host restart with every node moved and re-ref'd | E0 J0 of 0, 3,000 rows each |
| Judged replay | E0 J1 of 1 |
| Drafted For Each (read, hold written on `{"$row":"item"}`, repeat, `core.run_flow`, declare, complete; offline `passed`) | E6 J1 of 7, each of 4 rows held once |
| Its replay after a restart, on moved rows | E0 J0 of 0, each moved row held once, rows returned |

No hidden, undeclared or secret value in any model request, result, outputs or event of those runs; the run's dataset holds all 3,000 rows; the model read a preview with `captured: 3000`.

## What was broken, and the fix
1. **A read never joined a Flow.** `live-call.ts` answers `effectApplied: false` for an observing call, and Core's draft reads that as `did_not_work`. `environmentCallRows.attach` (`data-evidence.ts`) now says the step worked and can be run again (`replay: {}`: nothing to put back). Without `replay` no step of an environment could be run by `core.run_flow` (`run_flow.nothing_to_run`).
2. **A registered environment's rows reached nothing.** `register-environment.ts` passes no `captures`, so nothing was attached and the sink saw no rows. With nowhere to capture, the rows now ride on the answer as its node's private outputs (`outputs.rows`, `outputs.records`, not enumerable, so in no log or request); with captures, on the capture, which now also carries `rows`.
3. **A saved read wrote no dataset.** Core's capture acts only on a dispatch effect that carries `recordOutput`. The web's node takes a `recordOutput` parameter (and derives one from the fields its parameters name). An environment's columns are known only from an answer, so the step of a read that ran is saved with one (`E/data/result/record-output/`, in `ranWith` only, never in the call a model is shown again); a data action's node declares the parameter and `metadata.recordsPath`; the node's dispatch carries it; the client never receives it (native run and Core's replay). The saved schema keeps text columns as text and every other column as `json`, so no later row is refused for a value of another kind.
4. **A saved read's rows port would have lost its nodes.** Core's capture replaces the list at the records path by the saved columns. The dispatcher answers the rows twice: `payload.records` (saved from, narrowed) and `payload.data` (whole, the `rows` port). No engine change was needed.
5. **Offline.** `answer-reading.ts` reads a typed result's own rows (a streamed one: none to compare). `computed-read.ts` reads through it and needed no change. The two failing tests in `recorded-views.test.ts`: the tests were wrong. The recording holds what the client sent; the step's payload is the dispatcher's reading of it, the same as live, so it has the read's account (`extraction`) beside `data`.
6. **A person need an environment's own `result` reads was lost on replayed and saved steps** (the dispatcher read only the client's failure record). It now fails as `user_intervention_required`, keeping what the client said of the act.
7. Answers that are not rows, explored / on a saved Flow, none ends achieved and none is judged: malformed `environment.data_malformed` both; streamed with no reader `environment.data_capture_unread` both; empty `answer_first.processing_empty` / "0 rows over 1 page"; one object "the draft has no read step" / `record_output.records_missing` (after Core's retries).

Tests added: `E/tests/{ticket-office,ticket-office-lane}.ts`, `data-end-to-end.test.ts`; `nodes/tests/record-output.test.ts`; `evidence/run-node/tests/{call-waits,call-person,call-rows-port}.test.ts`; cases in `dispatch/tests/data.test.ts`, `offline/tests/recorded-views.test.ts`, `offline/trace-state/tests/domain.test.ts`, `evidence/run-node/tests/call-data.test.ts`.

## Commands run and observed results
All from `!FluxIQ/packages/fluxiq` through the slot (`t1134-r4a`), final state of the tree:
- `vitest-groups --groups=parallel` over `data dispatch nodes offline recording adapter domain evidence/run-node` -> `Test Files 31 passed (31)`, `Tests 228 passed (228)`.
- `vitest-groups --groups=real-sql src/framework/environments/tests/data-end-to-end.test.ts` -> `Tests 10 passed (10)` (150 s; the 3,000-row test 91 s).
- `vitest-groups --groups=real-sql` over the same directories plus `src/framework/tests/environment-fluxnode-parity.test.ts` -> `2 files, Tests 10 passed (10)` (before `record-output/` became a directory; no code change since).
- `tsc --noEmit` -> exit 0, no output. `structure-audit.mjs` -> `passed (456 warning(s), 1322 baselined)`.
- Seen failing first: the end-to-end test three times (no read in the draft, then no rows on replay, then `run_flow.nothing_to_run`). Eleven mutations, each a copy of a file put in by `vi.mock` beside the test that should kill it (copies removed): a wait that ignores the client's reports, a person need never read (live, and in the dispatcher), a typed saved schema, no record output dispatched, record output sent to the client, no `records`, a typed result as one row, no rows port (captured, not captured), a read that did nothing -> 11 of 11 killed.

## Not verified
- With `captures` wired: the capture path is proven with in-memory captures only (`call-data`, `call-rows-port`), not through FluxNode runs, because `register` is not mine.
- The saved trace of a run keeps the rows of `result.data` and of the `rows` port whole (hidden columns with them, no secrets): Core's markers replace only rows it captured itself. Nothing reads them to a model (judge facts are counts), but a trace of thousands of rows is large. The root fix is the dispatcher writing a capture, which needs `captures` and the project at dispatch. Not measured.
- The 3,000-row test takes 104 s here under load (about 4 s a read); where the time goes was not traced.
- A column a client first sends after the Flow was saved is in `payload.data` and not in the dataset: the saved schema is what the exploration saw. A step the model only wrote (never run) has no record output, so its rows are not saved.
- A recording keeps what the client sent as it sent it; whether the gateway's trace drops a secret column a client wrongly sends was not checked.
- No browser, no real client, no live call.

## Exact changes needed outside my paths
1. `E/register/register-environment.ts`, in the evidence context: `captures: { available: () => fluxiq.programs.automationStudio.runDatasets.datasetCaptureWriters.available, open: (scope) => fluxiq.programs.automationStudio.runDatasets.datasetCaptureWriters.open(scope) }`. Until then hidden and undeclared columns of an exploration's read are kept nowhere.
2. `E/evidence/run-node/live-call.ts:232`: `effectApplied: succeeded,` (Core's contract: a read that worked says so), and `E/evidence/run-node/statement.ts`: `replay: {}` on a statement of a call that ran. Then the two members set in `data-evidence.ts` (`draftedStep`) can go, and a read that answers one object, and an acted step, can be run again by `core.run_flow`.
3. `K/environment-nodes/definition/validate/actions.ts`: refuse a data action with a parameter named `recordOutput` (Core's own on its node).
4. `E/views/action-reply.ts` never sets `EnvironmentActionReply.personNeeded`, which its type says a `person_needed` client gets; the category of the failure record carries it, so nothing is lost today.
5. `docs/architecture/environments.md` (r4-b's): a data action's node takes `recordOutput`, its answer is `data` (whole rows) and `records` (what is saved).
