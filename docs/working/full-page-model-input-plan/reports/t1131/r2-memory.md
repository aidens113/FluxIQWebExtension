# t1131 r2-memory: findings 10, 15, 20, 24

## Outcome

Done. Findings 10, 15 (a, b, c, d), 20 and 24 are fixed; 15 (e) is answered and the growth it did have is fixed.

## What changed and why

### 10. Command ledger (`framework/persistence/automation/project/command-ledger`)

Fixed. Migration 0045 was changed in place (it has never shipped).

- **Whole history once per store.** `assertAutomationStudioCommandHistory` runs in the first run a store admits or reads
  (the store is opened once per run by `service/command-run`), and after that each claim and consumption asks
  `assertAutomationStudioCommandRows`. Admission and `readRun` read in a snapshot (`readTransaction`), so the whole read
  holds no writer out; a claim still judges everything again in its own write transaction.
- **Per claim, indexed.** A claim misfiled by its own record, a claim of another project, and a ledger mutation Core could
  not have written (inventory or status) are each held by a partial or generated-column index that is empty in a sound
  ledger (`misfiled-claim.ts`, `ledger-mutation.ts`, `run-migration.ts`); the read of each is the same however long the
  history is. `mutation_records` has `mutation_records_ledger_owner_idx` on its owner for the orphan check.
- **A store open for long** notices another process by these per-claim checks: any misfiled, foreign or malformed row of
  any run; anything changed of this run's own records; and a command its admission consumed that lost its claim
  (`holdsEvery`, new). The whole read runs again at the next store open (the next run).
- **A run's own records** are read in one statement (`run-rows.ts`) and verified again only where their stored text
  changed, so a run of N commands no longer verifies N records in full before each.
- **A previous build's write.** Its insert names no run column; the claim is then filed by its record's run
  (`filed_run_id`, generated), so it holds its own run, as any claim does, and stops no other. A run column that disagrees
  with the record is still misfiled.

