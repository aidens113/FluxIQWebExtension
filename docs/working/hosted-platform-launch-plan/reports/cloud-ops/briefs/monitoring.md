# Brief: cloud-ops / monitoring (worker)

Goal: service monitoring beyond the health check (plan "Capacity, Availability And Service Operations"): readiness
facts and alerts for stuck durable transitions, queue age, missing heartbeats, disk, backup failure and orphaned
paid resources, readable by an operator's external monitor. Never a key, cookie, token or recorded page data.
Tree: Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQ` (edit only there; never git-mutate).
Owns: `apps/web/src/server/readiness/**`; a new route folder `apps/web/src/app/api/monitoring/**`; the one entry
that classifies that route in `apps/web/src/lib/app-route-iam/tests/contracts.test.ts` (as the commerce webhook is);
a new runbook `docs/operations/monitoring.md`.
Must not touch: `apps/web/src/lib/fluxiq.ts` (hosted-runs owns it: list any wiring it needs in your report),
`apps/web/src/app/api/ready/**`, `packages/**`, `deploy/**`, panel pages.
Read first: `briefs/common.md` in `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/`;
lines 348-354 of `.../docs/working/hosted-platform-launch-plan.md`; `apps/web/src/server/readiness/**`;
`getFluxIQWebReadiness` in `apps/web/src/lib/fluxiq.ts` (how it reads the runtime without creating one).
Build:
- Pure evaluators with injected probes (one per file): each answers ok, an alert `{ kind, severity, since, code }`
  (fixed words and counts, never a path, id or message), or `not-configured`. Kinds:
  `environment_transition_stuck` (environment records whose desired and observed state differ longer than a
  threshold, from the environment store's update times), `queue_age` (the oldest waiting automation work),
  `heartbeat_missing` (the data-root owner heartbeat and enrolled environment clients), `disk_low` (free space of
  the FluxIQ root), `backup_failed` / `backup_stale` (from `<FluxIQ root>/platform/backup/status.json`, shape
  `{ "schema": 1, "lastAttemptAt", "lastSuccessAt"|null, "lastFailure": { "at", "code" }|null }`, written by the
  backup worker), `orphaned_paid_resource` (an injected `findOrphans()` count; the VM driver's comes later).
  Find each real source in Core; where none exists, say so and leave that probe `not-configured`.
- Thresholds from environment variables with documented defaults; they decide when to alert, never cap work.
- `GET /api/monitoring`: 404 unless `FLUXIQ_MONITORING_TOKEN_FILE` is set; otherwise a constant-time bearer check,
  then `{ status: ok|degraded|failing, alerts: [...] }`. Reads the runtime as `getFluxIQWebReadiness` does.
- Each alert's raise and clear is one log line with its kind and code only.
- Tests in `tests/` beside each subject: every kind raises and clears; no secret or id in output; token refusal.
Checks: `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run cloud-ops-monitoring -- pnpm --filter @fluxiq/web exec vitest run src/server/readiness src/app/api/monitoring src/lib/app-route-iam`;
`node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <Core worktree>`; `node scripts/structure-audit.mjs`.
If a web test cannot start without a Core build, say so; build only through the build cache and the gate.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/cloud-ops/monitoring.md`,
then the return contract from common.md.
