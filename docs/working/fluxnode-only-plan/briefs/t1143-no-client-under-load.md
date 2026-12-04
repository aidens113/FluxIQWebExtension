# Brief (worker-heavy): why the no-client test failed once under load

**Goal.** Find the root cause of one failure and fix it. On t1131's tree with `dev` (t1138) merged in, Core's `src/framework/automation-service/service/fluxnode/tests/no-client/tests/no-client.test.ts` › "waits at its start with no model call, waits again when carried on too early, and goes on once one connects" failed once inside a 135-file `real-sql` run (`vitest-groups --groups=parallel,real-sql` over answer-first, fluxnode, composite-execution, automation-parking, command-ledger, flow-recordings, engine/automation). It passed alone (5 of 5) and in the next full run. Its message was not kept. The test has no fixed time limit of its own (300 s); it is t1138's "no client connected waits for a person" path, so a race here may be a real product race: the run deciding no client is connected, the resume deciding too early, or the client coming back.

**Tree.** Your task's Core worktree (the lead names it when dispatching), on `dev` with t1131 and t1138 merged.

**Do.**
1. Reproduce: run the same two groups through the heavy gate and keep the whole log; if it passes, run the file many times while the other real-sql files run beside it (`--repeat`, or several processes), keeping every failure's message and the run's `told(...)` text. Load is the trigger, so make load, not shorter waits.
2. Trace the failure to the line in the product or the test that assumes an order which load breaks. A product race is fixed in the product; a test that assumes an order the product never promised is fixed in the test, and the report says which and why.
3. Never: a longer timeout, a retry, a sleep, or a skipped assertion.

**Checks**, each through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1143-<job> --need-gb <n> -- <command>` (wait in the foreground or for the completion notice; never end your turn on a running job): the reproduction before and after the fix, the `fluxnode` directory's groups, fluxiq `tsc` (8 GB), `node --max-old-space-size=8192 scripts/structure-audit.mjs`. No git that changes anything, no live model, no browser, ports 4000/3000/4777 free. No Fable.

**Report** to `docs/working/fluxnode-only-plan/reports/t1143-no-client-under-load.md` in this downstream checkout (`C:/Users/osrs_/FluxStuff/!FluxIQWebExtension`): the failure message, the cause, the fix, before and after. End with the return contract.
