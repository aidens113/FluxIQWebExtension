# t1131: no fixed limit cuts data, memory or a run

Round 2 (after the adversarial review) is first; round 1 follows. The inventory table, regenerated from both registers, is `t1131/inventory.md`.
Core paths are under `packages/fluxiq/src/` unless said; `AF` = `framework/automation-service/service/answer-first`, `FN` =
`framework/automation-service/service/fluxnode`. Held items are cited by number only: see the held file.

# Round 2

## Outcome

Every critical, high and medium finding (1 to 17, H-1 to H-4) is fixed at its root with a regression test; every low one (18 to 25,
H-5) is fixed, one of them partly answered (15 e). The coordinator's extra case (a failing model in the last decisions) is fixed.
The register holds no `cuts` entry in either repository and no bound the widened rule finds is unregistered. What stays blocked in
other lanes' paths is under "Blocked and left". Nothing was committed or pushed by this team.

## Findings

| # | State | How | Tests (names begin with the finding, e.g. "t1131 finding 3: ...") |
| --- | --- | --- | --- |
| 1, H-1 | fixed | One named safety bound on declared attempts (101: the first try and the `retries` setting's own 100), refused in plain words at save, import, code compile, graph patch and generated plan, and held at every read. Waits are a rule, so nothing is built per attempt. A second path (a Call Flow's whole-child runs) found and fixed. | `executor/tests/retry-policy`, `engine/automation/tests/retry-policy`, `flows/executable/validation/tests/retry`, `composite/tests/boundary`, `graph-store`, `bootstrap/plan/tests/validation`, `canonical-persistence` |
| 2, H-2 | fixed | One owner of progress, `engine/automation/progress/`: a pass progresses only with a row or a state this loop never had before; three passes in a row without it fail the Repeat and hand it to repair (tolerance kept). The same tracker in the dry run (`node-tools/replay/span.ts`). The host states a state digest, so the web's reload or toggle is a return, not progress. | `progress/tests/*`, `repeat-progress/tests/{no-progress-run,frames}`, `replay-draft-loop`, `automation-service/tests/no-progress-repair`; downstream `host-runtime-places` |
| 3 | fixed | A loop's progress is kept across its re-entries, and a pass mints no steps; steps begin again only on progress. | `no-progress-run` ("a loop inside a cycle"), `frames`, `finite-iteration` |
| 4 | fixed | `flow-run/step-bound.ts` is deleted; a saved Flow's run states no step count. Every other `maxSteps` caller is in `r2-loops.md`'s table. | `flow-run.test` (320 rows), `second-attempt-proof`, `frames`, `engine/tests/index` |
| 5 | fixed | One rule for what a failed call costs (`models/failures/charge.ts`): nothing where nothing was sent or the provider refused before generating; what was measured; else its hold. Each ask of a retried call is charged as it fails and the next one held first, so the purse ends it. A call's clock is now the provider's silence, not the reply's length. Last decisions: next section. | `charge`, `charged-failures`, `charged-attempts` (both ledgers), `silence` (retry and Anthropic), DeepSeek `stream`, `judge-deadlines`, `failing-model/tests/{paying,last-decisions}`, `retry/tests/asks` |
| 6 | fixed | Abort sends the stop at once and ends the follow within 750 ms even against a dead server; `onUnreachable` tells the program each wait; listeners do not pile up; a reconnect goes on after the last event. | sdk `execute-run-abort`, `follow-run-reconnect` |
| 7 | fixed | Each step is weighed once against digests; a checkpoint is linear in the Flow; digests without recursion. | `progress/tests`, `repeat/tests/checkpoint-cost` |
| 8 | fixed | Past the wait allowance the last wait repeats; no attempt is made at once unless a stated zero says so. | `defensive/tests/retry-wait`, `retry-policy` |
| 9, H-3 | fixed | A held run parks after the host's own allowance (15 min default, off on a single-user local server): host, build lock, execution place released; the run is resumable and its acts are not repeated. The rest of H-3: a run waiting for an unanswered question gives its place back the same way. | `FN/run-control/tests/parked-runs`, `run-controller`, `held-release`, `FN/hosts/tests/unanswered-run`, `events/tests/person-sink` |
| 10 | fixed | The whole-history check runs once per store open, then each command is judged through change-log triggers and per-claim indexes: the thousandth command reads what the second did. Migration 0045 changed in place (never shipped). The run's 4,096-command count is gone; held evidence is sealed on disk under an in-memory key once the attempt leaves; pipeline datasets are stored with their run. | `command-ledger/tests/{whole-history,long-run,run-fence}`, `command-run/tests/long-run`, `AF/held-evidence/tests`, `judge-before-page`, `FN/pipeline/tests/datasets` |
| 11, H-4 | fixed | One spendable allowance per request section (`modelViewAllowance`), the last entry included; what a client's layers report may weigh is one 1 MiB wire bound, refused with a code, never cut. | `view-allowance`, `candidate-trial/tests/model-view-allowance`, `draft-words-allowance`, `issue-feedback-allowance`, `answerability/tests/check`, `node-execution/tests/layers-report` |
| 12 | fixed | The cause (screened) is in each wait notice and the step log; the identical throw five times in a row becomes a wait for the person, resumable. | `held-for-a-person`, `policy`, `throw/tests/read`, `failing-model/tests/{exploring,judging,replaying}` |
| 13 | fixed | The kept attempt is found by the id it opened with, never by start time; a resume that stops before going on still names it. | `FN/carry-on/tests/resume-setup` |
| 14 | fixed | A service's stated wait over the longest step is not slept on: the run waits for the person with when to come back, and releases its host. | `held-for-a-person`, `interpret` |
| 15 a-d | fixed | Activity history owned by its unit; gate text kept once; act record indexed and stored once; correlations kept as spans. | `unit-history`, `activity-relay`, `story-hold`, `rows-held`, `correlation-spans` |
| 15 e | answered, fixed | Totals were one per kind of database, not per project, so closing one ends nothing; what grew (a domain's id, literals in a statement) is gone, and the endpoint pages. | `performance-metrics` |
| 16 | fixed | The rule reads inline slices (template ones too), splices, `Math.min`, length comparisons, bound-returning functions and stand-in infinities, over all `packages/*` and `apps/*`. The real cuts it found are fixed, each with a test (tables in `r2-audit`, `r3-*`, `r4-small`). | `rules/tests/bounds-register` (26), one per cut |
| 17 | fixed | Every entry read again from the code by six workers; copied reasons rewritten. Named ones: `MAX_RUN_PROVIDER_CALLS` and `RETRY_AFTER_MAX_MS` removed, the retry wait and interpret entries corrected, `maxFiles` removed, the no-progress rule now delivered (2). | `existing-fluxiq-control`, `obstruction/tests/read`, `migration-cutover` (51,000 files) |
| 18 | fixed | Unreadable answers in a row wait by the one schedule. | `interpret` |
| 19 | fixed | The stale sentences are gone. | (words) |
| 20 | fixed | The sender is read before dispatch and cannot throw. | `late-action-result` |
| 21 | fixed | At the root: Core gives the host the run's scope and tells it when the run ends; the host holds one life per run. No clock and no collector decides. | `frames/tests/host-run`, downstream `run-lives`, `host-runtime-places`, `host-runtime-repeat` |
| 22 | fixed | A set of cursors; a cycle is refused by name. | `cursor-pages`, `conversation-turns`, `run-datasets` |
| 23 | fixed | The newest run is asked per Flow. | `automation-relay` (5,000 runs) |
| 24 | fixed | `following` is a view, not a copy. | `mapper-following` |
| 25, H-5 | fixed | Run control keeps counts and the latest 50 events; a program's answer that leaves the check standing is paced by the one schedule. | `run-controller`, `person-sink`, `standing-check`, `person-needed-tool-calls` |

## A failing model in a run's last decisions (the coordinator's case)

Covered by r5-last (Opus); the table of 22 cases with asks at 120 s and 10 min is in `r5-last.md`.

- **Causes fixed (four).** A repair of a result already held swallowed what ended each turn and asked again at once (the one that
  reproduced as hundreds of asks at $0). A new call, check or round started the wait over. Calls the wrap-up answers unrun counted as
  usable. A round that ended for want of money while spending none restarted at once.
- **What ends such a run.** A throw that may have been sent is charged its hold, so the purse does: 2 asks in the wrap-up. The same throw
  five times in a row, with no sign it was sent: it waits for the person, resumable. A service that answers 503 or 429 or cannot be
  reached: asked 7 times in 120 s and 15 in 10 min, ended by an answer or Stop. A refused request, key or balance: asked once. A refused
  reservation: nothing sent, ends as out of budget. A repair of a held result ends achieved, with the result kept. No count was added.
- **What the person is told.** How long it waits and that Stop works at any time; or that the money for the task is spent; or what
  failed, in plain words, and how to carry on; and for a repair, that the result stands and why the Flow was not repaired.
- **The 398** is explained by inference only: t1134's tree predates the charging and replaces the wait with nothing. It was not run.

## Workers (round 2)

| Worker | Tier | Did |
| --- | --- | --- |
| r2-loops, r2-models, r2-runs, r2-memory | Opus | 1-4, 7, 8; 5, 12, 14, 18, 19; 9, 13, 25; 10, 15, 20, 24 |
| r2-view, r2-sdk, r2-audit | Sonnet | 11; 6, 21 (part), 22, 23; 16, 17 |
| r3-heavy | Opus | rest of 7, 10, 21, H-3 |
| r3-fluxnode, r3-core-a, r3-core-b, r3-web, r3-down | Sonnet | every register entry read again, and the cuts that showed |
| r4-calls, r4-memory | Opus | silence clock and unanswered checks; ledger cost, held evidence, retention |
| r4-small | Sonnet | template slices, waiting ids, chat steps, test-runner waits |
| r5-last | Opus | the last-decisions case |

No worker failed a tier; none was escalated. 16 workers, at most four at once. I read each diff's security-relevant part and ran the
final checks below myself.

## Integration changes I made

Stopped words by reason (`AF/attempt/run-attempt.ts`), `steps-ran.ts` words, three settings descriptions in contracts, the host
boundary's `stateDigest` and the web host's digest with its test, the chat card showing a wait's own words (`ui-components`
`fluxnode/outcome.ts`, `answer-model.ts`, `waiting-words.ts`), `interrupted-words.ts`, one allowance for both histories in
`harness/context-packet.ts`, sentence room in `citation-refuted.ts`, `export-flow.ts` `.max(64)` removed, the import cycle around
`loop-limits` (two leaf imports), barrels, test regrouping, types in apps/web, the attach menu's missing style.

