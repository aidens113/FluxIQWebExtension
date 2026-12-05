# t1152 Report: Default `showToModel: true` and `kind` -> `type` Public API Rename

## Outcome

Done. All requested Core and WebExt implementation, fixture, simulated world, and documentation updates are complete. Every requested acceptance gate passes on `t1152` changes (`typecheck-changed.mjs` 0 errors in both repos, Core package rebuilds, `contracts`/`sdk`/`client-gateway-websocket`/`ui-components`/`apps/web` narrow vitests, all three simulated `any-environment` harness runs, `structure-audit.mjs` 0 new violations in both repos, WebExt `domain` `environment` and `environment-proof` tests, and WebExt `extension check` + narrow `panel/fluxnode-run` tests). Three pre-existing failures on `HEAD` outside `t1152` remain and are detailed verbatim below.

## What changed and why

### 1. `showToModel` defaults to `true` (opt-out with `showToModel: false`)
Every declared attribute in `Environment["attributes"]` is now shown to the model unless `declaration.showToModel === false`, while undeclared attributes and per-node `node.secret` attributes still never reach the model.

- **Core contracts (`!FluxIQ/packages/contracts/src/environment-nodes/`):**
  - Updated `EnvironmentNodeAttributeDeclaration.showToModel` JSDoc in `attributes/declaration.ts`.
  - Added and exported `isEnvironmentNodeAttributeShown(declaration)` (`declaration.showToModel !== false`) in `attributes/is-attribute-shown.ts` and `attributes/index.ts`, with unit coverage in `attributes/tests/is-attribute-shown.test.ts`.
  - Exported `environmentNodeSecretNames` from `secrets/index.ts` so view/call-word filters share one fail-closed secret-list reader.
  - Updated schema/definition tests in `environment-nodes/tests/schemas.test.ts`, `definition/tests/define-environment.test.ts`, and `definition/tests/check-view.test.ts` (`pin: { showToModel: false }`).
- **Gateway (`!FluxIQ/packages/client-gateway-websocket/src/`):**
  - Clarified `environmentClientViewIssues` JSDoc in `environment-client/view-check.ts` noting that `environmentViewWithoutSecrets` strips `node.secret` values before leaving the client even when `showToModel` defaults to `true`.
  - Updated `tests/environment-fixture.ts` and added tests in `environment-client/tests/view-check.test.ts` proving omitted `showToModel` still withholds/strips node `secret` fields and refuses non-array `secret`.
- **Core framework & runtime (`!FluxIQ/packages/fluxiq/src/`):**
  - Switched visibility checks from `=== true` to `!== false` (or `=== false` to hide) and hardened secret checks with `environmentNodeSecretNames`:
    - `framework/environments/data/read/attribute-shown.ts` (`declared !== undefined && declared.showToModel !== false && !isEnvironmentNodeReference(declared)`) and `plain-rows.ts`
    - `framework/environments/evidence/hooks/call-words/node-words.ts`
    - `framework/environments/evidence/model-text/lens.ts`
    - `framework/environments/evidence/run-node/effect/reading.ts` (`declaration !== undefined && declaration.showToModel !== false`) and `evidence-runtime.ts`
    - `framework/environments/host-runtime/route-state/route-attributes.ts`
    - `framework/environments/recording/recorded/step-reader.ts`
    - `framework/environments/targets/shown-words.ts`
    - `runtime/environment-nodes/view/shape.ts`, `shown-attributes.ts`, `plan/entries.ts`, and `render.ts`
  - Explicitly added `showToModel: false` to matching-only/internal/secret attributes in framework/runtime test fixtures and added tests proving omitted `showToModel` is shown while `showToModel: false` and `node.secret` stay hidden (`data/read/tests/read.test.ts`, `dispatch/tests/dispatcher.test.ts`, `domain/tests/domain-io.test.ts`, `evidence/run-node/tests/parcel-lockers.ts`, `evidence/tests/{id-key,never-shown,run-views-restart,run-views}.test.ts`, `permission/tests/declaration.test.ts`, `targets/tests/ticket-kiosk.ts`, `framework/environments/tests/{made-up-environment,ticket-office}.ts`, `runtime/environment-nodes/identity/tests/kiosk-rules.ts`, `identity/ids/tests/{contradiction,ids}.test.ts`, `view/references/tests/references.test.ts`, `view/tests/{render,session,support,written-attributes}.test.ts`).
- **Fake worlds (`!FluxIQ/scripts/any-environment/worlds/`):**
  - Added explicit `showToModel: false` on hidden/internal attributes (`commands` `nothing`, `odd` `key`, `hub` `address`, `phone` `seat`) and omitted redundant `showToModel: true` in `odd` and `records`.