Tests: `tests/whole-history.test.ts` (time against few and many other claims; query plans and the count of
whole-history reads; seven kinds of late corruption by another process; a project written by the previous build's schema
and statements; an old-build insert after the upgrade, in another run and in the run being worked), `run-fence.test.ts`
(all earlier protections, unchanged but for the migration's own columns), `ledger-rows.ts` (shared rows).

### 15 (a) Activity history

Fixed. `UnitHistory` (Core `ui/activity-status`): each unit owns its story; a finished unit's is released when newer work
begins in its thread while no work goes on there (a thread is a conversation, else the automation, else the project). A
unit Core never ended counts as over once its process is gone. `WorkStory` (extension) tells it in parts: a read answers
the start, each broadcast what was not told, bounded in characters per message with nothing left out. The panel's
`activityPort` with `story-hold.ts` puts the parts together, reads again when it missed one, keeps a conversation's earlier
work while the page is open and lets a schedule's released runs go.

Decision inside the lead's: Core's conversation holds a finished unit's turns, answer and record but not its step rows, and
nothing answers those rows again, so releasing a unit the moment it ends would empty the chat a person opens next. It is
released when newer work takes its place in the thread; until then all of it is there.

Tests: `ui/activity-status/tests/unit-history.test.ts` (four new), extension `activity-relay.test.ts` (a broadcast carries
only what is new), `panel/chat/transport/tests/story-hold.test.ts`. Docs: `activity-state.ts` comment, Core
`docs/architecture/automation-studio/client-gateway.md`, downstream `docs/architecture/extension-client.md`.
`docs/reference/framework-reference.md` is generated (`pnpm docs:reference`) and still lists `ACTIVITY_HISTORY_LIMITS` and
`UnitHistoryLimits`: the lead regenerates it once for all lanes.

### 15 (b) Permission gate `shown`

Fixed. `shown-text.ts`: every text is cut where its own words say to, each piece kept once, with the pairs that stood
together and each text's order of pieces, so a look that changed one line adds the pieces around it. The answer is the same
as a search of every whole text (tested against one at every length and place). Owned by the gate, so by the run.

### 15 (c) Act record `row-ties.ts`

Fixed. `held-rows.ts`: rows and reads held once and kept current; a read is the set of rows it returned, stored once, and
the same list read again only adds its number; handles and addresses are indexed; what sameness is worked out from is kept
until a row or a read changes; a row read again is not hashed word by word again. The persisted record carries `reads`
beside `rows` instead of a list on each row (no old reader). The record's writes are coalesced: one under way, at most one
waiting, which takes every change made meanwhile; a record of no act is not written. Every tie and every read is kept.

Parity: the previous `row-ties.ts` and `same-row.ts` (from git) against the new, 400 random histories, 94,992 answers
compared, 0 different (the order within an answer of same rows may differ); reading one list again is
faster than it was and what is persisted smaller. Tests: `rows-held.test.ts`.

### 15 (d) Evidence correlations

Fixed. A value that holds through several actions is one correlation with the first and the last of them
(`fromAction`, `throughAction`, `throughActionEntryId`), so what is stored grows with how often the state changed. Claims
name the span; a claim names the observation it rests on instead of every observation of its path; deltas are found by
time, not by a scan per action. `createTaskProposalModelFromMiningRun` reads the spans, so each action's step has the same
most telling conditions. Tests: `correlation-spans.test.ts`.

### 15 (e) Performance metrics

Answered and fixed. Totals were not per project: a project's database is always named `project.sqlite`, so every project's
samples were already one total, and closing a project has nothing to end. What did grow: the older domain layout's file
name (a domain's id), and values written into a statement. A context now names the kind of database, never which one, and a
statement's shape reads a literal as a bound value. The endpoint pages (`limit`, `cursor`, `nextCursor`), at most 200 a
page, in a fixed order. Tests: `performance-metrics.test.ts` (two new).

### 20. Gateway bridge

Fixed. `automationStudioActionSender` is read before the action is dispatched and never throws; a session the gateway does
not know is the gateway's to refuse. Test: `late-action-result.test.ts`.

### 24. Mapper `following`

Fixed. `list-tail.ts`: a read-only view over the one list, an array in everything a mapper reads. Test:
`mapper-following.test.ts` (time against short and long lists; what an array answers; a change is refused).

## Commands run and observed results

All through the heavy slot, label `t1131-r2-memory`.

- `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql` over act-record, action-permission-requests,
  command-ledger, performance-metrics, service/recordings, service/evidence, tests/service-recordings, ui/activity-status,
  ui/tests (final tree): parallel 76 files passed, 1 skipped, 820 tests passed, 2 skipped; real-sql 16 files, 165 tests
  passed; `all groups passed`.
- The same over act-record, service-recordings, answer-first (run-acts, attempt, attempt-store, carry-on, task-memory,
  flow-run, witnesses, tests), command-run, command context and execution, persistence/automation tests,
  canonical-authority, client-gateway command-ledger, recording/client-gateway: parallel 96 files, 883 tests passed;
  real-sql 132 files, 919 passed.
- fluxiq `npx tsc --noEmit -p .` (second run): one error, not in this lane:
  `src/programs/tests/history-kept.test.ts(74,138)` TS2322.
- Extension `npx tsc --noEmit` with `fluxiq/ui` mapped to Core's source: 0 errors.
- Extension tests (background/activity, panel/chat, panel/shell, background/panel; `fluxiq/ui` from Core's source):
  status 0, 43 files.
- Structure audits: Core 735 violations, downstream 624. In files of this lane every FAIL is a bounds-register entry the
  lead applies or an existing one not yet registered; none of another rule.

## Not verified

- No browser run of the extension's panel.
- The extension's own `check` and test runner against a rebuilt Core dist: the dist still holds the previous
  `UnitHistory`. The source-mapped runs above stand in; both should run once Core is built.
- `pnpm docs:reference` (generated reference; the lead regenerates it).

## Needs in others' files

- `service/answer-first/run-acts/store.ts` and `task-memory/store.ts` still write the whole act record on each write the
  record asks; the record now asks one at a time and never queues more than one, and the rows are smaller,
  but a write of one act's change still carries every row. Splitting the rows into their own file there would end that.
- `service/command-run/controller.ts` holds a fixed count of commands for a run (`state.effects.size`), and finds an effect by
  a walk of all of them for each command.

- `src/programs/tests/history-kept.test.ts:74` fails the fluxiq typecheck; it belongs to no finding here.

## Open questions or contradictions found

- None blocking.
