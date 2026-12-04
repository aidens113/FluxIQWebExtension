# Brief wd (worker): commands, hub, orders and field run to a verdict

Read `_common-b.md` beside this file first; it binds you. Earlier reports: `R/t1140/h1-harness.md` (defects part), `R/t1140/wb-orders-field.md`, `R/t1140/wc-commands-situations.md`.
**Label** wd. **Owned:** `H/worlds/{hub,commands,orders,field}/**`, a new `H/worlds/odd/**`, `H/situations/{secret-input-on-resume,lost-answer-not-twice}.mjs`.
**Do, in this order**
1. `--world hub` (every task, 4 runs). `read-schedule` and `mode-by-name` lose their `pendingOn` when they pass.
2. `--world commands`, all five tasks. Does a replay of `find-take-asked` with another name take the right part? Re-check C1, C2, C3 of `R/t1140-supervisor.md`: each is fixed, or stands with one command and its root cause.
3. `odd`: a small world whose definition is allowed but unusual, one task per earlier finding, so each has one lasting command: D1 a hidden attribute named `key` (the task's row fails if any request text reads as withheld: look in `model/*/request.json` through the simulated model, which is given the request); D2 a lasting action named `set_number`; D5 data cells that name a node's ref or words; D4 a node whose shown value moves faster than a decision (or keep hub's `warm-tank` with `ANY_ENVIRONMENT_HUB_TANK_WARMS=15`). D3 is hub's `mode-by-name`.
   D1 and D5 are being removed in t1134 round 3: if they stand, report them and mark the row pending on "t1134 round 3".
4. `--world orders`, then `--world field`: mend `walk.mjs` and the simulated models from the requests until every task passes or is pending on a defect you traced. Settle each prediction of wb's report table (refuted, or a defect).
5. `--situation secret-input-on-resume`, `--situation lost-answer-not-twice`. Write `lost-answer-not-twice` to this rule: **an unanswered lasting call is unknown, never "did nothing"**: it is settled by looking, and never made a second time on a guess. If it fails only for that rule not being built yet, mark its rows pending on "t1134 round 3". If the act was really made twice, that is a held finding.
**Acceptance.** Each world and both situations end in a table with 4 runs a task, every row passing or pending with a traced cause; exit 0.
**Report** `R/t1140/wd-run-worlds.md`.
