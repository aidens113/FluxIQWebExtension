# t1140 wb: orders and field worlds, two situations

Worker `wb` (worker-heavy). Stopped early on the lead's instruction (credits nearly out), before
any of my own files had been run to an end.

## Outcome

Partial. Both worlds, their tasks and both situations are written and pass `node --check`, and
`run.mjs --list` shows the orders world. **None of them has been run to a result.** The first
orders run waited about 18 minutes in the heavy gate, started at 17:56:07, and I stopped it at
17:57:33 on the stop instruction, before it wrote any output. So there is no table of rows, and no
product defect is reproduced. Every finding below is a prediction from reading Core, labelled as
such.

No held security finding exists: nothing was run, so nothing was observed.

## What changed and why

All under `C:/Users/osrs_/FluxStuff/fxwork/t1140/!FluxIQ/scripts/any-environment/`. All new, all
untested by a run. No shared harness file was edited, nothing under `packages/` was touched.

| File | What it is | State |
| --- | --- | --- |
| `worlds/orders/environment.mjs` | Order desk: enter, press, dismiss, mark (change), refund (money), weigh, receipt, discard (delete), print (change), list (data) | written, never run |
| `worlds/orders/desk.mjs` | Shared constants: 8 orders (three alike pairs), two keyholders as SHA-256 digests, `digestOf`, `keyholderOf` | written, never run |
| `worlds/orders/client.mjs` | The desk: interrupting notice after `mark`, scale fails first time (non-lasting), printer fails first time (lasting), refund never refuses a repeat, alike rows move to the top after an act | written, never run |
| `worlds/orders/walk.mjs` | Step walker for simulated models that allows "make it again" after a first failure (used by both worlds) | written, never run |
| `worlds/orders/tasks.mjs` | 7 tasks, see below | written, never run |
| `worlds/orders/around-runs.mjs` | `plainRun` (a run with no oracle row), `filesHolding` (search every file for a text in 5 encodings), `until` | written, never run |
| `worlds/field/environment.mjs` | Lab instrument: move (mm), dispense (µL, change), more, correct (AU, change), flush, readings (data) | written, never run |
| `worlds/field/bench.mjs` | Well places, 30 seeded readings | written, never run |
| `worlds/field/client.mjs` | The instrument: log shows 6 of 30 with "Show older readings" | written, never run |
| `worlds/field/tasks.mjs` | 6 tasks, see below | written, never run |
| `situations/secret-input-on-resume.mjs` | Budget-out run, engine restart, resume refused without the secret, resumed with it, replay with the other keyholder's, then a search of every file | written, never run |
| `situations/lost-answer-not-twice.mjs` | Refund explored with `exitAfterNextAct`, replays with `dropAfterNextAct` and `exitAfterNextAct`, ledger checked for exactly one line each | written, never run |

Tasks, per world:

- **orders**: `refund-part` (money act, inputs differ each run), `hold-and-back` (change, with the
  notice to dismiss), `weigh-parcel` (non-lasting act that fails first), `reprint-slip` (delete,
  then a lasting print that fails first), `sign-off` (secret passphrase, differs in later runs),
  `list-waiting` (data, `pendingOn t1134`), `receipt-each` (for each row, `pendingOn t1134`).
- **field**: `park-stage` (position in mm, inputs differ), `dispense-b3` and `dispense-c2`
  (quantity in µL at a well's place), `correct-oldest` (show-more until the oldest reading, then
  correct), `clear-waste`, `read-log` (typed table, `pendingOn t1134`).

Half-done, by name: every file above is complete as text and half-done as work, because none has
met the engine. Expect ordinary first-run faults in `worlds/orders/walk.mjs`,
`worlds/orders/tasks.mjs` and `worlds/field/tasks.mjs` (the simulated models), which carry the most
guesswork.

Harness gaps I worked around in my own files instead of editing shared ones:

1. `lib/world-client.mjs` writes every act's parameters to `acts.jsonl` and `client.log`, so a
   typed secret would be written by the harness itself. `worlds/orders/client.mjs` replaces
   `params.text` in place before anything else and logs a digest. A world-level hook that says what
   is logged would be cleaner.
2. `run()` always applies the task's oracle, so a run meant to end `budget_out` or `refused` cannot
   be a row. `plainRun` in `around-runs.mjs` makes such a run and the situation states its own row.
3. A situation's `row()` cannot be marked pending.

## Commands run and observed results

All through `heavy-slot.mjs run t1140-wb --need-gb 2 --`.

