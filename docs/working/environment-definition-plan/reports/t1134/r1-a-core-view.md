# r1-a core-view: what Core's environment view needs to carry for the web

## Outcome

Partial. All four additions are built and tested in the owned files. One test now fails, and it is outside the files I may edit: `framework/environments/register/tests/register-environment.test.ts:99` still expects the tool list to be `["core.show_more"]`, and registering `core.full_view` (the brief's ask) changes it. `src/tests/environment-host-module.test.ts:51` has the same assertion. It is not in the acceptance command's scope, so I did not run it, but it will fail the same way. Each needs a one-line fix (below).

## What changed and why

Core tree: `C:/Users/osrs_/FluxStuff/fxwork/t1134/!FluxIQ`. K = `packages/contracts/src/`, C = `packages/fluxiq/src/`.

### Contracts (K/environment-nodes)
- `attributes/model-format.ts`: `ENVIRONMENT_NODE_MODEL_FORMATS` gains `"flag"`. Definition validation and the schema both read this list, so they accept it with no other change. `attributes/declaration.ts`: docs only.
- `node/type.ts`: `EnvironmentNode.hidden?: true`, documented. `node/schema.ts`: `hidden: z.literal(true).optional()`, which refuses `false` or any other value.
- `view.ts`: docs only. The `context` entries are shown to the model as `name: value` lines, every one of them.
- `tests/schemas.test.ts`: two new tests (flag accepted; hidden accepted, other values refused).

### Core view (C/runtime/environment-nodes/view)
- **Flag:** new `written-attributes.ts` (`writtenEnvironmentAttributes`) writes each shown attribute. A `flag` that is `true` prints its bare name, `false` prints nothing, and a non-boolean value is written as `named` writes it, so nothing is lost. `line-text.ts` and `has-content.ts` use it. A node whose only shown attributes are false flags has nothing to show and is folded. A run's shape still goes by which attributes are present, so checked and unchecked siblings stay in one run.
- **Context:** new `context-lines.ts` (`environmentViewContextLines`). `render.ts` writes the head in this order: the unsettled line (if any), then the full-view line (full view only), then one context line per entry, then the nodes. Names and values are screened, then written in the `value` format, so line breaks and control characters cannot forge a new line.
- **Per-value screen:** new `screen/` directory (`withheld-value.ts` `ENVIRONMENT_VIEW_WITHHELD_VALUE = "(withheld: shaped like a secret)"`, `screened-text.ts`, `screened-value.ts`, barrel).
  - It behaves like the web's `withheld.ts` and uses Core's own helpers: `automationStudioWithoutCardNumbers` replaces a card number where it stands, then `screenAutomationStudioLlmEvidence(...).secretShaped` withholds the whole string if it is still credential-shaped.
  - It covers strings, list items, map keys and values, and a number that reads as a card number.
  - Only the model's text is screened. `EnvironmentNodeShown.attributes`, which goes to environment code, keeps the raw values.
- **Hidden nodes and the full view:**
  - `entry.ts`: entries gain `hidden`.
  - `build-entries.ts`: takes `{ includeHidden, hidden }`. The ordinary view skips hidden nodes and their subtrees. The full view includes them, marking every node in a hidden subtree. The marking also passes through a folded hidden wrapper, and it is part of the run shape, so hidden and visible siblings never merge into one run.
  - `line-text.ts`: writes `hidden` after the id.
  - `layout.ts`: takes a `full` flag and records `full`/`hidden` on runs. `run.ts`: `EnvironmentViewRun.full?: true`, `hidden?: true`, so a `core.show_more` range of a full-view run is built the same way.
  - `render.ts`: `options.full`.
  - `session.ts`:
    - stores the last view;
    - new `showFull()` renders the full view with that view's ids and adds its ids and runs to what resolves (on a run-id clash, the full view's run wins);
    - `showMore(params)` returns the full view when `params === ENVIRONMENT_FULL_VIEW_REQUEST`;
    - the not-shown refusal now names `core.full_view`.
  - New `full-view-tool-id.ts` (`CORE_FULL_VIEW_TOOL_ID = "core.full_view"`) and `full-view-request.ts` (`ENVIRONMENT_FULL_VIEW_REQUEST`, a unique symbol).
  - `index.ts` exports all of the above plus `screen/`.
  - Ids: the identity engine already mints ids for every node, hidden ones included (`identity/ids/view-nodes.ts`), so the identity code is unchanged.
- **Tests:** new `tests/written-attributes.test.ts`, `tests/context-lines.test.ts`, `tests/full-view.test.ts`, `screen/tests/screened-value.test.ts`. In `tests/session.test.ts`, one narrowing line changed for the new `showMore` return union.

### Evidence (C/framework/environments/evidence)
- New `full-view/` (`tool.ts` `environmentFullViewTool`, `call.ts` `runEnvironmentFullView`, `index.ts`).
  - The call presents the client's current view, then asks `views.showMore(scope, ENVIRONMENT_FULL_VIEW_REQUEST)`.
  - It answers `{ view, settled, full: true }` with result code `core.full_view.shown`. Because it uses the declared `view` key, it stands as the current view until the next one replaces it.
  - The tool takes `{}`, has `effect: "observe"`, has no initial observation, and its description is worded from `environment.words`.
