# t1143: why the no-client test failed once under load

Worker: t1143 (worker-heavy). Core worktree `fxwork/t1143/!FluxIQ`, branch `task/t1143-no-client-under-load`.

## Outcome

**Partial.** The failure did not happen again in about 230 runs of the test under load, so its cause is still not
proven. The failing run's message was never saved: the lead's script `t1131-lead.sh` kept only the `FAIL` line (the
background output was `b9i9qui91.output`, Dec 4 00:21).

Along the way I found one real order assumption in the test's helper. `kioskClientPresence.comeBack()` returned once
the pairing was approved, not once the client's screen had reached Core. Core counts a client as connected only after
it has sent a view (`environments/evidence/environment-clients.ts`). If the client's messages arrive a little late, the
third run is carried on before the screen is there and waits for a client again. That fails the same final assertion
the failure was reported at (`status: "achieved"`). I reproduced this (4 of 13 runs failed) and fixed it in the test.

I also proved that this assumption **cannot** break the test as it ran in process. With the in-process test client the
view arrives synchronously, before `approvePairing` resolves (measured 13 of 13). So this fix makes the test robust,
but it does not explain the one observed failure. Details below.

The lead's added data point, `engine-in-fluxnode-runs` returning `stopped`, is **separate** (see the last section).

## What changed and why

`packages/fluxiq/src/framework/automation-service/service/fluxnode/tests/no-client/tests/kiosk-client.ts`
(test helper only, no product change):

- `comeBack()` now subscribes to the gateway's events before the client attaches. After approving the pairing, it waits
  for that session's `client.state_update`, meaning the client's screen has reached Core, and then unsubscribes.
- It adds no timeout, retry or sleep. If the screen never arrives, the test hangs until vitest's own test timeout.
- **Why it is a test fix, not a product fix:** the product never promised that a client is usable as soon as its pairing
  is approved. The client sends its screen only after it hears `server.session_ready`. A run carried on before that has
  no screen to act on, and waiting for a client is the designed behaviour (t1138). The helper's own header already said
  "connects again ... and shows the screen it stands on", so it now waits for that.
- It covers both users of `comeBack()`: `no-client.test.ts` and `resumed-recordings.test.ts`.

## Commands run and observed results

All heavy steps went through `heavy-slot.mjs`.

**Before the change:**

1. `vitest-groups.mjs --groups=parallel,real-sql answer-first fluxnode composite-execution automation-parking
   command-ledger flow-recordings engine/automation` (`t1143-repro-before`) printed `parallel: 406 passed | 1 skipped
   (407)`, then `real-sql: 148 passed (148)`, then `all groups passed`. The target test passed in 12.2 s, and its file
   took 101.9 s for 5 tests.
2. A stress script (`stress.sh`): the no-client file in 3 processes at once, 4 times each, beside a loop of the real-sql
   files in those directories. Result: 12 of 12 file runs passed, the target test taking 10.8 to 17.3 s. I stopped it
   early to switch to the faster in-process repeat below.
3. A temporary copy of the first test with `{ repeats: 12 }` (scratch file, deleted afterwards), 5 processes × 2 at once,
   beside the real-sql loop: 130 of 130 repetitions passed.
4. The same with 6 processes at once, 4 CPU-burning processes and the real-sql loop, plus t1134's own runs on the
   machine: 78 of 78 passed. Each run's duration was logged. Run 1 (wait at start) took 6.9 to 10.1 s, run 2 (early
   carry-on) 1.9 to 3.7 s and run 3 (the purchase) 6.3 to 9.6 s. The slowest run was 10.1 s against the lane's 120 s
   guard.
5. Probe, client messages delayed by a random 0 to 20 ms (`T1143_JITTER=20`): 13 of 13 passed.
6. Probe, client messages delayed by a random 0 to 600 ms (`T1143_JITTER=600`): **4 of 13 failed** on
   `expect(last.result).toMatchObject({ status: "achieved" })`. The run told `waitingFor: "Connect a Ticket kiosk
   client, then carry this on."` and `"said": [... "Waiting for you" ...]`, with `decided: []`. The failing runs' third
   segment took 576 to 752 ms.
7. Probe, with no delay, recording whether the new session's `client.state_update` had arrived before `comeBack()`
   resolved: `t1143-view-before-resume=true` 13 of 13 times.
