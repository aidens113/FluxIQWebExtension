# Step 5a Report: Downstream Switch & Delete (`t1156-w5a`)

## Outcome
**Partial** — All downstream cutover code edits, legacy deletions, barrel cleanups, `test-runner` / `extension` alignment, typechecks (`domain`, `domain` tests, `apps/extension`, `packages/test-runner`), legacy-symbol absence check, touched unit tests (`apps/extension` 353/353, `packages/test-contracts` + `packages/test-runner` 286/286), and `structure-audit` code-rule checks are complete and passing. Four ported FluxNode proof subtests in `domain/src/environment/tests/{ten-scenario-offline-proof,toggle-offline-proof,judged-lasting-act}.test.ts` remain blocked at runtime by sibling Core's untouched `dist` (`fluxNodeEnvironments` missing `viewOf`, owned by parallel Step 5b in `t1156\!FluxIQ`), so their model-call counts could not yet execute to completion.

## What Changed and Why

1. **`registerEnvironment(fluxiq, webEnvironment)` only (`domain/src/host.ts`, `domain/src/web-panel-host.ts`):**
   - Rewrote `registerWebAutomationDomain` / `createWebAutomationFluxIQ` (`domain/src/host.ts`) and `registerFluxIQHost` / default export (`domain/src/web-panel-host.ts`) to register only `registerEnvironment(fluxiq, webEnvironment)` (preserving `webAutomationRequestPolicies` and `readHostBuildIdentity`).
   - Updated `domain/src/requests/policy/tests/registration.test.ts` and `domain/src/tests/web-panel-host.test.ts` onto `registerEnvironment(fluxiq, webEnvironment)`.

2. **Re-expressed the 3 domain proof tests in `domain/src/environment/tests/`:**
   - Ported `ten-scenario-offline-proof.test.ts`, `toggle-offline-proof.test.ts`, and `judged-lasting-act.test.ts` together with `job-board-world.ts` and `web-lane.ts` onto `registerEnvironment(fluxiq, webEnvironment)` + `createTestEnvironmentClient(webEnvironment, ...)` (zero live/provider calls).
   - Removed the `WEB_ELEMENT_FINGERPRINT_WEIGHTS` import from `domain/src/environment/tests/web-environment.test.ts` and added parity checks for `WEB_ENVIRONMENT_ACTION_NAMES` and `webEnvironmentActionRequiresDeclaration`.

