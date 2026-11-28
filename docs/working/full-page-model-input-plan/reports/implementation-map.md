# Implementation Map

Read-only source map for phases 2, 3, 3b, 4, 5, 6 and the phase 0 guards, 2026-11-28. Downstream paths are relative to `t1102-full-page-input`; Core paths are relative to `C:/Users/osrs_/FluxStuff/!FluxIQ`. Proposed interfaces below are recommendations, not implemented contracts. No tests, builds, provider calls, panel management or git mutations were run.

## Ready to brief: phases 2 and 3

**Give page delivery and removal of look tools one owner.** They share downstream `tools.ts` and Core binding/registry files. The plan's claim that they touch different files does not hold in the current source. Keep batching out of this owner's files, and freeze any new decision metadata before dispatching batching or messages.

**Smallest neutral Core seam:** use the existing `observedStateKeys` projection. `runtime/llm/context-window.ts:43` excludes the declared `pageChannel.member` from `decision-context/current-view.ts`. Stop declaring `pageChannel` and the already-declared `pageView` instead goes through the latter: every request contains its newest whole value under `core.current_view`, and earlier results have immutable references to their own original call. This already supplies one current target view without Core knowing DOM, lists or URLs. Remove the obsolete page-channel machinery and its references as part of the paired change; do not replace it with another Core page parser.

### Current capture and delivery chain (observed)

1. Extension `apps/extension/src/content/actions/capture-snapshot.ts` calls its capture dependency. `content/dom-snapshot.ts:53` walks `rendered-elements.ts`, describes every rendered element, and supplies listed-parent indexes, own text and document-local `nodeToken`. `shared/dom-element.ts` already carries all attributes, current values, links and parent/identity metadata. A new raw-DOM wire payload is not demonstrably required for the lean view; prove a missing field before expanding that contract.
2. `apps/extension/src/background/connection/dom-snapshot.ts` merges frame descriptors and page evidence. Preserve its frame provenance and explicit unanswered-frame evidence.
3. Domain `runtime/llm-evidence/capture.ts:550` issues `web.dom.capture_snapshot`; `sanitize.ts` creates full screened evidence plus private selector, record and identity maps. `tools.ts` applies `stable-handles.ts`, retains target packets and publishes a page. The raw snapshot never belongs in Core or normal logs.
4. `page-view/published-page.ts:35` publishes `pageView: {key, lines}` plus trust, location, failure marks and passive `judgeState`. Existing page tree support reads `element.parent`; replacing the renderer does not require replacing target matching.
5. Core `harness-options/registry.ts` applies `view-channel/binding.ts`; `context-window.ts` currently diverts `pageView` into `view-channel/projection.ts` for per-key diffs, budgets and parts. `decision-context/shown.ts` builds the decision input.
6. `runtime/llm/evidence-progress/decision-dump.ts` already records the exact evidence shown, content-addressed per decision. `loop-configuration.ts` has the domain text-reader seam for step `page.txt`; verify that the new current view reaches that existing sink rather than adding a second capture.

### One owner's allowed paths

| Repository | Owned paths for phases 2+3 |
| --- | --- |
| Downstream | `domain/src/runtime/llm-evidence/page-view/**`, `full-page/**`, `observed-state/**`, `system-instructions/**`, `runtime-contract/runtime.ts`, `tools.ts`, their directly owned tests/barrels. |
| Downstream, if direct evidence requires it | `llm-evidence/{capture.ts,sanitize.ts,stable-handles.ts}`, `plan-resolution/handle-control/**`, `node-run/catalog.ts`, `node-run/catalog` tests; extension `content/{dom-snapshot.ts,rendered-elements.ts,listed-parents.ts,describe-element.ts}`, `shared/{dom-element.ts,protocol.ts}`, `background/connection/dom-snapshot.ts`, and the corresponding tests. Keep wire changes synchronized if any are necessary. |
| Core | `packages/fluxiq/src/runtime/llm/view-channel/**`, `context-window.ts`, `decision-context/{shown.ts,tests/**}`, `harness-options/{binding.ts,registry.ts}` and directly affected tests, `loop-configuration.ts`, `evidence-moves/evidence-that-moves.ts`, affected llm/public barrels. `evidence-loop/answered-request.ts` only for obsolete split-page feedback. |
| Core/downstream follow-through | Existing authored evidence-window/model-input architecture documents, scripted model fixtures and tests that explicitly offer the retired tools. Have the owner search references before deleting an export. |

The owner must not edit batching/schema/provider decision files, data processing, datasets, message presentation or audit-rule infrastructure. The lead owns package versions, shared working docs and integration.