8. Probe, a gateway listener taking 3 s over each `client.action_result` (to test whether a slow listener could break
   the offline engine's snapshot): 4 of 4 passed, each with `offline` and `Finished` told.

**After the change:**

9. Probe 6 again (`T1143_JITTER=600`, 13 repetitions): 13 of 13 passed.
10. The reproduction command again (`t1143-repro-after`), whose groups include the `fluxnode` directory:
    - `real-sql`: `Test Files 148 passed (148)`. `no-client.test.ts` passed (5 tests, 109.7 s) and
      `resumed-recordings.test.ts` passed (7 tests, 105.7 s).
    - `parallel`: `1 failed | 405 passed | 1 skipped (407)`. The failure was
      `answer-first/attempt-store/tests/store.test.ts` > "t1131 finding 16: keeps an attempt that can be carried on
      ...", ending `Error: Test timed out in 15000ms`.
    - This failure is unrelated to the change: that file does not use `kiosk-client.ts`. Run alone
      (`t1143-store`), it passed in 2,356 ms (`7 passed (7)`). It is a separate 15 s default timeout on a machine under
      load, not chased here.
11. `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` in `packages/fluxiq`
    (`t1143-tsc`, 9 GB) exited 0.
12. `node --max-old-space-size=8192 scripts/structure-audit.mjs` (`t1143-audit`) printed
    `structure-audit: passed (468 warning(s), 1281 baselined).` and exited 0.

The scratch repeat file (`t1143-repeat-scratch.test.ts`) was deleted before steps 10 to 12. `git status` in the Core
worktree shows only `kiosk-client.ts` modified. Logs are in
`C:/Users/osrs_/AppData/Local/Temp/claude/s/563693504118/scratchpad/t1143/` (`repro-before-1.log`, `stress*/`,
`jitter-1.log`, `jitter-2.log`, `jitter-after.log`, `probe-view.log`, `probe-slow-event.log`, `repro-after.log`,
`tsc-after.log`, `audit-after.log`).

## Not verified

- **The cause of the one observed failure.** Its message was not kept, and about 230 runs under load did not fail again.
  The change fixes a demonstrated order assumption that fails the same assertion. Step 7 shows that assumption does not
  arise with the in-process client, so the observed failure most likely had another cause.
- What I ruled out, and how:
  - The lane's 120 s run guard (`RUN_GUARD_MS` in `framework/tests/kiosk-fluxnode-lane.ts`) needs about 12 times the
    slowest run I measured under heavy load (step 4).
  - The client leaving (`gateway.disconnect`, `EnvironmentViewStore.read`) is synchronous.
  - The carry-on's hold and release order (`fluxnode/carry-on/carry-ons.ts`, `carried-launch.ts`; live attempts released
    in `attemptRun`'s `finally` before the run ends) is ordered by microtasks, not I/O.
  - The execution owner file's create, unlink and create sequence (`act-scope/execution-owner.ts`) passed 3,000 rounds
    in a probe (`owner-probe.mjs`).
- Still possible and not tested: an afterEach failure that vitest reports as the test failing. The real-sql
  `hookTimeout` is 60 s (`tests/real-sql-guard.ts`). `rm(root, { maxRetries: 10, retryDelay: 50 })` on Windows can throw
  EBUSY or EPERM while a handle is still held. `FluxNodeRunRegistry.close()` throws `AggregateError` when an unawaited
  run-record write failed, for example SQLite busy past the 10 s `busyTimeout` in `repository/sqlite-repository.ts`.
  Any of these would show as this test failing without a run assertion.
- I did not run a separate `fluxnode` directory command. Its groups are part of the reproduction command (step 10).
- The jitter probes model a client whose messages arrive late. They are not a measurement of the original environment.

## Open questions or contradictions found

1. **To catch the message next time:** the lead's sweep script filters vitest output down to `FAIL` and summary lines,
   so a one-off failure loses its message and its `told(...)` text. Keeping the whole log (or `--reporter=junit` into a
   file) would have shown the cause.
2. **`engine-in-fluxnode-runs`, `stopped` once in t1134's tree: separate.** That failure is in
   `scratchpad/t1134web_fxvitest.txt`. It was "passes a second exploration's draft on both recordings ...", which
   received `status: "stopped"` at line 103, and the whole test took **8.2 s**. The lane ends a run as `stopped` in only
   two ways:
   - its 120 s guard, which cannot fire in 8 s;
   - the scripted model's "past the script" stop (`kiosk-fluxnode-lane.ts`, `runTask`: `next === undefined` stops the
     run).

   So that run asked the model once more than its script allowed. This is an extra model request (for example a repair
   turn after an offline check that failed, or a decision asked again), not anything about a client leaving or coming
   back. I did not chase it, as the lead asked. It could share a cause with the no-client failure only if that failure
   was also a sixth decision in its third run, which the lost message would have shown.
3. The lane's `RUN_GUARD_MS` (120 s) is a fixed time limit that ends a run as `stopped`, which the t1131 no-fixed-limits
   rule argues against. A hang would still be caught by the test's own timeout. I left it, because nothing showed it
   firing.
