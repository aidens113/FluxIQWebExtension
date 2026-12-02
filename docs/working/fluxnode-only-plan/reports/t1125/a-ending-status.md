# t1125 a-ending-status report

## Outcome

Done. A FluxNode run that ends in failure now ends `failed`, with `endingCode` and `endingCause`, through the contract, Core, the SDK and the chat. A person's Stop stays `stopped`; a spent budget stays `budget_out`. The extension needed no change (its chat is the thin adapter over ui-components).

## Cause as confirmed

`FLUXNODE_RUN_STATUSES` had four endings and an explicit test "has no failed status". A run whose offline engine could not run its recordings ended `stopped` (`result-of.ts`, `failed: true` mapped to `"stopped"`), with the code only on a failed step event (`flow_bootstrap.offline_engine_failed`) and the cause only in `offline.note`. So the chat read it as a stop.

## Every way a run ended before (step 1)

- `achieved`, `budget_out`, `waiting_for_person` (incl. `waitingReason: "setup"`): attempt's own (`result-of.ts` `statusOf`, setup words).
- `stopped`: the program's or person's Stop (resume handle only for a person's), or an attempt with no answer.
- `stopped` that was really a failure, now `failed`:
  - offline engine cannot run the recordings (`run-fluxnode.ts` `offlineEngineFailed`);
  - a pipeline step could not go on (`pipeline/run-fluxnode-pipeline.ts`, `PipelineError` branch);
  - Core threw while running (`create-fluxnode-service.ts` `finish` catch);
  - a restarted Core read back a run with withheld secrets that cannot be continued (`run-store/restore.ts`).
- Unchanged: a pipeline aborted or stopped, a child call's own status passed through, a restarted run without secrets (`waiting_for_person`).

## What changed and why

Contracts (`packages/contracts/src/fluxnode/run/`):
- `result.ts`: status `failed` added; optional `endingCode`, `endingCause` (personText); superRefine: both present exactly when `failed` (code `run_result.ending`); `resumeHandle` on a failed run is refused by the existing rule.
- `ending-codes.ts` (new): `FLUXNODE_RUN_ENDING_CODES` = `offline_engine_failed`, `pipeline_failed`, `run_failed`, and type `FluxNodeRunEndingCode`; exported from `run/index.ts`.
- `http/run-state.ts`: comment only (state list derives from the statuses).

Core (`packages/fluxiq/src/framework/automation-service/service/fluxnode/`):
- `result-of.ts`: `failed?: { code, cause }` input replaces `failed?: true`; status `failed`, sets `endingCode`/`endingCause`.
- `run-fluxnode.ts`: engine-failed ending computes the `offline` block first; cause is the engine's own note (else the build's plain words).
- `pipeline/result.ts`, `pipeline/run-fluxnode-pipeline.ts`: pipeline failure ends `failed`/`pipeline_failed`, cause from the step message.
- `create-fluxnode-service.ts`: Core throw ends `failed`/`run_failed` (pipeline and flow).
- `run-store/restore.ts`: unresumable restored run ends `failed`/`run_failed`.
- Outside my owned list, needed for the exhaustive switch and the chat's closing line: `packages/fluxiq/src/runtime/conversations/fluxnodes/ending-words.ts` (new `failed` case: "This failed, so I could not finish it. <cause> What I found so far is kept.") and its test. Not on the must-not-touch list; please confirm no other lane owns it.

SDK (`packages/sdk`): `UnfinishedRun` status union gains `failed` (run-types.ts); comments in `finish-run.ts`, `finish-pipeline-run.ts`; README ending list.

ui-components (`packages/ui-components/src/chat/`):
- `ports/fluxnode.ts`: result view status/state gain `failed`, `endingCode?`, `endingCause?`.
- `ports/results.ts`, `ports/index.ts`: `ChatFailedRunAttempt` (status `failed`, not a contract status, like `finished_unchecked`), `ChatTaskOutcome.failure?: { code, cause }`.
- `fluxnode/outcome.ts`: maps `failed` to the failed attempt and `failure`.
- `answer/model/answer-model.ts`, `answer-types.ts`: kind `failed`, headline "I could not finish this", lead is the cause, "What I got" line when it holds something; Run again offered; no budget or carry-on buttons.
- `fluxnode/activities.ts`: closing activity row reads "Failed: <cause>".

Docs: `docs/fluxnodes/reference/errors.md`, `http-api.md` (five endings, `endingCode`, `endingCause`).

## Public API changes (for versions)

