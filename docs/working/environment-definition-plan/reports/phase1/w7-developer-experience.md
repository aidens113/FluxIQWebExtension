# W7 developer experience: report

Worker: worker (Sonnet), task t1113, brief `briefs/phase1/w7-developer-experience.md`.
CORE = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`; WS = `CORE/packages/client-gateway-websocket/src`; FLUX = `CORE/packages/fluxiq/src`.

## Outcome

Done. All four acceptance checks pass. No part of the design needed a stop.

## Public API (all exported from `@fluxiq/client-gateway-websocket`, through `WS/index.ts`)

```ts
// WS/environment-client/
createEnvironmentClient(environment: Environment, options: EnvironmentClientOptions): EnvironmentClient

type EnvironmentClientOptions = {
  connection: FluxIQServerConnection;
  capture(): EnvironmentView | Promise<EnvironmentView>;
  perform(action: string, refs: Record<string, string>, params: JsonObject): EnvironmentActionOutcome | Promise<EnvironmentActionOutcome>;
  record?(emit: EnvironmentRecordEmit): void | (() => void);   // emit(event) -> client.recording_event
  clientId?: string; name?: string;
  tokenStorage?: ClientGatewayConnectionTokenStorage;          // memory only when omitted
  onPairing?(referenceCode: string | undefined, reason: string): void;
  onError?(message: string): void;
  autoReconnect?: boolean;                                     // default true
  WebSocketImpl?: FluxIQWebSocketConstructor;
};
type EnvironmentClient = { start(): Promise<void>; stop(): Promise<void>; refresh(): Promise<void>; state(): ClientGatewayConnectionState };
type EnvironmentActionOutcome = { status?: ClientGatewayActionResultStatus; view?: EnvironmentView; data?: JsonValue; message?: string; error?: string };
type EnvironmentRecordEmit = (event: EnvironmentRecordingEvent) => Promise<void>;
type FluxIQServerConnection = { url?: string; credential?: { kind: "api-key"; key: string } | { kind: "paired-client"; token: string } | { kind: "panel-session" } };

// helpers also exported: environmentActionName, environmentCommandRefs, environmentParseCommand, environmentClientCredentialToken,
// environmentClientViewIssues, environmentViewUpdate, EnvironmentClientError (code `environment_client.*`), ENVIRONMENT_CLIENT_LOCAL_ENGINE_URL

// WS/environment-test-client/
createTestEnvironmentClient(environment: Environment, options: { screens: Record<string, EnvironmentView>; start?: string; on: readonly TestEnvironmentTransition[]; clientId?: string; name?: string }): TestEnvironmentClient
type TestEnvironmentTransition = { action: string; from?: string; target?: string; params?: JsonObject; to?: string; data?: JsonValue; error?: string };
type TestEnvironmentClient = {
  environmentId: string; screen(): string; view(): EnvironmentView; performed(): readonly TestEnvironmentPerformed[];
  attach(link: { send: ClientGatewayConnectionSender }, options?: { hello?: boolean }): Promise<void>;
  sendView(): Promise<void>;
  receive(message: { type: string; payload?: unknown }): Promise<void>;
};
```

Behaviour of `createEnvironmentClient`:
- It builds a `FluxIQClientGatewayConnection` itself (memory outbox, reconnect on by default). Hello: `clientType: "custom"`, one capability `<id>.actions` listing `<id>.<action>`, `metadata.domainId = <id>`.
- On every `server.session_ready` it flushes the outbox and sends the checked view as `client.state_update { state: { view }, metadata: { domainId, inputId: "<id>.view" } }`. `refresh()` does the same on demand and rejects with `environment_client.view_refused` (issues in the message) without sending when the check fails.
- `server.execute_action`: the action must be declared (`environment.unknown_action`); node-id parameters are split off as `refs`, the rest as `params`, and the whole set is checked against the action's zod params (`environment_client.invalid_params`). Then `perform(action, refs, params)`. The reply is `client.action_result` with `payload.view` (the view `perform` returned, else a fresh `capture()`; omitted for a `returns: "data"` action unless `perform` gave one) and `payload.data`. A throw from `perform` is a `failed` result (`environment_client.perform_failed`). A repeated `commandId` is answered from the first answer and `perform` is not called again.
- If the act ran but the screen after it fails the check or cannot be captured, the result is `unknown` (`environment_client.view_refused` / `capture_failed`), never `failed`, and that view is never sent: Core cannot tell the act did not land.
- Outgoing view check (`environmentClientViewIssues`) is `checkEnvironmentView` plus one added rule: a node may not mark `secret` an attribute the environment declares `showToModel` (`environment_client.secret_shown`). Secret values themselves are not stripped client-side, because Core's own arrival check requires a secret name to be an attribute on the node and Core strips the values (`environmentViewWithoutSecrets`).
- `record(emit)`: `emit` rejects with `environment_client.recording_unmapped` for an event type the environment has no `recording` mapper for; otherwise sends `client.recording_event { ...event, domainId, eventId }`.

## Credential mapping onto the existing connection

The hello has one credential field, `token`, plus `enrolmentTicket` (managed hosts only).
- `paired-client { token }`: carried as the hello `token` (seeded into the token store; a token the gateway issues later replaces it in `tokenStorage`).
- `panel-session`: nothing in the hello; the socket's own session cookies carry it where the platform sends them. Not exercised against a real panel here (see Not verified).
- no credential: hello without a token, the client asks to be paired; `onPairing` receives the reference code.
- `api-key`: **cannot be carried today.** There is no hello field for it. `createEnvironmentClient` throws `environment_client.credential_unsupported` at creation instead of sending it where the gateway would not read it. If t1114 intends a key on the wire, the gateway hello needs a field (or the key must be exchanged for a paired token first).
- Omitted `url`: `ws://127.0.0.1:4777/client`, the transport's existing default, as `ENVIRONMENT_CLIENT_LOCAL_ENGINE_URL`.

