# t1140 supervisor report: prove FluxNodes work for any environment

State on 2026-12-04, after the continuation brief `briefs/t1140b-continue.md` (sub-supervisor t1140b). Nothing is
committed. All code is in the Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1140/!FluxIQ` (branch
`task/t1140-any-environment-proof`, with t1134 merged): `scripts/any-environment/**` and
`packages/fluxiq/src/tests/any-environment.test.ts`. Nothing under `packages/**` source or `docs/**` was edited.

## Outcome

Done for this workstream; the product is not. Every world, task and situation is written and was run on the packages
rebuilt with t1134 merged. The acceptance run `run.mjs --all --model simulated` ends **336 rows: 259 passed, 0 failed,
77 pending**, exit 0. Every pending row names a confirmed product defect (28 in `reports/t1140-defects.md`), t1134
round 3, or a held finding. The thin test passes; the structure audit passes. No live run was made.

## The table (`runs/sup-all-1`, 4 runs a task)

"Pass" means: run 1 achieved and explored; runs 2 to 4 achieved, replayed, 0 model calls; oracle ok on the act log and
state. The world is never reset between runs.

| World | Task | Result | Pending on |
| --- | --- | --- | --- |
| commands (no nodes at all) | take-two, take-asked, find-take-count, find-take-asked, list-shelf | pass 4/4 each | |
| hub | set-two, evening, warm-tank, lock-door | pass 4/4 each | |
| hub | mode-by-name | run 1 passes; runs 2-4 explore again | WD-1 (was D3) |
| hub | read-schedule | data cells blanked | t1134 round 3 (D5) |
| odd (new) | hidden-key (was D1), set-dial (was D2) | pass 4/4 each: D1 and D2 are gone | |
| odd | read-notes | data cells naming a node blanked | t1134 round 3 (D5) |
| orders | refund-part, weigh-parcel, reprint-slip, list-waiting, receipt-each (for each row) | pass 4/4 each | |
| orders | hold-and-back | offline engine fails an act-only Flow | WD-7 |
| orders | sign-off (secret input) | typing a secret always ends `unknown` | WD-6 |
| field | park-stage, dispense-b3, correct-oldest (show more), read-log | pass 4/4 each | |
| field | dispense-c2 | run 1 passes; replays move to the wrong place | WD-3 |
| field | clear-waste | refused before any model call for the word "clear" | WD-2 |
| records | pause-one, pause-both (near twins), set-limit, owing-list (300 lines, data) | pass 4/4 each | |
| records | pause-owing (for each row, other inputs) | run 1 passes; replays stop | WE-4 |
| records | pause-twins | the second of a record entered twice is skipped | WE-3 |
| phone (1,023 nodes, 202 deep, eight scripts) | night-large, star-contact, family-list, send-note | pass 4/4 each | |

| Situation | Rows | Pass | Pending on |
| --- | --- | --- | --- |
| engine-restart-between-runs | 4 | 4 | |
| phone-redesign (run 3 `repaired`, runs 4-6 replay with 0 calls) | 7 | 7 | |
| two-programs-at-once | 12 | 12 | |
| budget-spent | 8 | 7 | WF-5 |
| client-gone-mid-run | 7 | 4 | WF-11, WF-12 |
| engine-restart-during-run | 11 | 6 | WF-10, WF-14 |
| lost-answer-not-twice | 14 | 11 | t1134 round 3 (run 1), WD-5 |
| no-client-at-start | 7 | 4 | WF-1, WF-2 |
| person-question | 14 | 7 | WF-2, WF-3, WF-4, WF-9 |
| recording | 8 | 6 | WE-1, WE-2 |
| secret-input-on-resume | 7 | 4 | WD-6, held WD-H1 |
| stop | 11 | 9 | WF-13 |
| wrong-definition-refused (13 wrong definitions, through `fluxiq dev` and the client) | 78 | 63 | WF-6, WF-7, WF-8 |

`lost-answer-not-twice` is written to the round-3 rule (an unanswered lasting call is unknown, settled by looking,
never made twice on a guess). Its refund was made exactly once in every run; run 1 is pending only on the settling
step that round 3 builds.

## Earlier findings re-checked on this code

| Finding | Now |
| --- | --- |
| D1 hidden attribute `key` withholds Core's own text | Gone (`--world odd --task hidden-key` passes) |
| D2 lasting action `set_number` fails `verb_invalid` | Gone (`--world odd --task set-dial` passes) |
| D3 text input equal to a shown value stops the Flow saving | Stands, now WD-1: `--world hub --task mode-by-name` |
| D4 a value that moves by itself | `warm-tank` passes at the default pace; not re-run at `ANY_ENVIRONMENT_HUB_TANK_WARMS=15` |
| D5 data cells naming a node blanked by the client | Stands (`environment_client.text_withheld`): `--world odd --task read-notes`; pending t1134 round 3 |
| C1 non-lasting data actions dropped from the Flow | Fixed: find and count are kept |
| C2 offline engine fails the chain | Fixed: `find-take-count` passes 4/4 |
| C3 stopped run reports no cost | Fixed: cost is reported |
| wa's six predictions | Streaming rows: a limit (WE-6). Twins replay: refuted (and WE-3 found). For each row: works. Deep views: refuted by measurement. Web words: confirmed (WE-7). `show_more` ids forgotten: by design |
| wb's predictions | Retry of an act that failed first works (the client answers `acted: false`); the "clear" word list confirmed (WD-2); number binding by coincidence confirmed (WD-3) |

## Product defects

Full entries (what, where with file:line, command, root cause, run) are in `reports/t1140-defects.md`, appended as
each was confirmed. In short:

- **Clients and sessions.** WF-1 a run with no client goes on into model calls and never says so. WF-12 a replay
  whose client is away falls into exploration with no client. WF-11 and WD-5 a client that reconnects (connection or
  process) leaves a recording over two sessions that the offline engine refuses (`ambiguous_context`), failing a run
  whose acts were all right.
- **Recordings that should not count.** WF-2 and WF-5 a run that ended before its session was claimed (no client, or
  budget out) leaves a recording claimed complete, which fails the next run `offline_engine_failed`. WF-13 a stopped
  run's recording fails the Flow. WD-7 a read made only to settle an act becomes the recording's result, so an
  act-only Flow fails offline (`recording.ts:108`).
- **Binding and replay.** WD-1 (D3) a text input equal to a shown value. WD-3 a number bound to an input by
  coincidence (a replay moved the instrument to the wrong place). WD-4 a value copied from an earlier answer is saved
  as a literal, so a replay made a lasting act on the wrong part and still ended "achieved, confirmed by check". WE-4 a
  typed input that narrows a list cannot replay (`core.step.effect_not_seen`). WE-3 a repeat skips the second row of
  a record entered twice as "already done".
- **People, stop, restart.** WF-3 a replay with an at-start permission question still makes one model call. WF-4 an
  unanswered permission question does not park the run waiting for a person (one run looped 412 calls). WF-9 a
  person's no ends `stopped` with no word that it was not allowed. WF-10 an engine stopped gracefully loses its run
  (a killed one can be resumed). WF-14 a carried-on run's `outputs.acts` lacks the acts made before the interruption.
- **Words and definitions.** WD-2 an English word list of web actions ("clear", "press", "open", "scroll", "key")
  refuses a goal before any model call. WE-5 "records", "rows", "columns" in a goal force a data task. WE-7 "The page
  is where it left it" said to a phone. WF-6 a definition missing `attributes`, `identity` or `actions` throws a raw
  `TypeError`. WF-7 a runtime id no FluxNode can name is accepted, refused late without the rule. WF-8
  `createEnvironmentClient` given a plain object throws a raw `TypeError`.
- **Secrets.** WD-6 typing into a secret field always ends `unknown`, so a FluxNode with a secret input can never
  finish.
- **Recording for outside developers (the lead's question).** WE-1 the client library cannot start, stop or hear a
  recording; WE-2 the SDK cannot finish or describe a recording, get its id, or pass it as `evidence`. Missing exactly:
  start/stop for a connected client, finish-and-describe returning the id, and `evidence` among the SDK's run options.
  The `recording` situation is written to what should work and its rows wait on these two.
- **Limit, not failure.** WE-6 `perform` answers data only whole (read from source; 300 rows in one answer work).

Traced from events and run comparisons, not to a line of Core: WF-9, WF-10, WF-12, WF-13, WF-14, and what decides
WF-4's two behaviours.

**Held.** Two findings are in `C:/Users/osrs_/FluxStuff/fxwork/held-security/t1140.md` only (WD-H1, WD-H2), beside wb's
earlier prediction there. Read them before committing anything that names them.

## Pending on what

- **t1134 round 3:** hub `read-schedule`, odd `read-notes` (D5), `lost-answer-not-twice` run 1 (settling an unanswered
  call by looking).
- **Confirmed defects:** every other pending row, by the label in the tables above.
- Nothing is pending on t1134 rounds 1 and 2 any more: every task once marked so was re-run unchanged and passes, or is
  pending on a named defect.

## Per-worker summary

| Worker | Tier | Brief | Outcome | What I verified |
| --- | --- | --- | --- | --- |
| wd | worker (Sonnet) | `briefs/t1140/wd-run-worlds.md` | Done: commands, hub, odd (new), orders, field, two situations; WD-1 to WD-7, two held | Every world and both situations again in my `--all` run (0 failed); read its defect entries |
| we | worker (Sonnet) | `briefs/t1140/we-records-phone-recording.md` | Done: records, phone, phone-redesign, recording; WE-1 to WE-7 | The same, in `--all`; fixed the audit violation in its harness edit |
| wf | worker (Sonnet) | `briefs/t1140/wf-situations.md` | Partial by its own count (each situation run once, which is what `--all` does); eight situations, README; WF-1 to WF-14 | All eight again in `--all`, exit 0; the audit after my fix |

Common rules for all three: `briefs/t1140/_common-b.md`. No escalation; no Opus or Fable worker was used. World runs
went one at a time through one gate label (`t1140-worlds`) by a small wrapper in my session scratchpad.

**Conflicts resolved.** wd and wf both changed `worlds/hub/tasks.mjs` (wf replaced the warm-tank look with a two-step
read), and wd changed orders after its last run; my `--all` run is the check that the merged files hold together: 0
failed. wd's and wf's two "read before a second act" helpers (`orders/walk.mjs`, `lib/decisions.mjs` `step(..., look)`)
both stand; merging them is optional tidying.

## Integration changes I made

- `scripts/any-environment/lib/world-client.mjs`: rewrote one packed statement in we's `person` handler (the audit's
  only violation, `statement-packing`).
- `reports/t1140-defects.md`: added the WF-11 entry (wf appended only a note for it).
- Briefs: `briefs/t1140/_common-b.md`, `wd-run-worlds.md`, `we-records-phone-recording.md`, `wf-situations.md`.

## Commands run and observed results

- `heavy-slot run t1140-build -- node scripts/build-cache/cli.mjs contracts:build sdk:build fluxiq:build client-gateway-websocket:build`
  -> exit 0 (fluxiq built, 298 s; the others restored).
- `heavy-slot run t1140-worlds -- node scripts/any-environment/run.mjs --all --model simulated --out scripts/any-environment/runs/sup-all-1`
  -> exit 0, "336 row(s): 259 passed, 0 failed, 77 pending."
- `heavy-slot run t1140-thin -- node ../../scripts/vitest-groups.mjs --groups=real-sql src/tests/any-environment.test.ts`
  (in `packages/fluxiq`) -> 1 file, 2 tests passed.
- `heavy-slot run t1140-audit -- node --max-old-space-size=8192 scripts/structure-audit.mjs` -> passed, 466 warnings,
  1322 baselined. The only harness warning is advisory: `lib/situations/parts.mjs` exports 11 values (threshold 8).
- `run.mjs --model live --world hub --task set-two` without `--i-am-watching` -> exit 2 with its refusal; with it and
  without `CLAUDE_API_KEY` -> exit 2 with its refusal.

## Not verified

- No live model run (not allowed); the live path through Core's Anthropic provider is untested.
- D4 at the faster tank pace.
- WE-6 from source only; WF-9, WF-10, WF-12, WF-13, WF-14 not traced to a Core line.
- Whether WE-3 and WE-4 each alone block `pause-owing` replays.
- Each situation's own runs are single runs inside the situation (the `--all` run did each once).
- Old run folders under `scripts/any-environment/runs/` (git-ignored) are not deleted: Claude Code's safety check
  refused `rm -rf` of `runs/*`. Delete them by hand when no longer needed.

## Open questions for the lead

1. The thin test is the 16th file in `packages/fluxiq/src/tests/` (advisory warning only). Move it or accept it.
2. WD-7 and held WD-H2: the lead decides where they are fixed.
3. `fluxiq dev` takes one host module, so a stage has one world; a situation with two worlds on one engine cannot be
   written.

## Next

The lead's live run (`--model live --i-am-watching`, `CLAUDE_API_KEY` in the shell) on the passing tasks, then the
defect fixes; after each fix, re-run the pending rows with the command in its entry.

```text
Outcome: Done
Changed: scripts/any-environment/** and packages/fluxiq/src/tests/any-environment.test.ts in C:/Users/osrs_/FluxStuff/fxwork/t1140/!FluxIQ (uncommitted); reports/t1140-defects.md, reports/t1140-supervisor.md, reports/t1140/{wd,we,wf}-*.md, briefs/t1140/{_common-b,wd-run-worlds,we-records-phone-recording,wf-situations}.md
Validation: `run.mjs --all --model simulated` -> 336 rows, 259 passed, 0 failed, 77 pending, exit 0; thin test 2/2 passed; structure audit passed (466 warnings)
Not verified: any live run; D4 at the fast pace; five WF defects traced from events only
Report: docs/working/environment-definition-plan/reports/t1140-supervisor.md
Notes: Three Sonnet workers, no escalation, no Opus or Fable. 28 confirmed defects in t1140-defects.md; two held findings in held-security/t1140.md.
```