- **WebExt (`!FluxIQWebExtension/`):**
  - `domain/src/environment/attributes/matched.ts`: added `showToModel: false` to all 14 entries of `WEB_MATCHED_ATTRIBUTES`.
  - `domain/src/environment/tests/web-environment.test.ts`: switched to `declaration.showToModel !== false`, verified `showToModel === false` on all 14 matched attributes, and added a test using `defineEnvironment` verifying omitted `showToModel` is shown while `showToModel: false` stays hidden.
  - `scripts/environment-proof/check/request.mjs:88` and `scripts/environment-proof/node-tree/build-view.mjs:39`: updated checks from `showToModel !== true` / `=== true` to `!Object.hasOwn(...) || === false` / `!== false`.

### 2. Replace `kind` with `type` in public SDK/contract APIs, node attribute examples, and worlds
Internal TypeScript unions (`DataStep`, `DataPipeline["source"]`, `DataLineage["source"]`, `FluxNodeRunEvent.kind`, `FluxNodeRequestCredential`, etc.) were kept untouched; breaking renames with no backward compatibility were applied to public SDK/contract APIs and node `type` attribute usages:

- **`FluxIQServerCredential` (`!FluxIQ/packages/contracts/src/connection/server-credential.ts`):**
  - Renamed `FLUXIQ_SERVER_CREDENTIAL_KINDS` -> `FLUXIQ_SERVER_CREDENTIAL_TYPES` and switched the discriminated union key from `kind` to `type` (`"api-key" | "paired-client" | "panel-session"`).
  - Updated all Core callers & tests: `contracts/src/connection/tests/server-connection.test.ts`, `client-gateway-websocket/src/environment-client/{credential-token,server-url}.ts`, `environment-client/tests/{create-environment-client.test,lane,server-url.test}.ts`, `sdk/src/{client,connection/credential-session,connection/link-to-server,node/node-link}.ts`, `sdk/src/{client/tests/connect,node/tests/fluxiq}.test.ts`, and `apps/web/src/features/{automation-studio/fluxnode-runs/panel-client,chat-widget/transport/panel-fluxnode-port}.ts`.
  - Updated all WebExt callers: `apps/extension/src/background/panel/fluxnode-run/connect-paired-client.ts` (`type: "paired-client"`) and `packages/test-runner/src/flow-lane/fluxnode-run/connect-panel-session-sdk.ts` (`type: "panel-session"`).
- **`DataSink` / `.sink({ type, ... })` (`!FluxIQ/packages/contracts/src/fluxnode/data/sink.ts`):**
  - Switched `dataSinkSchema` discriminated union key from `kind` to `type` (`"dataset" | "file" | "webhook" | "sdk"`).
  - Updated all callers & tests: `contracts/src/fluxnode/data/tests/pipeline.test.ts`, `sdk/src/pipeline/{step-builder,tests/pipeline.test,../tests/fake-engine/pipeline-scenario}.ts`, `apps/web/src/features/flows/model/{data-step,tests/editing.test}.ts`, and `packages/fluxiq/src/{components/automation/data/processing/tests/execute.test,engine/automation/data-graph/admission/tests/adversarial.test,flows/executable/outline/words/data,flows/executable/outline/tests/outline-flow.test,framework/automation-service/service/fluxnode/pipeline/tests/pipeline-runs.test,framework/automation-service/service/fluxnode/pipeline/tests/pipeline-secrets.test,framework/automation-service/service/pipelines/compile/tests/compile-pipeline.test,framework/automation-service/service/pipelines/run/tests/run-pipeline.test,framework/automation-service/service/pipelines/sinks/deliver-sink,framework/automation-service/service/pipelines/sinks/tests/deliver-sink.test}.ts`.
- **Environment node `type` attribute in fake worlds & tests:**
  - Renamed node attribute `kind` -> `type` in `scripts/any-environment/README.md`, `scripts/any-environment/lib/tests/look-move.test.mjs`, and `scripts/any-environment/worlds/{field,hub,orders,phone,records}/*.mjs`.