### Freeze these interfaces first

- Keep `publishedWebLlmPage`'s `pageView` as an opaque domain-owned view and `observedStateKeys` as the neutral Core declaration. Core uses only the declaration; it does not inspect line handles or list markers. Bump the downstream published schema if the view's interpretation changes; preserve passive `judgeState` and failure marks.
- The domain retains all capture evidence and full addresses privately. The **model view** omits class/style/tracking/image payloads, empty wrappers and long-address noise. It prints visible text, actionable handles, current values and nesting. List count defaults come from phase 1b. The lead's early measurement reports Eldorado at 29,408 unlimited lean characters, 22,080 with ten list items and 19,417 with five; ten is the tentative default pending coverage review. This worker did not reproduce that measurement.
- Add one downstream-only list-expansion tool, for example `web.show_more`, naming a list handle and its captured view identity. It expands retained data, returns the updated full view plus explicit shown/total counts, and is not a Flow step or new browser observation. It must refuse a stale capture/list rather than silently bind a new list. Use current data first in the domain instruction.
- Keep `stable-handles.ts` and private fingerprints; never renumber a new capture from `t1` or reuse a spent handle. Scope list expansion to project/Flow plus document/frame capture identity. DOM provenance and stale-target checks remain downstream.
- Distinguish **internal runnable** nodes from **model-offered** nodes. `tools.ts:362` uses the snapshot node for `runsNodes.initial`, while `runsNodes.runnable` currently includes it too. Exclude snapshots from model offer **and admission**, while retaining the internal initial/after-action capture and compatibility replay. Merely removing detect/describe from `tools` leaves `core.run_node` as a look escape.
- Remove `web.detect_repeating_structure`, `web.describe_element`, `core.full_page` and model snapshot nodes from catalog/guidance/scripted models. Keep internal capture, identity and recovery mechanisms. List expansion is the explicit latest exception, not a replacement inspect API.

Compatibility: `pageChannel` and `AutomationStudioLlmPageChannel*` are public exports through `runtime/llm/index.ts` and `fluxiq/automation`; removing them is a Core API change, although the active downstream consumer can migrate atomically. The lead should choose a deprecated compatibility shim versus removal before the owner starts. The public gateway need not change for a renderer-only implementation. Persisted Flows keep fingerprints and old snapshot replay; no automatic extraction migration belongs in phase 2.

## Phase 3b: ordered new actions

Observed owners: Core `runtime/llm/evidence-loop/decision.ts` declares exactly one `tool_call`; `evidence-loop-decision.ts:376` builds that schema and contains its strict reader; `provider-task/decision-tools/**` turns decision variants into native provider tools. `evidence-loop.ts:385` has the ordinary `runCall` path, including admission, settlement, record capture, draft steps, repeat state and observer hooks.

**Do not repurpose `core.run_nodes`.** `prior-nodes/**` is an intentional rerun of previously successful calls. Its batch settlement deliberately does not author new Flow steps. New model-authored actions must use ordinary per-action settlement so every successful action becomes its own step.

Recommended stable shape: add a separate decision kind holding an ordered nonempty array of the existing tool-call items; retain the single-call variant for compatibility. Charge/report provider usage once per decision, and record each action/receipt separately with unique call IDs. Keep one native provider call selecting the batch variant; no need to change the transport to parallel `tool_use` blocks.

Owner: Core `llm/{evidence-loop.ts,evidence-loop-decision.ts,decision-reading/**,evidence-loop/decision.ts,provider-task/decision-tools/**,anthropic/decision-check.ts}` and their tests; new focused batch coordinator under llm; shared interface additions only to the frozen binding/loop input owned by the lead. Domain implementation of continuation validation is a separate serial patch under the page owner.

Core needs a domain-neutral continuation receipt, not URL/DOM checks: the downstream host checks the remaining actions against the newest capture's document/scope and referenced targets and returns allowed/refused plus a closed reason. State digest inequality alone cannot be the stop rule because ordinary typing changes state. Every action retains the current permission and lasting-act gates; a permission request, person-needed receipt, failed dispatch or invalid continuation stops the rest. Return executed and skipped actions with reasons, and the last current view. Do not replay earlier successful lasting actions after a partial batch.

Acceptance cases: all execute in order; failure stops later actions; document/scope change stops; referenced element removed stops; benign typing permits a following action; permission request prevents later dispatch; each action drafts once; resumed partial batches never repeat a lasting effect. These are recommendations; continuation validation was not prototyped.

## Phase 4: hierarchy extraction and dataset ownership

