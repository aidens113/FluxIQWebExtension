# Brief: cloud-ops / vm-driver (worker-heavy)

Goal: the `vm` environment driver (HC7) in Core: one isolated VM per customer behind a provider-portable port,
AWS adapter first, proven only against a fake provider API. Nothing contacts a real cloud: no SDK, no network,
no credentials.
Tree: Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQ` (edit only there; never git-mutate).
Owns: `packages/fluxiq/src/platform/environments/vm/**` (new); one export line for it in
`packages/fluxiq/src/platform/environments/index.ts`.
Must not touch: `platform/environments/{docker,model,runtime,storage,enrolment}/**`, `apps/web/**`, `packages/cloud/**`.
Read first: `briefs/common.md` (rules, checks, I-ENV) in `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/`;
`platform/environments/runtime/types.ts` (the `EnvironmentDriver` port), `model/types.ts`, and the `docker/` driver
plus its tests as the shape to follow; Core `docs/architecture/dedicated-browser-environments.md`; Core
`docs/architecture/code-structure.md` (one export per file, barrel per folder, tests in `tests/`).
Build:
- A provider-neutral `VmProvider` port: create (idempotent by a client token), describe by id and by tags,
  start, stop, resize (instance size; only when stopped), terminate, with provider-neutral instance states.
- `awsVmProvider(api)` mapping the port onto EC2 operations (RunInstances with ClientToken, DescribeInstances
  with tag filters, Start/StopInstances, ModifyInstanceAttribute, TerminateInstances, CreateTags) through an
  injected `Ec2Api` transport interface. No AWS SDK dependency; a real transport is a later decision (say so).
- A fake EC2 API that ships as test support, with fault injection: failure after create before tagging,
  throttling, describe lagging behind create (eventual consistency), a stop that never finishes.
- `vmEnvironmentDriver(options)` implementing `EnvironmentDriver` keyed by `environmentId` alone (tags such as
  `fluxiq:environment`, `fluxiq:account`, `fluxiq:workspace`, `fluxiq:managed-by`), no stored handle; client
  tokens derived deterministically so a repeat is a replay; partial failures (untagged instance, duplicates)
  observed as `partial` and fully removed by `release`; an extra idempotent `resize(spec, size)`;
  `findOrphans(knownEnvironmentIds)` listing managed instances with no record; `viewerAddress(environmentId)`
  (I-ENV, stable): the running instance's private address and display port `{ host, port }`, else `undefined`,
  never a public address. The enrolment ticket from `start(spec, enrolment)` goes to the VM through an injected
  delivery port in memory only, never user data, argv, env, URL, tag, file, log or trace.
- Tests in `vm/tests/`: idempotent create/status/start/stop/resize/delete replays; each injected partial failure
  reconciled; orphans found by tags; eventual consistency; the ticket appears in no recorded provider call.
Checks (only these; read the output):
- `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run cloud-ops-vm -- pnpm --filter fluxiq exec vitest run src/platform/environments`
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <Core worktree>` (judge your files; others edit the tree too)
- `node scripts/structure-audit.mjs` in the Core worktree; Core's no-web-words rule holds.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/cloud-ops/vm-driver.md`
(short: what was built, exact commands with observed output, not verified), then the return contract from common.md.
