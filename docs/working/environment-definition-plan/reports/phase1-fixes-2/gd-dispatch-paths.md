# GD: dispatch paths, one client-text screen, and four nits (t1113 phase 1 fix round 2)

Worker: worker-heavy (Opus). Brief: `briefs/phase1-fixes-2/gd-dispatch-paths.md`.
CORE = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`, FLUX = `CORE/packages/fluxiq/src`, E = `FLUX/framework/environments`.

## Outcome

Done. Every item has a test that failed on the code as it stood, and passes now:

- X7 (dispatcher lasting acts and the replay re-find).
- S6 (a) and (b): one screen for every place client text reaches the model.
- The four nits: run end, `null` from `lastingAct`, recomputing after a re-find, and secret typed text.

Every acceptance check passes. The one structure-audit violation and the one test failure seen along the way were in other workers' files, and both had cleared by the final runs (details below).

## What changed and why

### New module `E/client-text/` (barrel `index.ts`)

This is the single screening path. Nothing else in my paths edits client text.

- `held-client-values.ts`: `environmentClientHeldValues(environment, seen)`.
  - It walks everything the call saw: the views, checked or not, the answer payloads, and `result.view`.
  - It holds every `ref` and every value of an attribute marked secret. A `secret` that is neither a list nor a name hides every value of its node.
  - It also holds every value of an attribute the environment does not show.
  - It does not hold a value the model is shown elsewhere under the same normalised spelling: a shown attribute's value, or an action's name.
  - It returns GS's `EnvironmentHeldValues`.
- `screen-client-answer.ts`: `screenEnvironmentClientAnswer(answer, held, code)`.
  - Free text that holds a held value as a whole token is replaced whole, using GS's `screenEnvironmentText`. That covers `message`, every string in `data` (keys included), and a failure record's `expected` and `actual`. The result is the fixed sentence plus ` (code)`.
  - A machine code (`error`, `failure.code`) that holds one becomes the result's code itself, so the failure record still parses.
  - Text that holds nothing is kept as it is.

### Dispatcher (`E/dispatch/`)

- `dispatcher.ts`: before sending, it works out consequences with `environmentCallConsequences` on the targets it found. That is the live path's function.
  - An unknown act class is refused as `environment.invalid_lasting`.
  - A needed consequence that the step's recorded ones do not cover is refused as `environment.permission_not_recorded`.
  - New optional request fields:
    - `consequences`: what the step was recorded with or permitted for. When it is absent, the dispatcher uses what the environment says of the targets as the step saved them.
    - `approved`: `{ sessionId, targets }`. If the client differs, the call is refused as `environment.client_changed`. If a found target is not the approved identity, it is refused as `environment.node.changed`.
  - A non-node parameter that still holds a binding (`$state`, `$input`, `$row`, `$step`) is refused as `environment.parameter_unbound`. A value recorded as withheld is therefore never sent as it stands.
  - What the client says is screened against the dispatcher's view, the payload, `result.view` and the newest view, with code `<outputId>.<status>`.
  - Every refusal is unacted and not retryable, except the ones that existed before.
- `same-identity.ts`: `environmentSameIdentity`, moved out of `live-call.ts` so the live path and the dispatcher share it.

### Run-node paths (`E/evidence/run-node/`)

- `live-call.ts`:
  - The substring-replacing function and its marker are gone. Message, error, data and failure go through `screenEnvironmentClientAnswer`, with the result code.
  - After a permission wait and a re-find, consequences are worked out again from the targets found. Anything beyond what was permitted is refused as `environment.consequences_changed`, with the view as it stands now.
- `replay-call.ts`:
  - It passes `consequences` (what was asked) and `approved` (the session and the targets resolved before the wait) to the dispatch. The re-find is therefore checked against the approved target, as on the live path.
  - It screens the outcome again against the views it saw.

### Permission (`E/permission/lasting-acts.ts`)

`null` from `lastingAct` (or `lasting`) means nothing lasting. Only an invalid non-null class is refused. The temporary `act-consequences.ts` copy and its T2 comment are untouched.

### Recording (`E/recording/recorded-act.ts`)

An act on a secret target records every other parameter that holds a value as a state binding with no fallback. The binding is named after the target's one secret attribute when the name is unambiguous, otherwise after the parameter. Replay can then only take the value from the run's parameters. Combined with the dispatcher's unbound check, it is never taken from the recording.

### Run end (`FLUX/runtime/llm/run-end/within-run.ts`)

When the run throws and an end throws too, both are thrown as one `AggregateError`. It holds `[runError, ...endErrors]`, and its message names the run's own error. This follows Core's existing cleanup pattern. When only ends fail, behaviour is as before.

### Tests

- `dispatch/tests/dispatcher.test.ts`: 7 new tests.
- `evidence/run-node/tests/replay.test.ts`: new, 3 tests.
- `evidence/run-node/tests/targets.test.ts`:
  - S6 rewritten for whole-text replacement.
  - A new test for clean text, data and failure screening.
  - A new recompute-after-wait test.
  - The wait-change case updated (see Open questions).
- `permission/tests/fail-closed.test.ts`: a null test.
- `recording/tests/recording-mapper.test.ts`: a secret typed-text test.
- `run-end/tests/run-end.test.ts`: a both-errors test.

## Failing-then-passing tests

**First run** of the new tests on the code as it stood, with the files in my paths unedited:
- `pnpm.cmd exec vitest run src/framework/environments/dispatch src/framework/environments/permission src/framework/environments/recording src/framework/environments/evidence/run-node src/runtime/llm/run-end`
- Result: 13 failed, 27 passed. Each new test failed:

| Test | Assertion that failed |
| --- | --- |
| Dispatcher, consequences not covered | `expected { status: 'succeeded' } to match { status: 'rejected' }` |
| Dispatcher, re-found target classed beyond the saved one | the same |
| Dispatcher, unknown class and null | the same |
| Dispatcher, approved-target check | the same |
| Dispatcher, screening | `not to contain 'r-pay'` |
| Replay, approved re-find | `expected 'core.replay.replayed' to be 'core.replay.failed'` |
| Replay, screening | contained a ref |
| Live, S6 | partial `[withheld]` text instead of the sentence |
| Live, data screening | data was not screened |
| Live, recompute after wait | `expected 'kiosk.pay.done' to be 'environment.consequences_changed'` |
| Permission, null | threw `environment.invalid_lasting` |
| Recording, secret typed text | `not to contain '4821'` |
| Run end, both errors | `expected Error: release failed to be an instance of AggregateError` |

The replay "acts on the approved target's new ref" test passed before and after; it guards against a regression.

**The unbound-binding test** was written after the code. I proved it by disabling the check temporarily: it failed with `expected { status: 'succeeded' } to match { status: 'rejected' }`. I then restored the check.

**After the fix**, the same command printed 7 files and 41 tests passed. That run includes the unbound test.

## Commands run and observed results

1. **Acceptance 1.** `cd CORE/packages/fluxiq && pnpm.cmd exec vitest run src/framework/environments src/framework/tests src/runtime/llm/run-end src/runtime/llm/attempt-loop`
   - First full run: 2 failed, 141 passed (30 files).
     - `framework/tests/environment-model-text-guard.test.ts`, "stores no secret value in a recording...", failed with `Error: ENOENT: no such file or directory, open '...\.fluxiq\artifacts\automation-studio\projects\...\project.sqlite-shm'`. That is a file vanishing while the test walked the directory. This file is not mine, and it passed when rerun on its own.
     - My targets test for a change during the wait received `environment.node.gone` where it expected `changed`. See Open questions 1. I fixed the test.
   - Then the run-node folder plus the guard test: 4 files, 16 tests passed.
   - Final full run, after every fix: `Test Files 32 passed (32)`, `Tests 151 passed (151)`, exit 0.
2. **Acceptance 2.** `cd CORE && pnpm.cmd --filter fluxiq check`
   - First run: exit 0.
   - After the `as never` fix, one error in my test: `dispatcher.test.ts(106,13): error TS2375 ... exactOptionalPropertyTypes`. I fixed it.
   - Final run: exit 0, no `error TS` (`"ms":239951`).
3. **Acceptance 3.** `cd CORE && node scripts/structure-audit.mjs`
   - First run: 2 violations.
     - One was mine, fixed: `[as-never] .../dispatch/tests/dispatcher.test.ts ... line 105`.
     - One was outside my paths: `FAIL [facade-dispatch] packages/fluxiq/src/client-gateway/service/commands.ts:310: calls this.retirement.close(), a public method of packages/fluxiq/src/client-gateway/service.ts. Call it through the facade (a port) ...`.
   - Final run: `structure-audit: passed (591 warning(s), 1747 baselined).` No line names my files. `git diff --stat -- .structure-baseline.json` printed nothing.
4. **Acceptance 4.** I grepped my seven directories for web terms (page, site, url, dom, selector, click, browser, tab, scroll, element, xpath, web). It printed nothing (exit 1). `withholding` no longer appears anywhere in my paths.
5. **Acceptance 5.** I ran the probes with a config of my own in the probe folder, `vitest.gd.config.mjs`. It is a copy of the folder's config with `include` set to `rereview.test.ts`. Command: `.../node_modules/.bin/vitest run --config vitest.gd.config.mjs -t "R4|R6|R8"`. Each of those probes asserts the old behaviour, so a failed assertion now means safe. All three came out safe:
   - R4: the message is replaced whole by the sentence and the result code. No partial marker is left. The code holds no held value and is kept.
   - R6: no error.
   - R8: the caught error is an `AggregateError` naming the run's own failure first.

## Not verified

- **The saved-Flow path's recorded consequences.**
  - Core's native node and the IO path hand the dispatcher only parameters. The step's `metadata.declaredConsequences` does not reach it, and `nodes/runtime.ts` and `adapter/` are not mine.
  - On that path, "recorded" is what `environmentCallConsequences` says of the targets as saved. The live path recorded that set, so a target found by identity may need nothing beyond what the saved one needed.
  - A step whose model-declared extra matches a class `lastingAct` gives only the re-found node would be refused there. This fails closed.
- **Numbers inside `data`** are not screened. The decision names strings. A hidden numeric value returned as a JSON number passes.
- **The raw recording timeline entry** (Core's gateway, not my paths) still holds what was typed. Only the mapped step's parameters withhold it.
- **The client helper** scrubbing its captured secrets from `message`, `error` and `data` before sending is not in my paths.
- I ran no end-to-end run or Lab run.

## Open questions or contradictions found

1. **GA's identity change moved one outcome.** A change to an exact attribute during the permission wait (the kiosk's `handle`) now retires the id, so the live call answers `environment.node.gone` instead of `changed`. Both refuse without acting.
   - The test now covers three cases: `gone` for the exact-attribute case, `changed` for a moved, weighted, unshown attribute (`area`), and the receipt screen.
   - If GA's change is reverted, that case expects the wrong code.
2. **My reading of "every attribute value the model is not shown".** A hidden value spelled the same as something the model is shown (a shown value or an action name) is not held, because it reveals nothing new.
   - For example, `handle: "pay"` beside the shown text "Pay".
   - The lead may want it held anyway. That is one line in `held-client-values.ts`.
3. **A deviation from the wording.** Machine codes (`error`, `failure.code`) are replaced by the result's code alone, not by the sentence plus the code. A sentence would make the failure record fail `parseRuntimeFailureRecord` and be dropped, and the record's retry-safety fields would be lost with it.
4. **Run end message.** The `AggregateError` message names only the run's error. The end errors are in `.errors[1..]`.
5. **`E/index.ts`** does not re-export `client-text/`. It was not in my owned paths. Callers import the module's own barrel, and the audit accepts that.