## Security-relevant bounds (round 2; replaces the matching rows of round 1's table)

| Bound | Now | Why at least as strong |
| --- | --- | --- |
| Declared attempts (H-1) | restored as one safety bound of 101, refused at every writer and held at every reader | the old 25 was held at one reader only; nothing is built per attempt any more |
| Run control pause (H-3) | the host's allowance parks the run and frees the host | frees more than the old expiry did (host, build lock, place), keeps the run; on by default on every profile but a single-user local server |
| Unanswered questions on a shared host | same allowance | before, the program's own figure decided |
| Layers report (H-4) | 1 MiB per attempt, refused with a code | a byte bound on the whole, where counts and name lengths were per item |
| Keep-alives of a model service | a sign only once the reply has begun | a queued request that never begins ends at the silence, as before t1131 (t613); tested |
| Run control events (H-5) | counts and the latest 50 | size no longer grows with asking |
| Command ledger | whole check at each store open, then change-log triggers and empty-in-a-sound-ledger indexes | every protection kept, seven kinds of late corruption by another process tested |
| A run's 4,096 commands | removed | duplicates, foreign capabilities, unsettled effects, withdrawn and consumed tickets are refused as before, by key instead of by walk |
| Stated provider waits | no longer slept on past 60 s; the run parks | a hostile service cannot hold a host |
| Failed calls | charged | an endpoint that fails after sending cannot be asked for free |
| Model reply size | same byte bound, now on what is held instead of on frames | what memory can hold is bounded as before; pings cost no memory |
| Scope rule, secret defaults, recorded control key | read to any depth; the key ends in a digest of the whole | strictly stronger than the depth, count and length they replace |
| Repeat view token | salted with the host's own secret | it no longer equals a digest a ref carries |
| Held evidence | sealed on disk under a key only this process holds | before, in memory; page text is never written readable, and a restart cannot read it |
| Core client-gateway outbox (`client-gateway-websocket`) | 16 MiB byte default where a count was | bytes bound memory; a count of unbounded frames did not |
| IAM, sign-in, credential attempts, secret memory, gateway trace and audit | untouched in round 2 | as round 1 left them |

