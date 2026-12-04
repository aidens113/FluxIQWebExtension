# t1131: adversarial review of removing fixed bounds

Reviewed: `git diff dev...HEAD` of Core (f47ba833f) and downstream (4dd43f5a4). I did not read t1131's own reports or
briefs. Read-only on source. Core paths are under `packages/fluxiq/src/` unless said.

## Outcome

Not ready to merge. 1 critical, 6 high, 10 medium, 8 low. Details of the exploitable ones (1, the hostile-site half of 2,
9, 11 and one low) are only in `C:/Users/osrs_/FluxStuff/fxwork/held-security/t1131-review.md`; this file gives the
location and the fix.

The removals are mostly right where a count simply cut data. The failures share one shape: a bound was taken away where it
was also the only thing ending a loop, and the thing named as its replacement (purse, no-progress rule, Stop, the run's
owner) does not in fact cover that path.

## Findings

### 1. CRITICAL. A validation bound was removed from retry declarations
`engine/automation/retry-policy.ts`. Scenario, evidence, inputs and fix are only in the held file, H-1. Fix before this
branch is pushed or merged.

### 2. HIGH. A do-while loop with no `most` may never end, in a build's test and in a saved Flow's replay
`engine/automation/repeat-progress/no-progress.ts` (`stoodStill`, lines ~147-163), `components/automation/control-flow/repeat.ts`,
`runtime/llm/node-tools/replay/span.ts` (do-while and while arms).
A pass "stood still" only if it stored no new row **and** every step has a diff **and** none shows a changed document, an
addition or a removal. Run directly against the function:
- 3,000 passes storing the same 20 rows, the document reloading each pass: not stopped (undefined).
- 3,000 passes storing the same rows where no diff is traced: not stopped.
So a list whose last page's Next stays pressable and reloads the same page, a page with a rotating banner or clock, or any
host that traces no diff, loops without end. A replay makes no model call: no purse, no model loop detection; only a
person's Stop, and nobody is there on a schedule. In the build's test, `passMoved` (a digest that moved) has the same hole
with no money spent. It was 50 passes by default. This is also against the rule the code quotes: "looping back to the same
step and not progressing enough times, it should count as failed".
Fix: progress is a new row, or a state digest this loop has not been in before (a seen set); a returned-to state is not
progress. A pass that cannot be observed at all is not progress either when there is no `most` (span.ts already says so
for its do-while; `no-progress.ts` does the opposite). Keep 3 in a row. More: held H-2.

