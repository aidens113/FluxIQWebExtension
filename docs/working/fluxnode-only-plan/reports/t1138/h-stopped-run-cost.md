# t1138-h: a stopped run's cost, attempt and words

## Outcome

Done. A FluxNode run stopped at any of eleven points, and one whose carry-on is
stopped before it opens, keeps its attempt, its steps, its recording rules and its
real cost; its words are a stop's; a person's Stop carries a resume handle and a
program's does not. Nothing says "before anything was done or spent" when something
was. Goal 2's tests exist and each was seen red.

Policy chosen: a Stop heard before the attempt's Finish ends it `stopped_by_person`,
with a result the judge had already confirmed kept and said as confirmed. Its
recording stays `part`; carrying it on finishes the check and makes it whole. A Stop
during Finish or saving keeps the ending already decided.

## Cause (traced)

1. After the draft, `offline-engine/engine.ts` calls `signal.throwIfAborted()`. Nothing
   in the attempt turned that throw into an ending, so Finish never ran and no answer
   was held.
2. `service.ts`'s build catch still held `failureStage = "pre_provider_validation"`, so
   the AbortError was wrapped as a pre-model failure.
3. `setup-needed.ts` looked for `AbortError` by name, but the error was already
   wrapped, so it matched the pre-model table and told the person nothing had been
   done or spent.
4. The FluxNode's finish catch then told "Core could not run this FluxNode" and built
   the result with no attempt and cost 0.

## What changed and why

All under Core `packages/fluxiq/src/framework/automation-service/service/` unless named.

- `answer-first/attempt/run-attempt.ts`: a Stop during the stages after the draft is an
  ending (`stoppedByStop`, `stagedUntilStopped`), and Finish is told it. A throw from an
  opened attempt that nothing classified is now a `provider_request` failure with the
  calls the purse recorded, so it can never be read as a setup step.
- `answer-first/stop/` (new; `attempt/stop-answer.ts` moved here as `answer.ts`, and
  `stopped.ts` is the one test for "was this stopped"). The offline engine's own failure
  met before the Stop is still told as that failure.
- `answer-first/attempt/ending.ts`: a stop's words where the result was already confirmed.
- `answer-first/offline-engine/after-draft.ts`: a check or repair the Stop cut short is
  left unfinished with a plain note, and no second check starts. Any other throw still
  goes on (a closing service, an engine failure).
- `answer-first/setup/setup-needed.ts` and one line of `../service.ts`: a build being
  stopped is never a setup step, however its error was classified.
- `answer-first/carry-on/{hold,carry-on,carried-opening}.ts`: `handBack()` on the hold
  gives an unopened attempt back before the run says it ended. Without it, a resume sent
  right after was refused "That attempt is still going."