## Readings and choices for the lead to confirm

1. Progress is per item of the For Each loops around a loop; a bare cycle with a new item each turn is progress.
2. What is left of H-2 under decision 2's own rule: held file, round 2 section.
3. What is left of H-3 (the allowance's scope): held file.
4. What counts as a sign of a reply (any piece once it has begun; nothing before): what that leaves is in the held file.
5. A free model doing distinct new work is asked with no wait; a free one calling tools in its wrap-up is paced (a paid one is not: what it spends ends it).
6. The `builtin.control.loop` node is ended by its condition or by steps without progress; nothing in authoring emits it.
7. SDK abort grace 750 ms: a healthy server slower than that gives `aborted` with the `getRun` hint.
8. An unanswered permission at the start ends waiting for the person; nothing is granted and nothing runs.

## Blocked and left

- t1134's paths: a page follow still stops at 50 pages and a condition keeps 3 values; 327 downstream entries stay `owned`.
- `AUTOMATION_STUDIO_PERSON_NEEDED_ASKS_PER_RUN` (3) still ends one saved-Flow run, not the task.  `KEPT_NOTES` (10), For Each's retired `maxIterations` parameter and parameter binding depth 16 (rule) stay.
- Preview cuts left in `AF/offline-engine/{engine.ts,recording-result.ts}` and closing words in `after-draft.ts` when repair was skipped.
- Act record writes still carry every row of the attempt; an assignment for `run-acts/store.ts`, not a cut.
- For the lead: `pnpm docs:reference`, `pnpm structure:baseline` (10 Core and 2 downstream entries can be lowered), version bumps
  (contracts, sdk, fluxiq, ui-components lost or gained names; migration id 0045 must be free), and the held file's round 2 section.


## Commands run and observed results (round 2; run by me on the final trees, each through the gate with `--need-gb`)

Core:

- Builds of contracts, sdk, fluxiq, client-gateway-websocket, ui-components, cloud (`build-cache/cli.mjs`) -> rc 0.
- `tsc --noEmit`: contracts, sdk, client-gateway-websocket, ui-components, cloud, fluxiq (8 GB), apps/web -> clean.
- `node --test rules/tests/bounds-register.test.mjs` -> 26 pass. `node scripts/structure-audit.mjs` -> "structure-audit: passed (469
  warning(s), 1284 baselined)"; baseline file not grown. Model-text check -> ok.
