# t1117 web-tests report

## Outcome
Partial: both failures fixed at their cause; the node:test file is now excluded from vitest but nothing in an owned path runs it (wiring needs a non-owned file).

## Cause 1: deferred-resources.test.ts
- Introducing commit: b54d45907 "feat(t1095): one clear path; the panel owns projects, keys and chat management; clients show the work" (2026-11-27). It added `"paired-client": "none"` to the `/api/client-gateway/automation-studio-context` contract (apps/web/src/lib/app-route-iam/contracts.ts), on the user's rule that the current project and Flow are one per-person value the panel and every client share.
- Verdict: test was stale, product is safe. The case `cookie: null, bearer: browser-a-token` is now a supported paired-client channel on that route. In `routes/context.ts` the resolver runs only after the session/bearer is resolved, the lease is held, `guard()` passes and `readWorkspaceRouteCaller` succeeds, so identity is established first. Invalid cookie and absent identity still never reach the resolver (unchanged cases pass).
- Fix: the "unsupported channel" case now uses a panel-only contract (`POST /api/client-gateway/approve-pairing`), keeping the test's intent and strength.

## Cause 2: scripts/gateway-server-identity/tests/build.test.mjs
- It is a node:test file (`import test from "node:test"`), passes under `node --test` (2 pass, 0 fail). Vitest's default include matched `*.test.mjs` and found no vitest suite. The vitest config never had an exclude for it; the file came in with 9674dadf5.
- Fix: apps/web/vitest.config.ts excludes `scripts/**/tests/*.test.mjs`.
- OPEN: nothing runs this file. The root `check` globs (`scripts/web-build/**/tests`, etc.) do not cover `apps/web/scripts/gateway-server-identity/tests`, and `apps/web` `test` is vitest only. Wiring needs a non-owned file: either `apps/web/package.json` `test` -> `vitest run --passWithNoTests && node --test scripts/gateway-server-identity/tests/*.test.mjs`, or add that glob to root `package.json` `check`. Lead to decide.

## Commands run
- `node --test scripts/gateway-server-identity/tests/build.test.mjs` -> tests 2, pass 2, fail 0.
- `pnpm exec vitest run src/lib/workspaces scripts/gateway-server-identity` (before wiring nothing else) -> Test Files 1 failed | 27 passed (28); Tests 3 failed | 261 passed. The 3 failures were all in web-workspaces.test.ts: 5000ms timeouts and EBUSY unlinking sqlite files under 28-file parallel load (247s).
- `pnpm exec vitest run src/lib/workspaces/tests/web-workspaces.test.ts src/lib/workspaces/routes/tests/deferred-resources.test.ts scripts/gateway-server-identity` -> Test Files 2 passed (2); Tests 30 passed (30).

## Not verified
- The full `src/lib/workspaces` directory green in one run: web-workspaces.test.ts is load-flaky (timeouts + Windows EBUSY on sqlite cleanup); it passes alone. Root cause of that flake not investigated (not in brief).
- No Core packages changed; no rebuild done.
