# cloud-ops / vm-driver report

Task t1188, worker `vm-driver`. Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQ`.

## Outcome

Done in code and tests: everything the brief asked for is built and its tests pass. One structure-audit
finding remains in my files (`MinCount`/`MaxCount`, EC2 wire fields). Clearing it needs a
`bounds-register.json` entry outside my owned paths; the exact entry is below.

## What was built

All new, under `packages/fluxiq/src/platform/environments/vm/`, plus one line
`export * from "./vm/index.ts";` in `platform/environments/index.ts`.

- `types.ts`: the provider-neutral `VmProvider` port (create idempotent by client token; describe by ids,
  by tags, by client token; start; stop with `force`; resize; terminate; tag), neutral states
  `starting | running | stopping | stopped | terminating | terminated`, `VmEnrolmentRelay` (the injected
  delivery port for the enrolment ticket), `VmViewerAddress`, `VmOrphan`, `VmClock`, the driver options and
  the `VmEnvironmentDriver` interface (`EnvironmentDriver` plus `resize`, `findOrphans`, `viewerAddress`).
- `provider-error.ts`: `VmProviderError` with neutral codes `throttled | transient | not-found |
  incorrect-state | token-conflict | refused`.
- `tags.ts`: `fluxiq:environment`, `fluxiq:account`, `fluxiq:workspace`, `fluxiq:managed-by`.
- `client-token.ts`: `vmClientToken(deployment, environmentId, generation)`, `fxvm-` + 48 hex of SHA-256
  (53 chars, EC2 allows 64).
- `provider-calls.ts`: repeats throttled/transient calls with doubling waits and waits for changes to show
  in a describe; both stop at the step's deadline (`settleMs`) with a message naming what was last seen.
- `environment-driver.ts`: `vmEnvironmentDriver(options)`. Keyed by environment id alone, no stored
  handle. Machines are found by tags and by every generation of the environment's client token (so an
  untagged machine is still found). One machine with all four tags matching = its state; anything else
  (duplicates, untagged, another account's tags) = `partial`; `starting`/`stopping` = `crashed` so the
  controller's next `start`/`stop` finishes the change. `allocate` creates (walking token generations past
  terminated machines, so delete-then-create works and a repeat is a replay), adds missing tags with
  CreateTags, waits until the machine is listed under its tags, then stops it (EC2 starts what it
  creates; the port contract is absent to stopped). `start` starts, waits for running, hands the ticket
  source to the relay, and stops the machine again if enrolment fails. `stop` waits `stopGraceMs`, then
  forces. `release` terminates everything found and waits until nothing live is listed. `resize` is
  idempotent and only on a stopped machine. `findOrphans(known)` lists live machines tagged with this
  deployment whose environment is unknown or missing. `viewerAddress(id)` answers `{ host: privateAddress,
  port: viewerPort }` only for one complete running machine; the neutral instance type carries no public
  address at all.
- `aws/`: `awsVmProvider(api, launch)` over an injected `Ec2Api` transport (RunInstances with ClientToken and
  TagSpecifications on instance, volume and network interface, one private interface with
  `AssociatePublicIpAddress: false`, IMDSv2 required, no UserData; DescribeInstances by ids / `tag:` filters
  / `client-token` filter with NextToken paging; Start/StopInstances (Force); ModifyInstanceAttribute
  InstanceType; TerminateInstances; CreateTags), EC2 error codes mapped to the neutral codes, and
  `Ec2ApiError`. No AWS SDK dependency: a real signing transport is a later decision.
- `testing/`: `FakeEc2Api`, shipped test support. Each describe advances machines one step; faults:
  `failNextCreateBeforeTagging(code)`, `throttleNext(op, n)`, `describeLag`, `stopBehaviour`
  (`until-forced` / `never`), `publicAddresses`, `pageSize`. Records every call (`recordedText()`).
- `tests/`: `environment-driver.test.ts` (17 cases: replays of create/status/start/stop/resize/delete, each
  injected partial failure, orphans across pages, eventual consistency, ticket only on the relay, viewer
  address private only, invalid id refused before any call), `aws-vm-provider.test.ts` (4),
  `client-token.test.ts` (2), `controller.test.ts` (4, `real-sql`: the driver under `EnvironmentController`
  with SQLite, replay by operation id, failed create released then succeeding, delete then create again,
  a stuck stop finished by reconcile).

## Commands run and observed results

- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1188/!FluxIQ`
  -> `48 file(s) in 2 project(s), 1 error(s)`. The one error is in another worker's file
  (`apps/web/src/server/readiness/create-monitoring-alert-log.ts(14,56)`, TS2345); none in mine. After later
  edits to the fake, the same script was run with `-- <my 17 vm files + environments/index.ts>`
  -> `18 file(s) in 1 project(s), 0 error(s)`.
