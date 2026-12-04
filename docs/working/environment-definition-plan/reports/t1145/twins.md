# t1145 / twins (worker-heavy, retry): WE-3

## Outcome

Done. Two lines of one record, alike in every column and told apart only by their own nodes, are now two acts, and each is made once.

- **pause-twins run 1:** achieved, oracle ok. It made seven pauses, one on each asked line, line 133 included.
- **pause-twins run 2:** fails from WE-4, which is not mine. Its `pendingOn` now names WE-4 and gives the observed reason.

## The cause, verified

I confirmed the previous worker's trace before changing anything (see "Commands", probe 1).

- **The engine ledger is not involved.** In `runs/t1145-twins-1`, line 133 is refused at forward pass 4 with `attempt.act_already_done`, which comes from the act record's gate (`act-gate.ts`).
- **The pass call carries no row.** The records node takes no `item` input, so `call.row` is undefined.
- **So the record reads the call by its foreseen words.** In `record.ts`, `foreseenOf` reads "Lund Glass Works 23". Those words fit line 33 and line 133 alike (`ofControlWords`).
- **`matchesForeseen` then matches line 33's landed act.** `namesAnotherRow` cannot clear it, because two rows fit.
- **The node itself already decides.** The call's own keys differ from line 33's act, since `line` is an exact weighted attribute. With no foreseen words, `admit` answered `run`.

The same defect hit a by-hand press by id: the frozen node the id names was ignored in favour of the words.

The asymmetry is the root cause. The record already used `targets.rowsOf(forms)` to tie an act it *made* to the row whose own node its target is (`newEntry` `byNode`, `tieLate`). It never used it to say which row a *call* is on. So the words decided for calls, and words cannot tell twins apart.

## What changed and why

### `CORE/packages/fluxiq/src/runtime/answer-first/act-record/record.ts`