- `evidence-runtime.ts`: registers the tool next to `core.show_more` and routes `core.full_view`. Docs updated.
- `show-more/call.ts`: narrows the new union, and refuses a non-range answer (a model's JSON can never be the request symbol). `show-more/tool.ts`: docs only.
- Tests: new `full-view/tests/full-view.test.ts` (6 tests). `tests/evidence-runtime.test.ts:54` now expects `["core.show_more", "core.full_view"]`.

### Why the full view goes through `showMore`
`run-views.ts` holds each run's `EnvironmentViewSession` privately, and it was another worker's file (r1-b). The only path it already passes through to the session is `showMore(params: unknown)`. A unique symbol lets Core's own code reach the full view through that path, while nothing a model sends as JSON can. A cleaner end state is a dedicated `EnvironmentRunViews.fullView(scope)` that calls `run.session.showFull()`. It is a three-line change once r1-b's file is free.

### Public API added
- Contracts: `"flag"` in `ENVIRONMENT_NODE_MODEL_FORMATS`; `EnvironmentNode.hidden?: true` (schema too).
- `fluxiq` runtime/environment-nodes:
  - `CORE_FULL_VIEW_TOOL_ID`, `ENVIRONMENT_FULL_VIEW_REQUEST`;
  - `ENVIRONMENT_VIEW_WITHHELD_VALUE`, `screenedEnvironmentViewText`, `screenedEnvironmentViewValue`;
  - `EnvironmentViewSession.showFull()`, with `showMore` now returning `EnvironmentViewRange | EnvironmentFullView | EnvironmentViewFailure` (all three types exported);
  - `renderEnvironmentView(..., { full })`;
  - `EnvironmentViewRun.full` / `.hidden`.
- Evidence: `environmentFullViewTool`, `runEnvironmentFullView`. They are not re-exported from `evidence/index.ts`, which I do not own.

### Contracts version bump needed
`packages/contracts/package.json` is at 0.36.0. These changes are additive (a new enum member and a new optional field), so bump to **0.37.0** (a minor bump, below 1.0). A downstream exhaustive switch over `EnvironmentNodeModelFormat` would need a `flag` case. None exists in Core.

## Commands run and observed results
- `packages/contracts`: `npx vitest run src/environment-nodes` printed `Test Files 9 passed (9)`, `Tests 53 passed (53)`.
- `packages/contracts`: `node --max-old-space-size=4096 node_modules/typescript/bin/tsc --noEmit` printed no output (clean).
- `packages/fluxiq`: `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/environment-nodes src/framework/environments` exited 1:
  - parallel group: `Test Files 44 passed (44)`, `Tests 279 passed (279)`;
  - real-sql group: `Test Files 1 failed | 1 passed (2)`, `Tests 1 failed | 9 passed (10)`. The failure is `register-environment.test.ts:99`: `expected [ 'core.show_more', 'core.full_view' ] to deeply equal [ 'core.show_more' ]`.
- Earlier, narrower runs:
  - `npx vitest run src/runtime/environment-nodes`: `22 passed (22)`, `164 passed (164)`.
  - `npx vitest run src/framework/environments/evidence`: everything I own passed (full-view 6/6, evidence-runtime 13/13). Two tests in r1-b's in-progress `tests/run-views-restart.test.ts` failed then. A scratch test showed my renderer collapses that test's 5000-row case, and the same file passed in the later grouped run.
- `packages/fluxiq`: `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit` exited 2. All errors are in other workers' files: `src/runtime/automation-activity/tests/call-context.test.ts` (2) and `src/runtime/llm/harness-options/tests/bootstrap-completion/tests/bootstrap-completion.test.ts` (2). None are in my files.
- `node scripts/structure-audit.mjs` (Core root): `1 violation(s) across 1 rule(s)`. It is `[failure-as-empty]` in `runtime/automation-activity/call-context.ts:218`, which is not mine. The only line about my paths is an advisory warn: `runtime/environment-nodes/view/: 22 source files is past the 15-file advisory threshold`. The directory was at 18 before and already warned; the hard limit is 25.
- `dist` was not built.

## Not verified
- `src/tests/environment-host-module.test.ts`: not run. Its line 51 asserts `["core.show_more"]` and will fail the same way.
- No live model run and no browser. I did not check the loop's repeat or offering gates with a real decision; the tool is plain `observe`, like other look tools.
- Restart persistence of full-view showings: r1-b's new `run-views.ts` keeps only `show_more` ranges that parse as range parameters. After a host restart, hidden ids shown through `core.full_view` are not re-shown, so they are refused as not shown until the model asks for the full view again.

## Open questions or contradictions found
1. **One-line test fixes, outside my files:** in `framework/environments/register/tests/register-environment.test.ts:99` and `src/tests/environment-host-module.test.ts:51`, change `toEqual(["core.show_more"])` to `toEqual(["core.show_more", "core.full_view"])`.
2. **Hand-over to the `run-views.ts` owner:**
   - add `fullView(scope)` (presenting stays in the call) so the symbol path can be retired;
   - record a full-view showing in the persisted run, so restart keeps hidden ids resolvable.
3. **Model-text screen and context (not mine; `evidence/model-text/seen-values.ts`):** `EnvironmentSeenValues.see` does not count `view.context` values as shown. If a context value repeats a node's hidden attribute value (for example, an address in context and a hidden `href`), the value screen withholds the entire rendered `view` text. Fix: `into.show(Object.values(view.context ?? {}))` in `see`. This matters before the web moves its header facts into context.
4. **Ordering:** the brief asks for context lines "in the client's insertion order". JavaScript objects, and therefore JSON on the wire, put keys that read as whole numbers first, so the client's order holds only for non-numeric names. This is documented in `context-lines.ts`.
5. **Docs (not owned):** `docs/architecture/environments.md`, `docs/fluxnodes/guides/defining-an-environment.md` and `docs/integrations/client-gateway-websocket.md` describe `modelFormat`, the node shape and `core.show_more`. They need `flag`, `hidden`, context lines, the per-value screen and `core.full_view` added.
6. **Evidence barrel:** `evidence/index.ts` does not re-export `full-view/` (not owned). Nothing outside needs it yet.
