# Brief (worker-heavy): carry on t1142, a client that leaves and comes back mid-run is one client

**Goal.** The goal, rules, paths, proof and acceptance are `t1142-client-reconnect.md` beside this file. Start from `../reports/t1142-client-reconnect.md`: the design is accepted, half the code is written, nothing compiled. Trees: Core `C:/Users/osrs_/FluxStuff/fxwork/t1142/!FluxIQ`, downstream beside it.

**Lead's answers.**
1. Accepted as owned: `client-gateway/service/trace-tap/**`, `client-gateway/trace-state/{recorded-calls,engine}.ts` and their tests.
2. "Not covered at that point" has its home in `offline-trial/state/evidence-result.ts` with `answer-first/offline-engine/recording-result.ts`, as a reason of its own.
3. The held question on reconcile answers (client id or paired client) is with another worker in t1134's tree: do not edit `client-gateway/service/command-reconcile/**`.
4. t1134 round 3 (another tree, merged into yours later by the lead) makes one rule for a lost answer: what a call did is never guessed. Unanswered, interrupted, reconciled unknown or nobody to ask is `unknown` and `lost`, lasting or not; a call that cannot last is settled by looking at the screen after it and made again only when the look shows it did nothing; `lost-not-lasting-result.ts` goes. Build on that rule: depend on nothing that says otherwise, and do not edit the call-outcome files yourself.

**Do** the report's steps 1 to 8 in order. Get steps 1 to 5 compiling and green first and write them into the report before step 6. For step 7 (engine restarted mid-run), do it or name exactly what stops it.

**Rules.** Heavy steps (tsc, vitest, builds, audits), one at a time, each through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run <label> --need-gb <n> -- <command>`; a long wait is normal, keep waiting. Run long waits in the foreground with a long timeout, or in the background and wait for the completion notice; never end your turn while a job you need is running. No git that changes anything, no live model, no browser, ports 4000/3000/4777 stay free. Fable is never used.

**Report**: rewrite `../reports/t1142-client-reconnect.md` to the present state, ending with the return contract. Anything exploitable only in `C:/Users/osrs_/FluxStuff/fxwork/held-security/t1142.md`.