### 3. Documentation & generated framework reference updates (`!FluxIQ/`)
Updated all affected docs for `showToModel` defaulting to `true` and `type` instead of `kind`, kept quick-start scripts synced, and regenerated deterministic reference docs:
- `README.md`, `docs/README.md`, `docs/architecture/environments.md`, `docs/fluxnodes/README.md`, `docs/fluxnodes/examples/{android-environment,connecting-to-servers,pipeline}.md`, `docs/fluxnodes/guides/{defining-an-environment,keys-and-access}.md`, `docs/fluxnodes/quick-start/{shop,shop-client,check-shop}.mjs`, `docs/fluxnodes/reference/sdk-connect.md`, `docs/integrations/{automation-studio-importing-repos,client-gateway-websocket}.md`, `docs/operations/self-hosting.md`, and `packages/{contracts,sdk,client-gateway-websocket,fluxiq,ui-components}/README.md`.
- Regenerated `docs/reference/framework-reference.md` and `packages/fluxiq/docs/reference/framework-reference.md` via `node scripts/docs-reference.mjs`.

## Commands run and observed results

All heavy commands were gated via `node C:/Users/osrs_/MeritClaude/tools/heavy-slot.mjs run t1152-<step> --need-gb 4 -- <cmd>`:

- **Core package rebuilds (`!FluxIQ`):**
  `node scripts/build-cache/cli.mjs contracts:build sdk:build client-gateway-websocket:build fluxiq:build ui-components:build`
  -> Exit `0` (`contracts:build`, `sdk:build`, `client-gateway-websocket:build` reused stamps; `fluxiq:build` built in 242179 ms; `ui-components:build` built in 28394 ms).
- **Changed-files TypeScript checks:**
  - Core: `node scripts/typecheck-changed.mjs` -> `typecheck-changed: 76 file(s) in 5 project(s), 0 error(s), 60.5 s` (exit `0`).
  - WebExt: `node scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1152/!FluxIQWebExtension` -> `typecheck-changed: 4 file(s) in 3 project(s), 0 error(s), 11.6 s` (exit `0`).
- **Core narrow vitest suites (all post-rebuild):**
  - `@fluxiq/contracts`: `pnpm.cmd --filter @fluxiq/contracts exec vitest run src/connection src/environment-nodes src/fluxnode/data` -> `Test Files 21 passed (21)`, `Tests 111 passed (111)` (exit `0`).
  - `@fluxiq/sdk`: `pnpm.cmd --filter @fluxiq/sdk exec vitest run src/client src/node src/pipeline` -> `Test Files 11 passed (11)`, `Tests 75 passed (75)` (exit `0`).
  - `@fluxiq/client-gateway-websocket`: `pnpm.cmd --filter @fluxiq/client-gateway-websocket exec vitest run src/environment-client src/tests/deep-screens.test.ts src/environment-test-client` -> `Test Files 14 passed (14)`, `Tests 121 passed (121)` (exit `0`).
  - `@fluxiq/ui-components`: `pnpm.cmd --filter @fluxiq/ui-components test` -> `Test Files 141 passed (141)`, `Tests 973 passed (973)` (exit `0`).
  - `@fluxiq/web`: `pnpm.cmd --filter @fluxiq/web exec vitest run src/features/flows/model/tests/editing.test.ts` -> `Test Files 1 passed (1)`, `Tests 9 passed (9)` (exit `0`).
  - `fluxiq`: `pnpm.cmd --filter fluxiq test -- src/framework/environments src/runtime/environment-nodes src/framework/automation-service/service/pipelines src/framework/automation-service/service/fluxnode/pipeline src/flows/executable/outline src/components/automation/data/processing src/engine/automation/data-graph/admission src/tests/any-environment.test.ts src/tests/readme-quick-start.test.ts`:
    - `real-sql`: `Test Files 13 passed (13)`, `Tests 59 passed (59)` (includes `any-environment.test.ts` 2/2, `client-reconnect.test.ts` 5/5, `readme-quick-start.test.ts` 4/4, `source-continuation.test.ts` 1/1, `pipeline-runs.test.ts`, `pipeline-secrets.test.ts`).
    - `parallel`: `Test Files 1 failed | 138 passed (139)`, `Tests 1 failed | 1302 passed (1303)`. Sole failure: `src/framework/environments/evidence/tests/request-carriers.test.ts:152` (`expected [ [ 'input of row 0', 128 ], …(4) ] to deeply equal [ [ 'input of row 0', 128 ], …(9) ]`), pre-existing on `HEAD` from commit `40f568633` (`t1150`), which set `MODEL_VIEW_PREVIEW_ROWS = 5` in `runtime/model-presentation/view-allowance.ts:16` and capped `environmentDataPreview` in `data/model/preview.ts:58` to 5 rows while leaving `request-carriers.test.ts` expecting all 10 rows.
