# t1145 / twins-secret (worker-heavy): WE-3 and WD-6

## Outcome

Partial.

- **WD-6:** Core's part is fixed. `act-effect.ts` no longer calls an act on a node that keeps a secret `unknown` by default. It is judged by its views like any other act. The harness rows still do not pass, for two causes in files I do not own (below).
- **WE-3:** Blocked, no edit. The cause is not in `act-identity.ts` or `already-done`. It is in the act record (`runtime/answer-first/act-record/record.ts`), which I do not own. A probe proves this.

## Root causes, with file:line

### WE-3: twin lines (33 and 133) are one act

- **The skip is not the engine ledger.** In the reproduction, line 133 is refused at forward-run pass 4 with `attempt.act_already_done`. That code is from the act record's gate (`runtime/answer-first/act-record/gate/act-gate.ts:63,116`), not from `step-loop/already-done.ts` (`executor.act.already_done`). Evidence: `runs/t1145-before-twins/records.pause-twins/run-1/steps/0012-tool-core.run_node/result.json`. The later "flow" steps 0017-0031 are the offline engine's run, whose 4th pause ends `missing_transition` because the forward run never sent line 133.
- **The engine ledger already tells the twins apart.** `act-identity.ts:84` keys a row by `automationStudioRowOwnFields`. That drops only keys matching `/^\$|handle|evidence/` (`progress/minted-field.ts:2`). The read's node column is `row: {rowNode: {attributes: {..., line}}}`, and no key there matches, so `line` stays in the key. The defect report's "Where" is wrong on this point.
- **Cause, in `runtime/answer-first/act-record/record.ts`:**
  - The forward pass call carries no row. A records action node has no `item` input, so `takesRow` is false and `item` is not sent (`runtime/llm/node-tools/replay/span.ts:485`, `replay.ts:268`).
  - So `admit` has no row. `foreseenOf` (`record.ts:552-561`) reads the call by its foreseen words ("Lund Glass Works 23", plus the item sentence). Those words fit both twin rows, so `namedSame` holds row 33.
  - `matchesForeseen` (`record.ts:760-766`) then matches line 33's landed act on `sameWords`. `namesAnotherRow` returns false because `pressed.length > 1` (`record.ts:528-533`).
  - The forward stage answers `ALREADY_DONE_CODE` (`act-gate.ts:116`).
  - The call's own target, the row's node with its exact `line`, is ignored on this path. Yet `AutomationStudioAttemptActKnownTargets.rowsOf(forms)` (`targets/known-targets.ts:140-147`) can tie that node to exactly one row of the read. Rule 1 of `same-row.ts:13` says two rows of one read are never one row.
- **Probe** (a temporary vitest file, deleted after use). The kiosk task harness with a records-like environment: three rows, lines 33/102/133, 33 and 133 alike but for `line`, run through the gate as forward passes (`replay: "step"`, target `{rowNode}`):
  - `33: rowDone=false code=core.replay.replayed`
  - `102: rowDone=false code=core.replay.replayed`
  - `133: rowDone=false code=attempt.act_already_done sent=2 before admit(no foresee)=run admit(with row)=run`
  - So only the foreseen-words path refuses. `admit` with the row carried, or with no foresee, lets line 133 run.
- **Where a fix belongs (not mine to make):**
  - (a) In `record.ts`, let the row the call's target node is the node of (`targets.rowsOf(identity.forms)`) name the pressed row, ahead of words that fit several rows; or
  - (b) in `span.ts` / `replay.ts`, have the forward pass hand the gate its row whether or not the node takes `item`.
  - The record's own `admit(..., row)` already answers `run`, which points to (b) as the narrower change.

### WD-6: an act on a secret field is never settled

