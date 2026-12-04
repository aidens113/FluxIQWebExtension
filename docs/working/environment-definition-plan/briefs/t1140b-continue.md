# Brief (sub-supervisor): carry on t1140, prove FluxNodes work for any environment

**Goal.** The goal, rules and owned paths are `t1140-any-environment-proof.md` beside this file. Start from `../reports/t1140-supervisor.md` ("Exact next steps") and the four worker reports in `../reports/t1140/` as needed. **t1134 is now merged into this tree** (both repositories; its round 3 and t1138 come later, merged by the lead), so the packages must be rebuilt first, and everything marked pending on t1134 can run.

**Do**
1. Steps 1 to 7 of the report, on the rebuilt packages. Then step 8: re-run every task that was pending on t1134, unchanged.
2. Write the seven missing situations and the recording situation.
3. Re-check D1 to D5 and C1 to C3 on this code: each is fixed, or stands with one command that shows it. D1 and D5 are being removed in t1134 round 3 and the lost-answer rule is changing there too (an unanswered call is unknown, never "did nothing"); write `lost-answer-not-twice` to that rule and mark it pending on round 3 if it needs it.
4. `--all --model simulated` for the table, the thin test, the structure audit.

**You fix no product source** (`packages/**`). For each defect: what, where, the command, and the root cause as far as reading and the run folder show it. The lead dispatches the fixes while you run, so report each confirmed defect in `../reports/t1140-defects.md` as soon as it is confirmed, not at the end.

**Never** weaken an oracle, or make a simulated model know something its request did not show. A task a person could not do as worded is reworded.

**Heavy gate.** Building, tsc, vitest and audits each go through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1140-<job> --need-gb <n> -- <command>`. Five other teams share it, so queues are long: wait. One worker runs worlds at a time; writing files needs no slot and can go in parallel. Run world commands with the honest `--need-gb` (1 or 2).

**Team.** At most three workers at once. Sonnet `worker` for worlds, situations and simulated models; Opus `worker-heavy` only for tracing a defect's root. No agent uses Fable. Dispatch in the foreground.

**Not allowed.** No live model run (`--model live` beyond its refusals), no git, ports 4000, 3000 and 4777 stay free, no other tree. Leave no process running at the end.

**Report.** Rewrite `../reports/t1140-supervisor.md` to the present state: the full table, every defect, what is pending on what. Anything exploitable only in `C:/Users/osrs_/FluxStuff/fxwork/held-security/t1140.md`. End with the return contract.