- fluxiq `vitest-groups --groups=parallel,real-sql`, every changed directory:
  - components/automation, engine, flows, programs, ui, client-gateway: 461 files 3,499 tests; real-sql 74 files 389 tests; all passed.
  - runtime (whole): 913 files 8,498 tests passed, 3 tests failed; real-sql 23 files 160 tests passed.
  - persistence, automation-service (whole): 383 files 2,495 tests passed, 2 failed; real-sql 310 files 1,961 tests passed.
  - server/fluxnode-api, panel-capabilities: all groups passed.
  - The five failures, each traced: (1) `stalled-provider` (two): a real defect of r4's silence clock, fixed (a queued request's keep-alives
    are not a sign of a reply). (2) `judge-deadlines`: a real defect of r5's owed wait, fixed (a check that ended while it waited was
    counted as one that ran out of time), and its test given a simulated wait. (3) `ask-activity`: pinned the old expiry; now pins the
    parked run. (4) `build-routing`: 16.4 s where `dev` takes 0.3 s: a real defect of this branch, fixed: r1's
    pacing made every second refused decision in a row wait 1, 2, 4 s even when the model was billed, and r5 did the same in the wrap-up.
    Now a billed reply that could be read is asked again at once (its money ends it); a free one, and one that is no decision of any kind,
    is still paced (`evidence-loop/unusable-pacing.ts`, `paid`). build-routing takes 0.9 s.
  - After those fixes: fluxiq `tsc` clean; evidence-loop, decision-context, build-routing, failing-model, answer-first, runtime/llm/tests:
    68 files 917 tests and real-sql 44 files 372 tests, all passed (run on the last edit); structure audit passed again.
