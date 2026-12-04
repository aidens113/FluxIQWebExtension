# r2-e offline moves (t1134): the offline engine on environments (G7)

## Outcome

Done in source, with three lines for the supervisor (below). An environment's recordings are now walked by what the
client showed at each call, taken from messages the recording already held. Targets are compared by Core's identity
engine, an act moves the walk to the view it led to, recorded no-ops and refusals no longer answer for other states, and
a target the recorded view does not hold is a gap. The web's half of the state engine is unchanged: every port member
added is optional, and a domain that reads no sights walks exactly as before.

## What was wrong (traced, seen failing)

With the pre-change domain put back (a scratch test that mocked `trace-state/domain.ts` with `git show HEAD:` and
`unplaced.ts` with a no-op), **16 of the 19 new kiosk tests failed**. The defects behind them:

1. Two calls were "the same" when the client's **ref** was the same. A ref names one node per view, so one node with two
   refs was a gap, and one ref on two nodes was one call.
2. A walk learned where it was only from a view inside an answer. A client that sends its view after the answer never
   moved the walk, so a read there was answered with another state's rows (seen: "goes to the view an act was recorded
   to lead to").
3. `recordedAnswerFits: () => true`: a refused tap on one view answered the same tap on another, with no gap. A tap that
   changed nothing stood as a landed act.
4. A step whose target is not in the recorded view is refused by the dispatcher before anything is sent, so the state
   engine never heard of it: no gap. On a run's **first** step that made the recording `not_covered` ("no operation
   reached the recorded client") where the web's equivalent is `failed`, so the model was never told to repair it (read
   from `evidence-result.ts` `unreachedClient`; the missing gap was seen).

## What changed and why

**Core state engine (`client-gateway/trace-state/`), neutral.**
- `sights.ts`, `shown.ts`: a domain may read what a message says the client shows (`sightOf`). Three messages can: what
  Core held at the trace's claim, a state update, an answer. Sights are kept per session. A withheld state update leaves
  it unknown, never what it was before.
- `recorded-calls.ts`: each call has `before` (what the client showed when it was sent) and `after` (by the next command
  to that session, or the end).
- `recording.ts`: with sights, a call stands at `before` and an act leads to `after`; they win over positions in answers.
- `call-keys.ts`, `walker.ts`: `sameCall` (optional) replaces key equality. Reads, moves and acts are given the sight the
  command was sent on; `recordedAnswerFits` is given both sides' sights.
- `engine.ts`: a command's sight is what had been fed to the run when it was sent.
- `unplaced.ts`: a domain may say a step found no target (command metadata, paths only, no values). It is the run's gap
  (`missing_transition`, with the parameter paths) only while nothing is sent after it and the walk is not already a
  pass, so a retry that finds it, or a route around it, is no gap. Each try counts as one command, which is what
  `step-gaps.ts` already assumes ("a retry included"), so the gap lands on its own step.

**Environments (`E/offline/trace-state/`, was `trace-state-domain.ts`).**
- `same-target.ts`: in one view, the ref decides. Between two views, each target must be the one the identity engine finds
  for the other there (both ways); none, or several, is not it.
- `answer-reading.ts`: an act is a no-op when its answer's view, the view before and the view after are exactly equal
  **and** nothing could have changed unseen. An act that may last, answered data, has an unknown target, or was made on an
  unsettled view or one with any secret value stays landed. (A PIN pad shows nothing, and the PIN is still needed.)
- `answer-fits.ts`: a refusal or a no-op stands only on the very same view. A landed act stands only where its target's
  unweighted attributes, actions, secrets and hidden mark are as they are now (a switch that was off is another act on one
  that is on).
- `domain.ts`: a data action that lasts is an act, not a read. `row-place.ts`: acts on rows of one list are siblings.
  `took-away.ts`: an act that removed its target and changed nothing else is marked "may be gone next time".