3. **Deleted all legacy web runtime/evidence/scorer/renderer modules and cleaned barrels:**
   - Deleted `domain/src/runtime/{llm-evidence,target-reacquire,offline-reads,state-diff,route-state,route-reach,runtime-repeat,facts,act-landing,web-sessions,hash,expectation,definition-fields,host-failure,host-resources,state-refs,tests}/**`, `domain/src/runtime/{adapter,capabilities,host-runtime,lasting-act-statement,reusable-evidence,service}.ts`, `domain/src/{element-fingerprint,target-normalization,output-nodes,io,cleared-way-outs,recording,web-panel}/**`, `domain/src/manifest.ts`, and superseded `domain/src/tests/` legacy tests.
   - Created `domain/src/actions/recorded-element.ts` (`webAutomationRecordedElement`) and `domain/src/environment/action-names/index.ts` (`WEB_ENVIRONMENT_ACTION_NAMES`, `webEnvironmentActionRequiresDeclaration`, keeping `zod` types out of `domain/dist/index.d.ts` and `domain/dist/client/environment/types.d.ts`).
   - Relocated pure client wire helpers inside `domain/src/client/` (`record-value-match.ts`, `url-path.ts`, `bindings/*`, `input-model/*`, `web-state/*`, keeping `URL.canParse` in `input-model/payloads.ts` to satisfy `failure-as-empty`) and fixed `domain/src/client/capabilities.ts` so `answersReconcile: true` sits under `metadata` (as Core's `clientGatewaySessionAnswersReconcile` requires).
   - Cleaned `domain/src/client/tests/gateway-mapping.test.ts` (replaced 6 `as never` casts) and deleted obsolete `gateway-mapping-{canonical,identity,read-mark}.test.ts`.
   - Cleaned `domain/src/runtime/index.ts` (`export * from "./failure";`) and `domain/src/index.ts` (exports zero removed symbols and avoids pulling `web-environment.d.ts` / `zod` into external consumers).

4. **Extension and `packages/test-runner` alignment (keeping Steps 3 & 4 intact):**
   - Updated broken test imports in `apps/extension/src/background/connection/tests/{recording-manifest,gateway-payloads}.test.ts` and `apps/extension/src/content/extraction/tests/list-reader/tests/retained-selection.test.ts`.
   - Left `packages/test-contracts/**` unmodified (no `domain` imports or handle types in its TypeScript contracts; all tests pass).
   - Updated `packages/test-runner/src/`:
     - Created leaf barrel `shown-page-text/index.ts` (`shownPageText`) used by `attempt-lane/scripted-model/scripts/evidence.ts`, `lab-runs/write-playback-steps.ts`, and `loop-replay/read-steps.ts` (avoiding `lab-runs` import cycles).
     - `attempt-lane/live/attempt/speed.ts`: recognizes and strips `web-automation.` alongside `web.output.`.
     - `flow-lane/creation/detour/node-labels.ts`: also reads `target.attributes` from saved environment identity records.
     - `perturbations/committing-act.ts`: delegates to `webEnvironmentActionRequiresDeclaration` from `@fluxiq-web-extension/domain/node`.
     - `existing-fluxiq-control/publishable-step-value.ts`: local closed-shape `screenLegacyWebBuildRefusalDiagnostic` replacing removed domain helper.
     - `flow-lane/creation/authored-nodes.ts` (+ `artifact-screen.test.ts`, `authored-nodes.test.ts`): local `WEB_DENIED_EVIDENCE_KEYS`.
     - `demo-llm-create-ui/generation-failure.ts` (+ `failure-sanitizer.test.ts`, `refused-plan-issue-codes.test.ts`): derives allowlists from `@fluxiq-web-extension/domain/node` (`WEB_AUTOMATION_ENVIRONMENT_ACTION_TYPES`, `WEB_AUTOMATION_FAILURE_CODES`) and `fluxiq/automation` (`AUTOMATION_STUDIO_LLM_RUN_NODE_TOOL_ID`, `CORE_SHOW_MORE_TOOL_ID`, replay/written codes) and admits Core `environment.` issue codes.
     - `run-expectations/tests/recording-event-types.test.ts`: points to `domain/src/client/input-model/input-model.ts`.
     - `offline-snapshot-page/` (`snapshot-types.ts` + imports), `offline-trial-experiment/` (`reads/offline-read.ts` + imports), and `recorded-attempt-replay/` (`read-parity/*`, `read-oracle/{command,discover,snapshot-gateway,retained-read}.ts`): moved snapshot contract types into `offline-snapshot-page/snapshot-types.ts`, implemented pure offline-read helpers in `offline-read.ts`, and made `runRetainedRecordedRead` throw `recorded_oracle_legacy_evidence_runtime_retired` cleanly for removed legacy `web.detect_repeating_structure` / `web.run_node` replay.

5. **`scripts/structure-audit/config.mjs`:**
   - Removed the deleted `domain/src/runtime/llm-evidence` entry from `contractSpreadPaths` and `domain/src/runtime/offline-reads/` from `reachBoundaries` (switching its `from` entry to `domain/src/environment/guidance/`).

## Commands Run and Observed Results

All checks below ran **after the final code edit**:

1. `node domain/scripts/clean-dist.mjs && node node_modules/typescript/bin/tsc -p domain/tsconfig.json && node domain/scripts/rewrite-dist-specifiers.mjs && node domain/scripts/build-web-panel-host.mjs`
   - Observed (`task-1556`): `EXIT 0`, removed 615 stale files, rewrote 675 specifiers in 219 files, built `domain\dist\host\web-panel-host.mjs` (`165.9kb`).
2. `node scripts/structure-audit.mjs` (via `heavy-slot`)
   - Observed (`task-1567`): `EXIT 1`, `structure-audit: 139 violation(s) across 3 rule(s)`:
     - `bounds-register`: `117` (stale entries in unowned `scripts/structure-audit/bounds-register.json` referencing deleted `domain/src/element-fingerprint/*`, `domain/src/actions/{schemas,extraction/schema}.ts`, `apps/extension/src/content/{action-runtime/pass-row,read-lookup,identity}/*` + newly moved `domain/src/client/{bindings,web-state}/*` constants not yet registered)
     - `docs-links`: `21` (links in `docs/architecture/{extension-client,page-evidence,sensitive-values,web-capabilities}.md` pointing to deleted legacy `domain/src/{io,output-nodes,actions/safety,recording,runtime/*}` paths)
     - `working-docs`: `1` (`docs/working/README.md` out of date; unowned / Must Not Touch)
     - `0` violations across `as-never`, `failure-as-empty`, `imports`, `import-cycles`, `exported-values`, `naming`, `test-placement`, `browser-imports`, `web-vocabulary`, `domain-boundary`.
3. `DOMAIN_TEST_BUILD_LABEL=t1156w5a node domain/scripts/test-domain.mjs` (via `heavy-slot`)
   - Observed (`task-1572`): `EXIT 1` — `# tests 478, # pass 474, # fail 4`.
   - The only 4 failures are `run start refused: {"code":"invalid_request","message":"The environment for \"web\" does not let this FluxNode's scope run there."}` on:
     - `judged-lasting-act.test.mjs` (`#345`, `#346`)
     - `ten-scenario-offline-proof.test.mjs` (`#347`)
     - `toggle-offline-proof.test.mjs` (`#348`)
4. `node node_modules/typescript/bin/tsc -p domain/tsconfig.json --noEmit && node node_modules/typescript/bin/tsc -p domain/tsconfig.test.json --noEmit` (via `heavy-slot`)
   - Observed (`task-1577`): `EXIT 0`.
5. `node node_modules/typescript/bin/tsc -p apps/extension/tsconfig.json --noEmit && EXTENSION_TEST_BUILD_LABEL=t1156w5a node apps/extension/scripts/test-extension.mjs background/connection/tests content/extraction/tests/list-reader/tests content/environment-view/tests` (via `heavy-slot`)
   - Observed (`task-1581`): `EXIT 0` — `# tests 353, # pass 353, # fail 0`.
6. `node node_modules/typescript/bin/tsc -p packages/test-runner/tsconfig.json --noEmit && node node_modules/typescript/bin/tsc -p packages/test-runner/tsconfig.json && node --test packages/test-contracts/tests/*.test.mjs packages/test-runner/dist/demo-llm-create-ui/tests/*.test.js packages/test-runner/dist/existing-fluxiq-control/tests/publishable-step-value.test.js packages/test-runner/dist/flow-lane/creation/tests/artifact-screen.test.js packages/test-runner/dist/flow-lane/creation/tests/authored-nodes.test.js packages/test-runner/dist/flow-lane/creation/detour/tests/copied-detour-acts.test.js packages/test-runner/dist/perturbations/tests/committing-act.test.js packages/test-runner/dist/run-expectations/tests/recording-event-types.test.js packages/test-runner/dist/offline-snapshot-page/tests/*.test.js packages/test-runner/dist/offline-trial-experiment/reads/tests/*.test.js packages/test-runner/dist/offline-trial-experiment/tier2/tests/*.test.js packages/test-runner/dist/recorded-attempt-replay/read-oracle/tests/*.test.js packages/test-runner/dist/recorded-attempt-replay/read-parity/tests/*.test.js` (via `heavy-slot`)
   - Observed (`task-1585`): `EXIT 0` — `# tests 286, # pass 286, # fail 0` (also pre-built gitignored `packages/browser-host/dist`, `packages/test-contracts/dist`, `packages/test-evidence/dist` cleanly via `tsc -p tsconfig.json` so workspace imports resolve).
7. Legacy symbol absence check (`Get-ChildItem -Path 'domain/src','apps/extension/src' -Recurse -File | Select-String -Pattern 'resolveHandle|StableHandles|scoreFingerprint|fullPage|pageChannel'`)
   - Observed: `ABSENCE_CHECK_CLEAN`, `EXIT 0`.

## Not Verified
- Model call counts on the 3 ported proofs (toggle build <= 4, replays 0 and 0, already-saved <= 1) and judge before/after verification could not finish until sibling Core Step 5b lands and rebuilds `viewOf` in `fluxNodeEnvironments` (`packages/fluxiq/src/framework/index.ts`).
- Full un-filtered `apps/extension` unit suite, `apps/extension` bundle/e2e Playwright suite, full un-filtered `packages/test-runner` test suite (note: `pnpm --filter ... build` wrapper scripts fail `scripts/check/core-build.mjs` while Core Step 5b source edits sit unbuilt in `t1156\!FluxIQ`), and live browser testing.

## Open Questions or Contradictions
- `domain/src/index.ts` intentionally omits `export { webEnvironment }` (which remains exported from `domain/src/environment/index.ts`) because `defineEnvironment`'s inferred type on `webEnvironment.actions` emits `import("zod")` into `.d.ts`, which fails `TS2307` in pnpm-isolated downstream packages (`packages/test-runner`) that do not depend on `zod` directly.
- Once Step 5b lands Core `dist` changes and the remaining integration pass runs, `scripts/structure-audit/bounds-register.json`, `docs/architecture/*.md` links, and `docs/working/README.md` (`pnpm structure:baseline`) should be refreshed by the lead supervisor.