- contracts 162 files 1,421 tests; sdk 27 files 142; client-gateway-websocket 46 files 353; ui-components 138 files 951: all passed.
- apps/web, changed areas: 112 files 963 tests passed, 1 failed (`ProductionRunnerLive` pinned the 500-row cut; now pins the older
  entries), real-sql 1 file 50 passed; the directory rerun: 6 files 86 passed.

Downstream:

- core-mirror -> "1 mirror set(s) match". `node scripts/structure-audit.mjs` -> no violation.
- Domain `tsc` (both configs) clean; domain tests in changed directories 422 pass, 0 fail.
- Extension check clean; extension tests in changed directories 1,300 pass, 0 fail. test-runner `tsc` clean, 512 pass, 0 fail.
- Register rebuild: Core 1,362 entries, downstream 1,216; unregistered 0, stale 0, cuts 0.

## Not verified (round 2)

- No live, Lab, browser or real-provider run; DeepSeek's streamed shape is per its documented format only.
- Whole package suites of apps/web, extension, domain and test-runner; only changed areas ran.
- t1134's own tree (the 398). Memory of long runs was tested by counts and time, not measured in a live process.
- The "older" buttons of compute control have no test of their own. Sealed evidence's clean-up has none.
- `pnpm docs:reference` not run; docs/reference still lists two removed names.

# Round 1 (as first reported; round 2 stands where they differ)

### Outcome

Done in this lane's paths; what other lanes' paths block is under "Blocked". Every fixed numeric bound in both repositories is
registered with a class and a reason. No `cuts` entry is left in either register, and the audit fails on any new one, on any
unregistered bound and on any stale entry.