- **Core's part (fixed).** `framework/environments/evidence/run-node/effect/act-effect.ts:20` (before) returned `unknown` whenever a target kept a secret, without reading the views. Views carry a secret's name and never its value (the client drops it; Core drops it again at its door; `reading.ts:16` compares the `secret` name list). So a change elsewhere on the node or in the view, or the secret appearing or going, is honest evidence, and reading it exposes nothing.
- **`call-outcome/did.ts:46` is not on this path. I left it unchanged.** It applies only where an environment's own `result` reading says something other than what the client said. The orders environment defines no `result`, and the default passes the client's status through (`contracts/.../validate/default-result.ts:5`). Changing it would weaken the rule without changing WD-6.
- **Blocker 1 (not mine): the client library refuses the orders world's own view.**
  - `packages/client-gateway-websocket/src/environment-client/view-check.ts:28-31` (`environment_client.secret_shown`) refuses a node that marks secret an attribute the environment shows.
  - The orders passphrase field marks `value` secret, and `orders/environment.mjs:35` shows `value`.
  - Once the field holds text, `create-environment-client.ts:231-232` answers the typing `unknown` (`environment_client.view_refused`). Core reads that as a lost answer (`client-gateway/service/action-result-reading.ts:54`), and the step ends `client_gateway.answer_lost`, "Outcome uncertain", run stopped. Every later view update is refused too.
  - Proven with the built library: `environmentClientViewIssues(ordersEnv, {fzk1 filled, secret:["value"]})` returns `[{"code":"environment_client.secret_shown", ...}]`.
  - This contradicts `docs/architecture/environments.md:286-287` ("An attribute is shown only when it has `showToModel: true`, the node has it, and the node has not marked it secret"), which allows a shown attribute to be secret on one node.
  - Either the library check goes (the docs' contract), or the orders world keeps the passphrase in an attribute it does not show. The supervisor decides which.
- **Blocker 2 (not mine): written-only steps cannot complete.** Run 1, and row 3 "resumed with the secret": the simulated model writes both steps (`write: true`, passphrase bound by `$input`) and asks to complete. Core refuses with `answer_first.nothing_to_judge` (`framework/automation-service/service/answer-first/completion/check.ts:144`), so the Flow is never run. I did not trace this further.

## What changed and why

- `CORE/packages/fluxiq/src/framework/environments/evidence/run-node/effect/act-effect.ts`
  - Removed the secret guard from the early `unknown` return.
  - The views are now compared as for any act: `changed` when they differ.
  - Views that read the same give `unknown`, never `nothing`, when a target keeps a secret (`withheld`), since the act may have changed only the withheld value. This keeps the hold on a lasting act whose effect is truly uncertain: `live-call.ts` and `replay-call.ts` treat `unknown` exactly as before.
  - Header updated.
  - No cap, wait or special case. The one extra look (`environmentNextView`) is the same one every act already gets.
- `.../effect/tests/act-effect.test.ts`: a new `describe` with three tests (a change elsewhere on the screen, the secret coming or going, same views give `unknown` beside a plain field giving `nothing`), and a `codeKept` screen built from `lockerScreen`.
- Harness `pendingOn` reasons rewritten to the traced causes, labels unchanged:
  - `scripts/any-environment/worlds/records/tasks.mjs` (pause-twins). Its replay fails from WE-3 and WE-4 both, not WE-4 alone, so it stays on WE-3.
  - `worlds/orders/tasks.mjs` (sign-off).
  - `situations/secret-input-on-resume.mjs` (the `WD6` mark and its comment).

## Commands run and observed results

All heavy steps ran through `heavy-slot.mjs run t1145-twins --need-gb 3`.

- **Probe (WE-3), then deleted:** `vitest run .../effect/tests/zz-t1145-probe.test.ts` printed the three lines quoted above.
- **Effect tests:** `vitest run .../effect/tests/act-effect.test.ts` gave 15 passed.
- **Mutation, the old secret guard put back:** the two new `changed` tests fail (`expected 'unknown' to be 'changed'`).
- **Mutation, the `withheld` rule taken out:** the third test fails (`expected 'unknown'`, received `'nothing'`). The fix was restored after each run.
- **Vitest groups:** `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/framework/environments/evidence/run-node`. parallel: 22 files and 206 tests passed. real-sql: no file in this directory, "all groups passed".
- **tsc:** `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` exited 0 with 0 `error TS`.
- **Build:** `node scripts/build-cache/cli.mjs contracts:build sdk:build fluxiq:build client-gateway-websocket:build` exited 0, all four rebuilt. It includes other workers' in-flight files.
- **Secret situation:** `--situation secret-input-on-resume --out runs/t1145-secret-1` gave 4 passed and 3 pending, as before.
  - Row 3 "stopped": `nothing_to_judge`.
  - Row 4 "stopped": `orders.enter failed client_gateway.answer_lost`, then `check_no`.
  - "6 the other passphrase" is pending on held finding WD-H1, which is not mine.
- **Sign-off:** `--world orders --task sign-off --runs 2 --out runs/t1145-signoff-1` gave 2 pending. Run 1 `nothing_to_judge`. Run 2 `client_gateway.answer_lost`, then `check_no`.
- **Twins:** `--world records --task pause-twins --runs 2 --out runs/t1145-twins-1` gave 2 pending, the same as before.
  - Run 1 paused [33,102,118,172,208,210]; step 0012 is `attempt.act_already_done`.
  - Run 2 shows `records.type.no_effect` (WE-4 area).
- **Structure audit:** `node scripts/structure-audit.mjs` exited 1 with 4 violations, all in other workers' recording files (`client-gateway-websocket/.../recording/` naming and a bound, `runtime/recording/client-gateway/bridge.ts` line count and failure-as-empty). None are in my files.

## Not verified

- Whether the act-effect change alone makes the WD-6 rows pass. It cannot be checked while blockers 1 and 2 stand: no harness row reaches `act-effect` for the secret field today.
- Behaviour in a browser or with a live model (neither was used).
- Other packages' tests: none of their files were changed.
- `lost-act.ts` (a lost answer on a non-lasting act on a secret node still reads views that read the same as `not_landed`). I left it alone: there a repeat of a non-lasting act is allowed, and it is outside WD-6's path.
- The pause-twins replay (run 2) beyond its first step.

## Open questions or contradictions found

1. The brief's root-cause file for WE-3 (`act-identity.ts`) is not the cause. The fix belongs in `runtime/answer-first/act-record/record.ts` or `runtime/llm/node-tools/replay/span.ts` / `replay.ts`. That needs another owner.
2. `client-gateway-websocket` `view-check.ts` (`secret_shown`) contradicts `environments.md:286-287`. Decide which holds: drop the check, or change the orders world to keep its passphrase in an attribute it does not show.
3. Written-only steps with a secret input are refused completion (`answer_first.nothing_to_judge`). Either the simulated model's plan is wrong, or Core should run a Flow whose steps are all written. This needs a decision from the owner of `answer-first/completion`.
4. The t1140 defect report's symptom (`orders.enter.unknown`, 4 enters) no longer appears in this tree. It is now `client_gateway.answer_lost`, with one enter and the run stopped as uncertain. Same cause, newer reading of a lost answer.
