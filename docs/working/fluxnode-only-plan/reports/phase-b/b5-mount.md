# B5: the FluxNode API mounted for people (t1114 phase B)

## Outcome

Done, with three gaps outside my paths that need other owners (see Open questions 1-3).

The panel now serves the FluxNode API at `/api/fluxnode/v1/...` to signed-in people, paired clients and API keys. Each call
acts as its person. The local open-mode listener is unchanged and stays loopback only.

Every route goes through one authenticated mount, including the new `runs/{id}/control`. The lead's binding conditions
are met:

- **CSRF.** A cookie call must come from the panel's own origin. This is an origin comparison, not a blanket refusal of
  `Origin`.
- **IAM** is decided per endpoint.
- **Tenant isolation.** The workspace is selected from the credential.
- **Revocation.** A revoked or disabled client, key or person is refused.
- **No credential** is refused as `unauthenticated`.
- **Refusals** use the FluxNode error contract.
- **Payment.** A person's model calls carry their own authenticated session as the payer. This holds for panel sessions
  and paired clients. For API keys, see Open question 2.

`runtime.ts` creates the process's one FluxNode service and binds the chat's port (`conversations.bindFluxNodes`, which
B6 has added) last. `runtimes` is left unset because `fluxiq.runtimeBundles` does not exist yet.

## What changed and why

### Core: `packages/fluxiq/src/server/fluxnode-api/`

- **`answer-fluxnode-call.ts`** (new). One credential-free answer for a call: path, method, body against the contract,
  then the service.
  - The dispatch moved here from `api-handler.ts`, so open mode and the mount share it.
  - It adds `runControl`, which takes `fluxNodeRunControlSchema` and calls `service.control`.
- **`fluxnode-call.ts`** (new). The `FluxNodeCall` and `FluxNodeReply` types.
- **`api-handler.ts`.** The open-mode Node handler, now built on `answerFluxNodeCall`. Same guards, same owner caller.
- **`handler-options.ts`.** Gains `FLUXNODE_API_DEFAULTS`.
- **`route-fluxnode-path.ts`.** Routes `runs/{id}/control`.
- **`mount/`** (new; the barrel re-exports it). The mount for people, over web-standard `Request` and `Response`:
  - `mount-fluxnode-request.ts`: `mountFluxNodeRequest(request, ports)`. It works in this order:
    1. Reads the credential; with none, answers 401 `unauthenticated`.
    2. For a cookie call, runs the same-origin check.
    3. Checks the route and method (404 or 405).
    4. Calls `ports.select({credential, endpoint, method})`: the server proves the credential, selects the person's
       workspace and decides IAM. It answers 401, 403 or 503, mapped to `unauthenticated`, `forbidden`, or `internal`
       with status 503.
    5. Revalidates, then answers as the person.
    6. Holds the selection until the response ends, including for a stream.
    7. Catches any throw as `internal`, logging only the error's kind.
  - `credential-of.ts`:
    - a bearer `fxs1.…` is an `api-key`;
    - any other bearer is a `paired-client`;
    - with no bearer, the session cookie is a `panel-session`.
    - A bearer wins over a cookie, and the cookie is then not read.
  - `session-origin-refusal.ts`: the CSRF check.
    - `Origin`, if sent, must equal the panel origin exactly.
    - `Sec-Fetch-Site`, if sent, must be `same-origin`, or `none` for a read.
    - A write must carry one of the two.
  - `person-caller.ts`: `fluxNodePersonCaller`, which builds the person variant from the server's own `actorUserId` and
    `actorSessionId`. An API key is carried as `via: "panel_session"` (Open question 1).
  - `answer-fluxnode-request.ts`: refuses a non-JSON POST, then answers through `answerFluxNodeCall` with a
    `FluxNodePersonCaller`. The type cannot be the owner.
  - `event-stream-response.ts`: an SSE `ReadableStream` with keep-alive.
    - It ends after `ended`, on client abort or cancel, or when `stillAllowed()` (revalidate) says no before an event.
    - It always returns the iterator and calls `onEnd`.
  - `refusal-response.ts`, `read-request-json-body.ts`: helpers for the above.
- **`tests/fake-fluxnode-service.ts`** gains `control`.
- **`tests/api-handler.test.ts`** gains an open-mode control test.

### Core: `programs/_shared/runtime.ts`

