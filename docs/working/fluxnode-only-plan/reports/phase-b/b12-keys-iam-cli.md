# B12: API keys pay as their person, members reach their own runs, one FluxNode service in the CLI (t1114 phase B)

## Outcome

Partial. Items 1 and 2 are done in Core and tested. Item 3 (the CLI) is blocked as the brief directs: the seam it
needs must live in `service/fluxnode` or `programs/_shared/runtime.ts`. The exact change is given below, and the CLI
is unchanged. Item 1 also needs a few lines in `apps/web` before it works end to end on the hosted panel; those are
listed under Open questions.

## What changed and why

### 1. API-key payment (root fix: a `key-session` principal proved by the host's key sessions)

The cause, from B5: a run started with an API key carried the payer `api-key:<keyId>`. `model-ports.ts` turned any
payer it did not recognise into a panel `session` principal, and `identity.validateSession("api-key:...")` refused it.
So the run waited for setup.

The fix names the key session as its own principal and proves it again at every key release.

- **`platform/keys`** (the host's `KeySessionService` side):
  - `model/types.ts`:
    - New `KeySessionReference = {keyId, sessionRef}`, where `sessionRef` is the SHA-256 digest the key store keeps,
      never the bearer.
    - New `KeySessionService.validateSession(reference)`. It refuses with `key.unauthorized` when:
      - the session or the key is revoked;
      - the session has expired;
      - the session belongs to another deployment (audience) or another key;
      - the person is no longer eligible.

      It reads the session again after the eligibility check's IO, as `authenticate` does, and records no use.
  - `runtime/create-key-session-service.ts`: `authenticate` and `validateSession` now share one `proveSession`.
    `authenticate`'s behaviour is unchanged.
  - `runtime/session-token-digest.ts` (new): the token check and digest, moved out of the service file.
  - `runtime/session-actor.ts` (new, exported from `fluxiq/platform`):
    - `keySessionActorId({keyId, token})` returns `key-session:<keyId>:<digest>`. This is the payer a host should put
      in `actorSessionId` for an API key.
    - `readKeySessionActorId(id)` reads one back. It returns null for a payer that is not a key session, and throws
      for a malformed key-session payer, so a bad one is never taken for another kind.
- **Secret Keys** (`programs/secret-keys/runtime/access/`):
  - `types.ts`: `SecretKeyUsePrincipal` gains `{kind:"key-session", userId, keyId, sessionRef, purpose?}`.
  - `access.ts`:
    - `validatePrincipal` checks the new fields.
    - `exactHeld` returns nothing for a key session. It holds no unlock, so the key is opened for its owner by the
      host's protection, as for a standing grant.
- **Key access** (`programs/_shared/key-access/`):
  - `model-ports.ts`: a `key-session:` payer becomes the `key-session` principal.
  - `authority.ts`:
    - New `SecretKeySessionProof = {sessions, workspaceId, people}` and the optional input `keySessions`.
    - A key-session principal is proved through `sessions().validateSession`. It is then refused if the key session
      names another key, another person, or a workspace other than this runtime's (tenant isolation).
    - The actor is the person's role from the directory people sign in to, with no channel, as their sign-in would
      be. `secrets:UseKey` (or the lent-key rules) is then decided as for any person.
    - A `KeySessionError` pays nothing. Any other failure, such as a key store that cannot answer, propagates, so
      the use fails closed.
    - With no `keySessions`, every key session is refused.
    - `SecretKeyPrincipalAuthority` (a hosted tenant's resolver) is now typed
      `Exclude<SecretKeyUsePrincipal, {kind:"key-session"}>`. Core proves key sessions itself, so the web's
      `workspaceKeyPrincipalAuthority` compiles unchanged and needs no branch.
  - `index.ts` exports `SecretKeySessionProof`.
- **Host wiring.** This is plumbing for one option only.
  - `programs/_shared/runtime.ts`: new option `secretKeySessions?: () => Promise<Pick<KeySessionService,"validateSession">>`.
    It is passed to the authority with `workspaceId: options.iam?.workspaceId ?? "workspace-main"` (the default the
    registry and protection store use) and `people: options.secretKeyIdentityAuthority ?? identityAccess`.
  - `framework/index.ts`: `FluxIQOptions.secretKeySessions`, passed through.
  - Neither file had another change from me. `runtime.ts` is also B5's file; see Open question 4.

### 2. Hosted member policy

`platform/iam/predefined/user-access.ts` gains `OWN_FLUXNODE_RUNS` and the statement `OwnFluxNodeRuns`.

- It allows the seven actions on the workspace FRN, from any origin: `studio:ListFluxNodeRuns`, `GetFluxNodeRun`,
  `FollowFluxNodeRun`, `AnswerFluxNodeRun`, `StopFluxNodeRun`, `ControlFluxNodeRun` and `ExportFluxNodeFlow`.
- The panel, a paired client (the browser session policy keeps `studio:*`) and an API key all reach them.
- Starting runs and registering specs were already allowed by `WorkspaceCreate`.
- The doc comment says why this reaches no one else's run: the service answers another person's run as `unknown_run`
  and lists only the caller's own.
- The version stays `v1`, as earlier additions to this policy (`OwnModelKey`, `OwnClientCredentials`) did. Only the
  guardrail has ever been bumped.

### 3. CLI: not changed (blocked by the brief's rule)

Why the seam cannot be in `server/cli`:

- `runtime.ts` builds the runtime's one service at construction, with `createFluxNodeService({ service, domainId })`.
- `createFluxNodeService` copies `source.hosts` into its run context at construction (`hosts: source.hosts`, line 123)
  and checks the domain there (line 107).
- The pool needs `fluxiq.programs.clientGateway` and the Automation Studio lease authority, which exist only once the
  runtime exists. So the CLI cannot hand the pool to the runtime's service from outside.

Two possible seams. Either one lets me finish the CLI in about 15 lines.

- **(A) Recommended, construction time, in `runtime.ts` and `framework/index.ts`.** Add the option
  `fluxNodeHosts?: (parts: { gateway: ClientGatewayService; automationStudio: AutomationStudioService; domainId: string }) => Pick<FluxNodeHostPool, "domainId" | "run"> | undefined`.
  - In `runtime.ts`, call it once `clientGateway` and `automationStudio` exist:
    `const hosts = paths?.domainId ? options.fluxNodeHosts?.({ gateway: clientGateway, automationStudio, domainId: paths.domainId }) : undefined;`
  - Then: `createFluxNodeService({ service: automationStudio, domainId: paths?.domainId ?? null, ...(hosts ? { hosts } : {}) })`.
  - `FluxIQOptions` passes it through.
  - The CLI then:
    - opens the final instance (not the domain probe) with `FluxIQ.create({ rootDir, domainId, fluxNodeHosts })`,
      whose factory builds the `FluxNodeHostPool` with `capacity: count` and keeps it, so `run-dev` can close it;
    - serves `fluxiq.programs.fluxNodes`;
    - removes `createFluxNodeService` and the `createFluxNodes` option from `run-command.ts` and `run-dev.ts`.
- **(B) Late binding, in `service/fluxnode`.** Add `bindHosts?(hosts): void` to `FluxNodeService`, implemented in
  `create-fluxnode-service.ts`:
  - keep `let hosts = source.hosts`, read it in place of `source.hosts` at lines 267, 276, 284 and 288;
  - make `FluxNodeRunContext.hosts` writable;
  - refuse a second bind, a pool for another domain (`managed_host.domain_mismatch`), and a bind after the first run
    was admitted.
  - The CLI then calls `fluxiq.programs.fluxNodes.bindHosts(pool)` before `startHeadlessServer` and serves
    `fluxiq.programs.fluxNodes`.

With either seam:

- `run-dev.ts`'s `stop()` must still drain runs before it closes the pool: `fluxiq.programs.fluxNodes.close()`, then
  `pool.close()`, then `fluxiq.close()`.
- The runtime's `detach()` calls `fluxNodes.close()` a second time. That is fine only if `close()` is idempotent,
  which I did not check.

There is no `fluxiq run` command in `server/cli`. Only `dev` and `storage` exist.

### Docs

`docs/fluxnodes/README.md` index only. I added:

- Connecting the SDK (`docs/fluxnodes/reference/sdk-connect.md` in Core) under Reference;
- Authenticating (`docs/fluxnodes/guides/authenticating.md`) and How a chat message becomes a FluxNode run (`docs/fluxnodes/guides/chat-runs.md`)
  under Guides.

`runs-and-people.md` was already linked. All four files exist. CRLF line endings are kept.

### Tests (all provider-free)

- `platform/keys/runtime/tests/key-session-service.test.ts`: one new test on real SQLite. It checks that
  `validateSession`:
  - proves a session by key and digest, and records no use;
  - refuses another key, a non-hex or upper-case digest, a bearer in place of a digest, another deployment, an
    ineligible person, a session revoked during the eligibility IO, an expired session and a revoked key.
- `platform/keys/runtime/tests/session-actor.test.ts` (new, 3 tests):
  - the payer names the key and the digest, never the bearer;
  - it round-trips through `readKeySessionActorId`;
  - malformed input is refused rather than read as another kind.
- `programs/_shared/key-access/tests/authority.test.ts`: 4 new tests.
  - A proved session pays as the person's sign-in would.
  - A tenant's resolver is never asked.
  - Refusals: refused or expired session, other person, other key, other workspace, disabled person, another
    person's key.
  - No key sessions on the host means refused; a key store that cannot answer means the use fails.
- `programs/_shared/key-access/tests/key-session-payment.test.ts` (new, real-sql, 3 tests). It uses the runtime's
  real composition (Identity Access, Secret Keys, the per-use authority built by `createGlobalProgramRuntime` with
  `secretKeySessions`), a real `KeySessionService` on SQLite and the SDK's real signer, and releases the person's model
  key through `authenticatedModelKeyPorts`, which is what the runtime's model resolution uses.
  - The key is released to the person's key session.
  - It is not released when another person claims that session, or for a digest that names no session.
  - Refused: a revoked session, an expired one, an ineligible person (and released again once eligible), a revoked
    key, a key enrolled for another workspace, and any key session on a runtime built without `secretKeySessions`.
- `platform/iam/predefined/tests/user-access.test.ts`: 3 new tests.
  - All seven actions are allowed on the workspace FRN from the panel, extension-chat, api and cli origins, and
    through the browser session policy.
  - They are denied in another workspace, on another person's user and on another person's project.
  - Nothing else is widened on the workspace FRN.
- `src/tests/fluxnode-member-runs.test.ts` (new, real-sql). It lives in `src/tests` because it has several subjects:
  the IAM policy, the mount and the service.
  - Every FluxNode endpoint is decided only by `FluxIQUserAccess`, on the workspace, through the B5 mount, over the
    real runner (`fluxNodeLane`).
  - Ana starts, follows to `ended/achieved`, reads and lists her run.
  - Bo passes IAM on every endpoint, and gets `unknown_run` (404) for read, follow, answer, stop and control, and an
    empty list.

## Commands run and observed results

The machine was heavily loaded by other lanes: vitest collection alone took 5-11 minutes per run.

- **`npx vitest run src/platform/keys`** (before the rename): `Test Files 4 passed (4) / Tests 57 passed (57)`.
- **`npx vitest run src/programs/_shared/key-access`**: the two light files passed (authority 13, caller-key-choices
  3). Then the run died with `Error: Worker exited unexpectedly` (tinypool) while collecting the payment test.
- **`npx vitest run …/key-session-payment.test.ts --pool=forks --poolOptions.forks.singleFork`**, three runs:
  - Run 1 died with "Worker exited unexpectedly" during transform (315 s), before any test.
  - Run 2, with `NODE_OPTIONS=--max-old-space-size=6144`, printed `Tests 1 passed (3)` and then the same worker
    exit.
  - Run 3, the same command with `--reporter=verbose`, printed `Test Files 1 passed (1) / Tests 3 passed (3)`
    (duration 786 s, collect 680 s).

  I read the two crashes as the loaded machine killing the worker: free memory was about 2.4 GB of 12. That is not
  proven; see Not verified.
- **Mutation, item 1.** Removing `|| proved.principal.workspaceId !== proof.workspaceId` from `authority.ts` made
  `authority.test.ts` fail ("pays nothing for … another workspace's …": `1 failed | 12 passed (13)`). After restoring
  it: `13 passed (13)`.
- **`npx vitest run src/platform/iam/predefined src/platform/keys/runtime/tests/key-session-actor.test.ts`**:
  `Test Files 5 passed (5) / Tests 49 passed (49)`.
- **Mutation, item 2.** Shrinking `OwnFluxNodeRuns` to `ListFluxNodeRuns` only made `user-access.test.ts` fail:
  `1 failed | 23 passed (24)`. After restoring it: `24 passed (24)`.
- **`npx vitest run src/tests/fluxnode-member-runs.test.ts src/server/cli --pool=forks --poolOptions.forks.singleFork`**:
  `Test Files 12 passed (12) / Tests 86 passed (86)`. The `server/cli` filter also matched `server/client-gateway-*`.
  `dev-arguments` (4) and `run-storage-command` (6) are the CLI's. The member test passed in 6242 ms.
- **`tsc --noEmit -p tsconfig.json`** in `packages/fluxiq` (full package, tests included) exited 0 with no output and
  0 `error TS` lines.
- **`node scripts/structure-audit.mjs`**, first run: exit 1, `19 violation(s) across 5 rule(s)`. Three FAILs were
  mine:
  - `imports`: the member test reached into `mount/`;
  - `naming`: three `key-` files in `platform/keys/runtime/`;
  - `statement-packing`: two lines in the payment test.

  All three are fixed: the test imports the `fluxnode-api` barrel, the new files are `session-actor.ts` and
  `session-token-digest.ts`, and the test has a `closeRuntime` helper. Warnings on my paths:
  - `framework/index.ts` 608 lines (advisory 400; +3 from me);
  - `programs/_shared/runtime.ts` 700 lines (advisory 400; +9 from me; B5 left it at 691).
- **After the fixes:**
  - `node scripts/structure-audit.mjs` exited 1 with `11 violation(s) across 3 rule(s)`. Every FAIL is in
    `apps/web/src/features/**`, which is other lanes' in-flight work (`as-never`, `imports`, `statement-packing`).
    None is in my paths. On my paths there are only the two advisory `file-lines` warnings above.
  - `tsc --noEmit -p tsconfig.json` in `packages/fluxiq` exited 0 with 0 `error TS` lines.
  - `npx vitest run src/platform/keys src/programs/_shared/key-access src/tests/fluxnode-member-runs.test.ts
    src/programs/secret-keys/runtime/tests/authenticated-access.test.ts src/programs/secret-keys/runtime/tests/host-sealed-keys.test.ts
    src/platform/iam/predefined --pool=forks --poolOptions.forks.singleFork` printed `Test Files 15 passed (15) /
    Tests 156 passed (156)`, with no worker exit.

## Not verified

- **The web host.** The hosted panel does not yet route an API key's payer through this. It needs the `apps/web`
  changes in Open question 1, which I may not make. Until then, an API key run still pays nothing, exactly as before:
  its `api-key:<keyId>` payer is still read as a panel session and refused.
- **Whole directories not run:** `framework/` and `programs/_shared/tests/` (I made one-option edits to
  `framework/index.ts` and `runtime.ts`). The payment test builds the real runtime with the new option, and the full
  package tsc is clean.
- **A real FluxNode run started with an API key that calls a model.** The payment test stops at the key release that
  model resolution performs. No run, no provider call.
- **The worker crashes.** I did not prove the cause of the two "Worker exited unexpectedly" exits. The third
  identical run passed.
- **The web test that expected the old member gap** (Open question 2) was not run. It is in `apps/web`.
- **Item 3** is not implemented.

## Open questions or contradictions found

1. **Web changes needed for item 1** (`apps/**`, not mine):
   - `apps/web/src/app/api/fluxnode/server/select-api-key.ts`:
     - set `actorSessionId: keySessionActorId({ keyId, token })` (from `fluxiq/platform`) in place of
       `api-key:${keyId}`;
     - its IAM `AppRouteActor.sessionId` may stay as it is;
     - update its doc comment, which says the person's key is not released.
   - `apps/web/src/lib/fluxiq.ts`: pass `secretKeySessions: getKeySessionService` (lazy; from
     `server/key-sessions`) into both `createFluxIQWebInstance` for the primary and `tenantOptions`, through
     `create-tenant.ts`'s input.
   - `workspaceKeyPrincipalAuthority` needs no change.
2. **Web test to flip.** `apps/web/src/app/api/fluxnode/server/tests/mount.test.ts`, "on the hosted service, lets a
   member's policy start a run but not yet read one", expects 403 on `GET /runs/run_1`. With item 2 it now gets
   through IAM. That fake's service answers instead, so the test must change to expect the read to be allowed.
3. **Guide text now stale.** `docs/fluxnodes/guides/authenticating.md`, "Current limits", still lists both gaps. The
   member one is closed in Core now. The API-key one closes once item 1 of this list lands in the web. Not mine (I
   own only the README index).
4. **`runtime.ts` and `framework/index.ts` edits.** I took "the host's KeySessionService wiring" to include the one
   option (`secretKeySessions`) through these two files. `runtime.ts` is also B5's file. My edit there is three hunks:
   the import, the option and its doc comment, and one line in the `localSecretKeyUseAuthority` call.
5. **Key-session lifetime vs long runs.** Per the brief, a run's model calls stop paying once the key session it
   started with expires. Sessions last 1 h by default (15 min to 12 h). A longer exploring run would then wait for
   setup, as a panel run does when its sign-in ends. If runs should outlive the session, the payer would need
   rebinding to the person's newer session (for example on `follow`). That is a design decision for the lead.
6. **IAM catalog.** The nine FluxNode actions are not registered in `platform/iam/catalog/app-route-actions.ts`, so
   the policy editor, the simulator and the generated ReadOnlyAccess list do not know them. A viewer on the hosted
   service therefore cannot list or read runs. Not mine.
7. **Item 3 seam:** choose (A) or (B) above. I recommend (A).

---

# Follow-up (sub-supervisor's second brief, same day)

The sub-supervisor approved seam A and assigned me `runtime.ts`, `framework/index.ts`, `server/cli/**`,
`platform/iam/catalog/app-route-actions.ts`, `select-api-key.ts` with the mount tests, `lib/fluxiq.ts` with
`create-tenant.ts`, and `authenticating.md`.

## Outcome (follow-up)

Partial. Items 1, 2, 3 and 5 are done. Item 4 (the IAM catalog) is blocked by the must-not-touch list; details below.

## What changed and why (follow-up)

### 1. `fluxiq dev` serves the runtime's one FluxNode service, with the pool (seam A)

- **`programs/_shared/runtime.ts`.** New option `fluxNodeHosts?: (parts: {gateway, automationStudio, domainId}) =>
  FluxNodeServiceSource["hosts"]`.
  - It is called once, after the client gateway and Automation Studio exist, and only when the runtime has an
    active domain.
  - What it returns goes into `createFluxNodeService({ ..., hosts })` for the runtime's one service.
  - The service's own construction check still refuses a pool for another domain.
- **`framework/index.ts`.** `FluxIQOptions.fluxNodeHosts`, passed through.
- **`server/cli/open-host-instance.ts`.** A third argument, `served`, goes only to the served instance, never to the
  domain probe, so a pool is made once.
- **`server/cli/run-dev.ts`.**
  - The `createFluxNodes` option is removed.
  - With `--browsers N`, runDev hands the instance a factory that builds the `FluxNodeHostPool`: the instance's
    gateway, its domain, `capacity: N`, and the Automation Studio lease authority. runDev keeps the pool to close it.
  - runDev then serves `fluxiq.programs.fluxNodes`.
  - Stop order: the service drains first (its `close()` is idempotent, as `run-registry.ts` shows, so the runtime's
    own `detach` closing it again is harmless), then the pool and the managed hosts, then the listeners, then the
    instance.
  - The FluxNode address lines are now always printed, because the API is always served.
- **`server/cli/run-command.ts`.** No longer imports `createFluxNodeService`.

### 2. API-key payment on the panel

- **`apps/web/src/app/api/fluxnode/server/select-api-key.ts`.**
  - The run's payer is `keySessionActorId({ keyId, token })`, which is `key-session:<keyId>:<digest>`, never the
    bearer.
  - The IAM actor's own `sessionId` is unchanged.
  - The doc comment now says how the person's key is released.
- **`apps/web/src/lib/fluxiq.ts`.**
  - New `webKeySessions()`, which dynamic-imports `server/key-sessions` (that module reads `lib/fluxiq`, hence the
    lazy import, as `workspaceKeyPrincipalAuthority` already does).
  - It is passed as `secretKeySessions` to the primary (through `createFluxIQWebInstance`, whose option type gains
    it) and to tenants (through `tenantOptions`).
- **`apps/web/src/lib/workspaces/create-tenant.ts`.** `TenantInput.secretKeySessions`, passed to the instance.
- Each runtime compares the key session's workspace with its own `iam.workspaceId`. The web sets that for the primary
  and for each tenant.

### 3. Web mount test

In `apps/web/src/app/api/fluxnode/server/tests/mount.test.ts`:

- **The API-key test.**
  - It now uses a valid key id, and a canonical bearer that `keySessionActorId` accepts.
  - It expects `actorSessionId` to equal `keySessionActorId(...)`, not to contain the bearer, and to read back to
    `{keyId, sessionRef: 64 hex}`.
  - It expects `via: "api_key"`. Another worker has meanwhile added that channel to `person-caller.ts`, which
    `server/fluxnode-api` owns.
- **The member test.** It now expects a member under the `user` policy to start, read, list and stop. It checks that
  the service was asked as that member each time, since which runs a member reaches is the service's check.

### 4. IAM catalog: blocked

Adding the FluxNode actions to `IAM_APP_ROUTE_ACTIONS` cannot be done within the must-not-touch list.

- **Generated catalog.** The catalog generated from it is `packages/contracts/src/iam/actions.generated.ts`. Core's
  `platform/iam/catalog/tests/live-registry.test.ts` fails on drift until that file is regenerated, and regenerating
  it writes into `packages/contracts/**`.
- **Read-only policy.** It would still not grant them. `IAM_READ_ONLY_ACTIONS` is generated by
  `iamActionsWithPermission(endpoints, "programs.read")`, from program endpoints only, never from app routes. So the
  brief's "read-only policy knows them" needs a change in catalog generation (`actions-with-permission.ts` and
  `read-only-actions.generated.ts`), not only new entries.
- **Route variant.** `IamRouteRegistration` has no `variant`. The FluxNode routes share one method and path (the
  catch-all), and are told apart by the endpoint variant.
  - The web test `app-route-iam/tests/contracts.test.ts` (not mine) checks each catalog entry with
    `appRouteIamContract(method, path)` and no variant, and that throws "Unclassified app route" for the catch-all.
  - So the registration type needs `variant?`. The contracts catalog schema's route source
    (`{kind:"route", method, path}`) may need it too, and that web test needs to pass it.
- **Proposed unit, once `packages/contracts` is free:**
  - `IamRouteRegistration.variant?`;
  - the eleven FluxNode entries, including `runEvidence` (GET) and `flowImport` (POST), which another worker just added
    to `FLUXNODE_API_METHODS`;
  - read-only generation that includes app routes whose access level is Read or List;
  - regenerate both generated files;
  - update the web test to pass the variant.

### 5. Docs

`docs/fluxnodes/guides/authenticating.md`:

- **"What a person sees".** A run is paid through the credential it was started with. An API key's run is paid
  through its key session (named by a digest, proved again at each release) while the key and session stand, the
  person is eligible and the workspace matches.
- **"Permissions".** The member policy grants every listed action on the person's workspace, and which runs a member
  reaches is the service's check.
- **"Current limits"** now holds only what is true:
  - an API key's run pays only while its key session lasts (1 h default, 15 min to 12 h); after that it waits for
    setup with a resume handle;
  - the FluxNode actions are not yet in the IAM action catalog, so the policy editor, the simulator and
    `ReadOnlyAccess` do not know them.
- Both old limits are removed.

### Tests added (follow-up)

- **`server/cli/tests/run-dev.test.ts`** (new, real-sql, 3 tests). `createFluxNodeService` is wrapped through
  `vi.mock` of the fluxnode barrel, so every service made is recorded.
  - `fluxiq dev` makes exactly one service. Its `list` answers `GET /api/fluxnode/v1/runs` over real HTTP.
  - With `--browsers 1` and an active domain, that one service gets the pool for the domain. The stub launcher
    refuses, so runDev stops itself.
  - `--browsers 1` with no domain is refused, with no pool and no launch.
- **`programs/_shared/tests/fluxnodes/tests/fluxnode-hosts.test.ts`** (new, real-sql, 3 tests).
  - `fluxNodeHosts` is called once with the runtime's own gateway, Automation Studio and domain.
  - A pool for another domain throws `managed_host.domain_mismatch` from the service, which proves the pool reaches
    it.
  - It is never called without a domain.
- **`src/tests/fluxnode-member-runs.test.ts`.** Its endpoint table is now partial, because the contracts gained
  `runEvidence` and `flowImport`. An endpoint with no action is refused.

## Commands run and observed results (follow-up)

- **Run-dev test**, `npx vitest run src/server/cli/tests/run-dev.test.ts --pool=forks --poolOptions.forks.singleFork --reporter=verbose`:
  `Test Files 1 passed (1) / Tests 3 passed (3)`.
- **Runtime FluxNode tests**, `npx vitest run src/programs/_shared/tests/fluxnodes --pool=forks --poolOptions.forks.singleFork`:
  `Test Files 3 passed (3) / Tests 5 passed (5)`.
- **Every touched Core directory**, `npx vitest run src/server/cli/ src/programs/_shared/tests/fluxnodes src/tests/fluxnode-member-runs.test.ts src/programs/_shared/key-access src/platform/keys src/platform/iam/predefined --pool=forks --poolOptions.forks.singleFork`:
  `Test Files 19 passed (19) / Tests 144 passed (144)`, with no worker exit.
- **Mutation on seam A.** I removed `...(fluxNodeHosts ? { hosts: fluxNodeHosts } : {})` from `runtime.ts`. Two tests
  failed (`2 failed | 4 passed (6)`): run-dev "gives that one service the managed-host pool…" and fluxnode-hosts
  "builds its one service with what it answers…". I restored it (`grep -c` gives 1).
- **`pnpm --filter @fluxiq/web check`** exited 0 after a 153499 ms tsc. It was not stamped, because
  `packages/fluxiq` inputs changed while it ran (another lane).
- **`tsc --noEmit -p tsconfig.json`** in `packages/fluxiq`: the first run exited 2 with 3 errors, all in my new
  `run-dev.test.ts` (TS2339, from destructuring an unchecked index). I fixed them (`made.services[0]!`) and reran;
  the result is in the final section.
- **`node scripts/structure-audit.mjs`** exited 1 with `1 violation(s) across 1 rule(s)`. The one FAIL is
  `[failure-as-empty] packages/fluxiq/src/framework/automation-service/service/fluxnode/evidence/attempt-evidence.ts:38`,
  which is another worker's file. On my paths there are only advisory warnings:
  - `apps/web/src/lib/fluxiq.ts`: 710 lines and 15 exported values (both were already past their thresholds; +10
    lines from me);
  - `runtime.ts`: 709 lines;
  - `framework/index.ts`: 611 lines.
- **Web vitest.** The web vitest config refuses the stale shared Core `dist`, and rebuilding it under other lanes is
  unsafe. So I used a scratch config, `b12-web-vitest.config.mjs` in my scratchpad, which maps every package
  export's `dist` target to its source file and otherwise mirrors `apps/web/vitest.config.ts`.
  - First run: 2 failed out of 39. One was my mount test expecting `via: "panel_session"` (fixed to `api_key`).
  - The other is `app-route-iam/tests/contracts.test.ts`, "decides every FluxNode endpoint and method…": the
    contracts' `FLUXNODE_API_METHODS` now has 11 endpoint-method pairs, and the web IAM table still has 9. That file
    is not mine; it is the in-flight contracts work. See Open questions.

## Not verified (follow-up)

- **Live behaviour.** No real `fluxiq dev --browsers` with a real launcher, and no live hosted panel.
- **The web wiring end to end.** It is proven in pieces: the web test proves the mount names the payer by the key
  session, and Core's payment test proves that payer form releases the key through real key sessions. No single test
  runs the web mount into a real runtime's key release.
- **`lib/fluxiq.ts`'s `webKeySessions` at runtime.** The dynamic import is not exercised; `web check` typechecked
  it. `create-tenant.test.ts` passed (10 tests) but has no case for the new option.

## Open questions (follow-up)

1. **Item 4** needs `packages/contracts/**` (regeneration and possibly the catalog source schema), the web test
   `app-route-iam/tests/contracts.test.ts`, and a read-only generation change. See "4. IAM catalog" above.
2. **The web IAM table lags the contracts.** `apps/web/src/lib/app-route-iam/contracts.ts` has no contracts for the
   new `runEvidence` (GET) and `flowImport` (POST). Its test fails now, and the mount answers "Unclassified app route"
   for them.
   - The member policy should also grant the `runEvidence` read action once it has a name (for example
     `studio:GetFluxNodeRunEvidence`), as it grants `GetFluxNodeRun`.
   - Not mine: the owner of the new endpoints should add both.
3. **Key-session expiry for long runs** is with the lead, as the follow-up brief said. Behaviour is as briefed.

## Final reruns (follow-up)

- `tsc --noEmit -p tsconfig.json` in `packages/fluxiq` -> exit 0, 0 `error TS` lines (after the run-dev test fix).
- `npx vitest run src/server/cli/tests/run-dev.test.ts --pool=forks --poolOptions.forks.singleFork` -> `Test Files 1 passed (1) / Tests 3 passed (3)`.
- Web vitest through the scratch config, `npx vitest run --config <scratchpad>/b12-web-vitest.config.mjs src/app/api/fluxnode src/lib/workspaces/tests/create-tenant.test.ts src/lib/app-route-iam`:
  `1 failed | 38 passed (39)`.
  - `mount.test.ts` passed 8 of 8, `create-tenant.test.ts` 10 of 10, and `authorize-app-route.test.ts` 8 of 8.
  - The one failure is `contracts.test.ts`, "decides every FluxNode endpoint and method…", from the lagging web IAM
    table (Open question 2 of the follow-up). It is not my file.

---

# Follow-up 2 (IAM catalog, the two new endpoints, read-only policy)

The sub-supervisor freed `packages/contracts/src/iam/**`, `platform/iam/**`, `apps/web/src/lib/app-route-iam/**` and
the read-only generation.

## Outcome (follow-up 2)

Done. All acceptance checks pass. The only failure seen was a 15 s timeout in an unrelated test, and that test passed
when run alone.

## What changed and why (follow-up 2)

- **Contracts.** In `packages/contracts/src/iam/action/catalog-entry.ts`, a catalog `route` source gains an optional
  `variant`: a name of up to 64 letters, digits or dashes that starts with a letter. One method and path that answers
  several actions (the FluxNode catch-all) names which one, as the web's route IAM table does. `catalog-entry.test.ts`
  gets one new test: a variant is accepted, and five malformed ones are refused.
- **Core catalog** (`platform/iam/catalog/`):
  - `route-registration.ts`: `IamRouteRegistration` gains `variant?` and `permission?`. A route registered with
    `programs.read` is in the read-only list.
  - `generate-iam-action-catalog.ts` writes the variant into the route source.
  - `actions-with-permission.ts`: `iamActionsWithPermission(endpoints, permission, routes = [])` also lists the routes
    that name that permission. That is the read-only policy's generation, now over routes too.
  - `app-route-actions.ts` gains the 11 FluxNode actions through a local `fluxNodeRoute` helper. Each has the path
    `/api/fluxnode/v1/[...path]`, its endpoint as the variant, its permission, an access level (List for listing,
    Read for the other reads, Write otherwise), `destructive: false` and a one-sentence description:
    - `CreateFluxNodeSpec`, `CreateFluxNodeRun`, `ListFluxNodeRuns`, `GetFluxNodeRun`, `FollowFluxNodeRun`;
    - `GetFluxNodeRunEvidence` (new);
    - `AnswerFluxNodeRun`, `StopFluxNodeRun`, `ControlFluxNodeRun`, `ExportFluxNodeFlow`;
    - `ImportFluxNodeFlow` (new).
  - `tests/live-registry.test.ts` (the generator) builds the read-only list with `IAM_APP_ROUTE_ACTIONS`.
  - `tests/generate-iam-action-catalog.test.ts` has two new tests: variants in route sources, and route actions
    listed by permission (a route naming none is in no list).
- **Regenerated, not hand-edited.** `FLUXIQ_REGENERATE_IAM_CATALOG=1 npx vitest run src/platform/iam/catalog`
  (in `packages/fluxiq`) rewrote the generated files:
  - `packages/contracts/src/iam/actions.generated.ts`: +13 lines. 11 are the FluxNode entries. 2 were
    already-registered program endpoints of another lane that the committed file lacked.
  - `platform/iam/catalog/generated/read-only-actions.generated.ts`: +6 lines.
    - The four FluxNode reads: `FollowFluxNodeRun`, `GetFluxNodeRun`, `GetFluxNodeRunEvidence`, `ListFluxNodeRuns`.
    - `studio:GetDatasetCapturePage` and `studio:ListDatasetCaptures`: other lanes' already-registered
      `programs.read` endpoints, missing until now (the file had drifted before this run).
  - `destructive-actions.generated.ts`: unchanged.
- **Member policy.** `platform/iam/predefined/user-access.ts`: `OWN_FLUXNODE_RUNS` gains `studio:GetFluxNodeRunEvidence`.
  - Import is not granted to members: it was not asked for, and it writes a Flow under a name. See Open questions.
  - `user-access.test.ts` now covers eight actions.
  - `src/tests/fluxnode-member-runs.test.ts`:
    - routes `runEvidence`;
    - shows the owner reads their run's evidence (200) and the other member gets `unknown_run` for it.
- **Web.**
  - `apps/web/src/lib/app-route-iam/contracts.ts` adds two rows:
    - `fluxNode("GET", "runEvidence", "studio:GetFluxNodeRunEvidence", "programs.read")`;
    - `fluxNode("POST", "flowImport", "studio:ImportFluxNodeFlow", "flows.write")`.

    The comment is updated. The "run this Flow" variant of `POST runs` needs no row.
  - `tests/contracts.test.ts`:
    - The catalog check now passes each entry's `variant` to `appRouteIamContract`, and checks that a catalog
      `permission` equals every caller's permission.
    - New test: the catalog registers exactly the table's FluxNode rows (method, variant, action), and names exactly
      the `programs.read` ones for the read-only policy.
- **Docs.** `docs/fluxnodes/guides/authenticating.md` (I owned it in follow-up 1, and only my own change made it
  stale):
  - The permission table gains the evidence and import rows.
  - It states what the member and read-only policies grant, and that every action is in the catalog.
  - The "not in the catalog" limit is replaced by the one true gap: members cannot import a Flow.

## Commands run and observed results (follow-up 2)

- **Regeneration.** `FLUXIQ_REGENERATE_IAM_CATALOG=1 npx vitest run src/platform/iam/catalog --pool=forks --poolOptions.forks.singleFork`
  -> `Test Files 3 passed (3) / Tests 14 passed (14)`. Then `git diff --stat` (read-only): `actions.generated.ts | 13
  +`, `read-only-actions.generated.ts | 6 +`.
- **Core IAM and member runs.** `npx vitest run src/platform/iam src/tests/fluxnode-member-runs.test.ts --pool=forks --poolOptions.forks.singleFork`
  -> `1 failed | 291 passed (292)`.
  - The failure is `audit/tests/store.test.ts`, "keeps 10,000 polling-like allow rows under 80 bytes each": a timeout
    at 15000 ms, while a full tsc ran alongside.
  - Rerun alone, `npx vitest run src/platform/iam/audit/tests/store.test.ts` -> `Tests 12 passed (12)`.
  - Passing in that run, among others: live-registry (3), generate-iam-action-catalog (9), user-access (24),
    predefined-policies (8, including "ReadOnlyAccess grants exactly the generated read-only actions") and
    fluxnode-member-runs (1).
- **Contracts tests.** `cd packages/contracts && npx vitest run src/iam` -> `Test Files 6 passed (6) / Tests 90 passed (90)`.
- **Contracts typecheck.** `tsc --noEmit` in `packages/contracts` -> exit 0, no output.
- **fluxiq typecheck.** `tsc --noEmit -p tsconfig.json` in `packages/fluxiq` -> exit 0, 0 `error TS` lines.
- **Web check.** `pnpm --filter @fluxiq/web check` -> exit 0 (224465 ms). Not stamped, because `packages/fluxiq`
  inputs changed while it ran.
- **Web vitest**, with the scratch source-alias config (`b12-web-vitest.config.mjs`, as before, because the shared
  Core dist is stale): `npx vitest run --config <scratch> src/lib/app-route-iam src/app/api/fluxnode` ->
  `Test Files 3 passed (3) / Tests 30 passed (30)`. That is `contracts.test.ts` 14 (including "decides every FluxNode
  endpoint and method…"), `authorize-app-route.test.ts` 8 and `mount.test.ts` 8.
- **Structure audit.** `node scripts/structure-audit.mjs` -> exit 0, `structure-audit: passed (592 warning(s), 1731
  baselined)`.

## Not verified (follow-up 2)

- The policy editor and the simulator, which read the catalog, were not run.
- A hosted `ReadOnlyAccess` viewer reading a run was not tried against a live panel. The predefined-policies test
  proves that the policy grants exactly the generated list, which now holds the four FluxNode reads.

## Open questions (follow-up 2)

1. **Should members import a Flow?** `studio:ImportFluxNodeFlow` is not in the member policy. Export is a member's.
   Import writes a Flow under a FluxNode name in the workspace, so I left it out pending a decision. Adding it is one
   line in `OWN_FLUXNODE_RUNS` plus its test.
2. **Catalog drift from other lanes.** Regenerating also added 2 already-registered program actions to
   `actions.generated.ts`. It also added `studio:GetDatasetCapturePage` and `studio:ListDatasetCaptures` to the
   read-only list. Their owners had not regenerated, so `live-registry.test.ts` would have failed on drift without
   this run.