- `node scripts/any-environment/run.mjs --world hub --task set-two --runs 2 --watch --out scripts/any-environment/runs/wb-probe-hub`
  -> exit 0, "2 row(s): 2 passed, 0 failed, 0 pending". A probe of the existing hub world, to learn
  the request shape. It proves nothing about my files.
- `node scripts/any-environment/run.mjs --list` -> lists `world orders: refund-part, hold-and-back,
  weigh-parcel, reprint-slip, sign-off, list-waiting (pending), receipt-each (pending)`.
- `node --check` on each of my `.mjs` files -> no output (all parse).
- `node scripts/any-environment/run.mjs --world orders --watch --out scripts/any-environment/runs/wb-orders-1`
  -> queued 17:38, started 17:56:07, **stopped by me at 17:57:33 with an empty `output.txt`**. No
  result.
- A batch of the field world and both situations was refused at once with "A job named t1140-wb
  already holds or waits for a slot." (one ticket per label). Never run.

Cleanup: the gate job and its ten processes were ended, the gate no longer lists `t1140-wb`, my
monitor ended, and `runs/wb-orders-1` and `runs/wb-probe-hub` are deleted.

## Not verified

- Every acceptance check of the brief: `--world orders`, `--world field`, both situations, and
  `node --max-old-space-size=8192 scripts/structure-audit.mjs`. None ran to an end.
- Whether any task is achievable by its simulated model from what the request shows.
- The three t1134-shaped tasks (`list-waiting`, `receipt-each`, `read-log`), written from t1134's
  test `framework/environments/tests/data-end-to-end.test.ts` and never run on its tree.
- Whether the secret reaches any file, model request or log. Not observed either way.
- The situation `lost-answer-not-twice`: never run.

## Product defects

None reproduced. These are predictions from reading Core, each with the task written to test it.
Treat them as places to look, not findings.

| Prediction | Where in Core | Task that would show it |
| --- | --- | --- |
| A goal that says "clear" is refused unless an action's name or label has the word, by a fixed word list | `packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/required-terms.ts`, thrown at `framework/automation-service/service/flow-bootstrap-commands/generation/context.ts:37`. Unknown whether answer-first runs reach it | field `clear-waste` |
| A parameter is bound to an unrelated shown value that happens to be equal (volume 45 and stage y 45) | not located | field `dispense-c2` |
| A client's `perform` cannot say "this lasting act failed and did nothing": `EnvironmentActionOutcome` has no failure record | `packages/client-gateway-websocket/src/environment-client/` | orders `reprint-slip` |
| The repeat guard may refuse making again an act that failed first, when the view did not change | Core's evidence loop, code `llm_evidence_loop.repeat_refused` | orders `weigh-parcel`, `reprint-slip` |
| One prediction about an unanswered call is in the held file only | held | orders `lost-answer-not-twice` |

Whether t1134's tree changes any of these: not checked, except that "A lasting act is not made
twice" is written only in t1134's copy of `docs/architecture/environments.md`.

## Open questions or contradictions found

- The last prediction is the one that could be exploitable (an act made twice). If the next worker
  reproduces it, it belongs in `C:/Users/osrs_/FluxStuff/fxwork/held-security/t1140.md`, not here.
- The brief's two acceptance paths for data tasks cannot pass on this tree; they stay
  `pendingOn t1134`.

## Next steps, exactly

1. One gate ticket: `node scripts/any-environment/run.mjs --world orders --watch --out scripts/any-environment/runs/wb-orders-1`.
   Read `runs/wb-orders-1/output.txt`, then each `orders.<task>/run-N/row.json`,
   `model/NNNN-decision/request.json` and `client/acts.jsonl`. Fix simulated-model faults in
   `worlds/orders/tasks.mjs` and `walk.mjs` first.
2. One gate ticket for the rest. A batch script that runs several `run.mjs` calls in one slot is at
   `C:/Users/osrs_/AppData/Local/Temp/claude/bc302d3e1bd85154/43a5d5e1-fd52-4040-88b3-9ccf6139a0ca/scratchpad/wb-batch.mjs`
   (it may be gone after a reboot): `--world field`, `--situation secret-input-on-resume`,
   `--situation lost-answer-not-twice`, each with its own `--out` under `runs/`.
3. For each row that fails for a Core reason, mark the task
   `pendingOn: { task: "defect <short name>", why }` and record file, line and the command.
4. Run `node --max-old-space-size=8192 scripts/structure-audit.mjs` and compare with the harness
   report's 460 warnings.
5. Delete the run folders.