Observed chain: extension `content/actions/extract-list.ts` -> `content/extraction/**`; domain `actions/extraction/**` and `output-nodes/extract-list/**` declare request/schema, dispatch and record output; `runtime/llm-evidence/plan-resolution/extraction/**` resolves detected handles/selectors; `node-run/run.ts` and `read-result.ts` currently send the read payload whole to the model. Core `framework/automation-service/service/answer-first/result-feed/**`, engine record capture and persistence own rows.

Freeze a downstream subtree type first, for example `{tag, attributes, text, children}` with explicit element/text ordering, frame/shadow semantics and the existing sensitivity exclusions. Do not pretend current aggregate text descriptors preserve mixed text-node order or untouched class attributes: `describe-element.ts` can normalize state-bearing classes. An extraction that promises the full hierarchy needs a direct content-side subtree walk, independent from the lean renderer. Its container handle resolves through the same private fingerprint seam for replay.

Return a dataset receipt with dataset/read/source identity, raw row count, explicit samples and exceptions to the model. Store every raw row privately in Core. `node-run/read-result.ts` currently returns everything, so replacing only the action would still send the dataset through the model. Keep raw and shown results separate explicitly; do not pass raw hierarchy keys into the existing model-evidence denied-key scanner.

Suggested split after contracts freeze: downstream extraction owner owns new focused content subtree extraction, domain action/output definitions and parameter resolution; Core dataset owner owns neutral raw JSON storage/schema and result-feed receipt handling. Both touch their own contracts. Keep `tools.ts`, catalog registration and shared action/protocol barrels serial through the lead/page owner.

Compatibility needs an explicit branch: keep old `web.dom.extract_list` executable for saved Flows but stop offering it for new authoring, or mark saved Flows for rebuild with a clear reason. New `extract(element)` has no detected `fields` or `itemSelector`; fabricating these to satisfy old schemas recreates the old system. Paging remains separate actions; a container identity should still support domain-produced opaque list/source identity and read location for dataset provenance.

## Phase 5: pure data graph

Confirmed reuse: Core `engine/automation/graph-run.ts` is the executable graph engine; the framework executor's `graph-run.ts` is a thin compatibility wrapper. `components/automation/record-process.ts` re-exports generic condition/number/date/dedupe/sort operations from `@fluxiq/contracts/records`. Existing result-processing declarations flow from `runtime/llm/node-tools/result/**` through draft processing into `framework/automation-service/service/answer-first/result-processing/**` and `result-feed/**`.

A separate Core owner can add pure data node definitions/implementations in the owning components layer and a data-graph document/compiler, then integrate after raw dataset and graph contracts freeze. The graph execution options must deny action dispatch/client access and reject any non-pure node at validation, including through called subflows. It is insufficient to rely on model guidance to keep those nodes out. Expression execution must use a selected safe expression grammar/interpreter, never JS `eval`/`Function`. No existing ready-to-use data graph or safe expression library was established by this inspection.

The model editor/run tools, Flow document persistence, draft result-processing migration, answer-first stage and judge evidence are one serial integration unit after the new graph API exists. Pure node tests can proceed independently. Preserve raw rows and processing lineage; graph dry runs operate on stored datasets without recapture. Existing declaration semantics must translate into equivalent node chains or get a rebuild marker, never silently disappear.

## Phase 6: model messages

The central seam already exists: `llm/provider-task/output-schema.ts` requires `summary` for decision, diagnosis, judge and repair output shapes; `provider-task/decision-tools/**` puts that field first in native decision tool inputs. `runtime/automation-activity/observer.ts` already reads per-decision reasons through `decision-reason.ts` and renders them alongside canned texts.

Give one Core message owner `provider-task/{output-schema.ts,system-prompt.ts,decision-tools/**}`, `harness/{structured-response.ts,output-validation.ts}` and response readers, `automation-activity/**`, `activity/text/**`, `ui/activity-status/**`, plus shared `ui-components/src/chat/stream/**` only if rendering precedence needs changing. This overlaps batching's native-schema helpers: run it after the batching schema freeze, or make the central wrapper patch first and assign those files to one owner.

Recommendation: introduce canonical `say` centrally and accept old `summary` through an explicit input compatibility reader, or explicitly redefine the existing summary as the human message if the lead changes the plan. Do not add an independent `say` to every browser action input. Validate/screen it at one output boundary, normalize em dashes there, and prefer it in chat while keeping deterministic no-model statuses. Keep judge verdict fields before free text so a cut-off reply does not lose the verdict, and never turn a future-tense model message into proof that an act ran. Measure output-token change in a provider-free recorded-response comparison first.

