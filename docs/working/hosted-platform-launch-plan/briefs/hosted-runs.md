# Brief: hosted-runs (sub-supervisor, Opus)

Goal: a hosted FluxNode run from any client (panel chat, extension, SDK) executes on the person's chosen
execution target (their dedicated cloud browser or their own paired browser), the environment starts on
demand, a run survives a Core restart, and a missing client is a plain wait. Plan sections: "What a hosted
web task really does today" (Current State), "Supported Operating Modes", "Paid-User Admission And
Placement" steps 7-9, "Runtime, Scheduling And Recovery", Phase 2.

Work (in order; find the real causes first):
1. Panel composition has no `fluxNodeHosts` (`apps/web/src/lib/fluxiq.ts`; only `fluxiq dev --browsers N`
   wires the pool, `server/cli/run-dev.ts`). Wire environment leasing into the panel's composition.
2. A run whose target is a dedicated environment leases that environment through the existing
   `CloudAdmissionService` (target id = environmentId) and starts it through the existing controller when it
   is stopped. Never place it on another tenant's or a shared environment; never fall back silently.
3. Trace what a run ends as when actions are refused `environment.no_client`
   (`packages/fluxiq/src/framework/environments/views/client-session.ts`); make it the I-RUN wait and resume
   it when a client connects.
4. Durable FluxNode runs: they are kept in memory only today. Persist runs, events, answers and waits; a run
   resumes after a Core restart under the same id without repeating a lasting act; a duplicate submission
   with the same idempotency key returns the same run.
5. Fix doc drift: `docs/architecture/dedicated-browser-environments.md` says service routing drops enrolment
   tickets; the code routes them (`apps/web/src/server/browser-trust/resolve-route.ts:22`).

Owns (Core): `apps/web/src/lib/fluxiq.ts`; `apps/web/src/server/environments/**` except a new `viewer/`
subfolder; `apps/web/src/app/api/platform/v1/environments/**` except any `viewer/` subfolder;
`packages/fluxiq/src/framework/automation-service/service/fluxnode/**`;
`packages/fluxiq/src/framework/environments/views/**`; `packages/fluxiq/src/runtime/client-gateway-transport.ts`;
`packages/fluxiq/src/server/cli/run-dev.ts`; `packages/fluxiq/src/platform/environments/{model,runtime,storage,enrolment}/**`
(remote-viewer adds the one I-ENV method); the SDK's run, event and answer files in `packages/sdk/src/client/`;
`packages/contracts/src/fluxnode/{run,spec}/**`; a new run store folder; the two architecture docs above
and `managed-hosts.md`.
Must not touch: answer-first engine (`service/answer-first/**`, t1182); `platform/environments/docker/**`
and `vm/**`; `platform/commerce/**`; `platform/iam/**`; `runtime/parking/**`; the SDK's connection and
credential files (hosted-sign-in); panel pages.

Read: `briefs/common.md`; the plan sections above in
`C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan.md`;
`C:/Users/osrs_/FluxStuff/fxwork/.held/hosted-cloud/hosted-cloud.md` sections "I3 Environments" and t953;
Core `docs/architecture/cloud-platform.md`.

Acceptance (provider-free, scripted model, local Docker `service` rehearsal via `fluxiq-cloud up`): a run on
a stopped dedicated environment starts it and returns the result; with no client the run waits, then
completes when one connects; a Core restart mid-run resumes the same run with no repeated lasting act; a
replayed submission returns the same run; another tenant's environment is refused; local and self-hosted
modes unchanged. Team: about 4 workers (worker-heavy for durability and leasing, worker for wiring and tests).
