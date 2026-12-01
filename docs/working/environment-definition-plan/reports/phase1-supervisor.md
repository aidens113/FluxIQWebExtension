Status: Report of the phase 1 sub-supervisor, 2026-11-30. Task t1113 (paired). Brief: `briefs/phase1-supervisor.md`.

# Phase 1 Supervisor Report

## Outcome

Done. All seven acceptance checks hold on the code as it stands in `fxwork/t1113/` (both trees), with the lead's in-flight design changes (attributes table, `showToModel`/`modelFormat`, per-node `actions`, D1, D2, D3, T2, W7, acceptance 7) applied. Nothing is committed; the lead commits. Open items for the lead are at the end.

## Public API as built

`fluxiq/automation` (barrel `packages/fluxiq/src/framework/automation-service/public/index.ts`):
- `registerEnvironment(fluxiq, environment)`, `EnvironmentRegistrationError` (from `framework/environments/`).
- Re-exported from `@fluxiq/contracts/environment-nodes`: `defineEnvironment`, `environmentNodeId`, `EnvironmentDefinitionError` and the plan's types (`Environment`, `EnvironmentDefinition`, `EnvironmentAction(s)`, `EnvironmentActionCall/Reply/Result`, `EnvironmentNode`, `EnvironmentNodeAttributeMap/Value`, `EnvironmentNodeAttributes`, `EnvironmentNodeCompare`, `EnvironmentNodeIdentity`, `EnvironmentRecordingEvent/Mapper`, `EnvironmentScope`, `EnvironmentView`, `EnvironmentWords`).
- The identity engine and view (`runtime/environment-nodes/index.ts`): `EnvironmentNodeRules`, `environmentNodeRules`, `ENVIRONMENT_NODE_IDENTITY_DEFAULTS` (sameNodeAt 0.35, ambiguousWithin 0.2, from downstream `apps/extension/src/content/identity/score.ts:137,146`), `compareEnvironmentNodeAttribute`, `environmentNodeIdentityRecord`, `scoreEnvironmentNode`, `matchEnvironmentNode`, `EnvironmentNodeIds`, `renderEnvironmentView`, `EnvironmentViewSession`, `EnvironmentNodeShown`, `CORE_SHOW_MORE_TOOL_ID`, `ENVIRONMENT_VIEW_DEFAULT_TOKEN_ALLOWANCE` (20,000, from downstream `domain/src/runtime/llm-evidence/tools.ts:131`).

`@fluxiq/contracts/environment-nodes` (new subpath, browser-safe): the wire types (`EnvironmentNode = { ref, attributes, secret?, actions?, children? }`, `EnvironmentView`), `EnvironmentNodeAttributes`, `EnvironmentNodeIdentity = { idFrom, sameNodeAt?, ambiguousWithin? }`, zod schemas, `inferEnvironmentNodeCompare`, `environmentNodeAttributeCompare`, `environmentNodeKeyDigest` (SHA-256 via `@noble/hashes`, lowercase base32), `defineEnvironment` (validates, freezes; `runtime: string`; `words` default `{ view: "view", node: "item" }`; `result` default reads `payload.view`/`payload.data`), `environmentNodeId`, `environmentActionNodeParams`, `environmentActionInputSchema`, `checkEnvironmentView`.

