# t1139 real-site Lab: report (parked)

## Outcome
Partial. All code, tests and docs are written in the tree. The runner typecheck never completed (my queued heavy-slot jobs were killed on the coordinator's stop; both waited behind other teams' tickets). The runner's own tests, the structure audit and the `--dry-run` acceptance were not run.

## What changed and why
- `packages/test-runner/src/real-site-task/index.ts`: pure `parseRealSiteTask` (erasable TS, exported as `./real-site-task` in package.json). `real-site-tasks/eldorado-osrs-mining.json`: the user's OSRS task, with `expect` naming what the words leave open (columns, order, fewer than ten pages, changing listings).
- `commands.ts` / `cli.ts`: `lab real-attempt --task-file F [--attempts N] [--dry-run] --live-llm ...` (always live, default 4 attempts).
- `attempt-lane/live/run-real-attempt-command.ts`: runs the chat, followAttempt, readTaskAttempt, cost reporter, step files, Flow chart, continuation proof and ledger bundle. It has no seed, reset, oracle or score. Verdict is `needs_review` or `failed`, never passed. It writes `review.md` (renderer `real-site-review.ts`) and `attempt.json`.
- Shared parts split out rather than copied: `attempt-run-parts.ts` (attemptRunId, ModelSide, liveSide, pictureOfAnswer, which now returns the answer DOM) and `attempts-in-order.ts` (the series loop, now used by `runAttemptSeries`). `proveContinuation` takes a narrower type. `savedOf` and `startedFromOf` are exported from `live-driver.ts`. `session.ts` takes `realSiteUrl`.
- Network: `DeterministicNetworkPolicy.publicWeb` (any public http(s) or ws(s) host; loopback, localhost, private, link-local, shared and IPv6 literals refused; the run's own origins stay as listed). Only `realSiteNetworkPolicy` sets it, and only real-attempt uses that. Other commands are unchanged.
- Launcher: the scenario guard admits `real-attempt` only with a task file that parses and `--live-llm`; every other start still needs one of the ten scenarios. `live-launch.mjs` ledgers it as `real-site/<taskId>`. `unchanged.mjs` does not refuse a rerun after `needs_review`. `run-lab.mjs` watches `real-attempt`.
- `docs/architecture/testing-facility.md`: new section "A real site from the chat: `lab real-attempt`".
- Tests added: network-guard (publicWeb and its absence), commands (real-attempt parsing), real-site-task, real-site-review, scenario guard (admit and refuse), live-launch, rules.

## Commands run and observed results
- `node --test scenario-guard/tests/*.test.mjs live-guards/tests/live-launch.test.mjs live-guards/tests/rules.test.mjs` -> 30 pass, 0 fail.
- Runner `tsc --noEmit` through heavy-slot -> never started (waiting for an earlier ticket), then killed. No result.

## Not verified
- Runner typecheck (new files, the split in `run-attempt-command.ts` and `run-attempt-series.ts`, and the type unions in `commands.ts` are all unchecked; a compile error is likely somewhere).
- The runner tests I added and the existing ones beside the changed code (`attempt-lane/tests/attempt-series.test.ts`, `tests/network-guard.test.ts`, `tests/commands.test.ts`).
- `node --test "scripts/lab/**/tests/*.test.mjs"` in full, `node scripts/structure-audit.mjs` (the exported `savedOf` and `startedFromOf` and the new files may need baseline attention), and the dry-run command.
- Any live behaviour: real-site navigation in the extension, `openSidePanel` on an external origin, and whether a `permission` wait stops the proof. No browser or provider was started.

## Open questions
- `openLiveAttemptSession` still starts the idle fixture, because the topology always has one.
- The guard checks URLs, not DNS, so a public name that resolves to a private address is not caught.
- The unused `liveSide` argument shape (a structural input type) may need tidying after typecheck.

## Next step
Run, one at a time through the heavy gate: runner typecheck, then `node --test` on the changed runner test files (built output) and `scripts/lab/**/tests`, then `node scripts/structure-audit.mjs`, then:

`pnpm lab real-attempt --task-file packages/test-runner/real-site-tasks/eldorado-osrs-mining.json --live-llm --llm-model claude-sonnet-5-5 --dry-run`

The launch command (not to be run until the user lifts the hold) is the same without `--dry-run`, plus `--llm-max-cost-usd N` and, if wanted, `--attempts N`.
