# t1130 t1125 follow-ups, round 2: supervisor report

Core `fxwork/t1130/!FluxIQ`, downstream `fxwork/t1130/!FluxIQWebExtension`, branch `task/t1130-followups-round2`. Nothing committed.
Neither `service/fluxnode/run-context/attempt-request.ts` nor `service/answer-first/result-processing/task.ts` was edited (t1134's).
No file in the brief's must-not-touch list was edited. `service.ts` has one changed line (1444, below).

## Outcome by item

1. **Replay of a Flow whose work is already done: done.** `completion/check.ts` refused an action-only replay whose one act was passed over
   as `already_in_state` as "nothing to judge", before the developer's check was asked. Such a state now counts as something to check
   (`completion/states-held.ts`). With a check it ends `achieved` with 0 model calls. Two guards added on review: a state held counts
   nothing where nothing checks (judge off and no check), and a run that pressed nothing never proves the Flow
   (`completion/whole-run.ts`), so it cannot be applied or make later replays stand unjudged. With `judge: "auto"` and no check: 1 judge call
   until a run that really pressed was judged yes, then 0. Phase 2's exact changes are in `r-replay.md`, "For environment phase 2".
2. **Withheld secrets: done.** A restarted run whose record withheld secrets reads `waiting_for_person` with a handle and plain words, and
   never `failed`. Resume takes `secretInputs` (contract, SDK, `POST /runs`), checks them, and carries the same task on in the same act
   scope. The cut-off first version had seven defects, all fixed (second restart lost the mark, a pipeline's first record held its secrets,
   an idempotent repeat was refused, and others: `s-secrets.md`). `fluxiq.resume` also threw on success for a FluxNode with no declared
   outputs; it now gives `outputs: null`. I added the three reference-doc rows and fixed the one trimming line it left.
3. **42 unported Core tests: done**, through one harness (`service/fluxnode/tests/harness/fluxnode-harness.ts` on `library-lane.ts`).
   Every old file has a row saying ported, dropped (with the code that shows the subject gone) or covered elsewhere: `p1-port.md` (27
   files), `p2-port.md` (15). Guards: `request-prefix.test.ts` drives a FluxNode run through the real provider adapter;
   `prior-nodes/service-wiring.test.ts` has no path that reaches the old wiring, so it pins that no run gets a rerun authority (open item 3).
4. **The judge's before page: was missing, fixed.** The trail's saved semantic checkpoint (no page) replaced the attempt's own before
   reading. The page is now kept in memory beside it, so the judge's request holds `witnesses.before` and `endView`. Cause was in Core, not
   the downstream page channel as t1125 guessed (`j-judge-before.md`).
5. **`captureSanitizedFailureEvidence`: not removed, reported.** It lives wholly in `domain/src/runtime/llm-evidence/**` (tools.ts:428,
   `runtime-contract/runtime.ts:127`, `tests/tools.test.ts`, `tests/renamed-save-override.test.ts`), which environment phase 2 owns.
   `domain/src/runtime/adapter.ts:19` mentions it in a comment.
6. **Plain vitest: done** (`v-vitest-groups.md`). The premise did not reproduce: a plain run already ran real-SQL files. The real holes were
   a one-group run whose filters match the other group, and a plain run of both at full concurrency. Such a run now refuses, naming the
   grouped command (design b); any single file of either group still runs. Same guard in `apps/web`.

## Workers

| Worker | Tier | Outcome |
| --- | --- | --- |
| r, then r2 | Opus | cut by the login expiry, finished by r2; reviewed the whole diff and proof myself |
| s, then s2 | Opus | cut, finished by s2; reviewed the whole diff |
| j-judge-before | Opus | done; its directories re-run by me |
| p1, then p1b | Sonnet | 27 files; one red it left is fixed (below); re-run by me |
| p2 | Sonnet | 15 files and the guards; report placeholders filled by me |
| v-vitest-groups | Sonnet | done; web checks re-run by me |

Six lanes against "about five"; the extra dispatches are continuations after two cut-offs (login expiry, spend limit). No tier escalation.

## Integration changes I made

- Removed a mutation (`true ||`) the cut-off worker r left in `completion/check.ts`.
- Moved the harness into `service/fluxnode/tests/harness/` (25-file rule) and two one-file test groups up a level; fixed imports.
- **`service/flow-bootstrap-commands/creation-purse.ts` (and `service.ts:1444`):** the red p1b left in `flow-purse-chain` was a product
  defect. In a Lab-scoped run an answer-first attempt runs under the Flow's purse, which records every call, but the chat's reading was
  carried in the attempt's own purse and never put in the Flow's record. It now is, once per attempt (a carry-on's is not added again).
  New unit case in `tests/creation-purse.test.ts`.
- `run-store/restore.ts`: the kept words are trimmed in the contract's units. While editing it I emptied the file with a failed script and
  rebuilt it from HEAD plus the saved diff (3630 bytes, the size it had), then applied the edit; the restart tests re-ran after.
- `docs/fluxnodes/reference/{http-api,errors,sdk-connect}.md`: `secretInputs` and its issue codes.
- Deleted `apps/web/vitest.config.ts.timestamp-1796211755677-*.mjs`; no other such file exists.

## Commands run and observed results

Every heavy step ran through the shared slot, on the final code (the first two before my last one-line edits, which the later runs cover).
In Core `packages/fluxiq` unless said; tests with `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <dirs>`.

| Step | Observed |
| --- | --- |
| `service/fluxnode` (whole, `phase-c/tests/chat-turn-runs` included) and `server/fluxnode-api` | 30 files / 168 tests; real-sql 38 / 163; all passed |
| `answer-first/{attempt,completion,witnesses,apply-proven,trail}`, `runtime/result-verification` | 160 / 1091; real-sql 15 / 63; all passed |
| the ported directories (`command-*`, `datasets`, `project-parts`, `run-detail-read`, `summaries`, `tests/{refuted-result,service-adaptation,service-flows,...}`, both guards) | 28 / 229; real-sql 56 / 341; all passed, `flow-purse-chain` included |
| the 7 program-level ports and `service/flow-bootstrap-commands/tests` | 7 / 64; real-sql 10 / 36; all passed |
| `framework/environments/offline/tests/engine-in-fluxnode-runs.test.ts` | 6 passed |
| `tests/test-group*` ; `node --test scripts/tests/vitest-groups.test.mjs` | 16 passed ; pass 5 fail 0 |
| `tsc --noEmit` (8 GB) | exit 0, no error |
| contracts: `tsc`, `src/fluxnode` tests | exit 0; 224 passed |
| sdk: `tsc`, tests | exit 0; 135 passed, 2 skipped |
| Core `node scripts/structure-audit.mjs` | `structure-audit: passed (456 warning(s), 1325 baselined)` |
| Core library rebuild | exit 0 |
| downstream `test-domain.mjs toggle-offline-proof ten-scenario-offline-proof judged-lasting-act` | tests 4, pass 4: exploring 4, engine 0, replay 0, imported 0, `alreadySavedReplay {"status":"achieved","path":"replayed","modelCalls":0}`; every other count unchanged |
| new Core proof `fluxnode/tests/already-done` | 6 passed: `{"status":"achieved","path":"replayed","modelCalls":0}` |
| downstream structure audit | `structure-audit: passed (243 warning(s), 524 baselined)` |
| `apps/web`: one marked file, plain `vitest run` ; grouped ; `tsc` | 8 passed ; 4 and 14 passed ; exit 0 |
| red for item 2 (restore to `failed`) then restored | run-store 2 failed of 10, restart 4 failed; green after: 10 and 7 passed |

One accident: a filter of `tests` in a vitest command matched every path and started the whole Core suite (parallel group, about 10 minutes). I
stopped it; no FAIL had printed.

Baseline before any edit (same two downstream proofs): exploring 4, engine 0, replay 0, imported replay 0;
`alreadySavedReplay {"status":"stopped","path":"replayed","modelCalls":1}`.

## Public API changes (for versions)

- `@fluxiq/contracts`: `fluxNodeRunRequestSchema.secretInputs`; `run_request.secret_inputs_without_resume`.
- `@fluxiq/sdk`: `ResumeOptions.secretInputs`; `outputs: null` for an achieved run of a node with no declared outputs and no data (it threw);
  `startFlowRun` takes no `secretInputs`.
- `fluxiq` / HTTP: `POST /runs` takes `secretInputs`; issues `resume.secret_inputs_needed`, `.secret_inputs_kept`, `.secret_input_missing`,
  `.secret_input_unknown`, `.secret_input_changed`; such a run reads `waiting_for_person`, never `failed`.

## Open items for the lead

1. **Chat and panel cannot give secrets.** `packages/ui-components` (must not touch): `chat/fluxnode/outcome.ts` shows the wrong words for
   this wait; `chat/ports/fluxnode.ts`, `chat/fluxnode/sdk-port.ts`, `results-port.ts` have no `secretInputs`. Downstream carry on drops it in
   `relay-fluxnode-run.ts` (`startBody`), `shared/protocol.ts`, `panel/chat/transport/ports/results/run-again.ts`. Nothing breaks today.
2. **A person's stop, pause and resume are no longer written to the run's trace episode** (only `ask_answer`, `conversation-port.ts:132`); the
   callers went with the removed handlers in t1114 phase B. And a stopped run's final activity event carries `final` but no `stopped`.
3. **Dead code:** the `rerunAuthority` chain (`service/execution-authority/create.ts`, `loop-configuration.ts:102`, `evidence-loop.ts:137`,
   `service.ts:1452`, `runtime/llm/prior-nodes/**`, about 1,200 lines) is unreachable; it crosses the evidence loop, so it needs its own unit.
   `AutomationStudioParkedRunExpiry.cancel` has no caller.
4. **`flowDraftGuide`** (`request-messages.ts:165`) appears from the second request and shifts the window once: one provider cache miss per
   run. `request-prefix.test.ts` allows exactly that one; moving the guide into the constant head removes both.
5. **`attempt-store/outcome-of-record.ts`** reads a held-only replay of a never-proven Flow as `ready`; the task memory says not proven. A row
   cannot tell a proven Flow from an unproven one, so the row must carry what the memory decided. Not a small change; left.
6. **FluxNode replay run detail:** p2 saw a replay whose press failed leave no `actionAttempts` in any stored detail it read. Not traced.
7. `@fluxiq/ui-components` and the panel's settings screen were not touched, so nothing there was checked.
8. An unchecked, unjudged action-only FluxNode (`judge: "off"`, no check) whose act is already done still asks the model, by design: nothing
   confirms the state. The one line to change is `const statesHeld = unchecked ? 0 : ...` in `completion/check.ts`.
9. On-record replays have status `achieved` with verdict label `unverified` (`fluxnode/result-of.ts`, predates t1130).
10. Rule slips: r2's first restore of a mutation did not apply (found by `git diff`, fixed); p2 used `sed -i` twice on its own new files; I
    used shell edits (`sed -i`, python) for imports and one of them emptied `restore.ts` (rebuilt, above).

## Not verified

Live extension or browser; any live model run; the extension and domain type checks (no downstream source changed);
the panel with a waiting-for-secrets run; Core restart in the middle of an attempt for item 4.
