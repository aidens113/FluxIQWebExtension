# FA: targets, continuity and run views (t1113 phase 1 fix round)

Worker: worker-heavy (Opus). Brief: `briefs/phase1-fixes/fa-targets.md`.
CORE = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`, FLUX = `CORE/packages/fluxiq/src`, E = `FLUX/framework/environments`.

## Outcome

**Partial.** B1, S2, S3, N4 and the Core side of S6 are fixed at their root. Each has a test that failed on the old code and passes now.

N5 is only half done:
- `EnvironmentRunViews.release(scope)` ends a run and frees everything kept for it. It is tested.
- Nothing calls it yet. Core's evidence binding has no end-of-run hook, and the binding is assembled in `E/evidence/evidence-runtime.ts`, which FC owns. See Open questions.

Acceptance:
1. The tests in my files pass. 18 other tests fail, all for one cause outside my paths: a shared fixture sends a secret value that the new contract check now refuses.
2. The typecheck passes (exit 0, no errors). The first run found one error in my test, which I fixed.
3. The structure audit has no finding in my paths, and the baseline did not grow. Its 3 violations are in other workers' files.
4. The web-term grep over my files is clean.

## What changed and why

### B1: continuity, and a node that no longer reads as shown

`identity/ids/continuity.ts`
- **Leftovers within one key.** Nodes left over after within-key scoring used to pair in occurrence order with no score check. Now each one takes the first node left that the scorer does not reject, scored both ways over the attributes beyond the key. A side with no such attribute has nothing to score and does not reject. A node the scorer rejects gets a new id, and `ids.ts` then retires its predecessor's id. True twins, and nodes that nothing beyond the key tells apart, still pair in occurrence order.
- **Across keys.** The final pass now never pairs two nodes that share a key. Their own key's pass already judged them. Without this rule, a heavily weighted key attribute could re-pair a rejected node in the full-rules pass. A test covers that case.
- **Speed.** It stays indexed:
  - A node with evidence finds candidates through `EnvironmentNodeCandidateIndex.reachable(saved, sameNodeAt)`.
  - A node with no evidence ties only another node with none, found through a cursor.
  - Twin classes take their first untaken member through a cursor.
  - When `sameNodeAt <= 0`, a score of nothing already clears the bar, so the nodes left are read in order.

`identity/ids/tests/brute-force-continuity.ts`
- The reference applies the same rule by reading every node left, in order, and it excludes same-key pairs in its pass across keys.
- The property test still asserts fast = reference. I added two rule sets: "ids from the role alone" and the same with a threshold below 0.
- I added a randomized fast-against-reference test over label-optional nodes that share a few keys. More than 100 pairs in it are within-key ties.

`view/session.ts`
- New `readsDifferently(id, node)`: whether any attribute shown to the model, written as the model read it, changed, appeared or went. Refs, unshown attributes and secret values are not compared.

`evidence/run-views.ts`
- `resolve` refuses with `environment.node.changed` when the node an id now names reads differently from what was shown under it. It never retargets.

`run-node/live-call.ts` and `run-node/written-step.ts`
- These answer that refusal with the view as it now stands (`view`, `settled`), presented so that its ids resolve on the next call.
- `plan-parameters.ts` only returns the code, since it shows the model nothing.

### S2: `core.show_more` after a resolve against a newer view

- `EnvironmentViewSession` keeps the id map each rendering was made with. `showMore(params)` no longer takes an id map; it lays the range out with the map of the rendering it belongs to, so it never throws.
- `EnvironmentRunViews.showMore` adds one line when ids have since been assigned to a newer view: "The environment has changed since this view was shown; these entries are as it was then."
- Any id from that range that now reads differently is refused as `environment.node.changed`.

### S3: a permission wait

In `live-call.ts`, after a permitted lasting call:
- The client session is read again. A different session is refused as `environment.client_changed`.
- If the view changed, every target is resolved again against the newest view. That catches a target that is gone, unknown, no longer shown as it was, or no longer offering the action.
- Each target's identity is then compared: every `idFrom` attribute and every weighted attribute must hold the same value, or the call is refused as `environment.node.changed` with the fresh view.
- An unchanged target is sent its current ref.

### N4: the model names targets only by id

- `written-step.ts` refuses anything but an id, including an identity record, as `environment.target_unsaved`.
- `live-call.ts` refuses a non-string node parameter in the same way. The action's schema already refused one.
- `plan-parameters.ts` accepts a record only where the host wrote the parameter. It refuses one where the model did, that is with `writtenByModel`, or where the parameter is named in `modelWrittenParameters` (Core's documented flags on `resolvePlanNodeParameters`).
- Replay (`replay-call.ts`) is untouched.

### S6, Core side

`live-call.ts` reads the client's `message` and `error` through everything the call saw of the client:
- the view before the call;
- the view after the permission wait;
- the view after the call;
- the raw answer payload, including a view the store refused;
- the environment's `result.view`.

What is withheld (`[withheld]`):
- every ref and every secret value, always;
- every other attribute value the model is not shown, unless the model is shown the same spelling elsewhere, as a shown value or an action name.

How it matches:
- Strings match exactly anywhere in the text.
- Numbers match only as whole numbers.
- No key name is relied on.

### Also

`written-step.ts` and `plan-parameters.ts` now catch `EnvironmentInvalidLastingActError` (FD's new error) and refuse with its code, as FD did in `live-call.ts`.

## Test before and after (each first run on the old code)

| Finding | Test | Before | After |
| --- | --- | --- | --- |
| B1 (ids) | `ids/tests/continuity.test.ts` "gives a node the scorer rejects a new id..." (fast and reference, two rule sets) | 4 failed: `expected 'nu4ew' not to be 'nu4ew'` | pass |
| B1 (ids) | "never ties a node with nothing beyond its key to one with something"; randomized fast = reference over labelled and unlabelled buttons | new with the fix; mutation-checked (below) | pass |
| B1 (resolve) | `evidence/tests/run-views.test.ts` "refuses an id whose node no longer reads as the node shown" | `expected { ok: true, … } to match { ok: false, … }` | pass |
| B1 (run_node) | `run-node/tests/targets.test.ts` "refuses an id whose node no longer reads as shown, with the view..." | `expected 'undefined' to contain 'value="99.00"'` | pass |
| S2 | run-views "shows more of a collapsed run after an id was resolved against a newer view" | `Error: An environment node with something to show has no id.` | pass |
| S3 | targets "acts after a permission wait on the target's ref as it stands then" | commands held the old ref | pass |
| S3 | targets "refuses rather than acts when the target went, or changed, during the permission wait" | `expected 'kiosk.pay.done' to be 'environment.node.gone'` | pass |
| S6 | targets "withholds every ref and every value the model was not shown..." | `expected 'failed.r-send Could not finish on r-s…' not to contain 'r-send'` | pass |
| N4 | targets "refuses an identity record in a written step" | `expected 'core.run_node.written' to be 'environment.target_unsaved'` | pass |
| N4 | `evidence/tests/plan-parameters.test.ts` | `expected { status: 'unchanged' } to match { status: 'refused', … }` | pass |
| N5 | run-views "releases a run's maps when the run ends" | `TypeError: views.release is not a function` | pass |

New session tests cover `readsDifferently` and a range laid out with the rendering's own ids. The old session tests now call `showMore(params)`.

**Mutation runs** (each applied alone, then restored and checked with `cmp`):

| Fault | Result |
| --- | --- |
| Tie search bar raised by 0.3 | caught |
| No exclusion across keys, fast path only | caught |
| Later tie wins | caught (6 tests) |
| A node with no evidence ties any node | caught, only after I added the two evidence-mix tests (the kiosk generator always sets path and area) |
| Tie check skipped for a found candidate | caught |

**Timing** (temporary probe, deleted). One `assign` of 3,000 nodes sharing one key:

| Workload | Old code | New code |
| --- | --- | --- |
| All labels change | 1,384 ms | 490 ms |
| Identical twins | not measured | 193 ms |
| Labels kept | 6,142 ms | 6,417 ms |

The "labels kept" time is the within-key scoring that already existed, with thousands of close rivals, not the new tie pass. It is the case W2c already listed.

## Commands run and observed results

All were run in `CORE/packages/fluxiq` unless noted.

**Before the fixes.** Each file was run on the old code:
- `pnpm.cmd exec vitest run src/runtime/environment-nodes/identity/ids/tests/continuity.test.ts`: 4 failed, 10 passed.
- `.../evidence/tests/run-views.test.ts`: 3 failed, 1 passed.
- `.../run-node/tests/targets.test.ts .../tests/plan-parameters.test.ts`: 6 failed, 1 passed. The live-call record test passed; it guards against a regression.

**After the fixes.**
- `pnpm.cmd exec vitest run src/runtime/environment-nodes/identity`: 13 files, 75 tests passed (before I added the evidence-mix tests).
- The four new or changed test files: 4 files, 24 tests passed.

**Acceptance 1.** `pnpm.cmd exec vitest run src/runtime/environment-nodes src/framework/environments src/framework/tests/environment-fluxnode-parity.test.ts`:
- Result: `Test Files 3 failed | 28 passed (31)`, `Tests 18 failed | 149 passed (167)`.
- Every file of mine passed: continuity (19), ids (12), session (13), run-views (4), targets (6), plan-parameters (1), parity (4).
- The 18 failures are in `evidence/tests/evidence-runtime.test.ts` (11), `dispatch/tests/dispatcher.test.ts` (4) and `run-node/tests/fail-closed.test.ts` (3). None of these are my files.
- One cause, confirmed with a probe. The shared fixture `E/tests/made-up-environment.ts` `paymentScreen()` still sends the PIN's value with `secret: ["pin"]`. Another worker's new contract check refuses the view as `environment.secret_value_sent: "pin" is marked secret, so its value must be left out of the view; only its name is sent.`, so the store accepts no view, the opening view answers `environment.no_client`, and every test then misses its id. The dispatcher tests use none of my files.
- My own tests send that screen with the secret value left out (a local `payment()` helper), so they do not depend on the fixture.

**Acceptance 2.** `cd CORE && pnpm.cmd --filter fluxiq check`:
- **First run:** exit 2 with three errors. One was mine, now fixed: `src/runtime/environment-nodes/view/tests/session.test.ts(114,128): error TS2322: Type '{ x: number; }' is not assignable to type 'EnvironmentNodeAttributeValue'.` The other two are outside my paths, quoted verbatim:
  - `src/framework/environments/domain/tests/domain-io.test.ts(42,22): error TS18048: 'io.inputs' is possibly 'undefined'.`
  - `src/framework/environments/permission/tests/fail-closed.test.ts(10,81): error TS2375: Type '{ lastingAct: ((call: EnvironmentActionCall) => FluxNodeActClass | undefined) | undefined; ... }' is not assignable to type 'Environment' with 'exactOptionalPropertyTypes: true'. ...`
- **Second run:** exit 0, with no `error TS` anywhere. The build-cache line read `"reason":"waited 69.7s for pid 5140's run of this step, then no stamp; stored in the shared store"`. `session.test.ts` was then run again: 13 passed.

**Acceptance 3.** `cd CORE && node scripts/structure-audit.mjs`:
- Result: `structure-audit: 3 violation(s) across 1 rule(s)`, all `[as-never]`, all outside my paths:
  - `evidence/run-node/tests/fail-closed.test.ts` lines 33 and 52;
  - `permission/tests/fail-closed.test.ts` lines 11, 15 and 16;
  - `register/tests/register-environment.test.ts` lines 54 and 55.
- No finding or warning names any of my files.
- `git diff --stat -- .structure-baseline.json` printed nothing.

**Acceptance 4.** `grep -niwE "pages?|sites?|urls?|dom|selectors?|click(s|ed|ing)?|browsers?|tabs?|scroll(s|ed|ing)?|elements?|xpath"` over my 12 files printed nothing (exit 1).

## Not verified

- **N5 end to end.** `release` is never called in production yet.
- **`data` and `failure` are not redacted.** S6 redaction covers the client's `message` and `error`. It does not touch the action's `data`, which is the result the model asked for, or `failure`, which Core reads as control-only. If either can carry refs or values the model was not shown, it needs its own rule.
- **The replay path (`replay-call.ts`)** was not checked for client text copied to the model.
- **The pre-existing "labels kept" cost.** I did not change the within-key scoring for thousands of near-identical labels (about 6 s at 3,000).
- **The model-driven loop.** I did not check how a model reacts to `environment.node.changed` in Core's real evidence loop, whether repeated changes (an unsettled view) could cause repeated refusals, or how Core's loop detection reads them.

## Open questions or contradictions found

1. **N5 needs a run-end hook.** `AutomationStudioLlmEvidenceRuntimeBinding` has no callback for a run's end, and the only place a call could go is `evidence-runtime.ts` (FC) or Core's `runtime/llm` binding.
   - Proposal: add an optional `endRun({ projectId, flowId })` to the binding, called when a build, repair or attempt loop ends, and have the environment binding call `views.release(scope)`.
   - Until then, the maps live as long as the binding.
2. **The one-to-one key shortcut is unchanged.** A key held by exactly one node in each view still keeps its id with no score check (the documented rule; scoring it would break an environment whose `idFrom` is a stable handle while other weighted attributes change). The resolve check covers that case whenever a shown attribute differs. If the difference is only in attributes the model is not shown, the id still names the new node, and the model could not have told the two apart either. Decide whether that is acceptable.
3. **The kiosk fixture needs updating.** Whoever owns `E/tests/made-up-environment.ts` should make `paymentScreen()` send the PIN's name without its value. Until then the 18 tests above fail.
4. **I edited a file another worker also edited.** `live-call.ts` already held FD's `EnvironmentInvalidLastingActError` refusal when I started. I kept it as written, and added the same refusal to `written-step.ts` and `plan-parameters.ts`.
5. **Strictness of `environment.node.changed`.**
   - A shown value that changes (a counter, say) is refused once. The model then has the fresh view and can call again.
   - After a permission wait, any change to an `idFrom` or weighted attribute refuses the call, a moved box included. That is deliberately strict for lasting acts.
