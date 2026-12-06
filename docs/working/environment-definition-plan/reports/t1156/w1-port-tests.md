# t1156 Step 1 — Port r1-e Required Behaviour Tests (w1)

## Outcome

Done. Ported W6 identity equivalence and the identity parity suite onto `webEnvironment` + Core's identity engine (`domain/src/environment/tests/`), audited every r1-e category against existing Core `framework/environments/` and `apps/extension/src/content/action-runtime/` tests, ported three uncovered existing Core behaviours into Core's environment tests, verified mutation-fail and green restoration for both new test files, and checked structure-audit in both repos.

## What changed and why

### 1. Downstream `domain/src/environment/tests/` (new files, zero legacy imports)

- **`domain/src/environment/tests/core-identity-equivalence.test.ts`** (182 lines): Ports W6 `domain/src/element-fingerprint/tests/core-identity-equivalence.test.ts` onto `webEnvironment` + `matchEnvironmentNode`/`scoreEnvironmentNode` without importing `domain/src/element-fingerprint` or `domain/src/target-normalization` (survives Step 5 deletion). Pins all 16 weighted `webEnvironment.attributes` (weights and compare kinds), path separators (`/.>[]()=:` for `selector`/`xpath`, `/.?=&` for `href`, none elsewhere), all 8 W6 fixtures (`exact among all four`, `absent vs nearby`, `absent vs unrelated`, `nearby vs unrelated`, `exact alone`, `selector only`, `decoy and wanted`, `renumbered DOM`), and scoring invariants.
- **`domain/src/environment/tests/identity-parity.test.ts`** (359 lines): Ports identity parity scenarios from the 18 files named in the brief (`apps/extension/src/content/identity/tests/{record,record-veto,record-repeated-row,record-subject,dialog,veto,veto-read-target,read-words,stable-name,drawing,created-node-identity,score}.test.ts`, `domain/src/runtime/llm-evidence/tests/stable-handles/tests/same-element.test.ts`, and `domain/src/runtime/llm-evidence/plan-resolution/tests/{identity-guard,identity-stable-facts,record-identity,dialog-identity,shadow-host-identity}.test.ts`) onto `webEnvironment` + Core `matchEnvironmentNode`, `scoreEnvironmentNode`, `EnvironmentNodeIds`, and `renderEnvironmentView`:
  - Record identity & repeated rows (`recordKey` separates byte-identical row buttons and keyless store-chooser cards, survives row reordering, retires gone rows' IDs without handing them to twins or new rows, hides `recordKey` from model text).
  - Dialog identity (`dialogName` separates look-alike close buttons across dialogs, retires closed dialog IDs, hides `dialogName` from model text).
  - Drift vs impostor separation, ambiguity & created nodes (drifted controls clear `sameNodeAt` while class-sharing impostors are refused `none`; tight drift stays strictly above impostors; identical twins return `ambiguous`; empty pool returns `none`; created `type` target ignores typed `value` and refuses other fields).
  - Wordless icon `drawing` (separates wordless icons, keeps ID when repainted via state flag, retires on different drawing, hides `drawing` from model text).
  - Stable facts & labelled read targets (quantity box survives per-load ID/class drift by `label`/`role` while hiding fingerprints; labelled read target survives displayed-word changes while unlabelled press with unrelated words is refused).
  - Stable handle continuity, cross-frame isolation, shadow-host selector isolation & secret withholding (survives insertions above and reordering, retires recycled slots, never conflates tags/roles or frames, separates shadow-hosted selectors without leaking selectors or `secret` values).

### 2. Core `packages/fluxiq/src/framework/environments/evidence/run-node/tests/` (neutral, zero web words)

Audited all other r1-e categories against Core's existing 103 environment test files. Three behaviours already implemented in Core production code had gaps in Core's tests and were added:

- **`start-gate.test.ts`** (+35 lines, total 124): Ported from `node-run/tests/{unreadable-after-arrival,arrival}.test.ts`. Proves that once a build has reached its start, an unsettled screen refuses an act with `environment.view_not_settled` (never `environment.start_not_reached`), whereas before start it still refuses `environment.start_not_reached`; also proves Core's own move (`move: "core"` in `runWithAutomationStudioEvidenceBuildScope`) bypasses the start gate.
- **`replay.test.ts`** (+50 lines, total 116): Ported from `node-run/tests/replay/tests/{replay-ambiguous-target,replay-verify,replay-permission-reason}.test.ts`. Proves `replay: "step"` fails with `environment.target_ambiguous` on twin controls without sending anything; `replay: "verify"` returns `core.replay.verified` when found & offered and `core.replay.failed` (`action_not_offered`, `target_ambiguous`, `target_not_found`) otherwise without acting; and permission refusal on replay distinguishes pending (`declined` absent) from already-declined (`declined: true`).
- **`call-effect.test.ts`** (+16 lines, total 363): Ported from `node-run/tests/reload-click.test.ts`. Proves an act that succeeds and whose screen transiently goes unsettled before settling on a new screen completes once (`commands` length 1, no retry, new screen rendered, no uncertain note).

### 3. r1-e Category Audit Matrix (Already Covered vs Ported vs Steps 2/3/4)

| r1-e Category | Covered in Core / Step 1 | Deferred to Steps 2 / 3 / 4 (and why) |
| --- | --- | --- |
| **Retries (2026-10-07)** | Covered in `call-outcome/tests/reading.test.ts`, `evidence/run-node/tests/{call-retries,call-waits,call-effect,settled-dispatch,live-call,written-runs}.test.ts`, `tests/lasting-answers.test.ts`. | Client-side actionability / press-again / rate-limit codes on ref-dispatched acts (Step 4; existing selector-based tests already live in `apps/extension/src/content/action-runtime/`). |
| **Stale re-find (2026-10-28)** | Covered in `host-runtime/{reacquire,place,route-state}/tests/*.test.ts`, `host-runtime/tests/kiosk-flow.test.ts`, `targets/tests/{row-node,saved-node}.test.ts`. | None in Core; web host wiring to `registerEnvironment` is Step 5. |
| **No effect & self-change** | Covered in `evidence/run-node/effect/tests/{act-effect,lost-act,self-changes}.test.ts`, `evidence/run-node/tests/call-effect.test.ts` (+ reload-settlement case ported in Step 1). | None in Core. |
| **Draft facts** | Covered in `evidence/run-node/draft-facts/tests/draft-facts.test.ts`, `evidence/act-targets/tests/{act-targets,same-act}.test.ts`, `evidence/hooks/{judge,tests}/*.test.ts`. | Web state/choice attribute flags (`state: true` / `state: "chosen"` on `webEnvironment.attributes`, Step 2) and client view builder emitting them (Step 3). |
| **Covers, layers & interruptions** | Core covers `modelFormat: "node"` references (e.g. `coveredBy`) and stale-cover refusal across restarts in `evidence/tests/{node-references,run-views-wiring}.test.ts`. | `covered-press`, `covered-target`, `layer`, `own-layers`, `answered-layer`, `cleared-layer`, `took-offer`, `way-out-handles`, `way-outs`: depend on Step 2 (web layer/state declarations & `check` hook), Step 3 (client view builder emitting `covered`/`coveredBy`/`layer`/`modal`), and Step 4 (client `action-runtime` acting by ref with `own-layers`/`cleared-layers`). |
| **Permission for lasting acts** | Covered in `permission/tests/{declaration,fail-closed}.test.ts`, `permission/check/tests/*.test.ts`, `evidence/run-node/tests/{declared,fail-closed,send-point,replay}.test.ts` (+ pending vs declined replay reason ported in Step 1). | Web `actions` per-call `consequences: "declared"` declarations if added on `webEnvironment` (Step 2). |
| **Replay by identity** | Covered in `dispatch/tests/{dispatcher,row-targets}.test.ts`, `evidence/run-node/tests/{replay,row-targets}.test.ts`, `nodes/tests/saved-run.test.ts`, `targets/tests/{row-node,saved-node,target-rules}.test.ts` (+ `verify` & ambiguous replay ported in Step 1). | Exact-attribute veto on standalone saved targets (`recordKey`/`dialogName`) if required beyond row-nodes — see Open Questions #1. |
| **Whole page & previews (2026-11-28)** | Covered in `evidence/model-text/tests/model-text.test.ts`, `evidence/show-more/tests/{call,shown-core-look}.test.ts`, `data/tests/preview.test.ts`, `evidence/tests/{deep-run-views,run-views,evidence-runtime}.test.ts`, `offline/trace-state/tests/large-views.test.ts`. | Web full-page view builder & 8-page rendering proof (Step 3). |
| **Secrets** | Covered in `client-text/tests/{held-client-values,screen-client-answer}.test.ts`, `evidence/tests/{never-shown,request-carriers,id-key}.test.ts`, `views/tests/view-store.test.ts`, `domain/src/environment/tests/identity-parity.test.ts`. | Client builder secret-field marking (`secret: ["value"]`, Step 3). |
| **Start, arrival, scope** | Covered in `evidence/run-node/tests/start-gate.test.ts` (+ unsettled-after-start & core-move cases ported in Step 1), `scope/tests/scope-allows.test.ts`, `domain/src/environment/tests/web-environment.test.ts`. | `shown-addresses` (`webEnvironment.check` hook) and `webEnvironment.scope.atStart` / `trace.viewMove` declarations (Step 2). |
| **Person needed** | Covered in `evidence/run-node/tests/{call-person,call-effect}.test.ts`, `call-outcome/tests/reading.test.ts`, `tests/lasting-answers.test.ts`. | Client action-runtime reporting `personNeeded` / `user_intervention_required` on ref-dispatched acts (Step 4) and `webEnvironment.result` mapping (Step 2). |
| **Lists & reads (t1022, t1038)** | Covered in `data/**`, `dispatch/tests/data.test.ts`, `evidence/run-node/tests/{call-data,call-rows-port,streamed-rows,nested-targets}.test.ts`, `nodes/tests/{columns-across-runs,record-output,saved-run}.test.ts`, `tests/data-end-to-end.test.ts`. | Web `read` `reads: ["text"]`, `read_list`/`next_page` domain hooks & client list extraction emitting environment row nodes (Steps 2, 3, 4). |
| **Restart (t1122, G18)** | Covered in `evidence/tests/{run-views-restart,run-views-wiring,run-end-release,outside-run-release}.test.ts`, `offline/tests/{engine-restart,client-reconnect,recorded-reconnect}.test.ts`. | None in Core. |
| **Identity parity** | Ported to `domain/src/environment/tests/{core-identity-equivalence,identity-parity}.test.ts` (Step 1). | DOM-side extraction of `recordKey`, `dialogName`, `drawing`, `stableName`, `landmark`, `shadowHosts` into `EnvironmentNode.attributes` (Step 2/3) and `webEnvironment.actions.read.reads` (Step 2). |
| **Guidance** | Placeholder only in `domain/src/environment/guidance.ts`; Core checks generic instruction wiring in `evidence/tests/evidence-runtime.test.ts`, `evidence/run-node/tests/{declared,offered}.test.ts`. | Full `[n…]` web guidance, examples & rejection-next tests (`system-instructions`, `script-examples`, `script-guidance`) depend on Step 2 rewriting `domain/src/environment/guidance.ts`. |

## Commands run and observed results

All commands ran inside `t1156` through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1156-w1 -- ...`, one at a time:

1. **Mutation-fail verification (neutralized weights/exact compares in both new downstream test files):**
   - `DOMAIN_TEST_BUILD_LABEL=t1156w1 node domain/scripts/test-domain.mjs src/environment/`
   - Observed: exited with code 1 (`tests 35, pass 27, fail 8`): `core-identity-equivalence.test.ts` failed 4 tests (tests 9, 10, 11, 12) when `text`/`accessibleName`/`selector` weights were stripped; `identity-parity.test.ts` failed 4 tests (tests 13, 14, 16, 20) when `recordKey`/`dialogName`/`drawing` weights/exact compares were stripped.
2. **Restored downstream environment tests:**
   - `DOMAIN_TEST_BUILD_LABEL=t1156w1 node domain/scripts/test-domain.mjs src/environment/`
   - Observed: exited with code 0 (`tests 35, pass 35, fail 0`, 320ms).
3. **Core environment tests (updated files):**
   - `node ../../scripts/vitest-groups.mjs --groups=parallel src/framework/environments/evidence/run-node/tests/start-gate.test.ts src/framework/environments/evidence/run-node/tests/replay.test.ts src/framework/environments/evidence/run-node/tests/call-effect.test.ts` (in `t1156\!FluxIQ\packages\fluxiq`)
   - Observed: exited with code 0 (`Test Files 3 passed (3)`, `Tests 49 passed (49)` — `start-gate.test.ts` 7, `replay.test.ts` 6, `call-effect.test.ts` 36).
4. **Structure audit (downstream `t1156\!FluxIQWebExtension`):**
   - `node scripts/structure-audit.mjs`
   - Observed: exited with code 1 with 1 pre-existing violation unrelated to our changes: `FAIL [working-docs] docs/working/README.md is out of date with the documents' header blocks. Run "pnpm structure:baseline" to regenerate it.` Zero violations and zero warnings on our new files.
5. **Structure audit (Core `t1156\!FluxIQ`):**
   - `node scripts/structure-audit.mjs`
   - Observed: exited with code 0 (`structure-audit: passed (477 warning(s), 1134 baselined).`). Zero violations and zero warnings on our modified files (including zero web-vocabulary findings).

## Not verified

- Did not run transient mutation-fail runs on the three pre-existing Core test files (`start-gate.test.ts`, `replay.test.ts`, `call-effect.test.ts`); mutation-fail proof was run on both new test files as specified.
- Did not touch `docs/working/README.md` (must-not-touch path), so the pre-existing `working-docs` audit violation in downstream remains for the lead.
- Did not remove the `WEB_ELEMENT_FINGERPRINT_WEIGHTS` import in the existing `domain/src/environment/tests/web-environment.test.ts` (that file still asserts parity while `element-fingerprint` exists; Step 5 will drop that cross-import when deleting `element-fingerprint`, and `core-identity-equivalence.test.ts` already carries the standalone check).

## Open questions or contradictions found

1. **Exact-attribute contradiction in `matchEnvironmentNode` vs `domain/src/environment/attributes/matched.ts`:**
   - `matched.ts:12-15` states: *"`drawing`, `recordKey` and `dialogName` have no weight there: today the page applies them as gates, and an exact compare keeps them one, since Core never takes two nodes whose exact value differs for one."*
   - In Core, `environmentNodesContradict` IS a hard gate inside `EnvironmentNodeIds`, inside `resolveEnvironmentSavedTargets` for `EnvironmentRowNode` (`couldBe`), and inside `host-runtime/reacquire`. However, in standalone `matchEnvironmentNode` (used by `resolveEnvironmentSavedTargets` for non-row saved targets), `scorePreparedEnvironmentNode` explicitly documents `contradicted` as *"information, not a veto"*: when two row buttons or dialog close buttons share `text`, `accessibleName`, `role`, `tag`, and `classNames` (70 total positive weight) and ONLY the wrong row (`recordKey` weight 20) or wrong dialog (`dialogName` weight 10) remains in the view, `matchEnvironmentNode` alone still scores above `sameNodeAt` (0.35) even with `contradicted: true`.
   - Recommendation for lead/Step 2: decide before Step 5 deletion whether `resolveEnvironmentSavedTargets` (for standalone saved targets) should veto on `contradicted` / `!environmentNodesContradict` or whether Step 2 should add a Core/web contract check so standalone non-row steps in a record or dialog cannot fall onto another row/dialog when their original disappears.
2. **Pre-existing downstream `structure-audit` violation:** `docs/working/README.md` in `t1156\!FluxIQWebExtension` is out of date with working-doc headers and needs `pnpm structure:baseline` by the lead.