- **Rule.** `bounds-register` (Core `scripts/structure-audit/rules/bounds-register/`, mirrored downstream). It reads five forms: named
  numeric declarations, class properties, object-literal properties, parameter defaults, and fallbacks of a bound name
  (`options.maxSteps ?? 250`; I added this form when a worker found a run's 250-step ceiling the first four could not see). No
  baseline: every finding fails.
- **Registers.** `scripts/structure-audit/bounds-register.json` in each repository (per-repository, excluded from the mirror).
- **Found.** 1,374 bounds by the first four forms and 20 more by the fifth. 152 were first classified `cuts`; an adversarial Opus
  review of 378 doubtful entries moved 40 more into `cuts` and 19 out. Each was removed at its root with a test, or reclassified with
  evidence, or is blocked.
- **Inventory table:** `t1131/inventory.md`, generated from the two registers.

### What changes for a person

- A Flow, a build, a held run, a question to a person, a provider outage or a retry no longer ends by a count or a clock. They end by
  the result, the purse, Stop, or loop detection.
- Three no-progress guards at zero-call replay stay at three, class `rule`, quoting the user (2026-10-02, "not progressing enough
  times, it should count as failed"). They fail the step for repair and do not end the task (tested).
- A run's old 250-step ceiling now counts only steps in a row with nothing new done (a first-time node or a new list item starts it
  again), so a Flow of any length runs whole.
- Histories, reads, recordings, act records and run evidence are kept whole, owned by their build, run, session or store.
- The model sees a list whole while it fits the one allowance (`runtime/model-presentation/view-allowance.ts`), never a fixed count.

### A failing model cannot be hammered (the lead's added requirement; `reports/t1131/fix-pacing.md`)

- **Cause.** t1136's scripted model threw a plain `Error` once its script ran out. Core read it as an unknown failure, started a fresh
  round, and waited between rounds only when no call had been settled. A failed call that billed nothing is settled like any other, so
  it never waited. A rejected key (401) looped the same way.
- **Now.** One schedule for every wait (1, 2, 4 ... 60 s, then every 60 s; a provider's own longer `Retry-After` in full), counted
  across calls, decisions, judge checks and rounds. Nothing counts calls to an end, and every wait ends at once on Stop or Core closing.
- **The same failing script is asked 15 times in its first 10 minutes** (0, 1, 3, 7, 15, 31, 63 s, then once a minute), where t1136 saw
  more than 900. Proven for exploration, the judge and a replay's repair, each through a FluxNode run.
- **What only a person can put right** (rejected, missing or unopenable key, unknown model, refused request shape, redirect) is asked
  once; what was done is kept, and the run ends `waiting_for_person` / `setup` with the cause in plain words, and resumes.
- **An empty balance is the exception, left as it was:** asked once, ends `budget_out` with its cause. The user's rule names "its budget
  gone", and three Lab readers would stall or misreport a setup wait there (named in the worker's report). Changing it is one line in
  `runtime/models/failures/kind.ts` once those read a setup cause.

### Workers

| Worker | Tier | Outcome | Verified by me |
| --- | --- | --- | --- |
| rule | Sonnet | done | rule tests, mirror, both audits; I added the fifth form and its tests |
| cls-core-runtime, cls-core-rest, cls-ext, cls-packages | Sonnet | 1,374 entries | counted by script; suspicious reasons read |
| review | Opus | 378 doubtful entries settled | its new cuts all acted on; its "moved out" list read |
| fix-core-ends (2 rounds) | Opus | done; cut off at validation by limits | diffs read; three guards sent back from "one" to "three"; tests and types run by me |
| fix-core-memory, fix-core-view | Opus, Sonnet | cut off by the login outage; finished by fix-core-rest | as the next row |
| fix-core-rest | Opus | done; cut off at validation by limits | security diffs read; tests and types run by me |
| fix-product | Opus | 12 of 15 (3 blocked) | see "Commands" |
| fix-pacing | Opus | done; its final suites were still queued when the session crashed | diffs read; suites finished and read by me |
| fix-lab | Sonnet | done; part of its validation timed out | see "Commands" |

That is more dispatches than "about four" (never more than four at once): the inventory was about ten times what the brief expected.

### Integration changes I made

- **Reverted on security grounds** (see the security list): the IAM audit buffer, the secret-key session memory, the gateway trace
  buffer.
- `client-gateway/service/sessions.ts`: re-added the 10,000 dropped-id bound.
- `engine/automation/iteration-allowance.ts`, `graph-run.ts`: the 250-step ceiling became 250 steps in a row without progress.
- `runtime/llm/node-tools/replay/span.ts`: the dry run's `while` had a 100-pass ceiling hidden in a function return. It now ends by
  the same no-progress rule as a do-while (`core.replay.no_progress`; `core.replay.loop_bound` is gone).
- `runtime/llm/evidence-loop-decision.ts`: an author's `most` is no longer refused past 500 (while) or 10,000 (list).
- `persistence/automation/project/parts/store.ts` `listRuns`: read only the oldest 500 runs of a part version, so trust was judged on
  those; whole now.
- `components/automation/database/query.ts`: no default 100-record limit.
- `packages/test-runner/src/run-scenario/extension-control-page.ts`: two tries became the user's first attempt plus three retries.
- To pass the audit with no baseline growth: the dry run's instruction to the model lost its web words (place, target, one-time notice
  for page, site, consent banner); `adaptation-store.ts`, `bridge.ts` and their tests were split or shortened; `action-sender.ts`,
  `whole-detail.test.ts`, `late-action-result.test.ts`, `seeded-flow.ts` are new.
- The chat no longer says a build stops when the provider keeps not answering, which is now untrue.
- Docs: Core `flow-authoring.md`; downstream `element-identity.md`, `extension-client.md`, `page-evidence.md`, `failure-taxonomy.md`.

### Security-relevant bounds changed, and why each is at least as strong

| Bound | Change | Why at least as strong |
| --- | --- | --- |
| `identity-access/runtime/sessions/credential-attempts.ts` (10,000 sessions) | count removed; a session's attempts live while a recheck runs, its lockout lasts or its window is open | the count could evict a locked session, so other sessions' guesses ended its lockout; 8 failures and 15 minutes are unchanged; only a validated session reaches it, so no unauthenticated key grows it. Test: 10,001 other sessions cannot end a lockout |
| `client-gateway/service/sessions.ts` ended sessions (1,000) | 1,000 stays for every session no held trust owns (`MAX_UNOWNED_ENDED_SESSIONS`, `safety`); a trusted client's own ended sessions are kept until it is ready again or its trust ends | an unauthenticated peer still meets 1,000 and can no longer push out a trusted client's session; every refusal is unchanged; scoped ids are now remembered |
| same file, dropped ids (10,000) | kept, `safety` | unchanged: past it an id is refused as unknown instead of disconnected, as before |
| command ledger scan limit (4,096) | removed; a run reads its own claims by an indexed `run_id` (migration `0045_gateway_command_runs_v1`); whole-project corruption checks run as SQL sets with no count | duplicate-claim checks unchanged and tested past 4,200 claims. Round 2 replaces this: see its table |
| `contracts/task-attempts` `listMaxEntries`, `triedMaxEntries` | removed | not a guard: no HTTP handler or gateway message parses these records; each entry's own shape, length and token screen is unchanged |
| `action-permission-requests/gate.ts` shown text (4M characters), `declared.ts` (500 records) | kept for the gate's life | only text this run showed the model; the 120-character and plain-text screens are unchanged; no control is asked about unnamed for being old |
| `cleared-layers`, `obstruction` counts and name lengths | removed | the client's message size still bounds them; id patterns, the token screen and the 8 KB reference bound are unchanged |
| `models/failures/reply-account.ts` schema misses | every well-formed miss kept | path and rule patterns unchanged, so no reply text crosses |
| `runtime/agents/ledger` `recordLimit` (250) | removed | the dollar and token ceilings are untouched |
| run control 15-minute pause | removed | a held run holds its attempt (browser work, the Flow's generation lock, its tenant's place); released by resume, Stop or the service's `close()` (tested). Round 2 changes this: see its table and H-3 |
| `retry-policy.ts` declared attempts (25), Repeat ceiling (500), step ceiling (100,000) | removed | none guards sign-in, tokens, secrets or request size; Stop ends a node mid-retries and a loop mid-pass (tested) |
| provider retry: the 5 s clamp on `Retry-After` | gone; waited in full | round 2 replaces this: a long stated wait parks the run |
| extension offline queue count (1,000) | removed | the byte budget (four fifths of session storage) stays and every entry has bytes; loss stays declared |
| extension trace marks (256) | held by their command, and by the connection for what never became one | only the paired Core can send them; the frame limit and the close bound them |
| **Restored, not changed:** IAM audit buffer (10,000 rows), `credential-unlocks.ts` ended sessions (50,000) with its password-change check, gateway trace buffer (50,000 events, 256 MB), gateway audit ring (10,000) | identical to HEAD | earlier workers had removed the first three; I put them back as `safety`. |

### Blocked (other lanes' paths), registered `owned`

- `WEB_AUTOMATION_EXTRACT_MAX_PAGES`: the live clamp is `apps/extension/src/content/extraction/pagination.ts:34,67`, also
  `content/actions/extract/list.ts:7,315` and `domain/src/runtime/llm-evidence/structure/packet.ts:132,624`. **Until t1134 removes
  them a page follow still stops at 50 pages.** The domain half (clamp, schema maximum) is gone.
- `WEB_AUTOMATION_EXTRACT_CONDITION_KEPT_VALUES_MOST`: `content/extraction/item-filter.ts:70,74,167`. The domain half is gone.
- `WEB_AUTOMATION_EXTRACT_MAX_ITEMS`: dead; its last reader is `content/extraction/tests/list-reader/tests/reader.test.ts`.
- 330 entries in other lanes' paths are `owned`, each with its apparent class in the reason. About 81 downstream ones read as cuts (the
  t1125 caches in `llm-evidence/**` among them). When t1134 lands, its stale entries must be deleted and what stays reclassified; the
  audit names each.