`@fluxiq/client-gateway-websocket`: `createEnvironmentClient(environment, { connection, capture, perform, record?, ... })`, `createTestEnvironmentClient(environment, { screens, on })`, and a local `FluxIQServerConnection` (identical to t1114's frozen shape, comment names `packages/contracts/src/connection/`; the lead swaps it at integration).

Host modules: a module that `export default`s an `Environment` is registered by `registerEnvironment`, after its `registerFluxIQHost` if any, in both loaders: the panel's (`platform/panel/host-modules/load-platform-host-modules.ts`, `default-environment.ts`) and the `fluxiq` command's (`server/host-module/import-registration.ts`, fixed by me after W5a found it threw).

`FluxIQ.runtimeBundles` (lead decision 1): `packages/fluxiq/src/framework/index.ts`, one `AutomationStudioRuntimeBundles` per instance, empty by default; `registerEnvironment` registers exactly one bundle for `environment.runtime`.

## File map (Core `fxwork/t1113/!FluxIQ`)

- `packages/contracts/src/environment-nodes.ts`, `packages/contracts/src/environment-nodes/**` (attributes/, node/, identity/, definition/ with action, node-id, recording, error, check, validate), `packages/contracts/package.json` (`./environment-nodes` export only).
- `packages/fluxiq/src/runtime/environment-nodes/{index.ts,identity/**,view/**}`.
- `packages/fluxiq/src/runtime/target-matching/attribute-comparison/**` (the one comparison kernel) and `target-matching/matcher.ts` (rebuilt on it; tests byte-identical). The kernel sits in `target-matching/` because `target-matching/fingerprinting/tests/index.test.ts` forbids that subpath from reaching outside `runtime/target-matching/`; `identity/` re-exports it. Phase 3 can move it.
- `packages/fluxiq/src/framework/environments/**` (adapter, client, dispatch, domain, evidence incl. run-node/ and show-more/, names, nodes, permission, recording, register, scope, targets, views, tests).
- `packages/fluxiq/src/framework/index.ts` (`runtimeBundles`), `framework/automation-service/public/index.ts` (4 lines).
- `packages/fluxiq/src/framework/tests/{environment-fluxnode-parity.test.ts,kiosk-fluxnode-lane.ts,kiosk-ticket-screens.ts}`, `packages/fluxiq/src/tests/{environment-host-module.test.ts,kiosk-host-module.ts}`.
- `packages/fluxiq/src/platform/panel/host-modules/{default-environment.ts,load-platform-host-modules.ts,index.ts,tests/*}`, `packages/fluxiq/src/server/host-module/{import-registration.ts,load-registration.ts}`.
- `packages/client-gateway-websocket/src/{environment-client/**,environment-test-client/**,tests/environment-fixture.ts,index.ts}`, `packages/client-gateway-websocket/vitest.config.ts` (one alias line).
- Docs: `docs/architecture/environments.md` (new), `docs/fluxnodes/examples/android-environment.md` (new, marked as an example, no Android host), one index row each in `docs/architecture/README.md` and `docs/fluxnodes/README.md`.

Downstream (`fxwork/t1113/!FluxIQWebExtension`): `domain/src/element-fingerprint/tests/core-identity-equivalence.test.ts` (new); reports and briefs under `docs/working/environment-definition-plan/{briefs/phase1,reports/phase1}/`.

## Workers

| Worker | Tier | Brief | Outcome | What I verified myself |
| --- | --- | --- | --- | --- |
| W1 contracts | worker (Sonnet) | `briefs/phase1/w1-contracts.md` | Done | reran tests (7 pass), browser bundle of `dist/environment-nodes.js` (no node:/fluxiq) |
| W2 identity | worker-heavy (Opus) | `w2-identity.md` | Partial (vitest related never finished) | tests; target-matching test diff empty |
| W3 view | worker (Sonnet) | `w3-view.md` | Done | tests |
| W1b contracts + definition (user's attribute redesign) | worker | `w1b-contracts-definition.md` | Done | tests 23 pass, check, build, bundle proof |
| W2b identity on rules | worker-heavy | `w2b-identity-rules.md` | Done (raised the formula defect) | tests, check, audit |
| W3b view on attributes | worker | `w3b-view-attributes.md` | Done | tests, check, audit, web-term grep |
| W2c continuity cost | worker-heavy | `w2c-continuity-cost.md` | Done | tests (brute-force property test), check |
| W4 registerEnvironment | worker-heavy | `w4-register.md` | Partial (C1, C2 -> lead D2, D3) | tests 26 pass, check, audit |
| W6 equivalence | worker | `w6-equivalence.md` | Done (5/8 agree; 3 differ, one cause -> D1) | domain tests |
| W2d D1 scoring | worker-heavy | `w2d-saved-side-score.md` | Done | tests 81 pass, diff empty |
| W4b D2/D3/T2 | worker-heavy | `w4b-run-node-actions.md` | Done | tests 30 pass, check, audit |
| W7 developer experience | worker | `w7-developer-experience.md` | Done | ws tests 30 pass, host-module tests, both checks |
| W5a parity proof | worker-heavy (raised from worker: unknown blockers) | `w5a-parity-proof.md` | Partial (B1) -> fixed by me | full parity file passes after my fix |
| W5b docs | worker | `w5b-docs.md` | Done | audit (docs-links), names spot-checked |
| W6b equivalence under D1 | worker | `w6b-equivalence-d1.md` | Done (8/8 agree) | domain tests in the final sweep |

Escalations: none by failure. W5a went to Opus at dispatch, beyond the brief's `worker` for W5, because parity crosses the real build engine with unknown blockers; I state it here instead of having asked first.

## Integration changes I made

- Area barrel `runtime/environment-nodes/index.ts`: added the view export.
- D3 in contracts: `runtimes: string[]` -> `runtime: string` in `definition.ts`, `environment.ts`, `define-environment.ts`, error codes (`environment.empty_runtimes` removed) and the two tests.
- Stale comments: `contracts/.../definition/action/type.ts:4` (actions are nodes run through `core.run_node`, not model tools); `target-matching/attribute-comparison/calibration.ts` (D1 wording).
- B1 (W5a's blocker, root cause): `framework/environments/nodes/definition.ts:53` declared node-id parameters `valueType: "any"`, so a saved identity record came back as text and the later attempt re-asked the model. Now `"object"`, as the web domain declares its target; `nodes/tests/matcher.test.ts:28` pinned the old type and was updated; the parity test's `it.fails` became `it` and its BLOCKED comment was removed.
- H1 (W5a's finding): the `fluxiq` command's host loader threw on a default-exported environment. `server/host-module/import-registration.ts` now composes `registerFluxIQHost` (if any) then `registerEnvironment`, using the panel's `defaultEnvironment`; `load-registration.ts` message updated; a real-instance case added to `src/tests/environment-host-module.test.ts`.

## Acceptance checks (commands run by me, final sweep)

1. Identity: `cd packages/fluxiq && pnpm.cmd exec vitest run src/framework/environments src/framework/tests/environment-fluxnode-parity.test.ts src/tests/environment-host-module.test.ts src/runtime/environment-nodes src/runtime/target-matching src/platform/panel/host-modules` -> "Test Files 31 passed (31), Tests 159 passed (159)". Covers every comparison kind, stable ids, collisions, changed label (with enough evidence), retirement, reordering, ambiguity, secrets, undeclared attributes at weight 0.
2. Target-matching unchanged: `git diff --stat -- packages/fluxiq/src/runtime/target-matching/tests packages/fluxiq/src/runtime/target-matching/fingerprinting/tests .structure-baseline.json` -> empty; those tests pass in (1).
3. W6: `cd domain && DOMAIN_TEST_BUILD_LABEL=t1113-final node scripts/test-domain.mjs element-fingerprint/tests` -> "# pass 34, # fail 0" (the new equivalence test and the existing web fingerprint tests). Under D1, 8 of 8 fixtures pick the web scorer's candidate (W6 under the earlier formula: 5 of 8).
4. View: in (1): ids on every shown node; no attribute without `showToModel`, no secret, no undeclared attribute, no ref; folding; collapse only past the allowance with estimated counts; show-more ranges `{ startIndex, endIndexExclusive }`; stale, retired and not-offered ids refused.
5. End to end with the made-up kiosk environment and a scripted model, through the real FluxNode runner and Answer First: exploration to `achieved` (6 calls: 5 decisions, 1 judge); later attempt after every control moved: replayed by identity, 0 decisions + 1 judge call; with `judge: "off"` cost 0 calls/0 tokens/$0; the client received the moved refs; lasting `pay` asked and granted / refused before the client; a recorded event maps to `kiosk.tap` with an identity target; default-export host module registers through the real `registerEnvironment` in both loaders.
6. Neutrality and structure: `node scripts/structure-audit.mjs` (Core) -> "passed (591 warning(s), 1747 baselined)"; downstream audit -> "passed (267 warning(s), 579 baselined)"; web-term grep over every new or changed Core file -> no output; `FLUXIQ_BUILD_FORCE=1 pnpm.cmd --filter <pkg> check` -> contracts 0, client-gateway-websocket 0, fluxiq 0; downstream `pnpm.cmd --filter @fluxiq-web-extension/domain check` -> exit 0 (the first attempt refused because Core's `sdk` and `ui-components` builds were stale; I rebuilt both, exit 0, and reran it). Builds: contracts 0, client-gateway-websocket 0, fluxiq 0 (also `@fluxiq/sdk` 0 and `@fluxiq/ui-components` 0). Browser bundle proof (esbuild, platform browser) of `contracts/dist/environment-nodes.js` and `client-gateway-websocket/dist/index.js` -> both `"forbidden": []` (109 and 332 inputs).
7. Parity: the proof in (5) runs the same engine the web uses (FluxNode runner -> `generateFlowBootstrapAdaptation` Answer First, `core.run_node`, the framework draft, the judge, replay). No test-only path. The 16 web-only pieces it passed through are tabled with file:line and phase in `reports/phase1/w5a-parity-proof.md` (task key from the address origin, sites scope and `checkWebStart`, runtime selection only compared with the bound domain, web words in `core.run_node`'s description `runtime/llm/node-tools/run/node.ts:73,80`, Answer First guidance `runtime/answer-first/guidance/guidance.ts:24`, completion schema, round note, act-record rule, loop signal, draft instruction, judge question and trail note, result `where: "On the site"` `act-record/words.ts:22`, step events "Clicking on the page" `ui/activity-status/wording.ts:98`, reset answering `reset_failed`, stop observation). None blocked after B1. The offline simulation and the domain's offline target resolver were not on this path (Answer First default).

## Lead decisions recorded

- W3: Core's existing UTF-8 bytes / 3 estimator labelled as an estimate; ranges `{ startIndex, endIndexExclusive }` with total; no cursor ledger; `runtime/model-presentation/**` untouched.
- User design changes: per-node `actions`; the view line `[id] <shown attributes> · <actions>`; refusal of a node not offering the action; undeclared attributes kept at weight 0; all node data as attributes; definition `attributes` table with `weight`, `compare`, `showToModel`, `modelFormat` (`named`/`value`/`quoted`); `lastingAct` and `scope.allows` get full non-secret attributes.
- D1 saved-side score; D2 actions as registered nodes run through `core.run_node` (no per-action tools, `draft-step.ts` unchanged); D3 one runtime per environment, `runtime: string`; T1/T2 relayed to t1114; t1114's owned paths untouched; the public barrel edit stands.
- W7: `connection: FluxIQServerConnection` declared locally; `paired-client` maps to the hello token, `panel-session` sends none, `api-key` is refused (`environment_client.credential_unsupported`) because today's hello cannot carry it; omitted `url` is `ws://127.0.0.1:4777/client`. Compare inference: `contracts/src/environment-nodes/attributes/infer-compare.ts`. Fail-closed scope: `fluxiq/src/framework/environments/scope/scope-allows.ts`, not yet called at FluxNode start (t1114, T1).
- Docs: only the two new docs and two index rows; root READMEs left for the lead.
- T2: `framework/environments/permission/act-consequences.ts` is a temporary copy marked with the export that replaces it; the lead deletes it at integration.

## Not verified

- `vitest related` over the rebuilt `target-matching/matcher.ts`: W2's run passed 10 minutes with no summary and was killed; not rerun. The matcher's tests and every test of the new areas pass; other Core callers of `createElementMatcher` were not run. W2 measured old and new matcher identical on 20,000 random pairs except `queryPath` strings with `> [ ] ( ) = :`, which now split like the web scorer.
- The real `createEnvironmentClient` over a real WebSocket to a real server (tests use a fake socket); `panel-session` against a real panel.
- Scope failing closed at FluxNode start (t1114, T1); `apps` enforcement.
- Offline simulation and the framework draft outside Answer First's own replay (plan Current State gap).
- No full suites, Lab, browser, panel, provider or paid runs, per the brief.

## Open questions for the lead

1. Zero-call replays need `judge: "off"` or a program check: a FluxNode with neither pays one judge call per replay (the web behaves the same). Decide whether replays of a proven Flow should skip the judge.
2. An action-only task must call `core.set_result_processing` with `process: null`, or Core refuses the completion (W5a).
3. W2d kept W2b's rule that a candidate sharing no weighted attribute with the saved side is never a match or rival; D1 does not require it. It only changes answers when `sameNodeAt - ambiguousWithin <= 0`.
4. Compare is inferred per value, so an undeclared attribute whose value kind differs between sides (3 vs "3") counts for nothing; inferring from the saved side is the alternative.
5. A short label with no stable attribute keeps its id only with enough other evidence ("Total 12.50" -> "Total 14.00" scores 0.324 under the kiosk weights).
6. `@fluxiq/client-gateway-websocket` has no zod; its test fixture imports contracts' zod by relative path, and `fluxiq`'s tests take zod from `@fluxiq/sdk`. An environment author needs the same zod instance contracts uses for `environmentNodeId()`'s marker; consider re-exporting `z` from the contracts entry or adding zod as a dependency (lockfile change).
7. A node parameter bound to `$row` is refused for now (W4b).