- **Core simulated `any-environment` harness & unit test (`!FluxIQ`):**
  - `node --test scripts/any-environment/lib/tests/look-move.test.mjs` -> `tests 3, pass 3, fail 0` (exit `0`).
  - `node scripts/any-environment/run.mjs --situation wrong-definition-refused --out scripts/any-environment/runs/t1152-wrong-def` -> `78 row(s): 78 passed, 0 failed, 0 pending.` (exit `0`).
  - `node scripts/any-environment/run.mjs --world records --task owing-list --out scripts/any-environment/runs/t1152-records` -> `4 row(s): 4 passed, 0 failed, 0 pending.` (exit `0`).
  - `node scripts/any-environment/run.mjs --world orders --task sign-off --out scripts/any-environment/runs/t1152-orders` -> `4 row(s): 4 passed, 0 failed, 0 pending.` (exit `0`).
- **Structure & doc checks:**
  - Core `node scripts/structure-audit.mjs` -> `structure-audit: passed (477 warning(s), 1138 baselined).` (exit `0`).
  - WebExt `node scripts/structure-audit.mjs` -> `structure-audit: passed (243 warning(s), 524 baselined).` (exit `0`).
  - Core `node scripts/structure-audit.mjs --rule docs-links` -> `structure-audit: passed (0 warning(s), 0 baselined).` (exit `0`).
  - Core `node scripts/docs-reference.mjs --check` -> `Deterministic framework reference is current.` (exit `0`).
- **WebExt checks (`!FluxIQWebExtension`):**
  - `Set-Location domain; node scripts/test-domain.mjs environment` -> `tests 11, pass 11, fail 0` (exit `0`).
  - `node --test scripts/environment-proof/tests/prove-page.test.mjs` -> `tests 12, pass 12, fail 0` (exit `0`).
  - `apps/extension`: `node scripts/test-extension.mjs panel/fluxnode-run` -> `tests 24, pass 24, fail 0` (exit `0`).
  - `pnpm.cmd --filter @fluxiq-web-extension/extension check` -> `domain:build` reuse, `browser-host:build` reuse, `extension:check` passed (exit `0`).
  - Full `pnpm.cmd --filter @fluxiq-web-extension/domain test` -> `tests 3401, suites 9, pass 3394, fail 7` (exit `1`). All 7 failures are pre-existing on `HEAD` outside `t1152`:
    - `domain/src/output-nodes/tests/model-facing-catalog.test.ts:35,50` (2 tests) & `domain/src/tests/domain.test.ts:200` (`bootstrap catalog and harness enforce domain requirements` subtests 1–3) expect `catalogSelection.requiredTerms`/`missingRequiredTerms`, which Core commit `dae966608` (`t1144`: "Core's word lists gone") removed in `packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/catalog.ts`.
    - `domain/src/runtime/llm-evidence/node-run/list-read/tests/condition-account.test.ts:23` (`says nothing for another node, a read with no conditions, or a malformed summary`) expects 4 `keptValues` entries to yield `undefined`, whereas WebExt `t1131` removed fixed extraction value-list bounds.
  - `pnpm.cmd --filter @fluxiq-web-extension/test-runner build` -> failed exit `2` on unrelated pre-existing `HEAD` WIP commit `6fe0910a2` (`t1148`) in `src/recorded-attempt-replay/read-oracle/discover.ts(68,87)` and `src/recorded-attempt-replay/read-parity/source.ts(44,81)` (`TS2345: Argument of type 'string | null' is not assignable to parameter of type 'readonly string[]'`). Both `domain:build` and `browser-host:build` inside that step succeeded.

## Not verified

- `packages/test-runner` runtime test execution (`dist/flow-lane/fluxnode-run/tests/*.test.js`), because `test-runner:build` failed compiling pre-existing `t1148` WIP errors in `src/recorded-attempt-replay/` (`connect-panel-session-sdk.ts` itself passed `typecheck-changed.mjs`).
- Full un-narrowed repository-wide test suites (`pnpm test` across all unrelated packages/worlds/E2E) and `extension build` / Playwright E2E, plus live model/browser runs (excluded by brief).

## Open questions or contradictions found

- None caused by `t1152`. Note for the lead: pre-existing `HEAD` skew affects `request-carriers.test.ts:152` (Core `40f568633`), 7 `domain` tests against Core `dae966608` / WebExt `t1131`, and `test-runner:build` against WebExt `6fe0910a2` (`t1148`).
- In `!FluxIQWebExtension/domain/src/environment/attributes/shown.ts`, `WEB_SHOWN_ATTRIBUTES` keeps its domain-internal `kind` attribute (e.g. `kind: BARE`, matching `web-environment.test.ts:43` `assert.deepEqual(shown.slice(0, 2), ["kind", "text"])`) and retains explicit `showToModel: true`, per the WebExt heads-up; only Core public APIs/docs/fake-worlds renamed `kind` -> `type`.