- **`fluxNodes: FluxNodeService`.** Made with `createFluxNodeService({ service: automationStudio, domainId: paths?.domainId ?? null })`.
  - Nothing is read until the first call.
  - `detach()` starts its `close()`, and `settled()` awaits it.
- **Chat binding.** `automationStudio.conversations.bindFluxNodes(fluxNodes)` is bound last, just before the return.
- **`offlineSettings`** (new `GlobalProgramOfflineSettings`). Provides `workspace()`, `project(id)`,
  `setWorkspace(change)`, `setProject(id, change)` and `resolvedFor(projectId)`.
  - It uses the same `AutomationStudioOfflineSettingsPanelStore` that is bound to the service, now hoisted to a const.
  - `resolvedFor` uses `automationStudioOfflineSettingsFor`.
- **Tests.** In `programs/_shared/tests/fluxnodes/tests/`: `fluxnode-service.test.ts` and `offline-settings.test.ts`.
  - They are a two-file test group because one more file in `programs/_shared/tests/` broke the directory's 25-file
    limit.
  - This test folder is outside the brief's listed paths. It holds the tests of `runtime.ts`, which I own.

### Web: `apps/web/src/app/api/fluxnode/`

- **`v1/[...path]/route.ts`.** `GET` and `POST` call `mountFluxNode` (nodejs runtime, dynamic).
- **`server/ports.ts`.** The panel's `FluxNodeMountPorts`:
  - the cookie, through `sessionIdOf`;
  - the panel origin;
  - `select`, which looks up `appRouteIamContract(method, "/api/fluxnode/v1/[...path]", endpoint)`.
- **`server/select-session.ts`.** Handles a panel session or paired client through the existing `workspaceRouteContext`:
  identity, workspace lease, revocation and disabled checks, and IAM with revalidation.
  - It passes a header-only copy of the request carrying only the chosen credential.
  - The payer session is the panel session id, or `client-gateway:<id>` for a paired client.
