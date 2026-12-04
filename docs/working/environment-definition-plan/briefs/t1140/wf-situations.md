# Brief wf (worker): no-client-at-start and the seven missing situations

Read `_common-b.md` beside this file first; it binds you. Earlier report: `R/t1140/wc-commands-situations.md` (plans for each situation in its "Exact next steps" 4, and predictions R1 to R6).
**Label** wf. **Owned:** `H/situations/{no-client-at-start,client-gone-mid-run,engine-restart-during-run,person-question,two-programs-at-once,wrong-definition-refused,budget-spent,stop}.mjs`, `H/lib/situations/**`, and `H/README.md` (you are its only editor: add `context`, `runs`, `row`/`run` `pendingOn`, `lib/situations/parts.mjs`, and remove what t1134 made untrue, such as "Data tasks today"). Harness files others may need: `lib/{stage,task-run,table}.mjs`, `run.mjs`, `program.mjs` are yours to mend first; keep each edit small.
**Read** the code of `lib/stage.mjs`, `lib/task-run.mjs`, `lib/situations/parts.mjs`, `situations/engine-restart-between-runs.mjs`, `docs/fluxnodes/README.md` and what it links on a person's question, stop, budget and resume.
**Write each situation to what an outside developer should get**, not to what Core happens to do:
1. `no-client-at-start`: run before any client; plain words tell the developer; the client comes; the run achieves.
2. `client-gone-mid-run`: the client goes away after an act and comes back, in an exploring run and in a replay; achieved; no act made twice.
3. `engine-restart-during-run`: the engine stopped, and (a second row) killed, while a run goes; after it is back the run is found again (by handle through `getRun`/`resume`) and reaches its result; no act made twice.
4. `person-question`: the program answers a question for a person, yes and no (hub `lock-door`); a no makes no act and ends in plain words; a run with no answerer waits and can be answered later.
5. `two-programs-at-once`: two programs, two tasks, one client: both achieve, neither's acts or rows are in the other's result; and the same task twice at once.
6. `wrong-definition-refused`: R1 to R4 and the documented definition errors: each is refused before anything runs, saying in plain words which part is wrong and how to mend it, through `fluxiq dev` and through `createEnvironmentClient`.
7. `budget-spent`: a small `budgetUsd` ends the run `budget_out` with what it cost; a resume with more goes on and achieves without making an act again.
8. `stop`: Stop during exploration and during a wait in a replay: ends `stopped` promptly, no act after it, the cost is reported, and the next run works.
R5 and R6 are settled on the way (a client that says only a person can go on; `environment.client_ambiguous` when a client comes back).
**Runs.** All on hub (or commands) tasks that already pass (`set-two`, `evening`, `warm-tank`, `lock-door`). Debug one situation at a time.
**Acceptance.** Each situation ends in a table, every row passing or pending with a traced cause; exit 0; `node --max-old-space-size=8192 scripts/structure-audit.mjs` (through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1140-audit --need-gb 4 --`) passes.
**Report** `R/t1140/wf-situations.md`.
