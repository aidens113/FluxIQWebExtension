# B11 SDK server connection report (t1114 phase B)

## Outcome

Done. `FluxIQServerConnection` (I-8, exact shape) lives in `@fluxiq/contracts/connection` with a strict zod schema and
parser. `FluxIQ.connect` takes it in both SDK entries. There is a browser-safe `@fluxiq/sdk/client` entry and the Node
entry `@fluxiq/sdk` (same import path as before). There are client methods for every FluxNode route, the connection
`settings` are sent as `context.clientSettings`, and there are tests, a browser-bundle proof, the README and a
reference page. All acceptance checks pass. The structure audit reports nothing in my paths.

## What changed and why

### Contracts (`packages/contracts`)

- New `src/connection/`, with `src/connection.ts` as the subpath entry and `package.json` `exports["./connection"]`. The
  version is unchanged.
  - `server-credential.ts`: `FluxIQServerCredential`, `fluxIQServerCredentialSchema` (discriminated union, each kind
    strict) and `FLUXIQ_SERVER_CREDENTIAL_KINDS`.
    - `api-key.key` must be non-blank and at most 16384 characters (it may be PEM, with line breaks).
    - `paired-client.token` must be visible ASCII only (header-safe) and at most 4096 characters.
  - `server-connection.ts`: `FluxIQServerConnection` is hand-written exactly as I-8. `fluxIQServerConnectionSchema` is
    strict. `url` must pass `isSecureOrLoopbackUrl(url,"http")`: https anywhere, or http only on loopback, with no user
    name, password or fragment. A refused address gets issue code `connection.url`.
  - `client-settings.ts`: `FluxIQClientSettings` and `fluxIQClientSettingsSchema`, a strict
    `{recordings?, offlineEngine?}` (I-7 client layer).
  - `parse-server-connection.ts`: `parseFluxIQServerConnection(value)` returns `FluxNodeParseResult`, with
    JSON-Pointer issues. It imports only types from `fluxnode`, so there is no runtime cycle.
  - Tests: `connection/tests/server-connection.test.ts` and `client-settings.test.ts`. The first includes a type-level
    check that the type equals the I-8 shape.

### SDK (`packages/sdk`), public API

- **New entry `@fluxiq/sdk/client`** (`src/client.ts`, `exports["./client"]`). It is browser-safe and exports
  `FluxIQ`, define, pipeline, schema, errors, the connection pieces and the sessions. It reaches no `keys/`, `node/` or
  `cli/` module.
- **`@fluxiq/sdk`** (`src/index.ts`) is unchanged for Node users. It now exports the Node `FluxIQ`, a subclass of the
  client `FluxIQ`. `createSession` and `SessionOptions` are still exported from here (they moved to `keys/`).
- **`FluxIQ.connect` in the client entry:** `{url?, credential?, settings?, fetch?}`. It makes no request, and unknown
  options (`apiKey` etc.) are refused with a hint.
  - No credential: open mode, header `FluxIQ-Client: sdk`.
  - `api-key`: `Authorization: Bearer <key>`. A signing key (PEM or `fxkey1.`) is refused with `key_unreadable`.
  - `paired-client`: `Authorization: Bearer <token>`.
  - `panel-session`: no token, `fetch(..., {credentials:"include"})`.
  - No `url`: `http://127.0.0.1:3000`. Only the origin of `url` is used.
- **`FluxIQ.connect` in the Node entry:** adds `apiKey`, `keyFile`, `profile`, `env` and `cwd`.
  - A `credential` is used as given. A signing api-key is proven by the existing key exchange, and only the session
    token is ever sent.
  - `credential` together with `apiKey`, `keyFile` or `profile` is refused.
  - Without a credential, the chain is walked as before.
  - The address comes from `url`, then `FLUXIQ_ENDPOINT`, then the profile's or project's, then local.
- **New methods:**
  - `startRun(request)`: POST runs, answering with the state; it does not follow the run.
  - `answer(runId, answer)`: POST answers, checked against the contracts first.
  - `control(runId, "take_over"|"hand_back")`: POST `runs/{id}/control`, checked first. Any 2xx counts as success,
    because the response body is not specified.
  - `follow(runId, after?, signal?)` gains `signal`.
  - `ResumeOptions.addBudgetUsd`, sent with `resumeHandle`.
  - `startRun({resumeHandle, addBudgetUsd})` also carries a run on.
  - Already present: `getRun`, `listRuns`, `stop`, `register` and `exportFlow`.