- **`server/select-api-key.ts`.** The API key path:
  1. `KeySessionService.authenticate(token)` (Core's `platform/keys`, from `server/key-sessions`) gives the user,
     workspace and key id.
  2. In single tenancy, a key for a workspace other than the primary is refused.
  3. Acquires that workspace and requires the person to be enabled with a role.
  4. Decides IAM with `authorizeAppRoute(..., "api-key", actor)`.
  5. Each revalidation proves the key again.
  - `KeySessionError` maps to 401; any other failure to 503.
- **`server/panel-origin.ts`.** The public origin on a public server. On a local install, the request's own host, which
  mirrors the middleware's `isCrossSiteRequest`.
- **`server/mount.ts`** and **`server/index.ts`.**

### Web: `apps/web/src/lib/app-route-iam/`

- **`types.ts`.** `AppRouteCaller` gains `"api-key"`.
- **`authorize-app-route.ts`.** An `api-key` actor is decided with no channel. Other callers are unchanged.
- **`contracts.ts`.** Nine FluxNode contracts on the catch-all path, with the endpoint as the variant. Each applies the
  same permission to all three callers, and every resource is the workspace.

  | Endpoint | Action | Permission |
  | --- | --- | --- |
  | `specs` | `studio:CreateFluxNodeSpec` | `flows.write` |
  | `POST runs` | `studio:CreateFluxNodeRun` | `runtime.control` |
  | `GET runs` | `studio:ListFluxNodeRuns` | `programs.read` |
  | `run` | `studio:GetFluxNodeRun` | `programs.read` |
  | `runEvents` | `studio:FollowFluxNodeRun` | `programs.read` |
  | `runAnswers` | `studio:AnswerFluxNodeRun` | `runtime.control` |
  | `runStop` | `studio:StopFluxNodeRun` | `runtime.control` |
  | `runControl` | `studio:ControlFluxNodeRun` | `runtime.control` |
  | `fluxNodeExport` | `studio:ExportFluxNodeFlow` | `flows.write` |

  It also adds three panel-only offline-settings contracts.
- **`tests/contracts.test.ts`.** Allows `api-key`, and checks:
  - the FluxNode table against `FLUXNODE_API_METHODS`;
  - that every FluxNode endpoint asks the same permission of all three callers;
  - that only FluxNode routes accept `api-key`;
  - the offline-settings contracts.
- **`FLUXNODE_API_METHODS` and `FluxNodeApiEndpoint`** are re-exported from `fluxiq/server`, because the web app does not
  depend on `@fluxiq/contracts`.

### Web: `apps/web/src/app/api/panel/offline-settings/`

- **`route.ts`.**
  - `GET` returns the workspace pair. With `?projectId=` it also returns the project's pair and `resolved`.
  - `POST {scope:"workspace"|"project", projectId?, recordings?, offlineEngine?}` sets the pair. Each value is `true`,
    `false` or `null`.
  - It goes through `withWorkspaceRouteJson`, with IAM on the workspace or the project, for panel callers only.
- **`offline-settings-change.ts`.** A strict body reader.
- **`tests/route.test.ts`.**

### Docs

New `docs/fluxnodes/guides/authenticating.md`. It covers:

- the two servers;
- the three credentials and the bearer-over-cookie rule;
- the same-origin check;
- run ownership and workspace selection;
- the permission table and refusals;
- current limits (Open questions 2 and 3);
- the offline-settings route.

## Commands run and observed results

- **Core typecheck of my files.** `tsc -p <scratch tsconfig: fluxnode-api barrel, runtime.ts, all my Core tests, the headless fluxnode-mount test>`
  printed no output. I used a scratch config because the package-wide check is blocked by other lanes' files (next item).
- **`pnpm --filter fluxiq check`** exited 2. Errors appear only in B6's in-flight test files:
  - `programs/automation-studio/api/handlers/tests/conversations.test.ts` (1)
  - `.../api/tests/answer-first-chat-road.test.ts` (4)
  - `.../answer-first-run-task-flow.test.ts` (2)
  - `.../caller-paid-result-check.test.ts` (1)
  - `.../extension-chat.test.ts` (1)

  Each is `Property 'fluxNodes' is missing in type ... AutomationStudioConversationCommandContext` or `'answered' does
  not exist`. There are no errors in my files.
- **Core vitest.** `npx vitest run src/server/fluxnode-api src/server/headless/tests/fluxnode-mount.test.ts src/programs/_shared/tests/runtime-fluxnodes.test.ts`
  printed `Test Files 7 passed (7) / Tests 62 passed (62)`. That run was after the move into `mount/`. It covers
  `api-handler`, `body-refusal-code`, `sdk-acceptance` (real SDK, real runner), `mount/tests/mount-fluxnode-request`
  (15 tests), `mount/tests/mount-person-runs` (real runner) and the headless test.
  - After the regroup: `npx vitest run src/programs/_shared/tests/fluxnodes` printed `Test Files 2 passed / Tests 2 passed`.
- **Mutation check.** Making `fluxNodeSessionOriginRefusal` return null failed "refuses a cookie call from another site,
  and a cookie write that shows no origin at all" (`1 failed | 14 passed`). I restored it and confirmed.
- **`pnpm --filter @fluxiq/web check`** exited 0. It printed `"build-cache":"build","step":"web:check"`, ran for
  188374 ms, and printed no errors.
- **Web vitest.** The web vitest config refuses a stale Core `dist`, and rebuilding the shared `dist` under the other
  lanes was not safe. So I ran the web tests with a scratch config (`b5-web-vitest.config.mjs` in my scratchpad) that
  aliases `fluxiq` and `@fluxiq/contracts` to source, as `tsconfig.base.json` does for tsc.

  `npx vitest run --config <scratch> src/app/api/fluxnode src/app/api/panel/offline-settings src/lib/app-route-iam`
  printed `Test Files 4 passed (4) / Tests 34 passed (34)`:
  - mount: 8;
  - offline settings: 5;
  - contracts: 13;
  - authorize: 8.

  Adding `src/lib/workspaces/routes` gave `1 failed | 126 passed (127)`. The failure is pre-existing (Open question 6).
- **Structure audit.** `node scripts/structure-audit.mjs` printed `structure-audit: passed (593 warning(s), 1736 baselined)`.
  - Only advisories touch my paths:
    - `programs/_shared/tests/` has 25 files (advisory 15);
    - `runtime.ts` has 691 lines (advisory 400; it was 646);
    - `iam-registry-fixtures.ts` (not mine).
  - Earlier runs had two FAILs of mine, both fixed:
    - `failure-as-empty` in the offline route: `.json().catch`, replaced by a named `SyntaxError`;
    - `swallowed-failure` in `read-request-json-body`: given a best-effort reason.
  - The third run's `directory-files` FAIL is also fixed, by the test regroup.

## Not verified

- **Live behaviour.** No live browser or real Next server was run. Not exercised:
  - the SDK's `panel-session` with `credentials:"include"` from a real page;
  - the extension's SDK token over HTTP;
  - CORS preflight behaviour;
  - SSE through Next's response streaming.
- **API key path against the real stack.** No real SQLite key store or hosted platform. The key session service was
  faked through `FluxNodeApiKeyDeps`, and the multi-tenant fixture is the existing `route-runtime.ts`.
- **Payment.** A real model key was not released through Secret Keys for a FluxNode run. Only the lane's payer capture
  proves that the person's `{actorUserId, actorSessionId}` reaches model resolution.
- **Closing with runs in flight.** `FluxIQ.close()` with a run still going (`detach`, then `settled` awaiting
  `fluxNodes.close()`) was not tested. Only "no new run after detach" was.
- **Chat end to end.** Chat work through the newly bound port is B6's to test. I only proved that the port reaches the
  runtime's service.
- **Full suites** were not run, under the narrow-checks rule.

## Open questions or contradictions found

1. **`FluxNodeCaller.via` has no API key variant** (B2's `service/fluxnode/fluxnode-service.ts`). An API key caller is
   carried as `"panel_session"`, documented in `person-caller.ts`. Please add `"api_key"` to the person variant's `via`.
   `fluxNodePersonCaller` then needs a one-line change.
2. **An API key cannot pay with its person's model key.** `programs/_shared/key-access/model-ports.ts` maps any
   non-`client-gateway:` session to a `session` principal. `localSecretKeyUseAuthority` then calls
   `identity.validateSession("api-key:<keyId>")`, which fails.
   - Effect: a run started with an API key ends `waiting_for_person` (setup) when it needs the model. A zero-call replay
     works.
   - Fix (Secret Keys, key-access and the web host wiring; none of them mine): add a `key-session` principal
     `{userId, keyId}` to `SecretKeyUsePrincipal`, and validate it through the host's `KeySessionService` (key not
     revoked, person eligible). The web host passes that authority into `createGlobalProgramRuntime`.
3. **On the `service` profile, members can start runs but cannot read them.** `IAM_USER_ACCESS` grants members only
   `Create*` on the workspace FRN. A member can therefore start runs and register specs, but not list, read, follow,
   answer, stop, control or export. This is proven by the web test "on the hosted service, lets a member's policy start a
   run but not yet read one".
   - Fix (`platform/iam/predefined/user-access.ts`, not mine): add a statement granting the seven `studio:*FluxNode*`
     run actions on the workspace FRN. This is safe because the FluxNode service refuses another person's run as
     `unknown_run`.
4. **Two FluxNode services in `fluxiq dev`.** `server/cli/run-command.ts` still makes its own
   `createFluxNodeService({ ..., hosts })` over the same Automation Studio. In `fluxiq dev` the HTTP API therefore uses
   the CLI's service, while the chat uses the runtime's. Both write the same project run store.
   - Fix (CLI owner): serve `fluxiq.programs.fluxNodes`. This needs a way to give the runtime's service the managed-host
     pool (`hosts`), for example a runtime option or a bind method on the service.
5. **`runtimes` is left unset.** `fluxiq.runtimeBundles` does not exist (t1113 not on dev), so the wiring line lands with
   t1113, as the code comment says.
6. **Pre-existing web failure.** `apps/web/src/lib/workspaces/routes/tests/deferred-resources.test.ts`, "never invokes a
   resolver for an invalid cookie, unsupported channel or absent identity", expects a bearer-only request to be refused.
   Its route `/api/client-gateway/automation-studio-context` has accepted paired clients since t1095. My changes touch
   only the authorize step, which runs after the resolver.
7. **The guide is not linked from the docs index.** `docs/fluxnodes/README.md` (not mine) does not link
   `guides/authenticating.md`. B11 also noted that it does not link `reference/sdk-connect.md`.
8. **The headless listener is still open mode only.** `server/headless/program-api-listener.ts` was not asked to change.
   A headless server with people could mount `mountFluxNodeRequest` with bearer-only ports.
9. **No `control` response body is specified.** `control` answers the run state body as JSON (200), which matches the
   SDK's "any 2xx".