## Audit guards and moves

- **Independent now:** one guard owner can implement Core `scripts/structure-audit/rules/**`, config and ratcheted baseline changes, then update the downstream mirror. `web-text`, address-parsing and fixture guards do not need page serialization or model calls. Include ui-components strings, not its legitimate DOM rendering identifiers. Phase 6's em-dash check should be coordinated through this owner to avoid script/config collisions.
- **Do in phase 2, not a separate rename:** B1 page-channel/diffs/budget/parts and B2 split-page feedback. `core.current_view` is already neutral. Its historical immutable-reference behavior is useful and should survive.
- **Fold into phases 3/4:** browser extraction guidance in C16/C17, closed extraction-list assumptions and affected read-account text. Preserve the generic Flow grammar and let downstream bind web examples through existing `flowScriptExamples`, `flowScriptGuidance` and `systemInstructions` ports.
- **Remain useful and independent of the view:** C1/C2 opaque read `viewKey/place/location`, C5/C6 opaque target scope, C7 client target labels, C8 declared arrival parameter roles, C14 domain failure reason, C23 declared parameter roles. These can move independently by disjoint files after each contract is frozen. C3/C4 paging vocabulary ports remain needed but should share phase 4's new read receipt rather than encode the retiring extraction shape twice.
- **Phase 6 does not erase them all:** C12/C13 activity vocabulary, B15 and B27 still need domain words for no-model replay, loading, failures and pauses, even if model messages replace the exploration narration.
- **Do not silently broaden:** C9/C10/C20 public FluxNode/task-result/gateway changes need a compatibility unit of their own. C21 fingerprint scoring and B20 selector-kind changes revisit existing decisions; they are not prerequisites for the lean view and must not be smuggled into its implementation. C24 recorded Core fixtures can move independently of production changes once equivalent neutral coverage is in place.

## Focused checks to brief

These commands were read from package scripts; none was run in this read-only task.

- Downstream type checks: `pnpm --filter @fluxiq-web-extension/domain check`; `pnpm --filter @fluxiq-web-extension/extension check` if extension/protocol changed; `pnpm structure:check`.
- Domain narrow tests: `pnpm --filter @fluxiq-web-extension/domain test runtime/llm-evidence/page-view runtime/llm-evidence/tests/tools runtime/llm-evidence/tests/capture-after-action runtime/llm-evidence/plan-resolution/handle-control`; adjust only for newly owned test paths. `test-domain.mjs` accepts matching path fragments and refuses unmatched fragments.
- Extension pure merge tests: from `apps/extension`, `node scripts/test-extension.mjs background/connection/tests/dom-snapshot`; content browser proof uses `pnpm --filter @fluxiq-web-extension/extension test:content` with focused eligible scenario specs. Browser tests must use the current scenario/real-site policy and run watcher; a one-off renderer measurement is not 4-attempt Flow acceptance.
- Core narrow tests: from `packages/fluxiq`, `pnpm exec vitest run src/runtime/llm/view-channel/tests src/runtime/llm/decision-context/tests src/runtime/llm/harness-options/tests/registry.test.ts src/runtime/llm/evidence-loop/tests/split-page.test.ts`; include changed context-window and cache-movement tests. For batching, add its new tests plus `prior-nodes` regression tests and provider decision-tool tests. For messages, schema/native-tool, observer and shared-chat precedence tests.
- Core guards: `pnpm structure:check`; focused Node tests beside new audit rules; downstream `pnpm check:mirror` and `pnpm check:model-text`. Use touched-package type checks, not an extra full `pnpm check` sweep. Phase 2's earlier validation sentence saying Core full check every phase is superseded by the repository's twice-daily full-suite rule.
- Real browser acceptance remains required after implementation: exact current view, retained out-of-list controls, count/expand behavior, stale list/handle refusal, multi-frame provenance, permission stop, dataset preservation and three saved-Flow continuation replays. No claim about those behaviors is made here.

## Remaining evidence gaps

No live behavior was tested. Phase 1b must establish the list detector/count and format; the current descriptors should be checked against its real pages before declaring them sufficient. Core `contracts/src/record-sets/output.ts` currently bounds JSON cells to depth 32 and rows to 64 KiB, and `validate-records.ts` refuses values beyond those limits: phase 4 must resolve that mismatch before promising arbitrary untouched hierarchies. Exact graph persistence shape, safe expression engine, batch continuation port and old exported page-channel compatibility policy remain implementation decisions. Source line references can move when t1099/t1101 land.
