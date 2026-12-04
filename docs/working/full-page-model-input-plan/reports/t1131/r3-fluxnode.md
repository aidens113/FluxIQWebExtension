# t1131 r3-fluxnode: register entries re-classified from the code

Lane: FluxNode follow-ups (t1130), settings E1 (t1133), CLI. 100 entries were registered `owned`. Register fragment:
`register-r3-fluxnode.json` (87 entries given a real class, 12 removed because the code no longer has the bound,
1 left to r3-heavy, 2 new bounds registered in files I added).

## Outcome

Counts before: 100 `owned` (about 20 described as apparent class cuts). After:

| class | entries |
| --- | --- |
| wire | 35 |
| safety | 29 |
| numeric | 12 |
| rule | 7 |
| timing | 2 |
| ui | 2 |
| removed (bound gone from the code) | 12 |
| left to r3-heavy (`events/person-sink.ts` MOST_REASON) | 1 |

Plus two new entries for bounds in files I added (`outputs/result-lineage.ts` MOST_LINEAGE wire and slice:2 numeric,
`run-store/kept-runs.ts` KEPT safety). The scanner over every file in my list and every changed file under
`service/fluxnode`, `service/answer-first`, `contracts/src/fluxnode`, settings and `server/cli` reports only two
problems, neither mine: `person-sink.ts` MOST_REASON (r3-heavy) and a stale `FLOW_LLM_EXECUTION_MAX_CALLS` entry in
`flow-settings-requests/llm-execution-settings.ts` (another lane removed the bound).

## Real cuts found and fixed (each with a regression test named "t1131 finding 16: ...")

1. **Scope check stopped reading a call's value.** `answer-first/caller/scope-rule.ts` `hostsIn` looked for addresses
   only 6 levels deep and in the first 400 strings, so an address past either was never held to the scope's sites.
   Now an explicit-stack walk over every string at any depth. Tests: `caller/tests/scope-rule.test.ts` (5,000 levels;
   200,000 strings then the address; host named once).
2. **Export guard stopped at depth 64.** `fluxnode/secrets/secret-defaults.ts` removes a default from a binding to a
   secret on export, and gave up below depth 64, so a deeper binding left the default in. Rewritten iteratively, no
   depth limit, copy only where something was dropped (identity kept when nothing was). Test:
   `secrets/tests/secrets.test.ts` (500 levels, well past the old bound; unchanged value still `toBe`).
3. **A model was told only the newest 40 failed ways.** `loop-signal/told-fresh-round.ts` cut by a count. Now
   `modelViewLast` over the one allowance; past it the newest stay and `earlierLeftOut` says how many did not fit.
   Test: `loop-signal/tests/signal.test.ts` (200 entries whole, 5,000 entries newest kept and said).
4. **A model's earlier notes were cut to 600 characters at storage.** `task-memory/screened-note.ts` now screens and
   keeps each note whole (the 4,000 pre-cut and the 600 cut are gone), and `attempt/round-note.ts` spends one allowance
   across the notes, newest first, so an old long note says its words were left out. Tests:
   `attempt/tests/round-note.test.ts` (whole while they fit; newest whole past it), `task-memory/tests/store.test.ts`
   and `completion/tests/notes.test.ts` updated from the cut to whole.
5. **A pipeline result silently dropped lineage past 1,000 entries and datasets past 64.**
   `fluxnode/pipeline/result.ts` sliced both. New `outputs/result-lineage.ts` (`fluxNodeResultLineage`) joins entries
   per output value and source, then per source, instead of dropping; `shaped-outputs.ts` uses it too (its private
   `coarse` is gone). The contract's `datasets` list now allows one per pipeline step (`DATA_PIPELINE_MAX_STEPS`, 200)
   and `docs/fluxnodes/reference/limits.md` says so. Tests: `outputs/tests/result-lineage.test.ts`,
   `contracts/src/fluxnode/run/tests/result.test.ts`.
6. **A failed pipeline's cause was cut at 400 characters, a tenth of what the contract allows.**
   `pipeline/run-fluxnode-pipeline.ts` MOST_WORDS now 4,000 (the contract's `personText`, as `result-of.ts` already
   used). Test: `pipeline/tests/pipeline-runs.test.ts` (long callback error keeps its ending).
7. **A resumable run fell out of the run store after 5,000 newer runs in its project.**
   `run-store/project-store.ts` trimmed the index to the newest 5,000, so a waiting or budget-out run older than that
   was no longer read back. The index now also records which runs can still be gone on with (no result, or a result with
   a resume handle) and the trim never drops those (`run-store/kept-runs.ts`, `run-store/can-go-on.ts`). Tests:
   `run-store/tests/kept-runs.test.ts`.
8. `contracts/src/fluxnode/json/value.ts` `JSON_VALUE_MAX_DEPTH`: a deprecated, unused constant saying the validator no
   longer refuses by depth; removed (no other user).

## The ones the brief asked about