- `@fluxiq/contracts`: `FLUXNODE_RUN_STATUSES` and `FluxNodeRunStatus` gain `"failed"`; `FLUXNODE_RUN_STATES` and `FluxNodeRunState` follow. New exports `FLUXNODE_RUN_ENDING_CODES`, `FluxNodeRunEndingCode`. `FluxNodeRunResult` gains optional `endingCode`, `endingCause`. Additive, but an exhaustive `switch` on `status` in a client stops compiling until it handles `failed`.
- `@fluxiq/sdk`: `UnfinishedRun` / `RunOutcome` / `PipelineOutcome` status union gains `failed`.
- `@fluxiq/ui-components`: `FluxNodeRunResultView` and `FluxNodeRunView` widened; new type `ChatFailedRunAttempt`; `ChatTaskOutcome.attempt` union and new `failure`; `AnswerKind` gains `"failed"`.
- HTTP: run `state`/`status` can be `failed`; result has `endingCode`, `endingCause`.

## Commands run and observed results

- Test first: contracts `result.test.ts` edited (replaced "has no failed status") and ui-components `outcome.test.ts` / `activities.test.ts` run before the fix: 2 files, 2 failed (`Cannot read properties of undefined (reading 'status')`, label mismatch). Core tests were edited first too; they ran once after the code was written.
- `packages/contracts`: `npx vitest run src/fluxnode` -> 36 files, 223 tests passed. `npx tsc --noEmit -p .` -> no output.
- Core, `packages/fluxiq`: `npx vitest run` on `service/fluxnode/tests/phase-c`, `fluxnode/pipeline`, `fluxnode/run-store`, `runtime/conversations/fluxnodes`, `server/fluxnode-api/tests/sdk-failed-ending.test.ts` -> 10 files passed, 1 failed: `pipeline/tests/source-continuation.test.ts` timed out at 180000 ms under heavy concurrent load. Rerun alone: first rerun failed (`first.result.status` not `achieved`, in a 420 s run under load), second rerun passed (1 test, 84 s). I believe it is load flake, not this change (it asserts an `achieved` pipeline; my change only touches the error ending), but it flaked twice, so please treat it as unverified.
- Then `tests/fluxnode-runs.test.ts`, `idempotency.test.ts`, `run-context-shapes.test.ts`, `run-registry-store.test.ts`, `carry-on`, `events`, `offline` -> 8 files, 45 tests passed.
- New SDK end-to-end test `server/fluxnode-api/tests/sdk-failed-ending.test.ts` (real SDK over loopback to the real runner, recordings unreadable): `fluxiq.run` returns `status: "failed"`, `endingCode: "offline_engine_failed"`, the engine's cause, no `resumeHandle` -> passed.
- Core typecheck `packages/fluxiq` (`node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .`), run after all code edits -> no errors (before my ending-words and SDK edits it reported exactly those two spots, now fixed).
- `packages/sdk`: `npx tsc --noEmit -p .` no output; `npx vitest run` -> 24 files passed, 128 tests passed, 2 skipped.
- `packages/ui-components`: `npx tsc --noEmit -p .` no output; `npx vitest run` -> 137 files, 947 tests passed.
- Contracts library rebuilt (`pnpm --filter @fluxiq/contracts build`) so Core saw the new types.
- Core structure audit `node scripts/structure-audit.mjs` -> 7 violations, all in files I do not own (environments/offline/start-view.ts, environments/views, evidence-loop authored-draft test, build-lifetime test, client-gateway-websocket environment-client). No failure in my files; advisory directory-file warnings only (contracts `run/` now 17 files, was 16).

## Not verified

- Whole `service/fluxnode/**` Core suite, `packages/fluxiq` whole vitest (too long; I ran the changed directories' tests named above). `fluxnode/tests/` files other than the five listed were not run.
- Downstream: I did not rebuild the Core libraries (sdk, fluxiq, ui-components) nor run `pnpm check` in `apps/extension`, as no extension file changed; the extension passes contract results to ui-components structurally, and `packages/test-runner/.../fluxnode-run-calls.ts` already lists `failed`. A downstream build against the rebuilt libraries is not checked.
- No live browser or live Lab run.

## Open questions or contradictions

- Judgment call: `failed` is a fifth status rather than a code on `stopped`. It reverses the contract's earlier "a run never fails" design and the test that asserted it; the brief asked for it.
- Stale text left for the lead (files I do not own): `docs/fluxnodes/README.md` ("A run never fails. It ends one of four ways" table), `docs/fluxnodes/guides/chat-runs.md` ("None of the four endings is a failure" table, needs a `failed` row), `guides/runs-and-people.md:80` ("The four endings are unchanged"), `examples/pipeline.md:90`, `examples/scraping-with-check.md:68` switch (needs a `failed` case), and Core `docs/architecture` not searched.
- `restore.ts` change (a restarted Core read back a secret-bearing run as `failed`/`run_failed` instead of `stopped`) was my reading of "wherever a run ends in failure"; revert that one line if the lead wants it kept as a stop.
- I left `service/answer-first/result/**` untouched: no run ending is decided there.