### Open items for the lead

1. **Merge.** Bounds other lanes add or remove fail the audit until registered. Migration id `0045` must still be free. `contracts` and
   `fluxiq` lost exported names; version bumps are yours.
2. `service/answer-first` (t1130): for the added requirement, `attempt/rounds.ts`, `attempt/decide.ts`, `setup/setup-needed.ts`,
   `completion/check.ts` and `service/fluxnode/{run-fluxnode,result-of}.ts` were edited (listed line by line in `fix-pacing.md`); expect small
   merges with t1130. Left as it was: a saved Flow's run still passes its own step bound (`automationStudioAnswerFirstFlowRunStepBound`);
   `keep-going/next.ts` still handles `provider_unavailable` and `attempt/state.ts` still lists `asks_exhausted` (both unreachable
   now); `offline-engine/presented.ts` is the last user of `AUTOMATION_STUDIO_LLM_PAGE_BUDGET_CHARS`.
3. `apps/web`: `flow-settings-model.ts` still shows the removed default counts (2 interventions, 2 reroutes, ...), and
   `conversation/activity/history.ts` still holds 10 units of 500 events.
4. `AUTOMATION_STUDIO_PERSON_NEEDED_ASK_TIMEOUT_MS` still ends a build when nobody answers (class `timing`). A foreign adapter that throws an
   untyped error is always read as temporary, even one that carries a 401; typing it is the adapter's job.