`FluxIQServerConnection` is declared in `WS/environment-client/server-connection.ts` with a comment naming `packages/contracts/src/connection/` (t1114). **The lead swaps that declaration for the contracts import at integration** (one file, one export, one re-export line in `environment-client/index.ts`).

## How a Core test attaches the test client (no socket)

The seam is Core's real gateway: `fluxiq.programs.clientGateway.connect({ socket: { send } })` plus `gateway.receive(sessionId, envelope)`, as `framework/environments/register/tests/register-environment.test.ts` already does. The test client speaks the gateway's own messages and `attach` takes any object with a `send(type, payload)`.

```ts
const gateway = fluxiq.programs.clientGateway;
const client = createTestEnvironmentClient(environment, { screens, on });
const session = gateway.connect({ socket: { send: (raw) => { void client.receive(JSON.parse(raw)); } } });
let n = 0;
await client.attach({ send: (type, payload) => gateway.receive(session.sessionId, { id: `m.${++n}`, protocolVersion: CLIENT_GATEWAY_PROTOCOL_VERSION, timestamp: Date.now(), type, payload }) });
const pairing = gateway.snapshot().pairings.find((p) => p.requestedBySessionId === session.sessionId)!;
await gateway.approvePairing(pairing.pairingCode, { approvedByUserId: "test.user" });
// approval sends server.session_ready over the socket; the client answers it with its view. Commands from
// fluxiq.programs.automationStudioClientGateway.executeAction(...) reach receive() the same way and are answered.
```

Proven with a throwaway test (deleted) in `FLUX/platform/panel/host-modules/tests/`: against a real `FluxIQ`, after approval `executeAction(session.sessionId, { actionType: "kiosk.tap", parameters: { target: "r-start" }, target: { ref: "r-start" } })` returned `succeeded` with the next screen's view in `payload.view`, and `client.screen()` was `tickets`. The probe did not call `registerEnvironment` (framework/environments was mid-change by W4b: `register-environment.ts` still read `environment.runtimes` while contracts now has `runtime`).

