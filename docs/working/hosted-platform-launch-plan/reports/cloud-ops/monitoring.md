# cloud-ops / monitoring report

## Outcome
Partial: code, tests, runbook written; typecheck clean for my files; vitest NOT run (heavy gate never granted a ticket in ~1.5 hours, "waiting for an earlier ticket").

## What changed and why (Core worktree t1188, apps/web/src unless noted)
- `server/readiness/monitoring/` (types, thresholds, time), `backup/` (status shape, `parseBackupStatus`), `evaluate/` (one pure evaluator per kind: `backup`, `disk`, `environment-transitions`, `heartbeats`, `orphans`, `queue-age`, plus `monitoring` folding all probes into `{status, alerts}`, `probe` turning a throwing probe into a `probe_failed` warning, and the moved `readiness`), `create-monitoring-alert-log.ts` (one line on raise, one on clear: kind and code only). Barrels in every directory; tests in `tests/` beside each. The old `evaluate-readiness` moved to `evaluate/readiness.ts` (structure audit forced the `evaluate/` prefix directory); the barrel still exports `evaluateReadiness`, so `lib/fluxiq.ts` is unchanged.
- `app/api/monitoring/route.ts` (+ `server/authorize-monitoring-request.ts`, `server/create-monitoring-probes.ts`, barrel, tests): 404 without `FLUXIQ_MONITORING_TOKEN_FILE`, constant-time (sha256 digest, timingSafeEqual) bearer check, 401 wrong/missing, 503 `token_unavailable` for unreadable/empty file. Reads the host root with `resolveFluxIQWebHostRoot` and creates no runtime.
- `lib/app-route-iam/tests/contracts.test.ts`: `GET /api/monitoring` added to `PUBLIC_PROOF_ROUTES`; the method assertion now allows GET for that path.
- `docs/operations/monitoring.md`: runbook (alerts, sources, thresholds, env vars, responding).
- Real sources wired: owner heartbeat (owner file mtime), disk (`fs.statfs` on the FluxIQ dir), backup (`platform/backup/status.json`; missing file = not configured).

## Not configured (no source in Core; need wiring by others)
- `environment_transition_stuck`: `EnvironmentRecord` has no update time; the sqlite store keeps `updated_at_ms` in its row but `EnvironmentStore` does not expose it. Needs a store method returning updated times (packages, not mine).
- `queue_age`: no queue-age source found.
- Enrolled clients' heartbeats: compute-control nodes have `lastHeartbeatMs` but need runtime access.
- `orphaned_paid_resource`: needs the VM driver's `findOrphans()`.
Wiring for the `lib/fluxiq.ts` owner: expose nothing required; pass real facts through `createMonitoringProbes({ fluxiqDir, overrides })` (the four probes above) once sources exist. Backup worker must write the documented status file.

## Commands run and observed results
- `node .../typecheck-changed.mjs --cwd <Core worktree>` -> 151 files, 12 errors, ALL in `src/plan/write-bundle.ts` (another worker's file); none in my files (an earlier run's one error in `create-monitoring-alert-log.ts` was fixed and not reported again).
- `node scripts/structure-audit.mjs` -> 29 violations, none naming monitoring or readiness paths (earlier run flagged my imports and prefix naming; fixed by the restructure above; others are bounds-register/other workers' files).
- `heavy-slot.mjs run cloud-ops-monitoring -- pnpm --filter @fluxiq/web exec vitest run src/server/readiness src/app/api/monitoring src/lib/app-route-iam` -> never started; stuck at "waiting for an earlier ticket".

## Not verified
All new tests and the route-IAM contract test have not run. The `/api/health` and `/api/ready` classification in the contract test was not examined. Core's no-web-words check not run (all code is in `apps/web`, the panel).

## Open questions
- The gate queue looks stalled (holders dir last touched 14:40); lead may need to clear it or run the test line itself.
