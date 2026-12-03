# r5-last: a failing model in a run's last decisions (t1131 finding 5)

Worker `r5-last`. Core tree `fxwork/t1131/!FluxIQ`, branch `task/t1131-no-fixed-limits`, uncommitted, on top of r2 to r4.

## Outcome

Done. The last decisions of the loop itself were already covered for (a), (b), (c), (d) and (e) by r2 to r4: a
throw is charged, so the purse ends it, and a free refusal waits by the schedule. Four paths around them still had
no wait, no charge or no ending, or started the wait over. All four are fixed at their cause. No count ends a run
and no bound was added.

Where the 398 came from (inference, its tree was not run): t1134's tree predates t1131's charging of failed calls,
and its lane replaces the sleep with one that returns at once, so a refused call there costs nothing and waits for
nothing. In this tree a refused reservation, case (d), is not the source: it ends the round as budget out with
nothing sent and no wait taken. What did reproduce here as hundreds of asks at $0 with no wait is cause 1 below.

## What changed and why

1. **A repair of a Flow whose result is already held asked again without end** (the offline engine's turns).
   - Every round of such a turn answered "achieved" whatever had ended it. A refusal only a person can clear, an
     empty account and a request that was never sent were swallowed, and the next turn asked at once.
   - Loop detection never saw a repeat: its key hashed every recorded step, and each round records its own opening
     look, so no two keys were equal.
   - Now `attempt/rounds.ts` reads the turn's real end, says it and ends the repairs (`state.repairEnded`,
     `attempt/run-attempt.ts`), and the key hashes only the steps the Flow would keep, as they would run.
2. **A new call, decision, check or round started the wait over or took none.** The run's failed asks are now the
   attempt's: `runtime/models/retry/asks.ts` (new) holds how many got no reply and the wait still owed, and the next
   call takes it before it sends anything. `pacing.ts`, `wait.ts`, `decision.ts`, `call.ts`, `harness/run.ts`,
   `evidence-loop/unusable-pacing.ts`, `evidence-loop.ts`, `attempt/{state,run-attempt,rounds,decide,flow-stage}.ts`.
   Only an answer starts the schedule over.
3. **A call the wrap-up answers unrun counted as a usable decision.** A model that costs nothing and goes on calling
   tools in its last decisions was asked as fast as it answered (no wait, no charge, no loop finding while each call
   differs). It is now paced like any reply nothing could be done with: the first at once, then the schedule.
   `loop-budget.ts` (`answersUnrun`) and `evidence-loop.ts`. A completion, an amendment, a rerun an amendment asks
   for and the model's own loop decision are not paced. Where a token or time budget ends the round on that call,
   nothing is waited for; the wait is owed to whatever asks next.
4. **A round that ended for want of money while spending none** restarted at once. `rounds.ts` counts it as a round
   that bought nothing, so it waits.

Also: `docs/fluxnodes/guides/retries-and-deadlines.md`; two `as never` casts left by r4 in
`answer-first/keep-going/tests/next.test.ts` replaced; r4's `evidence-loop/tests/no-count/tests/no-count-ends.test.ts`
gave no sign of a reply coming, so since r4 its timeouts rightly waited for the person: its provider now signs.
`evidence-loop.ts` line 3 imports `loop-limits/evidence-loop.ts` (see Open questions).

Changed by the supervisor afterwards: a paid model that calls tools in its wrap-up no longer waits (it had waited 1 s and
2 s), nor does one whose readable decision Core refuses: what it spends ends it. A free one, and a reply that is no
decision of any kind, is still paced. The free final-decision row below is now asked 16 times in 10 min (it was 14).

### The cases

Scripted model at $0.001 a call, on the real service with the simulated clock. Purse $0.006, or $0.02 for the judge
of a replay. "Wrap-up": failing from two decisions left; "final": from one. Asks of the provider; "before" only where it
differed. (d) is asks attempted by Core: none sent.