- `REFUSED_ROUNDS_BEFORE_SETUP` (`answer-first/attempt/rounds.ts`): class rule, from the code. The condition is a round
  that was refused before any model call, no saved Flow having acted, nothing spent (`spentCalls() === 0`), and either the
  pre-model table says the refusal is a setup step at once or this is the third round in a row that spent nothing. It
  returns `setup_needed`, which the build answers as a setup step: the person is told what to set up, nothing done is
  taken back, and the run waits for the person (resumable; the carry-on of t1130). Caveat said in the register reason:
  "in a row" counts rounds that spent nothing, not necessarily three identical refusals; the current round must be a
  pre-model refusal.

## Commands run and observed results

- `node r3-fluxnode-scan.mjs` (scratchpad; the rule's own `scanBounds` over 101 files, base register plus every
  `register-*.json` plus mine) -> 2 problems, both outside this lane (above).
- Contracts: `npx vitest run src/fluxnode/run src/fluxnode/json src/fluxnode/data` -> 13 files, 66 tests passed.
- Core, both groups, over `answer-first/{caller,loop-signal,task-memory,attempt-store}`, `attempt/tests/round-note`, `completion/tests/notes`, `fluxnode/{secrets,outputs,run-store,pipeline,by-flow,pin}`: parallel 28 files passed, 2 failed (both `run-store/tests/run-store.test.ts`, which expects the old wording "Core restarted" while r2-runs' uncommitted `run-store/interrupted-words.ts` now says "FluxIQ restarted ...": r2-runs' change, not mine); real-sql 7 files, 39 tests passed. After my last edits: `run-store` dir -> kept-runs 3 passed, project-store test passed, the same 1 wording failure remains; `pipeline`+ new tests real-sql 4 files, 14 tests passed (includes the long-cause test); parallel `secrets, outputs, caller/scope-rule, loop-signal, round-note` 10 files, 58 tests passed.
- The first Core run failed wholesale on `ReferenceError: automationStudioFlowBootstrapLargestSizeLimits is not defined` in another lane's in-flight `runtime/flow-authoring/bootstrap/evidence-loop-steps.ts`; it cleared when that lane finished, and I reran.
- `tsc --noEmit` contracts -> clean. fluxiq tsc (twice) -> first run showed one error of mine (`pipeline/result.ts` readonly datasets), fixed; second run -> one error left, `src/programs/tests/history-kept.test.ts(74,138)`, not my file.

## Not verified

- No browser, no live run. No fluxiq tsc run yet unless stated below.
- `apps/web` and docs outside `docs/fluxnodes/reference/limits.md` were not searched for the old datasets limit of 64.

## Needs (outside my files, or large)

- `answer-first/trail/held.ts`, `witnesses/before-readings.ts`, `witnesses/carried-evidence.ts` (MOST_HELD 32 each, kept
  `safety`): per-service memory keyed by attempt, evicted by count. A carried-on attempt resumed after 32 other attempts
  started in the same service finds its evidence gone and its judge told "not held". Root fix: key each by Flow or by the
  attempt-in-flight owner (`attempt-in-flight/`, r3-heavy/r2-runs area) so its end releases it.
- `fluxnode/pipeline/datasets.ts` (MOST_HELD 64, `safety`): in-memory pipeline sink datasets across all runs; a read of
  an evicted one throws `pipeline.unknown_dataset`. Root fix: an owner (the run, released with its record) or storage.
- `components/automation/parameter-bindings.ts` `MAXIMUM_PARAMETER_VALUE_DEPTH` (16): the engine itself does not resolve a
  binding deeper than this, and the two answer-first walkers mirror it (`rule`). Whether the engine should resolve any
  depth is outside this lane.
- Retention caps kept as `safety` where the dropped history is read by nothing else but a person could ask for it:
  attempt store (100 per Flow), attempt locator (5,000), task memory (notes 10, attempts 100, index 2,000, Flow bases 20),
  chat permission needs (20), pin proposals (20). A resumable attempt older than 100 on one Flow would be dropped;
  not changed because the attempt record does not say whether it can be carried on.
- `waitingEventIds` in a run state body is capped at 64 by the contract; a `waitingCount` would let a client see more.
- `events/person-sink.ts` MOST_REASON: r3-heavy's file.

## Ten classifications I am least sure of

1. `attempt-store/store.ts` KEPT_ATTEMPTS (safety): retention that can drop a resumable attempt.
2. `attempt-store/locator.ts` KEPT (safety): a person asking by an old attempt id gets nothing.
3. `task-memory/store.ts` KEPT_NOTES (safety): now only the oldest past 10 are dropped, but they are dropped.
4. `trail/held.ts` MOST_HELD (safety): can make a judge see "not held" after 32 other attempts.
5. `pipeline/datasets.ts` MOST_HELD (safety): a later read can fail.
6. `flow-run/input-bound-steps.ts` / `input-valued-steps.ts` MOST_DEPTH (rule): mirrors the engine's 16, which is itself a limit.
7. `fluxnode-run.ts` waiting slice 64 (wire): the list is the contract's, but the run can hold more.
8. `fluxnode/events/sanitise.ts` FLUXNODE_MOST_PERSON_TEXT (wire): a model message past 4,000 characters is cut at the wire.
9. `pin/pins.ts` KEPT_PROPOSALS (safety): an unreviewed proposal is dropped after 20 newer ones.
10. `answer-first/attempt/rounds.ts` REFUSED_ROUNDS_BEFORE_SETUP (rule): "3 in a row" counts idle rounds, not identical refusals.