- **Settings:** `settings` is checked at connect.
  - Every start-run body gets `context.clientSettings`. A run's own `context.clientSettings` wins field by field.
  - With no settings, no context is added.
  - Pipeline runs take no context, so settings are not sent with them.
  - Since another worker has now added `clientSettings` to `fluxNodeRunContextSchema`, the whole body is validated
    against the contract.
- **New exports:**
  - Types: `FluxIQConnectOptions`, `ServerLink`, and the contracts types re-exported.
  - Connection helpers: `linkToServer`, `credentialSession`, `serverOrigin`, `boundFetch`, `checkedClientSettings`,
    `isSigningKeyText`.
  - Sessions: `createBearerSession`, `createOpenSession`.
  - Node: `nodeLink`, `resolveEndpoint`.
  - `DEFAULT_ENGINE_URL` now comes from `connection/`.
- **`FluxIQ` constructor:** changed from `private` to `protected`, so the Node entry can subclass it.

### SDK internals

- `connection/` (new, browser-safe):
  - `default-engine-url`, `connect-options`, `server-link`, `is-signing-key-text`;
  - `bound-fetch`: the default fetch calls `globalThis.fetch` itself, because a detached `window.fetch` throws
    "Illegal invocation" in browsers;
  - `server-origin`, `checked-client-settings`, `credential-session`, `link-to-server`.
- `node/` (new, Node-only): `connect-options`, `node-link`, `fluxiq`, and `resolve-endpoint` (moved from `client/`).
- `session/`: new `open-session.ts` and `bearer-session.ts`. `create-session.ts` (the signing session) moved to
  `keys/create-session.ts`, and its test moved to `keys/tests/`.
- `client/`:
  - `transport.ts` gains `credentials`. An empty 2xx body is now accepted, and a 2xx body that is not JSON is now
    `SdkError("protocol")` instead of a raw `SyntaxError`.
  - New `start-run-body.ts`.
  - `execute-run.ts` takes the settings.
  - `build-run-request.ts` adds `addBudgetUsd`.
  - `connect-options.ts` and `resolve-endpoint.ts` were removed (moved).
- The CLI and the existing tests were repointed to the `node/`, `keys/` and `connection/` barrels.
- **Behaviour tightening (flagged):** the Node address must now be https, or http on loopback. Before, any parseable
  URL was accepted, so plain http to a LAN host used to work and now fails with `connection.url`.

### Tests added

- `client/tests/connect.test.ts` (12 tests), using a recording fetch in `tests/fake-engine/recording-fetch.ts`:
  - each credential kind's exact headers and `credentials` mode;
  - local open mode;
  - hosted (origin only), self-hosted (`:8443`), cloud and loopback-panel addresses;
  - refusals: signing key, LAN http, bad token, Node options in the browser entry, bad settings;
  - every route's method, path and body;
  - settings merging;
  - an end-to-end `run`.
- `node/tests/fluxiq.test.ts` (5 tests):
  - a PEM credential proven by the key exchange and never sent (fake keyed engine);
  - a bearer credential at `FLUXIQ_ENDPOINT`;
  - credential plus profile refused;
  - LAN http refused;
  - the chain still works, with settings carried.
- `tests/client-entry-bundle.test.ts`: esbuild bundles `src/client.ts` for `platform:"browser"`.
  - It asserts zero errors, no `node:` inputs, no `src/keys|node|cli` inputs and no `process.` in the output.
  - The control case bundles `src/index.ts` the same way and asserts it fails with a `node:` error.

### Docs

- `packages/sdk/README.md`: the old section "Finding the engine and the key" is replaced by "Connecting to a server"
  (all four server kinds, each credential, the two entries, settings). The Node chain moved to a subsection. The
  resume line now says `stopped` can carry a handle, and mentions `addBudgetUsd`.
- New `docs/fluxnodes/reference/sdk-connect.md`: the shape, the entries, the address rule, a credential table,
  examples, settings, and a table of calls per route. It describes only what exists.

## Commands run and observed results

- `cd packages/contracts && npx vitest run src/connection` -> "Test Files 2 passed (2) / Tests 9 passed (9)".
- `pnpm --filter @fluxiq/contracts check` -> exit 0. The cache reused a stamp, so I also ran `node
  node_modules/typescript/bin/tsc --noEmit` in `packages/contracts` -> exit 0, no output.
- `pnpm --filter @fluxiq/contracts build` -> exit 0. `dist/connection.js`, `dist/connection.d.ts` and
  `dist/connection/*` were emitted.
