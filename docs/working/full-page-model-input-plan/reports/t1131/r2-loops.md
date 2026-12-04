# r2-loops: retry declarations, progress, steps and waits

Findings 1 (H-1), 2 (H-2), 3, 4, 7, 8; register points of 17 about them. Decisions 1, 2, 3, 6. Paths under Core
`packages/fluxiq/src/` unless said.

## Outcome

Done in the owned files, except that finding 2 is closed on the web only with need 1 below (a state digest from the host).

## What changed and why

### Finding 1 (H-1). Declared attempts

- One named bound, class safety: `components/automation/timing/max-declared-attempts.ts`
  (`AUTOMATION_STUDIO_MAX_DECLARED_NODE_ATTEMPTS`, 101: the first try and the `retries` setting's own 100).
- Refused in plain words by one check (`flows/executable/validation/retry.ts`, code `flow.too_many_attempts`): a node's
  `retry` parameter or metadata, a Flow's `metadata.retry`, a Retry node's `attempts`. It runs in `validateExecutableFlow`
  (save, import, code compile, adaptations), in a graph patch (`framework/persistence/automation/project/graph-store.ts`:
  add node, set parameters, set metadata), and on a generated plan (`runtime/flow-authoring/bootstrap/plan/validation.ts`,
  `bootstrap.too_many_attempts`). `validatePolicyGraph` refuses it too. A refused save now says the issue's message, not
  only its code (`service/flows/writer.ts`). The Retry node's parameter carries the constraint.
- Held at every read: `engine/automation/retry-policy.ts` (declarations, a run's own policy, a run's overrides frame) and
  a Call Flow's whole-child runs (`engine/automation/composite/boundary.ts`, a second path found while fixing).
- The waits are a rule: `backoffMs` as written (its last entry repeats) and `growth: "linear" | "exponential"`; no list has
  an entry per attempt, and a written list keeps no more than a step has retries. The 1+3 floor is unchanged.
- Tests: `t1131 H-1: ...` in `executor/tests/retry-policy.test.ts`, `engine/automation/tests/retry-policy.test.ts`,
  `flows/executable/validation/tests/retry.test.ts`, `composite/tests/boundary.test.ts`, `graph-store.test.ts`,
  `bootstrap/plan/tests/validation.test.ts`, `service-flows/.../canonical-persistence.test.ts`, `model.test.ts`.

### Findings 2 (H-2), 3 and 7. What progress is

- One module, `engine/automation/progress/`:
  - `loop-progress.ts`: one loop's digests of rows stored and states it was in. A step progresses on a new row or a new
    state; the state the loop began in is not new. A pass progresses when a step did. Each step is weighed once.
  - `frame-progress.ts`: a frame's progress on its run state (`runState.progress`), ended with the run. Loops are kept by
    node and by the For Each items around them, across every re-entry; the count of passes in a row without progress goes
    across re-entries too. A called child's steps count for the pass that called it.
  - `graph-loops.ts`: a loop's own steps, with an outer loop's left out.
- Readers: `repeat-progress/no-progress.ts` (three in a row fail the Repeat's arrival), `iteration-allowance.ts` (steps begin
  again only on progress; a pass mints none; a Repeat's `maxStepsPerIteration` only after a pass that progressed),
  `state-routing/progress-guard.ts` and `step-loop/lifecycle/route-guard.ts` (the mark: first acts, new items, new rows, new
  loop states, never raw passes), `runtime/llm/node-tools/replay/span.ts` (the same tracker).
- For Each items are compared by their own fields (what a read mints is left out), which of the equal ones it is, and the
  outer items; so a list read again after a route back is new only past the rows it reached, and a list that shrinks as its
  rows are done is new each time.
- Under an author's `most`, a pass no state was seen in is not counted and is given its steps, since that number ends the
  loop, for up to 1,000 such passes over every entry (`max-unseen-passes.ts`, class safety). Past that it is no progress, in the engine and in `span.ts`. This is the one place a pass that did not progress
  earns steps: an existing test runs 300 author-asked passes of Core's own steps, which nothing observes.
- Digests are made with no recursion and only where a loop weighs a step or a node runs again, so a deep or large row read
  outside any loop costs nothing.
- A retry is not a step without progress (its policy bounds it), so no pass of several much-retried steps is cut.
- Handler bodies no longer take the caller's remaining steps as an absolute bound when nobody stated one
  (`step-loop/lifecycle/dispatch.ts`); a stated `maxSteps` still counts them.
- Readings of decision 2 for the lead to confirm: (a) "the same loop in the same frame" is per item of the list loops
  around it, so "for each name: page until found" may visit the same pages again on the next name; (b) an existing test
  that a bare cycle with a *new* item each turn must stop was changed: a new item is progress by the decision, the same
  items read again are not.
- Tests: `progress/tests/*.test.ts`, `engine/automation/tests/repeat-progress/tests/{no-progress-run,frames}.test.ts`,
  `repeat-progress/tests/no-progress.test.ts`, `state-routing/tests/progress-guard.test.ts`, `finite-iteration.test.ts`,
  `runtime/llm/node-tools/tests/replay-draft-loop.test.ts`; on the answer-first path
  `framework/automation-service/tests/no-progress-repair.test.ts`. The honest loops of the brief each have one.

### Finding 4. Steps

`flow-run/step-bound.ts` is deleted and the saved Flow's run passes no `maxSteps`. The other callers:

| Where | What ends it |
| --- | --- |
| `runtime-session/graph-options.ts` `maxSteps` | Nothing in the product passes it (searched); a host that does states its own figure, which stands. |
| `data-graph/execution/run.ts` `maxSteps = nodes` | A result graph is validated and runs each node once; the bound is its size. Left. |
| Handler bodies' `remainingSteps` | Above: only when the run's caller stated a figure. |
| Call Subflow / Call Flow children | Inherit only a stated figure; otherwise their own steps without progress. |
| `runtime/parking` `carried.maxSteps` | The steps a parked run had left; progress begins them again. |
| `engine/index.ts` `runFlow` | No product caller. Its default is now steps in a row that only go round nodes already run. |

Tests: `t1131 finding 4: ...` in `flow-run.test.ts` (320 rows), `second-attempt-proof.test.ts` (12 steps of 25 attempts, which
asserted the old cut), `frames.test.ts` (handler body), `engine/tests/index.test.ts`.

### Finding 8. Retry waits

`defensive/retry-wait.ts`: the allowance scales with the node's own policy; past it the last wait repeats; a figure a person
states for one node (`perNodeMs`) is shared over the retries left, so it is kept and no attempt is made at once; past a stated
`perRunMs` the last wait repeats. Only a stated zero means no waits. Tests `t1131 finding 8: ...` in
`defensive/tests/retry-wait.test.ts` and `engine/automation/tests/retry-policy.test.ts`.

### Docs

`docs/architecture/automation-studio.md`, `automation-studio/flow-authoring.md` ("What progress is"),
`automation-studio/observed-runtime-repeat.md`, `docs/fluxnodes/guides/retries-and-deadlines.md`,
`docs/fluxnodes/reference/overrides.md`. Register: `register-r2-loops.json`.

## Needs in others' files

1. **State digest (finding 2 on the web needs it in the same merge).** Core reads `stateDigest` off a captured snapshot and falls
   back to the digest of its summary.
   - Core `runtime/automation-host/boundary.ts`, `AutomationStudioHostStateSnapshotRef`: add
     `/** The host's digest of the state, the same for two captures of one state; compared for equality alone (\`engine/automation/progress/\`). */ stateDigest?: string;`
   - Downstream `domain/src/runtime/host-runtime.ts`, `readPageState`: `const state = { stateSnapshotId, stateRef, capturedAt: Date.now(), summary, stateDigest: webLlmStateDigest(packet), ...(from ? { from } : {}) };`
     with `import { webLlmStateDigest } from "./llm-evidence/state-digest";`, and a test that two captures of one page in two
     documents state the same digest.
2. `service/answer-first/flow-run/steps-ran.ts` `SAID.stepBound` says "as many steps as it is allowed"; on this path it now means
   the run went round with nothing new. Better: "The run went round without getting anywhere new, so it stopped here."
3. `contracts/src/settings/registry/entries/retry-waits/per-run-ms.ts` `derivedDefault` still says "5 minutes, scaled up"; Core
   has set none since t1131.

## Commands run and observed results

All through the heavy-slot gate, in Core `packages/fluxiq`.

- Run 1, both vitest groups over the changed directories with `service/answer-first/flow-run`, `service/answer-first/tests`,
  executor, flows, node-tools, bootstrap/plan, graph-store, service-flows, runtime-repeat: parallel 7 files failed, 306 passed
  (315); real-sql 70 passed (70). One was another lane's file mid-edit (passed in run 2); the rest were fixed.
- Run 2, the same: parallel 312 passed (315), 1 failed, and two files whose workers died; both were new tests of this lane whose
  fixture never ended (fixed). The failed one, `data/processing/tests/browser-import.test.ts`, hit its 15 s timeout under load
  and passed in runs 1 and 3. real-sql 70 passed (70).
- Run 3, after the last edit: `src/engine`, `components/automation`, `flows/executable`, `node-tools`, executor,
  `no-progress-repair`, `service/answer-first/flow-run`, `second-attempt-proof`: parallel 273 files, 2202 tests passed; real-sql
  18 files, 115 tests passed. `EXIT 0`.
- fluxiq `tsc --noEmit`, after the last edit: one error, `programs/tests/history-kept.test.ts(74)`, another lane's file.
- Structure audit: no finding in this lane's files outside `bounds-register`. That rule was being widened by another lane at
  the time (735 findings, nearly all of it). It also reports, in files changed here, `pass` (`control-flow/repeat.ts`,
  `no-progress.ts`), `retry` (`retry-policy.ts`), `attempt` (`outside-graph/retries.ts`), `attemptNumber` (`failed-attempt.ts`):
  a count plus or minus one, not bounds. `directory-files` on `automation-service/tests` is not from a file added here.

## Not verified

No browser, Lab or live run. The whole of `service/answer-first/tests`, flows/authoring, bootstrap/plan, graph-store and
service-flows after run 2 (only engine files and this lane's tests changed since). The web's state digest, which is not wired.
`pnpm check`, the panel and the downstream repository's tests.

## Open questions or contradictions found

- The two readings of decision 2 above, and: a stated `perNodeMs` is
  shared over the retries left rather than followed by longer waits.
- What is left of H-2 by the decision's own rule is in the held file.
- Edited just beside the literal owned list, as "validation where the bound belongs": `service/flows/writer.ts`, `graph-store.ts`,
  `bootstrap/plan/validation.ts`, `flows/authoring/model/validation/policy-graph.ts`, `flows/executable/validation/`; and tests
  holding old expectations: `second-attempt-proof`, `already-done`, `step-count-activity`, `no-progress-repair`,
  `canonical-persistence`.