5. `event-chunk-store.ts`: a stored chunk over 4 MB is refused, and a batch is split by event count only, so 2,000 large events could be
   refused. The bound is a storage format (`wire`); the split should be by size too.
6. Core `packages/client-gateway-websocket` `DEFAULT_LIMIT = 1_000` (outside the scanned paths) is why the extension passes
   `Number.MAX_SAFE_INTEGER`; make the count optional. `fluxiq/ui` `UnitHistory` is whole for the life of the extension's worker.
7. The rule does not see a number inside a call (`slice(0, 5)`), a function return or a regular expression. Those found by reading were
   fixed; others may remain.

### Commands run and observed results (each through the shared slots, after the last edit to what it covers)

Core (`packages/fluxiq` unless said):

- `npx tsc --noEmit -p .` at 8 GB -> exit 0 (final run).
- `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql` over the engine, components, client-gateway, recording, models, conversations,
  answer-first, result-verification, programs and the other changed runtime directories -> 706 + 80 files passed, exit 0.
- The same over `src/runtime/llm src/runtime/flow-authoring src/framework/persistence/automation/project` and the changed
  `automation-service` directories with `service/answer-first` and `service/fluxnode` -> 787 + 240 files passed; 2 stale assertions and 2 tests that
  looped for ever on a removed count (they crashed their workers), all four updated; rerun with their directories -> passed.
- After the pacing change: `src/runtime/models src/runtime/llm src/runtime/answer-first src/runtime/result-verification` -> 492 + 1 files, exit 0;
  `service/answer-first`, `service/fluxnode`, `generation-failure` -> 175 files; 110 of 112 real-sql files, the two others (a 180 s timeout, and a run ending `stopped`)
  alone -> exit 0 each; `automation-service/tests`, `public`, `environments`, `framework/tests`, `flow-bootstrap-commands`,
  `automation-activity` -> 110 + 43 files, exit 0.
- Final narrow runs after the audit fixes: 178 + 13 files, exit 0; then 26 + 4 files, all groups passed.
- `packages/contracts` `vitest run src/task-attempts` -> 9 files passed; `packages/sdk` `tsc --noEmit` and `vitest run src/client` -> 7 files passed.
- `pnpm build` in contracts, sdk, fluxiq, client-gateway-websocket, ui-components -> 0 each; `pnpm check` in contracts, sdk, ui-components,
  client-gateway-websocket, cloud, web -> 0 each.
- `node --test` over the structure-audit rule and audit tests -> 376 pass, 0 fail (15 of them `bounds-register`).
- `node scripts/structure-audit.mjs` -> "structure-audit: passed (460 warning(s), 1324 baselined)"; `.structure-baseline.json` unchanged (2 entries can be lowered).

Downstream:

- `node scripts/check/core-mirror.mjs` -> matches (93 files). Audit rule, check and live-campaign tests -> 418 pass, 0 fail.
- `node scripts/structure-audit.mjs` -> "structure-audit: passed (242 warning(s), 524 baselined)"; baseline unchanged.
- `pnpm --filter @fluxiq-web-extension/domain check` -> 0, against the rebuilt Core. Domain tests in changed directories -> 885 pass, 0 fail.
- `pnpm --filter @fluxiq-web-extension/extension check` -> 0. Extension tests in changed directories -> 740 pass, 0 fail.
- `test-contracts` -> 184 pass; `test-runner` tests beside every changed file (187 files) -> 1,108 pass, 0 fail, the 11 fix-lab could not trace included;
  after the last edits the six files touched -> 54 pass, `tsc` -> 0.

### Not verified

- No live, Lab or browser run. Memory use of the now whole histories was not measured.
- Core's and downstream's whole suites were not run (narrow checks only, as the brief and `AGENTS.md` say).
- The classes of bounds neither marked unsure nor suspicious in their reason were classified once (Sonnet) and not reviewed again; the 330 `owned` ones got a quick look.
- `ui-components` dist was built before the last test-only Core edits; its cache key says stale, its sources are unchanged.
