# w1b-contracts-definition report

## Outcome
Done. `@fluxiq/contracts/environment-nodes` is on the plan's current shapes and carries the portable environment definition. CORE = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`, C = `CORE/packages/contracts`, all paths below under `C/src/environment-nodes/`.

## What changed and why
Old shapes removed, no aliases: node `role/text/value/secret:boolean` fields, `EnvironmentNodeIdentityAttribute`, `identity.attributes`.

### Exports (all from `environment-nodes.ts` via `index.ts`)
- `EnvironmentNode = { ref; attributes: EnvironmentNodeAttributeMap; secret?: readonly string[]; actions?: readonly string[]; children?: EnvironmentNode[] }`; `EnvironmentNodeAttributeMap = Record<string, EnvironmentNodeAttributeValue>`; `environmentNodeSchema` (node/).
- `EnvironmentNodeIdentity = { idFrom; sameNodeAt?; ambiguousWithin? }`; `environmentNodeIdentitySchema` (identity/; thresholds in [0,1]; idFrom-in-attributes is checked by `defineEnvironment`, since the schema no longer sees attributes).
- `EnvironmentNodeAttributes = Record<string, EnvironmentNodeAttributeDeclaration>`; declaration `{ weight?; compare?; showToModel?; modelFormat? }`; `ENVIRONMENT_NODE_MODEL_FORMATS`, `EnvironmentNodeModelFormat` (`"named"|"value"|"quoted"`); `environmentNodeAttributesSchema`; `inferEnvironmentNodeCompare(value): EnvironmentNodeCompare`; `environmentNodeAttributeCompare(declaration | undefined, value): EnvironmentNodeCompare` (attributes/).
- `defineEnvironment<A>(definition: EnvironmentDefinition<A>): Environment<A>`; `EnvironmentDefinition<A>`, `Environment<A>` (frozen, `recording`/`result`/`words` resolved), `EnvironmentScope`, `EnvironmentWords`, `DEFAULT_ENVIRONMENT_WORDS`.
- Actions: `EnvironmentAction`, `EnvironmentActions`, `EnvironmentActionCall` (`nodes: Record<string, EnvironmentNodeAttributeMap>`), `EnvironmentActionReply` (`status` as `ClientGatewayActionResultStatus`, `payload: { view?; data? }`, `message?`, `error?`), `EnvironmentActionResult`, `environmentActionNodeParams(action): readonly string[]`, `environmentActionInputSchema(action): JsonObject`.
- Recording: `EnvironmentRecordingEvent` (Pick of `ClientGatewayRecordingEvent`: eventType, timestamp, sourceId, target, payload, metadata), `EnvironmentRecordingMapper`.
- `environmentNodeId(): ZodType<string>` (described "an id shown in the current view"; marked by a symbol key on the zod `_def`, which `.describe()`/`.optional()` etc. keep), `isEnvironmentNodeIdSchema(schema)` (walks optional/nullable/default/readonly/catch/effects/brand).
- `checkEnvironmentView(environment, view): EnvironmentViewCheck` (`{ok:true}|{ok:false; issues}`), `EnvironmentViewIssue`, `EnvironmentViewCheck`. Issue codes: `environment.undeclared_node_action`, `environment.secret_not_on_node`, `environment.duplicate_ref`.
- `EnvironmentDefinitionError` (extends Error, `.code`, message `"<code>: detail"`), `ENVIRONMENT_DEFINITION_ERROR_CODES`.

### File map
`attributes/` (declaration, model-format, type, schema, infer-compare, attribute-compare, index, tests/compare.test.ts); `node/` (+attribute-map.ts); `identity/`; `definition/` with `action/` (type, map, call, reply, result, node-params, input-schema), `node-id/` (mark, environment-node-id, is-environment-node-id-schema), `recording/` (event, mapper), `error/` (codes, definition-error), `check/` (issue, result, check-environment-view), `validate/` (attributes, identity, actions, name, default-result; internal, not re-exported), plus definition.ts, environment.ts, scope.ts, words.ts, define-environment.ts, barrels. Tests: `tests/schemas.test.ts` (rewritten; type-equality for node/view/identity/attributes), `attributes/tests/compare.test.ts`, `definition/tests/{define-environment,action,check-view}.test.ts`. package.json untouched.

### Validation codes
`environment.invalid_id`, `invalid_title`, `empty_runtimes`, `invalid_runtime`, `invalid_attribute` (empty name, non-object, non-boolean showToModel), `invalid_weight`, `invalid_compare`, `invalid_model_format`, `empty_id_from`, `undeclared_id_attribute`, `invalid_threshold`, `invalid_action_name`, `invalid_action` (no description), `invalid_params` (not a zod object), `invalid_returns`, `invalid_lasting`, `unsupported_param` (also thrown by `defineEnvironment`, eagerly), `invalid_scope`, `invalid_guidance`, `invalid_words`.

## Deviations and decisions
- Added codes beyond the brief's examples: `empty_id_from`, `invalid_threshold`, `invalid_returns`, `invalid_action`, `invalid_runtime`, `invalid_title`, `invalid_scope`, `invalid_guidance`, `invalid_words`, `invalid_attribute`.
- `words` is optional; default `{ view: "view", node: "item" }` (DX-section default; plan's `EnvironmentDefinition` text still says required, so the plan should be amended).
- `EnvironmentActionReply.status` uses the result status set (`succeeded|failed|timed_out|cancelled|unknown`), i.e. what Core hands a caller after reading `interrupted`.
- `unsupported_param` also covers a node id inside an array or nested object (the call's `nodes` map is keyed by top-level parameter name only).
- Schemas use the same `as unknown as z.ZodType<T,...>` bridge as W1 for strict optional properties, so the type-equality test guards the declared types and runtime tests guard behaviour.
- Contracts now import `fluxnode/spec/index.ts` (for `FLUXNODE_ACT_CLASSES` at runtime, `FluxNodeScope`/`FluxNodeActClass` as types); that barrel pulls the FluxNode spec module graph into the `environment-nodes` entry. Browser-safe (zod only, no `node:`), but heavier than a stand-alone entry. Could be narrowed by moving the act-class const to a leaf if wanted.

## Commands run and observed results
- `cd C && pnpm.cmd exec vitest run src/environment-nodes` -> 6 files, 23 tests passed.
- `pnpm.cmd --filter @fluxiq/contracts check` -> exit 0 (run twice, after audit fixes).
- `pnpm.cmd --filter @fluxiq/contracts build` -> exit 0; `dist/environment-nodes/definition/*.js` present.
- `node scripts/structure-audit.mjs` -> first run 9 violations (cross-directory imports not via barrels, `as never` in a test); fixed; final "passed (591 warning(s), 1747 baselined)". Baselined count unchanged (1747). Warnings went 590 to 591; the new one is `packages/fluxiq/src/runtime/environment-nodes/view/: 16 source files`, from the paused W3 package, not from files owned here.
- grep for web terms (page, site, url, dom, selector, click, browser, tab, scroll, element, xpath) over `environment-nodes` -> one hit, the string `"page"` in a test (`returns: "page"`); changed to `"bogus"`. Not re-grepped after that edit except by inspection of the sed.

## Not verified
- Browser bundling of the entry (no `node:` imports by inspection only).
- Full contracts test suite and other packages (`packages/fluxiq` expected to need W2/W3 adaptation to the new node/identity shapes; not checked here).
- Final web-term grep after the "bogus" edit was not re-run.

## Open questions
- Plan's `EnvironmentDefinition` shows `words` required; lead may amend. Whether `invalid_returns`/`invalid_scope` etc. extra codes are acceptable.