- `fluxnode/result-of.ts`, `fluxnode/run-fluxnode.ts`: result of a stopped attempt (the
  confirmed verdict and outputs, resume handle for a person's Stop); a run stopped before
  its host was there; a carry-on that never opened answers with the attempt it carried on
  and what that had cost.

Small edits outside my paths (neither must-not-touch nor another brief's, as far as the
briefs say):

- `fluxnode/create-fluxnode-service.ts`: no "Core could not run this FluxNode" step when
  the run was stopped.
- `packages/fluxiq/src/framework/tests/kiosk-fluxnode-lane.ts`: optional `caller` and
  `started`.

Tests: `fluxnode/tests/stopped/tests/` (new: `offline-engine.test.ts`,
`stop-points.test.ts`, support `stopping-lane.ts` and `ticket-decisions.ts`),
`answer-first/stop/tests/answer.test.ts` (moved, extended),
`answer-first/offline-engine/tests/after-draft.test.ts`,
`fluxnode/tests/run-context-shapes.test.ts`, `flow-recordings/tests/carried-on.test.ts`
(new, Goal 2), one fixture line in `answer-first/caller/tests/held.test.ts`, import paths
in `answer-first/attempt/tests/person-wait.test.ts`.

The table covers: attempt open before any call; as the model declares result processing;
mid round as it decides; mid round as the client acts; offline engine as a tool; judge;
offline engine on a recording; saved Flow running; ending being saved; recording being
kept. Beside it: while a run gets ready, while a carry-on gets ready, an attempt that
breaks after calls, and the two offline-engine tests (person, program).

Docs: Core `docs/fluxnodes/guides/runs-and-people.md`,
`guides/replay-and-offline-building.md`, `reference/http-api.md`.

## Commands run and observed results

Every heavy step ran through the gate, in `packages/fluxiq`.

- `vitest-groups --groups=parallel,real-sql fluxnode/tests answer-first/attempt answer-first/offline-engine flow-recordings`
  -> 39 + 46 files, 225 + 210 tests passed, exit 0.
- Same runner, `answer-first/{tests,carry-on,caller,interrupted,run-control}` and
  `runtime/answer-first/pre-model` -> 11 + 40 files, 52 + 292 tests passed, exit 0.
- Same runner, `answer-first/{stop,setup} fluxnode/tests/stopped answer-first/attempt-store/tests`
  -> 9 + 3 files, 59 + 17 tests passed.
- `fluxnode/tests/stopped` again after its last split (support file only) -> 2 files,
  15 tests passed.
- `tsc --noEmit` (fluxiq): exit 0, no errors.
- `node scripts/structure-audit.mjs` -> 3 violations, none in files I changed:
  `[imports]` `task-memory/project-tasks.ts`, `[imports]`
  `runtime/llm/tests/model-facing-tool-ids.test.ts`, `[web-domain-wording]` the
  "an act on the site that lands" text (worker i's refused-words).

## Red proof

Each red was a temporary edit, restored byte for byte afterwards; a search of the edited
files finds no leftover.

- Product code before the fix: both offline-engine tests red (status `stopped`, cost
  0/0/0, no attempt id), and "while it gets ready" red.
- A (after-draft guards, `stagedUntilStopped`, setup `stopping`, unopened carry-on, the
  engine-failure cause, result-of's confirm and handle): 5 unit and 6 FluxNode tests red.
- B (Finish's ending, finish-catch step, AbortError return, handBack): 5 red.
- C (the confirmed-stop words; `unopened` forced false): the person offline test red.
- D (setup `stopping` ignored; the opened attempt's throw not classified; handBack
  removed): 3 red, "while it gets ready", "while a carry-on gets ready" and "a run whose
  attempt broke once it had made calls".
- Goal 2, `unansweredActs`: "any unanswered send" turns "sent with no answer, then sent
  again and answered" red (`expected true to be false`); "any answered send" turns
  "answered, then sent again and not" red (`expected false to be true`).

## Not verified

- No live or browser run; no real model provider. The scripted kiosk lane only.
- Package-wide suites (not allowed) and downstream (`domain`, `apps/extension`) were not run.
- The docs edits were not built.

## Open questions or contradictions found

1. **Not fixed, outside my paths:** `runtime/recording/gateway-trace/payload-screen.ts`
   takes random UUID ids (message id, client id) for card numbers in about 2 to 3 of
   1500 three-act traces (`"id":"6ac678fe-[withheld: secret]f30b65d52a6"`). A redacted id
   can make an answered act read as unanswered, so its recording is wrongly `cut`.
   Proposed change: exempt UUID-shaped tokens from the card-number screen, as D21 exempts
   SHA-256 digests. My carried-on test records again when a trace has a redaction.
2. A run that fails with a throw that is not a Stop still reports cost 0 and no attempt id:
   `create-fluxnode-service.ts`'s finish catch passes `answered: undefined`. It no longer
   says nothing was spent, but its cost is wrong. Not a stop, so not changed here.
3. A setup step met after the attempt did something gives a result with no attempt id and
   cost 0, so its resume starts a fresh attempt.
   Not a stop, so left: `attempt/rounds.ts` lines 129 to 132 throw `refused.error` after work
   was kept, and two of the table's setup entries that can be thrown there
   (`bootstrap_context_failed` and the request refusals) say nothing was done, sent or spent.
   Exact change: let the attempt end in its own setup ending there, with its held answer, and
   drop those clauses from `pre-model/table.ts` (`TRY_AGAIN`, `REQUEST_REFUSED`), since a
   static table cannot know what was spent.
4. A call the Stop cut off counts as a call and has no price, as the purse records it.
5. Cost of interpreting a spec before a build that never opened is not in the run's cost.
6. `carry-ons.ts`'s `going` map leaves a small window, there before this work, in which a
   second resume right after a run's end is handed the ended run.
7. `service.ts` is at its line limit; I only pass one argument there.
