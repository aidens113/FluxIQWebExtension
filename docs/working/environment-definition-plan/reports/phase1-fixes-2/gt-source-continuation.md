# gt-source-continuation: source-continuation.test.ts timeout

## Outcome

Done. The cause is not in t1113. The timeout came from machine load. When base and current runs share the same load, t1113's tree and its merge base (`d6877fdb4`) behave the same. Run alone on the real t1113 tree, the test now passes in 35.6 s. I edited no Core file, so there was nothing to fix.

## Cause, with evidence

1. **The timeout happened, but the run was not stuck.** The first run on the real tree at 02:31 timed out at 180 s (`181257ms`). The test did not hang. The first of the three zero-call replays finished (`"path":"replayed","calls":0,"ms":51565`), and the clock ran out during the second. At that point the machine showed `LoadPercentage: 100` on 8 logical CPUs with 2.5 GB free. Running at the same time were t1117's whole-workspace sweep (`pnpm -r --no-bail test`, `vitest-groups.mjs --groups=parallel,real-sql`, about 10 tinypool workers), two t1114 vitest runs, a t1117 `stalls.test.ts` run and a `structure-audit.mjs`. Vitest's own phase times show how starved the machine was: transform 142.59 s and collect 229.44 s for a single file.
2. **Base and current, run side by side under the same load (run A).** I made two scratch copies under the session scratchpad, each with `packages/{fluxiq,contracts,sdk}` and node_modules linked through junctions:
   - `core-cur` is the working tree as it stands.
   - `core-base` is the same tree with every file t1113 changed reset to `d6877fdb4`: 28 modified files restored with `git show`, and 264 added files plus 39 untracked paths removed. `diff -rq` reported 331 differences against `core-cur`, which matches 292 + 39.

   The test in each copy got temporary timing for each `lane.run`: wall time and `process.cpuUsage`. The copies' timeout was raised to 1200 s for measurement only. Both copies ran at the same moment:

   | run | base wall / CPU ms | current wall / CPU ms |
   |---|---|---|
   | 1 learn source | 3008 / 2124 | 5483 / 2094 |
   | 2 learn saver | 1766 / 906 | 2487 / 953 |
   | 3 pipeline first | 9024 / 4469 | 8183 / 4766 |
   | 4 pipeline retried after Core restart | 4681 / 2782 | 4877 / 3000 |
   | 5-7 fresh replays | 9884, 17886, 24630 / 5484, 5531, 5891 | 10434, 21833, 20199 / 5468, 6281, 6250 |
   | test total | 71.04 s, passed | 73.68 s, passed |

   CPU cost per run is the same within noise, and so is the total. The replays' wall time is several times their CPU time (for example 24.6 s wall against 5.9 s CPU) on both sides. The process spends that time waiting for the machine, not working. That gap is how a 51.5 s replay happened in the failing run. It is also there on the merge base.
3. **The real tree beside the base copy (run B).** This ran later, when load was lighter: base copy passed in 23.29 s (replays 4199, 4585, 5199 ms), and the real, unmodified t1113 tree passed in **35.59 s** (replays 7784, 5932, 6350 ms).
4. **The code paths fit this.** On this test's path, t1113 changes only one thing: `runtime/llm/attempt-loop/run.ts` now wraps each loop in `automationStudioLlmWithinRun`. That is one more AsyncLocalStorage, beside about 40 already in the package, and it has no await or wait of its own. The model-projection wrapper (`domain-instructions/resolver.ts`) returns the provider untouched, because the library binding has neither `systemInstructions` nor `projectForModel`. The secret stripping (`inbound.ts`, recording bridges) and the environment modules are never reached from the library lane. Core `origin/dev` differs from the merge base only in one test file (`runtime/llm/node-tools/tests/draft-from-flow.test.ts`). The lead's "passes on dev" is therefore effectively a statement about the merge base, which passes here too.

Not settled: this test's margin depends on load. Its zero-call replays each cost 4-6 s of CPU on base and current alike, so a heavy full sweep beside it can still push it past 180 s. That cost is in code t1113 did not change (t1114's paths and the pipeline). The fix belongs there, not in a longer timeout.

## What changed and why

Nothing in either repository. The cause is not t1113's, so per the brief I stopped. The instrumentation lived only in the scratch copies. Afterwards I removed the scratch junctions (each link only; `node_modules\.pnpm` in Core is still there). `git -C CORE status` shows no file from this work.

## Commands run and observed results

- `cd CORE/packages/fluxiq && pnpm.cmd exec vitest run src/framework/automation-service/service/fluxnode/pipeline/tests/source-continuation.test.ts` (02:31, real tree, under the load above) -> `1 failed`, `Test timed out in 180000ms`, one replay printed `ms: 51565`, Duration 412.93 s.
- The same command in `core-base` and `core-cur` at the same time (run A) -> both `1 passed`, tests 71.04 s and 73.68 s; timings as in the table.
- The same command on the real tree beside `core-base` (run B) -> real tree `1 passed` in **35589 ms**; base `1 passed` in 23286 ms.
- Load check: `Win32_Processor.LoadPercentage` was 100. `Win32_Process` listed the t1117 and t1114 vitest processes named above.

## Not verified

- Acceptance checks 2 and 3 (suites of changed files, `pnpm.cmd --filter fluxiq check`, `node scripts/structure-audit.mjs`) were not run. No file changed, and the brief says to stop when the cause is not t1113's.
- No CPU profile was taken. The base/current comparison made one unnecessary, since the CPU per run is equal.
- I measured only on this loaded machine. I have no quiet-machine figure.

## Open questions or contradictions found

- The brief describes the timeout as a t1113 regression. The evidence says it comes from load: on the real tree the test passes in 35.6 s, and under identical load the merge base and the current tree take the same time.
- `git status` in Core now lists files that a `head -80` view cut off at the start, among them `runtime/environment-nodes/identity/ids/contradiction.ts`, `node-evidence.ts` and `canonical-key-value.ts`. They belong to the other round 2 workers, and I did not touch them. My `core-cur` copy included them.