- **`identityOf`:** where nothing else names the call's row (no carried row, no printed handle), `named` is now the row whose own node the call's target is (`targets.rowsOf(target.forms)`).
  - `rows` is unchanged on purpose. The call still answers to its keys, which already tell one node from every other by the environment's weights.
  - So a count the person asked for keeps its room (`hasRoom` and `readCount` read `rows`), and an act on the same node is refused as before.
  - Every use of the identity reads this `named`: `pressedRows` (and through it `sameActs`, the rows in `admit`'s close check, `rowsUnclear` and `heldRows`), and the `rowIdentity` a new act gets.
- **`foreseenOf`:** the rows named by the call's target node now come ahead of the words. The node is read as sent, else as foreseen to run, so an id names the saved node the view gave it.
  - The words are read only where no read ties the node to a row, so a node no read places still falls back to the words, as before.
  - `itemOf` is still asked on every call, so the item stays read once, before the call is sent.
- **Header:** a new section, "The row a target's own node is in (WE-3)". The `Identity` comment now names the node source.

### `.../act-record/targets/known-targets.ts`

- New `rowsOfCall(actionId, parameters, foreseenForms)`: the rows of the node as sent, else as foreseen.
- It lives here, beside `rowsOf`, so `record.ts` stays within the audit's 40-method and 800-line limits. A first version kept it as a private method in the record, which broke both limits (see the audit below).

### `.../act-record/tests/twin-rows-by-node.test.ts` (new)

A ledger read with twin lines 14 and 114 (alike but for `line`) and another row. The target port is a small fake, an environment whose `line` and `account` are exact. Four tests:

1. A run's passes on the row nodes, with words that fit both twins. Line 114 runs after line 14 landed. Repeats of 14 and of 114 are `already_done`. `rowDone` holds all three rows done.
2. By hand, by ids whose foreseen saved nodes are the twins. Line 114 runs after line 14 landed. The same node by another id is `already_done`. A later pass on 14 is refused and a pass on 114 runs.
3. Passes with no foreseen words, in an environment whose looser `matches` would take one twin node for the other. Line 114 runs, a repeat of 14 is refused. This covers the `identityOf` half alone.
4. The boundary: while no read ties the node to a row, the words still decide, so the twin is not let through.

### `CORE/docs/architecture/environments.md` (twins bullet only)

Added that a target which is a node of a read's row is on that row, and that the node, not the call's words, says which row an act is for. So twin rows told apart only by their nodes are two acts, each made once.

### `CORE/scripts/any-environment/worlds/records/tasks.mjs` (pause-twins `pendingOn`)

Now on "defect WE-4", with the observed reason:

- Run 1 passes.
- Run 2's replay stops at its first step, the typed town, as `core.step.effect_not_seen`.
- Its retyping then answers `records.type.no_effect`, because the field already holds the town.

### Not done: the forward pass carrying its row whatever the node's inputs

I decided against this, and it is the brief's part (b).

- **Sending `item` to a node that does not take one changes the host's behaviour.** The web domain's replay scopes parameters to the row by `value.item` (`domain/.../node-run/replay.ts:319,394,404`).
- **A gate-only channel would let some acts happen twice.** Giving the gate the pass row puts the call on the carried-row path, where a row-less act is met only through a handle. Take a by-hand act that no read tied to a row, then a loop pass on that same row: the pass would be sent again, where today it is refused. That trades a safe refusal for a double act.
- **The change above has no such trade.** The call and the act are tied to rows by the same function over the same reads, so neither can be tied where the other is not.

## Commands run and observed results

All heavy steps ran through `heavy-slot.mjs run t1145-twins2 --need-gb 3`, from `CORE/packages/fluxiq` unless noted.

- **Probe 1 (trace check), unchanged code:** `vitest run src/runtime/answer-first/act-record/tests/twin-rows-by-node.test.ts` gave 2 failed and 1 passed.
  - The pass test failed: `expected 'already_done' to be 'run'` at line 77, the line-114 pass.
  - The by-hand test failed the same way.
  - So the trace is reproduced for both paths.
- **With the fix:** 4 passed.
- **Mutation 1, the `identityOf` node rows removed (`named = printed`):** test 3 fails, `expected 'run'`, received `'look_first'`. The other 3 pass. Restored, and `cmp` against the saved copy matched.
- **Mutation 2, `foreseenOf` with the words ahead of the node:** tests 1 and 2 fail, `expected 'run'`, received `'already_done'`. 2 pass. Restored.
- **Vitest groups, act-record:** `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/answer-first/act-record`. parallel: 27 files, 377 tests passed. real-sql: none here. "all groups passed".
- **Vitest groups, the record's consumers (read only):** `src/framework/environments/evidence/act-targets src/runtime/llm/node-tools/replay src/framework/automation-service/service/answer-first/attempt`. parallel: 32 files, 245 tests passed. real-sql: 13 files, 49 tests passed.
- **tsc:** `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` exited 0 with 0 `error TS`.
- **Build, then pause-twins** (from CORE): `node scripts/build-cache/cli.mjs contracts:build sdk:build fluxiq:build client-gateway-websocket:build` exited 0. Then `node scripts/any-environment/run.mjs --world records --task pause-twins --runs 2 --out scripts/any-environment/runs/t1145-twins2-2`.
  - The first try (`t1145-twins2-1`) was refused by the harness: "fluxiq was built from other source than is here now". Another worker's edit had landed between the build and the run. The retry ran the build and the harness in one slot ticket.
  - Run 1: achieved, explored, 8 calls, oracle ok, 11 acts: type, enter, read, read, and pauses of row-1 to row-7.
  - Step `0012` (`forward.5.pass.4`, line 133) answered `core.replay.replayed`. Before the fix the same step answered `attempt.act_already_done`.
  - Run 2: stopped, "PENDING". Step 0001 `records.type` failed with `core.step.effect_not_seen`. Note: "The saved Flow's run stopped at step 2: core.step.effect_not_seen". Then step 0005 answered `records.type.no_effect`. That is WE-4.
- **Records world:** `node scripts/any-environment/run.mjs --world records --runs 2 --out scripts/any-environment/runs/t1145-records-2`, in the same ticket. 12 rows: 10 passed, 0 failed, 2 pending.
  - pause-one, pause-both, set-limit and owing-list pass on runs 1 and 2, explored then replayed with 0 calls. They passed in t1140's `we-final-records` too, so none regressed.
  - pause-owing run 1 and pause-twins run 1 pass (both marked pending).
  - Both run 2s end "refused": "The run was told to stop, but its end could not be read in time". Each makes five types of the town and 3 calls. These are the WE-4 path, slower under load (36-38 s, against 16 s alone).
  - This run started before my `tasks.mjs` edit, so its pause-twins row still shows the WE-3 label.
- **Structure audit** (from CORE): `node scripts/structure-audit.mjs`.
  - First run, exit 1, two violations in my file: `[class-methods] record.ts:182 ... 41 methods` and `[file-lines] record.ts: 807 lines`.
  - Fixed by moving the reading into `known-targets.ts` and tightening the comments, which brought `record.ts` to 791 lines and 40 methods.
  - Re-run: exit 0, no violations.
- **After the move, re-run:**
  - Vitest groups on `src/runtime/answer-first/act-record src/framework/environments/evidence/act-targets`: parallel, 29 files and 434 tests passed; "all groups passed".
  - tsc: exit 0, 0 `error TS`.
  - The audit as above.
  - The harness runs above were on the code before the move. The move changes no behaviour: the same two `rowsOf` reads, now inside `rowsOfCall`. I did not run the harness again.

## Not verified

- No live model and no browser, as the brief says.
- pause-twins replay with another input (run 2) past its first step. It is blocked by WE-4.
- The web domain's behaviour. `rowsOf` reads only reads noted through an environment's `targets` port (`noteRows` returns at once without one). A record with no such port therefore names nothing new and keeps its old path. I reasoned this from the code and did not run the web domain's tests.
- The pause-twins and records-world harness rows on the final code, after the move (see above).
- Full suites (per the repository rules).

## Open questions or contradictions found

1. **A forward pass on a lasting member whose target is not a row node.** For example, a "Save" pressed in a pane each pass. It still meets the record with no row, so on pass 2 it matches pass 1's act by its key and is refused. Fixing that safely needs the pass row given to the gate with an answer for untied by-hand acts (see "Not done"). It is outside WE-3, and the supervisor should decide on it.
2. **`rowsUnclear` counts pressed rows, not distinct rows.** A node whose row was read in two shapes (before and after a pause) names two digests. A repeated by-hand press there gets the "rows unclear" wording instead of plain "already done". It is refused either way. I left it alone.
