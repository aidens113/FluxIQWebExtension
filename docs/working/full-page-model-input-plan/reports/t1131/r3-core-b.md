# r3-core-b: register round, lane core-b (Core runtime, engine, components, flows, ui, io)

## Outcome

Partial until the test log below is read: all 313 entries were opened and classified from the code (fragment
`register-r3-core-b.json`), and the cuts found were fixed with regression tests. The tests were queued on the heavy gate
at the time of writing; see "Commands run".

## Counts per class

Before (list): numeric 66, timing 16, safety 137, rule 3, wire 17, threshold 16, ui 58 = 313.
After (fragment, entries still found by the scanner): numeric 60, timing 15, safety 145, wire 17, rule 5, threshold 20,
ui 28, model-view 1 = 291; 22 keys removed because the code that held them is gone or no longer a bound (listed in the
fragment's `removed`). Classes that moved: ten `ui` entries that were model-facing text became `model-view` and then
disappeared with their cut; 8 `numeric` in schema minimums stayed numeric; the wrongly called `ui` (page tools, sort
readings, refusal quotes) are the cuts below.

## Cuts found (real cuts, fixed at the root, test named "t1131 finding 16/17: ...")

1. `runtime/agents/iteration` `maxIterations`, with `runtime/llm/evidence-loop.ts` and
   `conversations/assistant/loop/run-turn.ts`: the count is now optional and absent in the type (a union: a counted
   loop carries `exhausted`, an uncounted one does not); both callers pass none. Test: iteration runner runs 5,000 turns
   to its own completion.
2. `runtime/agents/ledger` `maxCallsPerRun` (policy) with `runtime/llm/run-budget.ts`: optional on the policy, checked only
   where a program binds one; Studio binds none. Test: a ledger with no policy count admits 40 calls on money and tokens.
3. `runtime/models/retry/call.ts` `maxAttempts`: no `Infinity` stand-in; passed through only when the caller gave one.
4. `generation-failure/diagnostic-parse.ts`: every loop count, draft-step count, row count and evidence-byte figure is a
   plain non-negative safe whole number (`wholeNumber`); the `Infinity` and `maxTotalNodes + Infinity` bound constants
   and `evidenceLoopBuildBounds` are gone. `evidence-loop-steps.ts` does the same (`UNCOUNTED`, `MAX_DRAFT_REVISIONS`,
   `MAX_REPRESENTED_DRAFT_STEPS`, the accounted-bytes constant). `loop-limits/evidence-bytes.ts` is deleted.
5. `evidence-loop-steps.ts` refusals and targets: the producer cut a decision's refusals at 16 and the reader refused a list
   over 16 or a draft change that targeted over 16 steps, but no per-decision cap on amendments exists any more, so a
   decision amending 17 steps made the whole stored diagnostic unreadable. Both bounds removed. Tests: 200 refusals and 120
   targeted ids publish and read back.
6. `generation-failure/build-ending.ts` `MAX_NOT_DONE = 16`: an ending naming 17 acts not done failed to parse and was
   replaced by a generic failure. Removed; test reads back 40.
7. `explored-evidence-label.ts` ordinal: the largest-ordinal constant (the safe integer) is gone; the label takes any safe
   whole number from one. Test updated.
8. `runtime/conversations/assistant/loop/page-tools.ts` `SHOWN = 15`: the register called it `ui` ("a sentence shown to a
   person"); it cut the tools listed to the assistant model. Now the leading best-fit tools that fit the model-view
   allowance. Tests (new file `tests/page-tools.test.ts`): 40 tools all listed; 60 large tools cut by tokens, whole
   tools only.
9. `result-verification/value-readings/sort-reading.ts` `READINGS_SHOWN = 4`: the judge's per-key readings were cut at four
   rows by count. They now draw on one `modelViewAllowance()` across the keys and say how many rows were left out. Tests
   updated and one added (6,000 rows: said + left out = 6,000).
10. Refusal quotes in `script-statements/{entry-points,guarded-steps,handler-blocks,repeat/pace}.ts` and
    `authoring/draft-routing.ts` were cut at 40 or 60 characters of the model's own words: now `scriptStatementQuoted`
    (`script-statements/quoted-words.ts`, through `modelViewAllowance`). `instructed-acts/check.ts` echoes the claimed step
    through `modelViewText`. Test: `script-statements/tests/quoted-words.test.ts`.
11. `authoring/json-plan.ts` router rules: tags past the eighth were silently dropped and every tag cut at 100; the plan's
    own check already refuses more than 16 or over 100 visibly, so the reading now passes every tag on. Test in
    `authoring/tests/plan-shapes.test.ts`.
12. `authoring/assemble.ts` `uniqueKeys` and `json-plan.ts` `uniqueSymbols` (found while reading the 64-character
    slices): `key = (candidate + "-" + index).slice(0, 64)` never changes inside its `while` when the numbered key is taken
    (names `a`, `a-2`, `a`, `a`) or when the candidate is 64 characters or more, so a model's repeated names hung the
    build. One `authoringUniqueKeys` in `keys.ts` numbers from 2 until free, cut from the candidate's end. Test:
    `authoring/tests/unique-keys.test.ts`.
13. `environment-nodes/identity/match/indexed.ts`: `most` default `Infinity` made optional.

## Needs (not fixed here: large or across other lanes' files)

- **Whole-call clock on a model call.** `models/failures/contracts.ts` `AUTOMATION_STUDIO_LLM_DEFAULT_TIMEOUT_MS` (20 s) and
  `..._MAX_TIMEOUT_MS` (45 s) are one timer from the send to the end of the stream
  (`models/providers/anthropic/messages.ts` `setTimeout(..., input.timeoutMs)`, cleared only in `finally`). A reply that
  streams for longer than the figure is aborted and retried at the same length, so it can never finish and the purse is
  what ends the run. The root fix is a stall timer re-armed on each chunk including `ping` (`stream.ts` read loop gets an
  `alive` callback), the same for `models/providers/deepseek`, and `llm/harness/run.ts` / `result-verification/flow-less/judge.ts`
  deriving the judge's deadline from it. Registered `timing`, unsure.
- **Robot-check wait.** `parking/person-needed-ask.ts` `AUTOMATION_STUDIO_PERSON_NEEDED_ASK_TIMEOUT_MS` (5 minutes): nobody
  answering takes the `failed` route and ends the exploration (`runtime/automation-parking/person-needed-tool-calls.ts`,
  `engine/automation/person-needed.ts`). Decision 7 says a long wait parks, resumable, and never ends the run; that
  needs the parking host in `runtime/automation-host`, which r3-heavy owns. The permission ask
  (`parking/permission-ask.ts`, 2 minutes) goes on with the refusal it had and fails nothing.
- **Verification deadline.** `result-verification/deadline.ts` (120 s, or calls times the call timeout) records the judge as
  not settled when it passes; it is a clock on a check, not on the task. Registered `timing`, unsure.
- **Not in my list, seen on the way:** `components/automation/control-flow/loop.ts` declares `maxIterations` default 25
  ("Safety limit") and `control-flow/shared.ts` reads it with the same 25; `for-each.ts` tests assert a "ceiling of
  10,000, whatever its limit says". If those are still scanned `cuts` they are another lane's.
- **More character cuts in model-facing refusals that the scanner does not see** (a `.slice(0, 60)` inside a template
  string): `script-statements/called-parts.ts` (lines 77, 87, 120, 163), `entry-points.ts:84`, `guarded-steps.ts:197`,
  `handler-blocks.ts` (81, 94, 95, 119, 128), `authoring/assemble.ts:387`. They would take `scriptStatementQuoted` the
  same way; the scanner's hole is "a slice whose result is only shown (a template) is skipped".

## Commands run and observed results

- Scanner (adapted from r3-fluxnode-scan, `scratchpad/r3cb-scan.mjs`) over the 196 files of the list plus the new or changed
  ones: with the fragment applied, no unregistered key, no `cuts`, and `Stale` only for the 22 keys in `removed`.
- Tests: see the section below, filled when the gate released.

## Not verified

- No live run; no browser. The idle-timer fix above is not attempted.
- `Number.isSafeInteger` for stored counts is the only remaining numeric check on them; a record written by an older
  build with a float is refused as before.

## The ten classifications I am least sure of

1. `engine/index.ts` `RUN_FLOW_STEPS_WITHOUT_A_NEW_NODE` (`rule`): a count of steps that fails the simple runner; it is a
   no-progress rule by nodes only, not by state, so a long For Each on already-run nodes would fail at 1,000 steps in a row.
2. `models/failures/contracts.ts` timeouts (`timing`): really a cut (see Needs).
3. `parking/person-needed-ask.ts` (`timing`): ends a run by a clock (see Needs).
4. `result-verification/deadline.ts` (`timing`).
5. `parking/permission-ask.ts` (`timing`).
6. `recording/policy-model.ts` `slice(0,5)` of invariants (`rule`): a selection of the most telling conditions for a
   proposal a person reviews; I did not find a reader that needs more, but it drops candidates.
7. `components/automation/policy/action.ts` `timeoutMs` default 5,000 (`timing`): fails an attempt that its retries repeat.
8. `engine/automation/composite/boundary.ts` `deadlineAt` (`numeric`): a clock that fails a child Flow when the author
   declared a timeout; I counted it as the author's setting.
9. `conversations/turn.ts` text max 16,000 (`safety`): a person's message over it is refused, not cut, but a long pasted
   instruction would meet it.
10. `flow-authoring/domain-build-state/storage/files.ts` `retryDelay` (`timing`): ten retries of a delete, then the error.