| Case | Where | 120 s | 10 min | What ends it | What the person is told |
| --- | --- | --- | --- | --- | --- |
| (a) same throw | wrap-up / final / judge | 2 / n.m. / 4 | 2 / 1 / 4 | budget out (each charged) | budget spent |
| (a) | replay's judge | 7 (before 10) | 10 | 120 s: Stop; 10 min: waits for the person, resumable | what failed, screened; how to carry on |
| (a) | repair of a held result | 4 | 4 | achieved, purse spent on repairs | the money for the task is spent; the result stands |
| (b) new throw each time | wrap-up / final / judge / repair | 2 / n.m. / 4 / 4 | 2 / 1 / 4 / 4 | budget out; repair: achieved | as (a) |
| (b) | replay's judge | 7 | 15 | Stop, or the purse | waiting N seconds; Stop works at any time |
| (c) 503, 429, unreachable | every place | 7 | 15 | Stop, or an answer (repair keeps its result) | waiting N seconds; Stop works at any time |
| (c) 400, 401, 404, no key | explore, judge | 1 | 1 | waiting for the person (setup), resumable | the cause in plain words |
| (c) | replay's judge | 2 | 2 | same (the check, then one decision) | same |
| (c) | repair | 1 (before: 400, the whole script, no wait, $0) | 1 (same) | achieved | "The Flow was not repaired", and why |
| empty balance | explore, judge / repair | 1 / 1 (before 400) | 1 / 1 (before 400) | budget out / achieved | no balance left |
| (d) reservation refused | wrap-up | 0 sent | 0 sent | budget out at once, no wait | budget spent |
| (d) request never built | explore / replay / judge | 8 / 8 / 4 | 16 / 16 / 4 | Stop / Stop / budget out | waiting N seconds |
| (d) | repair | 2 (before 400) | 2 (before 400) | achieved, by loop detection | the repair made no difference |
| (d) limits invalid | explore / judge / repair | 1 / 4 / 1 (repair before 400) | same | setup / budget out / achieved | the cause |
| (e) unreadable, paid | wrap-up / final / judge / repair | 2 / n.m. / 4 / 4 | 2 / 1 / 4 / 4 | budget out; repair achieved | budget spent |
| (e) | replay's judge | 8 | 16 | Stop, or the purse | the model keeps answering in a way that cannot be used |
| (e) unreadable, free | explore / judge / replay | 8 (explore before 9) / 8 / 8 | 16 (before 19) / 16 / 16 | Stop | same |
| (e) | repair | 8 (before 47) | 12 (before 239) | achieved, by loop detection | result stands |
| no decision in the reply | wrap-up / final / repair | 2 / 1 / 4 | 2 / 1 / 4 | budget out; repair achieved | budget spent |
| reply dropped | wrap-up / final / judge / replay / repair | 1 / n.m. / 2 / 7 / 2 | 1 / 1 / 2 / 7 / 2 | budget out; repair achieved | budget spent |
| timeout | wrap-up / final / judge / repair | 2 / n.m. / 4 / 4 | 2 / 1 / 4 / 4 | budget out; repair achieved | budget spent |
| timeout | replay's judge | 7 (before 10) | 10 | 10 min: waits for the person | the cause |
| free tool calls, unrun | final | n.m. | 14 (before: every one of the script, no wait) | Stop | the model keeps answering in a way that cannot be used |

n.m.: not measured separately at 120 s (these end in under ten simulated seconds). With a large purse (a) and
timeouts with no sign of a reply stop after five and wait for the person, as r4 built. Saved-Flow check then
decisions, unreachable: before asked at 0, 1, 3, 7, 15, 15, 16, 18, 22, 30 s; after 0, 1, 3, 7, 15, 31, 63 s.

### Tests

- `service/fluxnode/tests/failing-model/tests/last-decisions.test.ts` (new, 39): all "t1131 finding 5: in the last
  decisions, ...", counting asks at fixed simulated times.
- `runtime/models/retry/tests/asks.test.ts` (new, 7).
- `runtime/llm/evidence-loop/tests/wrap-up-not-offered.test.ts`: two added.

## Commands run and observed results

All through the heavy gate, from `packages/fluxiq`.

- `vitest-groups --groups=parallel,real-sql` over failing-model, answer-first, models/retry, llm/tests, llm/harness:
  real-sql 85 files, 594 passed. Parallel 231 of 235 files, 1,895 passed, 60 failed: 59 are the import cycle below
  (3 files: unusable-decision, inferred-tool-call, misplaced-input-key), one is `attempt-store/tests/store.test.ts`
  timing out at 15 s under load.
- Same over evidence-loop, models/retry, keep-going, step-log, loop-budget: only the cycle failed in the parallel
  group (2 files: trace, rerun-request).
- Rerun after the last edit: `store.test.ts`, wrap-up-not-offered, loop-budget, models/retry: 10 files, 99 passed;
  last-decisions 39 passed.
- The five cycle files, with the one-line import fix below applied by a scratch vitest plugin only (since removed):
  llm/evidence-loop, unusable-decision, decision-kind: 31 files, 422 passed.
- `tsc --noEmit -p .`: no errors.
- `structure-audit`: none of its failures is in a file of this brief except `harness/run.ts` line 13 (r4's
  `step-log/note-step.ts` import; left, since the step-log barrel reaches the loop's decision module) and
  `models/retry/limits.ts` `timeoutsInARow`, not yet in the register (r4's).

## Not verified

- No real provider, no live run, no browser.
- t1134's own tree was not run; the origin of its 398 is an inference.
- The table's probe ran before change 3; change 3 alters only runs with withheld calls, and the tests above ran after it.
- A judge that always says no for free to a model that completes for free, each time differently.
- Downstream packages were not built or tested.

## Open questions or contradictions found

1. **Import cycle, needs one line in a file not owned.** `runtime/llm/rerun-arguments/screened-paths.ts` line 2 must
   import `automationStudioSecretNamedKey` from `../../loop-limits/secret-named-key.ts` instead of the barrel. The
   barrel reaches `flow-bootstrap-evidence-loop.ts`, which imports `llm/index.ts` while `evidence-loop.ts` is half
   loaded, so any test entering through `runtime/llm/harness/index.ts` fails. It surfaced when
   `generation-failure/diagnostic-parse.ts` and `evidence-loop-steps.ts` stopped importing that barrel. With that
   line and `evidence-loop.ts` line 3 (done), no path is left. Breaking `flow-bootstrap-evidence-loop.ts`'s own
   imports of `llm/` would also do, and then line 3 may go back to the barrel.
2. A free model doing distinct new work in ordinary decisions is asked with no wait. That is progress, left to loop
   detection and Stop.
3. After a replay's judge is refused for setup, one decision is still asked (an existing test allows two asks).
4. `offline-engine/after-draft.ts` (not owned): its closing words "even after a different way was asked for" also
   show when the repair was skipped. It could take the reason from `repair`.