Import path for a Core test: `fluxiq` has no dependency on this package and no path alias for it, so the probe imported it relatively (`../../../../../../client-gateway-websocket/src/environment-test-client/index.ts`). Decision for the lead or W5: add `"@fluxiq/client-gateway-websocket": ["packages/client-gateway-websocket/src/index.ts"]` to `tsconfig.base.json` `paths` and a matching alias in `packages/fluxiq/vitest.config.ts` (neither is mine), or keep the relative import. Rules for the test client: `from` limits a rule to a screen, `target` matches any node-parameter ref, `params` must match exactly; the first matching rule wins. It refuses with `failed` results: `environment.unknown_action`, `environment_client.invalid_params`, `environment.target_not_found` (ref not on the current screen), `environment.action_not_offered` (node's `actions` lacks it), `environment_client.no_transition`. A rule's `error` answers `failed` with that code and stays on the screen. It throws at creation for a screen that fails `environmentClientViewIssues`, a rule naming an undeclared action or an unknown screen.

## Host module seam

Files edited in `FLUX/platform/panel/host-modules/`:
- new `default-environment.ts`: `defaultEnvironment(namespace)` finds a `defineEnvironment` result on `default` (or on `default.default` for a CommonJS `module.exports`), by shape (`id`, `title`, `runtime`, `actions`, `result()`, `guidance`).
- `load-platform-host-modules.ts`: after collecting `registerFluxIQHost`, a default-exported environment adds an instance registration `(fluxiq) => { registerEnvironment(fluxiq, environment) }` (value import from `framework/environments/index.ts`). Host function first, environment second. `applyHostInstanceRegistrations` and `types.ts` are unchanged, so `registerFluxIQHost` modules behave exactly as before.
- `index.ts`: exports `defaultEnvironment`.

Because registrations run through `applyHostInstanceRegistrations`, `registerEnvironment`'s own refusals (`EnvironmentRegistrationError`) surface when the instance is opened.

## Confirmed, not rebuilt (lead's points)

- `compare` inference: `inferEnvironmentNodeCompare` in `CORE/packages/contracts/src/environment-nodes/attributes/infer-compare.ts` (string text, number/boolean exact, list set, box bounds, else pairs); used by `environmentNodeAttributeCompare` in `.../attributes/attribute-compare.ts`; tests in `.../attributes/tests/compare.test.ts`.
- Fail-closed scope: `environmentScopeAllows` in `FLUX/framework/environments/scope/scope-allows.ts` (tests `scope/tests/scope-allows.test.ts`), exported from `framework/environments/index.ts`.

## Commands run and observed results

1. `cd CORE/packages/client-gateway-websocket && pnpm.cmd exec vitest run src/environment-client src/environment-test-client` -> 3 files, 30 tests passed (view-check 4, client 17, test client 9).
2. `cd CORE/packages/fluxiq && pnpm.cmd exec vitest run src/platform/panel/host-modules` -> 4 files, 17 tests passed (the 11 existing plus 6 new).
3. `pnpm.cmd --filter @fluxiq/client-gateway-websocket check` -> exit 0 (first run failed with 2 types of zod in my fixture; fixed, re-run passed). `pnpm.cmd --filter fluxiq check` -> exit 0 (99.7 s).
4. `node scripts/structure-audit.mjs` -> `structure-audit: passed (591 warning(s), 1747 baselined)`. It first failed twice on my code (`as-never` in a test, `failure-as-empty` on a `.catch`); both fixed, no baseline change. No warning names a file of mine.
5. Throwaway attach probe against a real FluxIQ gateway: 1 test passed; file deleted (host-modules `tests/` now holds only the 4 expected files).
6. Grep of my files for web terms (page, site, dom, selector, click, browser, tab, scroll, element, xpath): no hits.

## Not verified

- `panel-session` against a real panel: the cookie-carried session is the design, not exercised; the in-repo transport and `FakeSocket` cannot show it.
- `createEnvironmentClient` against a real WebSocket and a real FluxIQ server end to end (the tests use `FakeSocket`; the attach probe used the test client, not the real helper).
- `registerEnvironment` itself through the host-module seam: the seam test replaces it with a stub (W4b's framework/environments was in flux); the registration has its own tests.
- Browser-imports rule: the audit passed with the new files reachable from `WS/index.ts` (a browser bundle entry), but no real bundle was built.
- I did not rebuild `@fluxiq/client-gateway-websocket` dist.

## Open questions or contradictions found

1. **`api-key` credential has no carrier in the hello** (see mapping). Needs a gateway decision in t1114 if keys are meant to go straight on the socket.
2. **Test config outside my paths:** `WS/../vitest.config.ts` got one alias line, `"@fluxiq/contracts/environment-nodes"` (the existing `"@fluxiq/contracts"` prefix alias otherwise rewrites that subpath to a nonexistent file). Same-reason alias is needed in any other package's test config that imports this subpath through a prefix alias.
3. **zod in the WS tests:** this package does not depend on zod and it is not resolvable from here. `WS/tests/environment-fixture.ts` imports contracts' own copy by relative path (`../../../contracts/node_modules/zod/index.js`) and casts it to the one shape the fixture uses, because two copies of zod's types are not assignable to each other (tsc error `_cached`). A cleaner fix is a `zod` devDependency in this package's `package.json` (not done: not in my ownership; it needs a `pnpm install`).
4. **Core test import of the test client** needs a path alias or a relative import (see attach section).
5. **Mid-migration inconsistency seen, not mine:** at probe time `FLUX/framework/environments/register/register-environment.ts` and `tests/made-up-environment.ts` still used `runtimes`, while contracts' `Environment` has `runtime: string`. W4b's work, expected to land.
6. The `record` hook sends events whether or not a recording is open; the gateway decides what to do with an event outside a recording. Core's recording-domain events were not checked here.

Files changed (new unless noted), all under CORE:
- `packages/client-gateway-websocket/src/environment-client/` (`action-name.ts`, `action-outcome.ts`, `command-refs.ts`, `create-environment-client.ts`, `credential-token.ts`, `error.ts`, `index.ts`, `local-engine-url.ts`, `parse-command.ts`, `server-connection.ts`, `types.ts`, `view-check.ts`, `view-update.ts`, `tests/create-environment-client.test.ts`, `tests/view-check.test.ts`)
- `packages/client-gateway-websocket/src/environment-test-client/` (`create-test-environment-client.ts`, `find-node.ts`, `index.ts`, `match-transition.ts`, `types.ts`, `tests/create-test-environment-client.test.ts`)
- `packages/client-gateway-websocket/src/tests/environment-fixture.ts`
- `packages/client-gateway-websocket/src/index.ts` (modified: 2 export lines)
- `packages/client-gateway-websocket/vitest.config.ts` (modified: 1 alias line)
- `packages/fluxiq/src/platform/panel/host-modules/default-environment.ts`, `load-platform-host-modules.ts` (modified), `index.ts` (modified), `tests/default-environment.test.ts`, `tests/environment-host-module.test.ts`