- `pnpm --filter @fluxiq/sdk check` -> exit 0 ("build-cache":"build","step":"sdk:check").
- `cd packages/sdk && npx vitest run` -> "Test Files 23 passed (23) / Tests 122 passed | 2 skipped (124)". Before my
  tests were added: 20 files, 103 passed.
- `pnpm --filter @fluxiq/sdk build` -> exit 0. `dist/client.js`, `dist/client.d.ts`, `dist/node/` and
  `dist/connection/` were emitted.
- Smoke of the built dist (scratch script, since deleted):
  - the client `FluxIQ.connect` panel-session went to `https://getfluxiq.com/api/fluxnode/v1/runs` with no
    authorization and credentials `include`;
  - the Node `FluxIQ.connect` paired-client sent `Bearer pair_1`;
  - the Node `FluxIQ` is a subclass of the client `FluxIQ`;
  - `createSession` is absent from `dist/client.js` and present in `dist/index.js`.
- `node scripts/structure-audit.mjs` -> exit 1, "133 violation(s) across 5 rule(s)". Every FAIL is in
  `packages/fluxiq/src/framework/automation-service/service/{fluxnode,answer-first}/**` (import-cycles,
  failure-as-empty, statement-packing), which other lanes are editing.
  - For my paths the only line is `warn [directory-files] packages/sdk/src/client/: 19 source files is past the
    15-file advisory threshold`. That is advisory, and the count was 20 before.
  - My first run had three FAILs of mine (as-never in a test, a third `run-` prefixed file, a `browserSafe` name).
    All three are fixed.
  - Per-rule runs: docs-links, browser-imports, package-exports, web-vocabulary, as-never and test-placement passed.
    naming, imports and import-cycles list nothing in my paths.
- `cd packages/fluxiq && npx vitest run src/server/fluxnode-api/tests/sdk-acceptance.test.ts src/server/keys-api
  src/platform/keys` -> "Test Files 5 passed / Tests 67 passed". This includes the real SDK over the real runner and
  the key exchange.

## Not verified

- No live browser run: neither a real panel page nor the extension's service worker has used `@fluxiq/sdk/client`.
  So the cookie send with `credentials:"include"`, CORS preflight for the `FluxIQ-Client` header, and the panel's
  same-origin CSRF check are untested.
- Whether the B5 mount accepts each kind: a raw api-key bearer, a paired-client token, a panel session. The SDK only
  presents the credential; acceptance is B5's.
- `control`'s response body (not specified in I-1/I-2).
- Node's own fetch has no cookie jar, so `panel-session` from Node does nothing useful without a custom `fetch`. This
  is not tested.
- No real hosted, self-hosted or cloud server was reached. Addresses were exercised through a recording fetch.

## Open questions or contradictions found

1. **Duplicate settings schema.** `fluxnode/run/context.ts` (another worker's file) now defines `clientSettings`
   inline, identical to `fluxIQClientSettingsSchema` in `connection/`. One owner could import the other. A value
   import from `fluxnode` into `connection` would risk a cycle; the other direction is safe.
2. **Control response unspecified.** The SDK treats any 2xx, including an empty body, as success. If B2/B5 settle on a
   body, the SDK can parse it.
3. **Meaning of a raw api-key.** A non-signing api-key is sent as `Bearer <key>`. What server-side key format a
   hosted "api key" has, and how B5 checks it, is not defined anywhere I read.
4. **Browser bundle list.** `scripts/structure-audit/config.mjs` `browserBundles.entries` should list
   `packages/sdk/src/client.ts` and `packages/contracts/src/connection.ts`, so `pnpm check` guards them too. I did
   not edit it: `scripts/` is outside my paths. My esbuild test guards the SDK entry meanwhile.
5. **esbuild resolution.** The bundle test resolves `esbuild` from the root devDependency (0.25.12). It is not
   declared in `packages/sdk/package.json`, because declaring it would change the lockfile.
6. **`docs/fluxnodes/README.md` not linked.** It still shows only `FluxIQ.connect()` and does not link
   `reference/sdk-connect.md`. That file is outside my paths.
7. **Panel session with no `url`.** Per I-8, an omitted `url` is the local engine, even with `panel-session`. A page
   must pass `url: location.origin`; the docs say so.
8. **Open mode from a web page.** The local engine's open-mode guard refuses any call carrying `Origin`, so a web page
   or extension needs a credential. The docs say so.
9. **Method name differs from I-6.** I-6's port calls the stream `events(runId, after?)`; the SDK method is the
   existing `follow(runId, after?, signal?)`. The wrapper adapts the name.