- `engine-acts.ts`, `unplaced.ts`: tell the engine about target refusals. The dispatcher's outcome stands unchanged.
- `start-view.ts`: reads the start through the same sight reader, per session. A view the live store would have refused
  (it fails the definition's check) is now skipped. Before, such a view was taken as the start, the seeded store then
  refused it, and the run had no client.

**Facts against hooks** (`K/environment-nodes/definition/trace/`, all optional). From facts: view before and after, view
moves made by acts, target identity, no-ops, refusals, rows, one-time layers. Only a hook can say:
- `place(view)`: which view differences are not another place. Default: the whole view.
- `viewMove(call)`: that a call only changed which view is in front. A changed view looks the same whether the call moved
  or acted, so a round trip proves nothing about what was done on the way (I rejected inferring it: add to basket, then
  back to an identical list). Never heard for a call that may last; `absolute` only with no targets.
- `comparedParams(call)` (waits, report-only asks), `waitMs(call)`, `changedNothing(reply)`, `computeRead(call, reads)`.

**Item 4.** `no-start-screen.ts` and its `notCoveredWhy` branch are removed. Checked: every environment command goes
through `environmentClientSession`, which refuses without a held view; `registerEnvironment` adds the holder that writes
it into `session.claimed`; a later view is recorded as a state update. The one remaining way to have none is a holder that
throws (`heldUnreadable`), and the kiosk's cannot. Such a recording, or an old one, now answers a step as
`environment.no_client`, which the engine reports `not_covered`.

## Lines for the supervisor

1. `K/environment-nodes/definition/definition.ts`, in `EnvironmentDefinition`: `/** What its recordings cannot say, for Core to walk a Flow over them. */ trace?: EnvironmentTrace;`
   `definition/environment.ts`, in `Environment`: `readonly trace?: Readonly<EnvironmentTrace>;` (import `EnvironmentTrace` from `./trace/index.ts` in both.)
   `definition/define-environment.ts`, in the returned object: `...(definition.trace === undefined ? {} : { trace: Object.freeze({ ...definition.trace }) }),` **Until this is in, `registerEnvironment` drops `trace`** and every hook is unheard; the tests give it to the domain directly. `E/offline/trace-state/environment.ts` (`EnvironmentWithTrace`) can then become `Environment`.
2. `definition/index.ts`: `export type * from "./trace/index.ts";` is **added by me** (you allowed it). Nothing else in that file is mine.
3. Now unused in production, yours to remove: `notCoveredWhy` in `C/runtime/automation-runtimes/offline-acts/contracts.ts:22`, `answer-first/offline-engine/{world.ts:53,128; engine.ts:89}` and `tests/not-covered-start.test.ts`.
4. `docs/architecture/environments.md` (r2-a's) does not describe any of this; a paragraph on recordings and `trace` is due.

## Commands run and observed results

- Baseline, before edits: `vitest-groups --groups=parallel,real-sql src/framework/environments/offline src/client-gateway/trace-state src/framework/automation-service/service/answer-first/offline-engine`: `all groups passed`; real-sql `8 passed (8)`, 18m23s.
- Failing first: parallel over `environments/offline` and `trace-state` with the old domain mocked: `zz-old.test.ts 19 tests | 16 failed` (removed afterwards); `recorded-views.test.ts 19 passed` in the same run.
- After: the same three directories plus `offline-trial/state`, `--groups=parallel,real-sql`: parallel `15 files, 144 passed`; real-sql `3 files, 8 passed (8)`; `all groups passed: parallel, real-sql`, 47m47s on a loaded machine.
  - In `engine-in-fluxnode-runs.test.ts`: "passes a second exploration's draft on both recordings, in two layouts, with no repair and no call in the engine" passes (`passed: 2, failed: 0`, `stagesOf` `EEEEEJ`, so 0 model calls in the engine), and the redesign test now asserts that the older recording's one failed step is the Continue step, with `missing_transition at parameters.target`.
- Contracts: `npx vitest run src/environment-nodes`: `11 files, 65 passed`.
- After my last test-only edits (audit fixes), and tsc and the audit: see "Final checks".

## Not verified

- Through `registerEnvironment` with `trace` set (line 1 above), and on a rebuilt Core `dist`. The downstream domain was
  not compiled against the new types; the additions are optional members and trailing optional parameters only.
- A run whose command overtakes a view the recording feeds later: proven on the walker with explicit sights, not through a
  timed Flow run. In every engine run I made the view had been fed by then.
- Target refusals with Core's own retries are covered only by the redesign FluxNode test.
- Cost on large views: comparing targets between **different** views prepares each view once and scores every node per
  compared pair. Equal views compare by ref. Not measured on page-sized views.
- `environmentTookAwayItsTarget`, `waitMs` and `changedNothing` have no test of their own.

## Open questions or contradictions found

1. Rows acted on in another order than recorded pass only with `place` **and** rows whose own unweighted state does not
   change by the act: the recorded answers show the rows as the recorded order left them, so a changed row is refused
   (`argument_mismatch`). That is a false gap by design, stricter than the web.
2. A tap that shows nothing anywhere but did something (a silent server-side change, not declared lasting) reads as a
   no-op, so a Flow may leave it out offline. It never answers on another view. `lastingAct` is how an environment says so.
3. A detour the exploration took and the draft dropped still fails the recording (`acts_covered`) unless `viewMove` says
   its calls moved only. The web has the same limit for presses.