### 3. HIGH. A Repeat inside any outer cycle mints steps for ever, so the 250 rule never fires
`engine/automation/iteration-allowance.ts` `granted`, last lines; `step-loop/lifecycle/route-guard.ts`.
Every Repeat body arrival grants 50 steps. An outer cycle (a While, a back edge, a handler's route) that re-enters the
Repeat once per turn and leaves it on `ended` uses 3 steps and gains 50. Measured: 100,000 outer turns, 300,000 steps,
allowance then 5,000,251 and growing. The header says such a pass "is stopped by `./repeat-progress/`", but its heads
restart at pass 1, so one-pass visits never reach three. The removed 100,000 ceiling was the only bound. The same mark
(`automationStudioRunProgressMark` counts body passes) resets the new checkpoint-route guard, so a handler route back to
a checkpoint before a Repeat or For Each is "progress" every time; `maxRoutesPerRun` (2) and `maxHandlerRunsPerRun` (12),
which ended it, now default to none. Fix: a pass grants steps only if the previous pass of that Repeat progressed
(finding 2's rule), keep the seen-state set across re-entries of the same Repeat in the same frame, and count only new
items and new states, not raw passes, in the route guard's mark.

### 4. HIGH. A saved Flow's own run is still cut at a step count
`framework/automation-service/service/answer-first/flow-run/step-bound.ts` (`DEFAULT_STEPS = 250`, `nodes * 4`) and
`flow-run.ts:265`. It always passes `maxSteps`, and `AutomationStudioIterationAllowance.after` returns at once when
`options.maxSteps !== undefined` (line 30), so neither the For Each credit, the Repeat grant nor t1131's new "steps since
progress" rule applies on the path every zero-call replay takes. A For Each with a 3-step body over 100 rows needs about
400 steps and ends "Maximum step count exceeded: 250"; the attempt then explores again. The file's comment ("A repeat
raises it for itself as it goes") is false. Pre-existing, but it is the exact bound t1131 claims to have removed
(`AUTOMATION_STUDIO_MAX_STEPS_WITHOUT_PROGRESS`), and the audit rule misses it because `DEFAULT_STEPS` has no bound word.
By reading, not by running a Flow. Fix: pass the figure as the steps-without-progress tolerance, or pass nothing; add an
answer-first flow-run test with a For Each of a few hundred rows.

### 5. HIGH. Money: calls the provider bills but Core charges at nothing are now retried for ever
`runtime/models/retry/call.ts`, `limits.ts`; `runtime/llm/harness/run.ts` (`UNBILLED_USAGE`);
`providers/anthropic/messages.ts` (the comment there says Core "keeps its conservative reservation on failure": it does not).
Driven directly: a stream that delivers `message_start` (90,000 input tokens) and then drops is
`llm.provider_network_error`, `providerInvocation: "attempted"`, no `paid`; 200 requests were sent in one call and it
stopped only because the test aborted. Each is billed by the provider and charged $0, so the purse, which every comment in
the diff names as the ending, never moves. The same for `llm.provider_timeout` in `decide.ts` (asked again without end; a
reply allowance of 128,000 tokens with a 30 s Lab timeout makes a timed-out long reply likely). On dev a call stopped at
3 attempts and 60 s; the answer-first decision could already repeat outside it, so this makes an existing hole the only
path. Fix: a call that was sent and whose cost is unknown is settled at its measured input plus what was received (or the
hold), not zero; zero only where the provider refused before generation.

### 6. HIGH. The SDK follows a dead server for ever, and abort does not stop it
`packages/sdk/src/client/follow-run.ts`, `execute-run.ts:39`. `executeRun` calls `followRun(transport, state.eventsPath)`
without the signal. Driven directly with an unreachable server: 11 s after `abort()` it was still reconnecting (13 opens,
the one stop POST failed). A program whose server is gone for good never gets an answer or an error; before, five
reconnects ended in `stream_lost`. Also `wait()` adds an abort listener per reconnect and never removes it. Fix: pass
`options.signal` (after the stop POST settles or a grace), treat a server unreachable since the last event as an outcome
the caller is told (an event or callback each wait), remove the listener, and correct `stream_lost` in `sdk-error.ts`,
`docs/fluxnodes/reference/errors.md` and `apps/web .../run-commands.ts`, which still expect it.

### 7. HIGH. The no-progress check is quadratic and synchronous
`no-progress.ts:68-92`: before every pass it canonicalises every row of every earlier pass. Measured for 20 rows a pass:
80 ms at 500 passes, 188 at 1,000, 313 at 2,000, 486 at 4,000, each one blocking the event loop; 4,000 passes is about
17 minutes of blocked process in total, for every tenant on it. It was bounded by 500 passes. Fix: keep the seen set and
the still count on the run state per Repeat, updated once per pass.

### 8. MEDIUM. Declared retries past the wait allowance are a hot loop
`defensive/retry-wait.ts` with `retry-policy.ts`. The per-node allowance (60 s) scales with the run's overrides frame,
never with the node's own declared attempts. Measured: 1,000,000 declared attempts, 1,967 of the first 1,999 wait 0 ms.
So any declaration above about 32 attempts hammers the site; each attempt is also pushed to the trace. The register calls
this bound "nothing is cut". Fix: scale with the policy's own attempts, and past the allowance wait the last wait, not 0.

### 9. MEDIUM. A paused run holds its browser and admission with no owner that ends it
`run-control/run-controller.ts`. Held H-3.

### 10. MEDIUM. Every command re-reads the whole project history
`command-ledger/store.ts` `scanRun` with `project-history.ts`. The "indexed read" covers only the run's own claims;
`assertAutomationStudioCommandHistory` then walks every claim, receipt and every `mutation_records` row, on
`openRunAdmission`, each `claimForRun` and each `consumeForRun`, inside `begin immediate`. Measured on the same schema in
memory: 4,000 claims 0.09 s, 20,000 0.37 s, 100,000 2.8 s per scan, so at least two of those per command, and a run of N
commands also re-verifies its own N each time. It refused at 4,096 before; now it just slows without end. Fix: run the
whole-history assertion once per store open (or per admission), keep the partial index check per claim, and give
`mutation_records` an index on `owner_kind` so the rest is not a scan. Also: `run_id` defaults to `''`, so a process of the
previous build writing one claim into an upgraded project makes every later run there fail `corrupt_claim_key`
permanently; a default that the misfiled index ignores, or a check constraint that fails the old insert, is safer.

### 11. MEDIUM. The model-view allowance is given to each text, not shared
`view-allowance.ts` header says a site that shares a prompt draws on one allowance. These give each field its own 20,000
tokens: `draft/step-words.ts` and `draft/control-words.ts` (one line measured at 16,000 tokens; `entry.ts:196` repeats it
for every step in every request; the deleted comment said why it was 160: "a control's visible words can be a whole
container's text"), `candidate-trial/{absorbed,check-step,interruptions,step-control,target-on-page}.ts`, and the number
of entries a step lists is no longer bounded. `modelViewFirstAndLast` keeps the last entry whatever its size. Costs money
and can push a request over the window. Fix: one allowance per request section, spent down. Held H-4 for the page side.

### 12. MEDIUM. A throw nobody named is asked again for ever, and its cause is never shown
`models/failures/contracts.ts` (`retryable: true`), `kind.ts`, `call.ts`. Driven: a deterministic `TypeError` in the
provider chain was asked 200 times until aborted. A Core bug or a broken custom model now reads, to the person, "The model
service is not answering" with no end, while the screened `thrown` account is only built when the call fails, which it
never does. `failures/disposition.ts:27-31` still states the opposite ("Nothing falls into ask again by omission"). Fix:
say what threw in the wait notice and step log each time; the identical throw (class, message digest, stack top) several
times in a row with nothing sent is not the service and should wait for a person, like the 4xx.

### 13. MEDIUM. A carried-on attempt that hits a setup refusal loses its record
`service/fluxnode/setup-attempt.ts` filters `startedAtMs >= run.startedAt`, and its header says "or was carried on".
A carried-on attempt keeps its original `startedAtMs` (`run-attempt.ts:435`, `carry-on/carried-opening.ts:52`), which is
earlier, so it is never found: the run result has no attempt, spend, acts or rows and `offline.started` is false. Fix: match
by the attempt id the run opened (or `segmentStartedAtMs`).

### 14. MEDIUM. `Retry-After` is waited in full with no limit
`retry/decision.ts`, `hint.ts`. Driven: `Retry-After: 31536000` gives one 365-day wait. It holds the run's browser and
admission; the person is told a number of seconds; and in the judge the wait extends its deadline up front. A Stop works.
Fix: past some length this is not silence but "waits for a person or a time": park the run with the time, as the setup
step does, rather than sleep on it.

### 15. MEDIUM. Memory whose owner does not end it, or grows without use
- `ui/activity-status/unit-history.ts` with `apps/extension/src/background/activity/activity-relay.ts:172`: every event since the worker started, for every run and project, copied and sent whole in each broadcast. Chrome refuses a message over 64 MiB, after which the panel's status silently stops. Owner should be the unit: drop a finished unit once Core's conversation holds it. `ui-components/.../activity-state.ts:10`, `docs/architecture/automation-studio/client-gateway.md:844` and `docs/reference` still describe the old limits.
- `action-permission-requests/gate.ts` `shown`: every distinct string shown, a whole page view per changed look, for the run; `wasShown` scans all of it.
- `answer-first/act-record/row-ties.ts`: rows and each row's every read kept, rebuilt per read. Measured: 200 rows read 1,000 times took 18.5 s in all and 280 ms per act; 50,000 rows make a 27 MB record rewritten as acts settle.
- `service/evidence/correlations.ts`: every valuable state value times every recorded action, stored (200 actions by 2,000 values is 400,000 records), was 12.
- `persistence/performance-metrics`: totals keyed by database file name, so statements times projects, for the life of a multi-tenant process; and the endpoint now returns all of it at once.

### 16. MEDIUM. The audit rule misses most cutting forms, so "none cuts" is not shown
`scripts/structure-audit/rules/bounds-register/`. Its own holes section is honest about three; larger ones are not stated:
- Inline numbers: 154 `.slice(0, n)`/`.slice(-n)` and 118 `.length > n` in `fluxiq/src` outside tests. Real cuts of kept data among them: `programs/production-runner/runtime/service.ts:110,129,192` (`slice(-100)`, `slice(0, 500)`), `background-tasks/runtime/service.ts:344`, `compute-control/runtime/service.ts:165`, `deployment-sync/runtime/service.ts:164`, `database-manager/runtime/service.ts:154`, `adaptation-projections/typed-store.ts:46` (`slice(-20)` of approval decisions), `service/fluxnode/fluxnode-run.ts:239` (`waiting.slice(0, 64)`), `panel-capabilities/parse.ts:77`.
- Names with no bound word that end or cut: `DEFAULT_STEPS` (finding 4), `REFUSED_ROUNDS_BEFORE_SETUP = 3`, `AUTOMATION_STUDIO_PERMISSION_ASK_TIMEOUT_MS`, `AUTOMATION_STUDIO_PERSON_NEEDED_ASK_TIMEOUT_MS = 300_000` (ends the work), `AUTOMATION_STUDIO_RESULT_VERIFICATION_DEADLINE_MS`, `PENDING_ASK_WINDOW = 50`, `PERSON_TURN_WINDOW = 50`, `LISTED_FLOWS = 8`. Add attempts, retries, rounds, steps, passes, pages, window, timeout, deadline, shown, listed, recent, history, count, size, length.
- Paths: Core scans `fluxiq`, `contracts`, `sdk` only. `apps/web/src` (1,569 files), `packages/cloud`, `ui-components`, `client-gateway-websocket` are not scanned; `apps/web/.../conversation/activity/history.ts:20` still has `{ units: 10, eventsPerUnit: 500 }`, the very cut removed from the shared package.
- `Number.MAX_SAFE_INTEGER` stands in for "no count" (`outbox.ts`, `EVIDENCE_UNCAPPED`, `llm-execution-settings.ts`), invisible to the rule.

### 17. MEDIUM. Register entries that are wrong or copied
Core 671 entries, downstream 551. 254 downstream and 76 Core are `owned` (one third); 20 Core and over 50 downstream of
those say "apparent class cuts", so the branch does not show that none cuts. 44 Core entries share one reason and 27
another; 73 downstream share one. Wrong ones found:
- downstream `MAX_RUN_PROVIDER_CALLS`: reason says it "must be removed together with Core's limit, which is registered as cuts". Core's is removed; this still refuses a detail with more than 250 lines, and its doc comment now sits on `GRAPH_VIEWPORT_PAGE` (`existing-fluxiq-control.ts:516-523`).
- `AUTOMATION_STUDIO_MAX_NODE_RETRY_WAIT_MS` (timing, "nothing is cut"): finding 8.
- `RETRY_AFTER_MAX_MS` in `obstruction/read.ts` (timing, "upper bound"): a longer stated wait is dropped entirely, so the run retries at once.
- `AUTOMATION_STUDIO_REPEAT_NO_PROGRESS_LIMIT` (rule): quotes the user for behaviour it does not deliver (finding 2).
- `AUTOMATION_STUDIO_CONVERSATION_INTERPRET_LIMITS.deadlineMs` (timing, "ends no run"): it is what ends the asking, so it ends something.
- `migration-cutover.ts maxFiles` (safety, "refuses"): the code at that name slices and breaks; check that the caller refuses.

### Low
18. `conversations/instructions/interpret.ts`: distinct unreadable answers are asked again with no wait, each a paid call, until 24 s; was 3. Use the same pace as the decision loop.
19. Wait notices: `automation-activity/observer.ts` still says "If that keeps happening, the build stops" for unusable replies, which is no longer true; `attempt/state.ts:108` still names `asks_exhausted`.
20. `recording/client-gateway/bridge.ts`: `automationStudioActionSender` runs after the command was sent and `session()` throws on an id not in the snapshot; a throw there leaves `response.result` unobserved. Attach a catch, or look the sender up first.
21. Downstream `domain/src/runtime/state-refs`: what a ref keeps is found through a `WeakRef`, so when Core holds only a copy of the ref the answer depends on garbage collection. `attemptLife` is shared by all runs of the process: another run's `begun` drops this run's just-diffed captures, so `observeRuntimeRepeat` can answer "missing" under load and a repeat goes uncounted. Give each run its own life object.
22. `core-pages/cursor-pages.ts` and the three thread readers end only on an immediate cursor repeat; a two-step cursor cycle never ends. Keep a set.
23. `automation-relay.ts listAutomations`: one Flow that never ran makes every list read page through the project's whole run history, 100 at a time.
24. `proposal-candidates.ts` `following`: a fresh slice per call, quadratic on a long recording.
25. Held H-5.

## Checked and found sound

- Gateway sessions (`sessions.ts`): an unauthenticated peer owns nothing; unowned ended sessions stay at 1,000, dropped ids at 10,000; a trusted client keeps only what ended since it was last ready; revoked, replaced or expired trust releases at the next end. `isScoped` now survives a drop, which is stronger than before. `requireReady` still refuses a dropped id.
- Credential rechecks (`credential-attempts.ts`): the 8-in-15-minutes rule and lockout are unchanged; eviction can no longer end another session's lockout; released by window.
- Pairing limits, gateway frame and rate limits, request and reply byte bounds, provider response bounds, credential-in-request and credential-in-reply checks, IAM and audit, model-key release: not touched by the diff. Every key release failure reaches `provider_secret_unavailable`, so a revoked, disabled or denied key waits for a person and is not retried.
- Permission gate: name still must have been shown; control name bound at the request is unchanged; records kept whole only lengthen the record.
- 401, 403, other 4xx and an empty balance are asked once in the answer-first decision and the judge; `kind.ts` table read against `disposition.ts`.
- Stop and service close end every provider wait in builds (`service.ts:1374` puts closing, build and caller signals on each call; `closing-cancellation.ts`; `wait.ts` also takes the run's signal); timers past 2^31 ms are split. All harness calls go through that one method.
- Pacing: rounds, unusable decisions, judge re-asks and `not_judged` all wait on the one schedule; the 1 s to 60 s doubling, jitter bounds and override checked by running it.
- Judge: waits are left out of its deadline only with a signal; call time still counts, so its deadline ends real timeouts. The decision and judge purse holds use the measured reply reserves, not the new 128,000.
- "First attempt plus 3 retries": floor of 4 intact for every path, `maxRetriesPerAction` still cannot lower it; removing the 5-minute run allowance restores attempts rather than removing them; lasting acts are still not repeated when uncertain.
- Purse arithmetic, cost windows and the tokens-per-run checks unchanged; `maxCallsPerRun` still infinite by policy.
- Loop detection constants and ladder untouched; unreadable-reply repeat still reaches the ladder; the 4xx-as-unanswered worry does not hold (a 4xx is thrown as the refusal before the evidence loop sees it).
- Command ledger semantics: same refusals as before for misfiled, orphaned, malformed or unsettled rows; a claim of the run whose column disagrees is found by the partial index; primary key and idempotent mutation still prevent a second send. Migration 0045 runs on a populated schema (tested in SQLite with 4,000 to 100,000 rows), no trigger conflicts, id is next in order. What is given up: other runs' proof digests are no longer re-verified on each scan.
- Act record: rows are never dropped now; no duplicate or reorder found. Late results deduplicate on closed values, so a client cannot grow them freely.
- `sustainable-pace` new `holds` is equivalent on sorted starts; 16,000 starts cost 288 ms per refusal.
- Walks made unbounded (`guarded-group`, `recovery-chain`, `step-strings`, JSON walks) carry visited sets and end.
- Outbox: byte budget still bounds it and declares losses.
- Lab evidence and log bounds: run-scoped; disk is only bounded by artifact cleanup, acceptable for a local tool.

## Commands run and observed results

All from a scratch directory, bundling the reviewed modules with the repo's esbuild; no build, typecheck or suite run, so
the heavy gate was not needed.
- `node iter.cjs` -> `outer cycles 100000 steps 300000 maxSteps 5000251`; pass checks 80/188/313/486 ms; reloading page and no-diff loops both `undefined` (findings 2, 3, 7).
- `node retry.cjs` -> zero-wait count 1967 of 1999 (8); finding 1's output is in the held file.
- `node drop.cjs` -> 200 requests sent, waits 1000..60000, `paid undefined`; deterministic throw asked 200; `one Retry-After wait (days) 365` (5, 12, 14).
- `node sdk.cjs` -> `still reconnecting 12 s after start, 11 s after abort opens 13 stop posts 1` (6).
- `python led.py` -> one scan 0.091 / 0.37 / 2.784 s (10).
- `node ties.cjs`, `node pace.cjs`, `node rt.cjs` -> figures in 11 and 15.

## Not verified

No test, typecheck, audit or browser run. Finding 4 was read, not run through the engine. I did not read every one of the
153 changed Core test files, the 88 downstream source files beyond their diff, or each of the 1,222 register entries (I
read the classes `rule`, `threshold`, `timing`, `model-view` and grouped the rest by reason). Not checked: real heap growth
on a long hosted run, whether a host-side idle rule ends a paused run, `AbortSignal.any` retention on a long-lived closing
signal, and the web panel's handling of the removed `expiresAt`.

## Open questions or contradictions found

- "No arbitrary limit ends a run" and "looping without progressing enough times counts as failed" are both the user's. The branch satisfies the first by weakening the second; findings 2 and 3 need a progress rule, not a number.
- The purse is named as the ending for a failing provider, while a failed call is charged nothing (t966). One of the two must give.