- The brief's command, `heavy-slot.mjs run cloud-ops-vm -- pnpm --filter fluxiq exec vitest run src/platform/environments`,
  got its slot and was then **refused at startup** by the package's group guard: "This vitest run selects test
  files of both groups (real-SQL and the rest) with no group ... Run it as: node ../../scripts/vitest-groups.mjs
  --groups=parallel,real-sql src/platform/environments". The path already held the `real-sql` docker test, so the
  brief's form cannot run.
- `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run cloud-ops-vm -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/platform/environments`
  (from `packages/fluxiq`) -> `parallel`: 6 files, 36 tests passed (my `client-token` 2, `aws-vm-provider` 4,
  `environment-driver` 17); `real-sql`: 5 files, 35 tests passed (my `controller` 4; docker, controller,
  enrolment and store tests unchanged and green); `[vitest-groups] all groups passed: parallel, real-sql`, exit 0.
  The gate queue held this for about 4.5 hours: no slot was free from 14:40 to 16:09 (free physical memory
  0.1 to 0.2 GB with about ten workers' ungated audits and typechecks running), and then there were 20 tickets
  ahead of mine.
- `node scripts/structure-audit.mjs` (Core worktree) -> first run: 30 violations across 4 rules, 3 of them mine
  (`bounds-register`: `MinCount`, `MaxCount`, `FakeEc2Api.pageSize`). I removed the `pageSize` default at its
  root. Re-run: 33 violations across 4 rules (others' work in progress), mine down to `MinCount` and `MaxCount`
  only. The web-vocabulary rule raised nothing in my files.

## Not verified

- No real cloud, SDK or network: everything is proven only against `FakeEc2Api`.
- A real `Ec2Api` transport and a real `VmEnrolmentRelay` (the agent's outbound channel) do not exist yet.
- Known gap: an untagged machine (only possible on a provider whose create is not atomic, or by a lost
  answer) whose token is from a later generation is not found once an earlier generation's terminated
  machine has dropped out of the provider's describes (the token walk stops at the first generation with
  nothing listed). Also, an untagged machine left by a refused create is missed by `release` if the
  provider's describe still lags behind that create at that moment. `findOrphans` sees only machines
  carrying the `fluxiq:managed-by` tag.
- `resize` does not persist: a machine created again later (a new generation) uses the configured size.

## Open questions or contradictions found

- **Structure audit, needs the lead (path I do not own):** `bounds-register` fails on
  `vm/aws/aws-vm-provider.ts` `MinCount` and `MaxCount` (both `1`, form c). They are EC2 wire fields:
  RunInstances requires both, and one machine per environment is the design. Suggested entries in
  `scripts/structure-audit/bounds-register.json` under
  `"packages/fluxiq/src/platform/environments/vm/aws/aws-vm-provider.ts"`:
  `"MinCount": { "class": "wire", "reason": "RunInstances requires a count; one environment is exactly one machine, so it asks for one and no more." }`
  and the same for `"MaxCount"`. The fake's `pageSize` bound I removed at its root (no default page size).
- **I-ENV shape:** `viewerAddress` is not on `EnvironmentDriver` in this tree yet (remote-viewer adds it). I
  made it `Promise<{ host, port } | undefined>` because the VM driver must ask the provider; if
  remote-viewer declares it synchronous, the two need reconciling.
- `docs/architecture/dedicated-browser-environments.md` is now stale (status row "`vm` driver: Later
  unit"; the `vm` bullet speaks of disk, interface and machine created separately, where on AWS one
  RunInstances makes all three, tagged together). Not in my owned paths.
- The brief's test command cannot run as written: the group guard refuses it. Later briefs should use
  `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/platform/environments` from
  `packages/fluxiq`.
