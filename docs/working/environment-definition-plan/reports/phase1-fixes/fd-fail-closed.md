# fd-fail-closed report (B4, N3, S4)

## Outcome
Partial. All three fixes are in and verified except the evidence-layer tests (live and replay refusals), which cannot run right now because another worker's in-flight view-check change leaves every evidence test of this tree without a client view.

## What changed and why
All paths under `CORE/packages/fluxiq/src` (CORE = `fxwork/t1113/!FluxIQ`).
- B4, `framework/environments/permission/`: new `invalid-lasting-act-error.ts` (`EnvironmentInvalidLastingActError`, code `environment.invalid_lasting`). `lasting-acts.ts` now rejects any act class (from an action's `lasting` or from `lastingAct`) that is not in `FLUXNODE_ACT_CLASSES`, and a `lastingAct` that throws. `act-consequences.ts` throws on a class missing from its table instead of yielding nothing (the T2 temporary copy and comment are kept). `evidence/run-node/live-call.ts` catches it and refuses with `environment.invalid_lasting` before any permission ask or dispatch.
- B4, `register/register-environment.ts`: `registerEnvironment` re-runs `defineEnvironment` on whatever it is given and uses the result, so an invalid or hand-built environment is refused with the definition error before anything is registered. `platform/panel/host-modules/default-environment.ts` now only recognises the outline (no `result` function required), leaving validation to registration.
- N3, `evidence/run-node/replay-call.ts`: unreadable `consequences` on a replayed step are refused as `core.replay.failed` with `environment.consequences_unreadable` (same as the live path, no silent filtering); an unknown act class is refused with `environment.invalid_lasting`; neither dispatches.
- S4, `server/host-module/import-registration.ts`: honours the instance returned by `registerFluxIQHost`, refuses a thenable (same message as the panel loader), registers the environment on the returned instance and returns it.
- `contracts` was not touched.

## Failing-then-passing tests
Run on the old code first; results recorded:
- `permission/tests/fail-closed.test.ts`: 3 of 4 failed before (no throw for unknown class from `lastingAct`/action `lasting`; a throwing `lastingAct` surfaced its own error). Passes now (4/4).
- `server/host-module/tests/import-registration.test.ts` (S4): both failed before (original instance returned; async not refused). Passes now (2/2).
- `register/tests/register-environment.test.ts` new case: failed before (`Cannot read properties of undefined`). Passes now (4/4).
- `evidence/run-node/tests/fail-closed.test.ts` (N3 and live/replay B4): the two replay cases failed before as expected (`core.replay.replayed` returned instead of `core.replay.failed`); the live case failed because of a test helper bug, since fixed. After the fix these cannot be shown passing, see below.

## Commands run and observed results
- `vitest run src/framework/environments/permission src/framework/environments/register src/platform/panel/host-modules src/server/host-module src/tests/environment-host-module.test.ts --pool=threads` -> 8 files, 29 tests passed (before the as-never cleanup; permission and register re-run after: 2 files, 8 tests passed). The default pool crashed workers ("Worker exited unexpectedly") under load, so threads were used.
- `vitest run src/framework/environments/evidence --pool=threads` -> fails across the board, including pre-existing evidence-runtime tests, with `environment.no_client` / "No Ticket kiosk client has sent a screen" and `projectForModel is not a function` / `readsDifferently` errors. The view store now rejects the fixture view because of FB's modified `contracts/.../check/` and `views/without-secrets.ts`, and FA/FC are mid-edit in `evidence/`. Not my paths; not fixed. My evidence-layer test file is in that set (3 failing for that reason).
- `pnpm.cmd --filter fluxiq check` -> errors: `domain/tests/domain-io.test.ts(42,22)` and `runtime/environment-nodes/view/tests/session.test.ts(114,128)` (other workers' paths), and one in my `permission/tests/fail-closed.test.ts` (`lastingAct` optional type), which I fixed afterwards. I did not rerun the 35-minute full check after that fix.
- `node scripts/structure-audit.mjs` -> first run flagged 7 `as never` casts in my three test files; replaced with typed helpers or `as unknown as`; rerun printed no FAIL or violation lines. No baseline change.

## Not verified
- Evidence-layer refusals (live `environment.invalid_lasting`, replay unreadable consequences, replay unknown class) pass-state, pending the other workers' view changes settling. The real-engine replay test in `register` still passes.
- The typecheck after my permission test fix; the default (forks) vitest pool.
- Parity test `src/framework/tests/environment-fluxnode-parity.test.ts` crashed workers under the forks pool and was not rerun on threads.

## Open questions
- None for the lead beyond rerunning `src/framework/environments/evidence/run-node/tests/fail-closed.test.ts` once FA/FB/FC land.
