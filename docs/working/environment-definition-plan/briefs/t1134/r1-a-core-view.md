# Brief r1-a (worker-heavy): Core environment view gains what the web view needs

**Goal.** Core's neutral environment view (`renderEnvironmentView`) must carry everything the web's own page view shows today, so the web can move onto it with no lost fact. Four neutral additions, no web word anywhere (`web-vocabulary` rule):
1. `modelFormat: "flag"`: a boolean attribute prints its bare name when true and nothing when false (today `checked=true disabled=false`).
2. `view.context` rendered: each context entry as a header line before the nodes, in the client's insertion order (`name: value`), screened like any shown value. Today `render.ts` never reads `context`, so title/address/loading/dialog facts would be lost.
3. Per-value screen: any shown value with a credential or card-number shape is replaced by a withheld marker for that value only, so one such string on a screen never makes Core refuse the whole request. Reuse Core's existing secret-shape and card helpers (find them; the web's equivalent is `D/domain/src/runtime/llm-evidence/withheld.ts`, read it for behaviour only).
4. Hidden nodes and a full view: `EnvironmentNode` gains an optional `hidden?: true` (contracts schema + type). The ordinary view leaves hidden nodes (and their subtrees) out, but the identity engine still mints their ids. A new Core request renders the full view (hidden nodes included), still showing only `showToModel` attributes and actions, never refs or raw attributes. Name it in Core's tool style next to `core.show_more` (e.g. `core.full_view`); register it where `core.show_more` is registered (`C/framework/environments/evidence/**`). Ids shown in the full view are actionable like any other.

**Trees.** Core `C:/Users/osrs_/FluxStuff/fxwork/t1134/!FluxIQ` (`K/` = `packages/contracts/src/`, `C/` = `packages/fluxiq/src/`).
**Owned.** `K/environment-nodes/**` (not `K/index.ts`, not `packages/contracts/package.json`: report the version bump needed), `C/runtime/environment-nodes/view/**`, `C/framework/environments/evidence/show-more/**` and a sibling `evidence/full-view/**`, `C/framework/environments/evidence/evidence-runtime.ts` (tool registration only), their `tests/`.
**Must not touch.** Anything else; `C/framework/environments/evidence/run-views.ts` and `C/runtime/automation-activity/**` (another worker); git; working documents except your report.

**Context.** `docs/working/environment-definition-plan.md` (downstream tree) "What the model sees"; `reports/t1134/map-pipeline.md` section 3 (G3, G4, G10). Core rules: `!FluxIQ/AGENTS.md` and `docs/architecture/code-structure.md` (one export per file, barrels, tests in `tests/`).

**Acceptance** (quote each command and output):
- New tests for each addition in the owned `tests/` folders, plus every existing test there passing: from `packages/fluxiq`, `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/environment-nodes src/framework/environments`; from `packages/contracts`, `npx vitest run src/environment-nodes`.
- Typecheck: `packages/contracts` `node --max-old-space-size=4096 node_modules/typescript/bin/tsc --noEmit`; `packages/fluxiq` `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit` (other workers edit other Core files at the same time: report errors outside your files without fixing them).
- `node scripts/structure-audit.mjs` at Core's root, no baseline growth.
- Do not build `dist` (the supervisor builds at integration).

**Report** to `C:/Users/osrs_/FluxStuff/fxwork/t1134/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/t1134/r1-a-core-view.md`: what changed per file, the public API added, the contracts version bump needed. End with the return contract.
