# s-secrets (t1130): a restarted run whose secret inputs were withheld waits, and carries on

Core paths are under `packages/fluxiq/src/framework/automation-service/service/fluxnode/` unless they say otherwise.
Worker s wrote the first half and left no report. I (s2) read its diff as a claim, found the defects below, and fixed them.

## Outcome

Partial, only because some runs were handed to the supervisor (see "Not verified"). The code is complete as far as I know.

## Cause

`run-store/restore.ts` ended a run with no ending and withheld secrets as `failed` / `run_failed`, because `target-of.ts`
had no way to take the secrets again. Worker s changed both. What was still wrong in its version:

1. **A second restart lost the mark.** A restored run held no secret texts, so writing it again stored
   `secretsWithheld: false`. After the next restart its resume would have gone on with `[withheld]` as the value.
2. **A run that Core closed on purpose** keeps a written ending, and that ending's `waitingFor` did not ask for the secrets.
   That is the common restart, and goal (a) was not met for it.
3. **An idempotent repeat** of a resume made before the restart (no `secretInputs` then) was refused after it, although its
   key already named the run it started.
4. **A pipeline's first record** was written before its secrets were known, so it held them. They were withheld only from the next write.
5. **Another input holding a secret's text** was kept as `...[withheld]...` and used as such on resume.
6. **Withholding rewrote Core's own ids** in `carried` (act scope, task key, targets, input names) where a secret was
   spelled like part of one, so a resume could have lost its act scope.
7. **`fluxiq.resume` threw on success.** The documented call failed with `SdkError("protocol")` for a FluxNode with no
   declared outputs: the carried act was recorded `may_have_landed`, so the achieved run had no outputs, which the contract
   allows. Worker s's test avoided this by using `startRun`.

## What changed and why

Worker s: `secretInputs` on a resume (contract, SDK, `target-of.ts`), the waiting ending in `restore.ts`, the identity
projection in `act-scope/request-identity.ts`, docs and tests. The `failed` ending for this case is gone. `run_failed`
itself stays, for Core failing. My changes:

- `fluxnode-run.ts`: `inputsWithheld` on the run (from its record), kept in every later record. `run-registry.ts` loses its
  separate set and `withheldSecrets`.
- `run-store/restore.ts`: a kept waiting ending also asks for the secrets, once. `run-store/interrupted-words.ts` (new) is
  shared with `result-of.ts`.
- `secrets/withheld-carried.ts` (new): withholds from inputs, options, overrides and `context.processing`; keeps Core's ids
  and declared input names.
- `secrets/inputs-withheld.ts`, `secrets/fits-kept.ts` (new), `secrets/resume-inputs.ts`: the resume must give every input
  the record withheld something in, and no other. Each must match what was kept except for the secret values, so a resume
  cannot change the task (for example another row of a pipeline).
- `act-scope/run-secrets.ts` (new), used at launch in `create-fluxnode-service.ts`: a run's secrets, a pipeline's included,
  are known before its first record is written.
- `create-fluxnode-service.ts`: a resume's idempotency key is looked up before its target is resolved.
- `packages/sdk`: `finish-run.ts` gives `outputs: null` where the node declares no outputs and the run had none, and still
  throws where outputs are declared. `startFlowRun` omits `secretInputs`. README and comments.
- `docs/fluxnodes/guides/runs-and-people.md`: the section is rewritten with its own heading, and the over-long line is wrapped.
- Tests: new `tests/restart/tests/secret-inputs-again.test.ts`, `tests/restart/tests/secret-pipeline.test.ts`,
  `packages/sdk/src/client/tests/finish-run.test.ts`; additions to `run-store.test.ts`, `resume-inputs.test.ts`,
  `run-registry-store.test.ts`, `secret-inputs.test.ts`, `secret-lane.ts`, `sdk-restart-secret-inputs.test.ts`.

## The six checks

1. **Nothing writes `secretInputs`.** Tests scan every file under Core's data directory (records, projects, the idempotency
   store, task memory), the step files, the run's events, result, evidence and listing, console output, SDK errors and the
   HTTP route's own refusal: none held the secret. The identity test shows the key projection holds names only. Audit and
   activity records have no scan of their own. I read the mount: it logs only an error's name and passes no body to the IAM
   selection. I did not trace the web server's audit writer beyond that.
2. **Resume of the resumed run, second restart, repeat.** A run the engine still holds takes no `secretInputs` and needs
   none. After a second restart both runs ask again, and the resume keeps the act scope. A repeat with the same key and
   another secret value is the same run; with different names it is `idempotency_conflict`.
3. **Pipelines.** The bindings lookup in `givenAgain` is gone. The input the secrets were read from (such as `rows`) must be
   given again, unchanged but for the secrets. A pipeline whose secrets came from a dataset withholds no input and needs
   nothing. The resumed pipeline did not press its act again. The pipeline case tested is a recorded landed act; the
   `may_have_landed` case is tested on a plain FluxNode.
4. **Other readers.** No other reader of `failed` / `run_failed` for this case, and the old words are gone (grep of Core
   `packages`, `apps`, `docs`). Downstream `run_failed` hits are the extraction feature's own code, unrelated.
   Downstream places that drop `secretInputs` on a carry on: `apps/extension/src/background/panel/fluxnode-run/relay-fluxnode-run.ts`
   (`startBody`), `apps/extension/src/shared/protocol.ts` (`PanelFluxNodeRunRequest.request`),
   `apps/extension/src/panel/chat/transport/ports/results/run-again.ts`. Nothing there breaks; I changed none.
