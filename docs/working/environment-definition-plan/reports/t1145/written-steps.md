# t1145 / written-steps (worker-heavy): WD-6, the exploring run of a Flow with a secret input finishes

## Outcome

Done.

- Situation `secret-input-on-resume`: row "3 resumed with the secret" passes (achieved, explored, oracle ok). Row 4 still passes (replayed, 0 calls).
- `--world orders --runs 2`: sign-off run 1 passes (achieved, explored, 5 decisions, oracle ok). Run 2 passes (replayed, 0 calls).
- Every other orders row that passed before still passes.
- The held row "6 the first passphrase is in no file" is now pending on held finding WD-H1. It was not pending before, but only because row 3 never typed the passphrase. Details are under Open questions.

## What changed and why

1. **Root cause, verified before editing.** `framework/environments/evidence/run-node/statement.ts` tied `replay` to the draft facts of a call that ran (`...(views === undefined ? {} : { replay: {}, ...facts })`).
   - So an environment's written step had `ranWith` but no `replay`.
   - Core's draft contract says a written step carries both (`runtime/flow-authoring/draft/step.ts:455-462`; `docs/architecture/automation-studio/flow-authoring.md:179-187`).
   - So `core.run_flow` refused a draft made only of written steps with `run_flow.nothing_to_run` (`run/flow.ts` `replayable`).
   - The build loop's dry run also skipped any draft that held such a step (`dry-run.ts` `automationStudioFlowDraftReplayable`).
   - The web domain's written step already carries `replay`.
   - **Fix:** every statement now carries `replay: {}`, and the type makes it required. An environment declares no way to put its client back, so every step, run or written, can be run again with nothing to put back. The draft facts stay only on a call that ran. The header was rewritten to say this.
   - `replay-call.ts`: the one other hand-built statement (a replayed step that reached a person) now gives `replay: {}`. The required type showed it was missing. Nothing in the replay or forward-run paths reads a replay answer's `draft` (grep of `node-tools/replay`, `node-tools/run`, `answer-first/flow-run`), so this changes no behaviour.
   - **New test** `run-node/tests/written-runs.test.ts` (parcel-lockers fixture, the real environment runtime), with 3 tests:
     - a written step's draft is exactly `actionId, effect, input, proposes, ranWith, replay, written`, and nothing is sent;
     - an `$input` binding stays a binding in both `input` and `ranWith`, never a value;
     - a draft made only of a written step is run by `automationStudioLlmRunFlowBinding` (`core.run_flow`) through the environment's own replay. It answers `core.run_flow.ran`, `passed: true`, and the client gets exactly one `lockers.press` on `r-release`.
2. **Harness, `worlds/orders/tasks.mjs`, sign-off only.**
   - `simulate` now writes the passphrase step and the button step, then runs the Flow forward with `core.run_flow` from the passphrase step's draft number (`draftStep(request, "write-passphrase")`, as `receipt-each` does), then completes.
   - The comments now say a written step does nothing until the Flow runs it, and that Core puts in the passphrase by name.
   - Its `pendingOn` is removed.
   - `situations/secret-input-on-resume.mjs`: removed the `WD6` constant and row 3's `pendingOn: WD6`. Row 4 had no mark left.
3. **The model's wording, `runtime/llm/node-tools/run/node.ts` `WRITE_DESCRIPTION`.** It no longer says "the test runs it".
   - It now says: "it does nothing until the Flow runs it, so run the Flow over it with core.run_flow before you count on what it does"; and "running the Flow acts on exactly the items the Flow selects, and nothing is done that the Flow would not do".
   - The wording is generic and mirrors no task. It is true in both loops: answer-first has no dry run and runs a written step only through a forward `core.run_flow`; the build loop (dry run on) also offers `core.run_flow`.
   - So `harness-options/binding.ts` needed no flag and is unchanged.
   - `tests/run-node.test.ts` now checks the new words and that the property never says "test".

## Commands run and observed results

All heavy steps ran through `heavy-slot.mjs run t1145-written --need-gb 3`.

- **New test:** `npx vitest run .../run-node/tests/written-runs.test.ts` gave 3 passed.
  - The first try failed only on my own wrong field name (`action` instead of `actionType`). The run itself passed and sent the press.
- **Mutation, statement:** with HEAD's `statement.ts` in place (copied in and restored inside one slot; `diff -q` printed "same"), 2 tests failed:
  - "can be run again..." failed with `expected {...} to match object { written: true, proposes: true, …(1) }`;
  - "is run by a forward run..." failed with `expected { …(4) } to match object { …(2) }`, which is the `nothing_to_run` answer.
  - Restored, all 3 passed.
- **Mutation, wording:** with HEAD's `node.ts` in place, 1 failed: `expected 'true: write this step into the Flow w…' to contain 'it does nothing until the Flow runs i…'`. Restored, "restored-same".
- **Narrow tests:** `npx vitest run run-node.test.ts run-flow.test.ts` gave 19 passed.
- **Build:** `node scripts/build-cache/cli.mjs contracts:build sdk:build fluxiq:build client-gateway-websocket:build`.
  - The first try failed with TS2345 at `replay-call.ts(246,51)`: `replay` was missing from the hand-built statement. That was fixed as above.
  - The second try passed: fluxiq built and stored; the others were reused.
- **tsc:** `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` (fluxiq) exited 0 with no output.
- **Secret situation:** `node scripts/any-environment/run.mjs --situation secret-input-on-resume --out scripts/any-environment/runs/t1145-written-secret-1` gave 7 rows: 6 passed, 0 failed, 1 pending.
  - Row 3 was achieved, explored, confirmed by check, 5 decisions. Its acts were `enter(fzk1, [typed text withheld])` then `press(bzk1)`, oracle ok.
  - Its steps were `show_more`, `set_result_processing`, `written`, `written`, `core.replay.replayed` twice (the forward run), then the forward run's closing look.
  - Row 4 was achieved, replayed, 0 calls, oracle ok.
  - Row "6 the other passphrase" passed. Row "6 the first passphrase" is pending on held finding WD-H1.
- **Orders world:** `node scripts/any-environment/run.mjs --world orders --runs 2 --out scripts/any-environment/runs/t1145-written-orders-1` gave 14 rows: 13 passed, 0 failed, 1 pending.
  - sign-off 1: achieved, explored, 5 decisions, ok. sign-off 2: achieved, replayed, 0 calls, ok.
  - Compared with t1140's `runs/wd-orders-5` and `wd-orders-4`:
    - refund-part, weigh-parcel, reprint-slip, list-waiting and receipt-each pass as before.
    - hold-and-back run 1 is still pending on WD-7, which is not mine. Its run 2 is now achieved on replay ("passed (marked pending)"); in t1140 it stopped.
- **Vitest groups:** `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/llm/node-tools src/framework/environments/evidence`:
  - parallel: 78 files, 700 tests passed;
  - real-sql: 1 file, 2 tests passed;
  - "all groups passed".
- **More vitest groups:** the same groups over `src/framework/environments/tests src/framework/environments/register`, because a written step now meets the dry run's contract too:
  - parallel: 3 files, 312 tests passed;
  - real-sql: 3 files, 21 tests passed.
- **Structure audit:** `node scripts/structure-audit.mjs` printed "structure-audit: passed (474 warning(s), 1279 baselined)" and exited 0. None of the warnings names a file I changed.
- **Secret search, my own:** `grep -rlaF` of both passphrases over the whole `t1145-written-secret-1` folder (83 files: model requests, step files, saved Flow, recordings, engine data) found only `project.sqlite`.
  - A read-only `node:sqlite` scan (value masked) found it in one place: `client_gateway_trace_events.event_json`, the `server.execute_action` envelope of the exploring run's typed step.
  - It is not in the draft, a step, a model request or a recording. The draft and steps hold `{"$input":"passphrase"}`.

## Not verified

- A live model, or a browser. Neither was used.
- The full suites, and `run.mjs --all`. They were not in my acceptance.
- Whether a real model follows the new `write` wording. Only the simulated one was run.

## Open questions or contradictions found

1. **WD-H1 now shows on the first passphrase too.** Row 3 now really types the secret, and the exploring run's gateway trace stores the outbound action message whole. This is exactly the place the held file records (`client_gateway_trace_events`). Its owner is the t1140 worker (`persistence/.../gateway-trace/**`, `flow-recordings/trace-operations.ts`); I did not touch it. Details stay in the held file.
2. **A new defect, outside my paths: the forward run's closing look is refused for environments.**
   - `run/flow-part.ts` `pageAsItStands` calls the loop's opening tool as `<callId>.look` with `{}`.
   - The environment's `core.show_more` (`framework/environments/evidence/show-more/call.ts:21`) answers a look only under Core's opening call id (`automationStudioLlmEvidenceIsOpeningCallId`). So it answers `core.show_more.invalid` ("Give a run id, a startIndex and an endIndexExclusive.").
   - The forward run's answer then says `pageNotRead`, and after `core.run_flow` the model is not shown the view as it stands.
   - Seen in `runs/t1145-written-secret-1/situation.secret-input-on-resume/run-1/steps/0007-tool-core.show_more/result.json`.
   - Changing the look's call id to an opening id from `flow-part.ts` is not safe: a domain may treat an opening call as an arrival. The fix belongs where Core marks its own non-opening look, or in show-more's rule. Neither is mine.
3. Core's tool words still say "page" in `run/node.ts` (`DESCRIPTION`) and `run/flow.ts` (`FORWARD_DESCRIPTION`). That is web wording in Core. I added none and changed none; it is the phase-0 audit's to remove.