5. **Words a person sees.** The panel's run line (`ending-line.ts`), the conversation line (`ending-words.ts`) and the
   chat's live line (`activities.ts`) show `waitingFor`, so they ask for the secrets. Missing, in files that are not ours:
   `packages/ui-components/src/chat/fluxnode/outcome.ts` maps every person wait to `person_only_check` and passes
   `waitingWords` only for setup, so the answer says to finish something on the page. `chat/ports/fluxnode.ts`
   (`FluxNodeStartRequest`), `chat/fluxnode/sdk-port.ts` and `results-port.ts` have no `secretInputs`, so Carry on is refused
   (with the right words) and there is nowhere to type them. The panel has no control for giving them either.
6. **The over-long line** is wrapped.

## Public API changes (for versions)

- `@fluxiq/contracts`: `fluxNodeRunRequestSchema.secretInputs`; issue code `run_request.secret_inputs_without_resume`.
- `@fluxiq/sdk`: `ResumeOptions.secretInputs` (`resume`, `resumePipeline`); an achieved run of a node with no declared
  outputs and no data has `outputs: null` instead of throwing; `startFlowRun` does not take `secretInputs`.
- `fluxiq` HTTP and service: `POST /runs` takes `secretInputs`; issue codes `resume.secret_inputs_needed`,
  `resume.secret_inputs_kept`, `resume.secret_input_missing`, `resume.secret_input_unknown`, `resume.secret_input_changed`.
  A run whose secrets were withheld reads `waiting_for_person`, never `failed`.

Not mine, needed: a `secretInputs` row in `docs/fluxnodes/reference/http-api.md` (POST /runs table), the six codes above
(the five `resume.*` and the `run_request` one) in `reference/errors.md`, and `secretInputs` in the resume row of
`reference/sdk-connect.md`.

## Commands run and observed results

All Core tests through `node ../../scripts/vitest-groups.mjs` in `packages/fluxiq`.

- **Red, my tests before my changes** (`tests/restart`, `secrets`, `run-store`, `run-registry-store`): parallel `10 failed |
  11 passed (21)`, some of them because the new functions did not exist yet; real-sql `4 failed | 3 passed (7)`. Examples:
  the repeat got `ok: false`; the pipeline's first record held the value with `"secretsWithheld":false`; the note case
  started when it should have been refused.
- **Green after** (same command): parallel `22 passed (22)`, real-sql `7 passed (7)`, all groups passed.
- **SDK `finish-run`:** red `1 failed | 2 passed` ("was achieved but carries no outputs"); whole SDK suite after
  (`npx vitest run --passWithNoTests`, its test script): `135 passed | 2 skipped`. The first two SDK-over-HTTP reruns also
  failed on my own test's mistakes (a synchronous throw from `startRun`, a missing client header); fixed.
- **Contracts:** `npx vitest run --passWithNoTests src/fluxnode`: `224 passed (224)`. `tsc --noEmit` in sdk and contracts: clean.
- **Core typecheck (8 GB):** two errors, neither in my files: `programs/automation-studio/api/handlers/tests/dataset-evidence-routes.test.ts`
  and `run-control.test.ts` (other workers).
- **Acceptance run** (server/fluxnode-api, secrets, run-store, act-scope, carry-on, run-context, run-control, pipeline,
  tests/restart, and 9 named files in tests/): parallel `1 failed | 104 passed (105)`, real-sql `3 failed | 82 passed (85)`.
  Failures: `execution-owner` (timeout), `act-scope.test.ts` (one timeout, one `waiting_for_person` for `achieved`),
  `source-continuation` (timeout). Other teams had the CPU near 100 % and memory nearly full, so I reran those three files
  alone, unchanged: `4 passed`, `7 passed`, all groups passed. That is consistent with load but does not prove it. The
  `waiting_for_person` one rereads the store right after the run's `ended` event, and the last record may not be written
  yet; I did not confirm that cause.
- **Structure audit:** `10 violation(s)`, 4 in my files (two `as never`, two barrel imports). I fixed those four
  and did not rerun it.

## Not verified

- **Structure audit after my fixes.**
- **The one-line-revert red on the restored-run test** that the brief asks for. I did not do it, and was then told to edit
  no source. The restored-run red I did see is the second restart and kept-ending tests above, not worker s's first change.
- Typecheck was run after the audit fixes but before the last edits to `sdk-restart-secret-inputs.test.ts`.
- The rest of `tests/` in this directory (only the files named above), and contracts outside `src/fluxnode`.
- No downstream tests (no downstream source changed), no library rebuild, no live or browser run.

## Open questions

- `restore.ts` trims the kept words by code point while the contract counts UTF-16 units, as `setupWords` in `result-of.ts`
  already does. Words near 4,000 units with many surrogate pairs could exceed the limit. Known, not fixed.
- An override text holding a secret stays withheld on resume, since overrides cannot be given again.
- `run-store/record.ts` keeps `secretsWithheld` but now means "an input had one withheld".

## Supervisor note

The remaining runs passed on the final tree, the one-line-revert red included; the trimming line and the three reference pages are done (`t1130-supervisor.md`).
