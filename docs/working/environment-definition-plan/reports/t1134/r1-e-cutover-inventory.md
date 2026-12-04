# r1-e: inventory for the web cutover onto environment nodes (read-only)

Paths: `D/` = `fxwork/t1134/!FluxIQWebExtension/`, `LE/` = `D/domain/src/runtime/llm-evidence/`,
`C/` = `fxwork/t1134/!FluxIQ/packages/fluxiq/src/`, `K/` = `fxwork/t1134/!FluxIQ/packages/contracts/src/`.
Line counts are source lines without tests (`wc -l`). I edited nothing except this report.

## Outcome

Done (read-only). Every module of `LE/` (382 source files plus barrels), `D/domain/src/runtime/target-reacquire/`
and `D/apps/extension/src/content/identity/` has a row below. Four findings change the plan:

1. **Core's environment path has no retries, no stale re-find and no state routing.** `runEnvironmentLiveCall`
   sends the command once (`C/framework/environments/evidence/run-node/live-call.ts:89`, one `port.execute`).
   `automationStudioDispatchWithNodeRetries` has no Core caller outside `engine/automation`; only the web domain
   uses it (`LE/node-run/retries/dispatch.ts:128`, `look.ts:28`). Nothing under `C/framework/environments/`
   registers a host runtime, so `reacquireTarget`, `returnToSourcePlace`, `observeRouteState`,
   `signRouteEffect` and `routeEffectHolds` (`C/runtime/automation-host/boundary.ts:116-157,242`) are all
   missing. For every environment playback step, `reacquire-from-source.ts:30` answers `unavailable / no_matcher`.
   So G16 is confirmed as a gap, and the 2026-10-07 retry rule and the 2026-10-28 re-find rule do not hold for
   environments today (new G19, G29).
2. **"No effect" cannot be judged on an environment.** Core's repeat guard compares the before and after
   digests (`C/runtime/llm/repeat-guard/outcomes.ts`). The environment digest covers the whole view, so one
   self-changing node (a timer or a carousel) makes every press look effective. There is also no settle re-look
   before a press is reported as having no effect (new G21).
3. **Draft statements on environments carry no `changed`, `toggle`, standing choices, acted-on item or saved
   effect** (`run-node/statement.ts`). The framework draft (2026-11-25) and reset judged from the before-state
   (2026-10-27) both read these facts (new G23).
4. **The Core gap list grows from G1-G18 to G1-G30.** The new gaps are listed below. Most of `node-run/` is
   web logic for which a neutral form must exist in Core before anything is deleted.

## Classes

The brief's classes are **S** superseded, **X** moves to the client's action code, **N** needs Core,
**G** guidance, **K** keep behind a definition hook, and **D** dead. I added one class:

- **B builder**: the logic becomes part of how the client builds `EnvironmentNode` attributes or `view.context`
  (`D/apps/extension/src/content/environment-view/**`, which is the map's W4). It is not action code, and it is
  not dead. Without this class, capture and view logic would be forced into a wrong class.

A row that mixes classes lists them in order of weight.

## Core gaps (G1-G18 are in `map-pipeline.md` section 5; these are new)

| Gap | What Core's environment path lacks | Evidence | User rule it serves |
|---|---|---|---|
| G19 | Live calls and draft-test replay calls send once. They do not run under `automationStudioDispatchWithNodeRetries`, have no wait for the target or for a settled view, and do not retry a transient failure. Saved-Flow playback does retry through the graph engine, and the dispatcher refuses an unsettled view as retryable. | `live-call.ts:89`; `replay-call.ts`; `dispatcher.ts:71` | Every node retries on every path (2026-10-07) |
| G20 | A lasting act whose acknowledgement was lost becomes `unknown`, not retryable, with no effect check. The web reads the page to settle it (`effect-check.ts`, `page-effect.ts`, `page-move.ts`). | `dispatcher.ts:95`; `live-call.ts:90` | Never repeat a lasting act that may have landed, while still reaching the result (2026-11-03) |
| G21 | There is no neutral "changed nothing" judgement: no self-change mask (nodes seen changing with nothing done) and no single settle re-look before reporting no effect. | `repeat-guard/outcomes.ts`; `views/view-digest.ts` | No-effect presses count as failures; repeat detection (2026-10-01, 2026-11-03) |
| G22 | The prior-node rerun (`runtime/llm/prior-nodes/*` over `rerun-provenance/`) has no environment producer. The web's producer is `node-run/frozen-execution/`. Environment reruns may therefore read as `unproven`, which means paid decisions are repeated. **Not verified.** | grep: `framework/environments` never references rerun provenance | No waste |
| G23 | The draft statement has no view-diff facts: `changed` and `rose` lines, `toggle`, standing choices, the acted-on item, and the saved step effect (`routeSignatures.effect`). This needs the definition to name which shown attributes are state flags. | `run-node/statement.ts` | Framework drafts the Flow from what landed (2026-11-25); judge the change (2026-10-27) |
| G24 | Layers: there is no neutral notion of a covering layer, its way out versus its offer, layers the run's own act opened, or `clearedControlHandles`. | `evidence-runtime.ts:45-75` (the hook is not set) | Interruptions become branches (memory rule); only the way out answers an interruption (t1114 B3) |
| G25 | Start arrival: a build told its start must refuse acts until a move reaches it. Core checks only `scope.start` at FluxNode start. | `arrival.ts`, `start-location.ts` | A Flow must reach its own start (`bootstrap.cannot_reach_start_location`) |
| G26 | There is no per-call precheck hook. Environment-specific refusals before the send (navigate only to a shown address, a select with no option) have nowhere to go. Core offers only zod and per-node actions. | `contracts/.../definition/action/*` | Navigation limited to shown addresses (live run 28) |
| G27 | Person-needed: the client gateway status union has no person-needed value, so a robot check cannot reach Core as `personNeeded`. | `K/client-gateway/action/result-status.ts:6` | A robot check is the person's, never the model's |
| G28 | A read target must not be matched by the words it reads (t743 D2b), and a control whose words carry state (a cart count, t1071) must be matched by its stable part. Core weights are fixed per attribute. | `content/identity/read-words.ts`, `stable-name.ts` | Identity by full fingerprint (2026-10-10); stale re-find by identity (2026-10-28) |
| G29 | No environment host runtime: no route state, effect signature, `effect_holds`, `reacquireTarget`, `returnToSourcePlace` or reset. This is the root of G9 and G16. | grep: no `hostRuntime` in `C/framework/environments/` | Runtime routes by state (memory rule); re-find (2026-10-28); reset rarely (2026-10-27) |
| G30 | Read evidence for data actions: the condition account (`leftOutOnlyByThis`), the `reads` code, the record schema and the near-match column assumption. Answer First's result feed consumes them (`answer-first/result-feed/read-evidence.ts`). This extends G6. | `C/framework/automation-service/service/answer-first/rows/read-evidence.ts` | Extraction keeps every column; data layer dedupes and cleans (2026-11-20) |

## Inventory

### `LE/` top-level files

| Path | Lines | What it does | Class | Destination, gap, rule |
|---|---|---|---|---|
| `attributes.ts` | 57 | Element attributes as `[name,value]` pairs in page order | B | Node attribute `attributes` (weight 6, `pairs`) |
| `capture.ts` | 793 | One sanitized look, a capture after an action, robot-check and unreadable refusals, `personNeeded`, tool-result helpers | B, N, S | Capture moves to the client `capture`; robot check needs G27; result helpers are superseded by `live-call.ts` |
| `denied-keys.ts` | 67 | Keys the domain never lets out | S | Core denies `ref` and drops secrets (`evidence-runtime.ts`) |
| `elements.ts` | 626 | The element as shown; drops sensitive controls | B | Node builder attributes plus `secret`; the client keeps the sensitive-drop rule |
| `enter-field.ts` | 42 | Infers type or select from the control | S, X | Per-node actions `type` and `select`; the client performs them |
| `front-layer.ts` | 68 | Which dialog an element sits in, by geometry | B | `dialogName` attribute and nesting |
| `index.ts` | 148 | Barrel | D | Deleted with the cutover (about 40 outside importers; see E-d) |
| `layer-marks.ts`, `layers.ts` | 42 + 190 | Marks each element with what stands in front of the page | B | `layer`, `covered` and `covers` attributes (map Q3); G24 |
| `location.ts` | 133 | Page address and links, screened | B | `view.context.url` (G3) and the `link` attribute (G4) |
| `look-alikes.ts` | 225 | Cues that tell same-looking elements apart | S | Identity engine: `recordKey` and `dialogName` weighted exact (map Q3) |
| `name-assumption.ts` | 151 | Records near-match column and node names as assumptions | K | `read_list` result in the domain (E-e); G30 |
| `page-evidence.ts` | 325 | Frames, settling, dialogs and covers at page level | B, S | `view.context` (G3); `settled` is superseded by `view.settled` |
| `permission.ts` | 158 | Puts model-declared consequences to Core's gate; never gates a read | S | `framework/environments/permission/*` (live-call merges model-declared consequences) |
| `present.ts`, `untrusted-json.ts` | 119 + 47 | Typed writers and readers for the packet | D | Go with the packet. The client builder needs its own readers (`untrusted-json` is also used by `target-reacquire/identity/*`, which goes too) |
| `press.ts` | 198 | Binds a handle to a live element and presses it | S, X | Ids (Core); the press runs in the client `action-runtime` |
| `repairable-parameters.ts` | 218 | Which parameters a repair may re-point | S | Core knows node parameters from `environmentNodeId()` |
| `repeated-refusal.ts` | 179 | Marks an answer identical to the last one | S | Core repeat guard |
| `sanitize.ts` | 411 | Snapshot to packet: screening, origin check, `tN` minting, parents | S, B | Ids and view (Core); the secret screen needs G4; parents become tree nesting (W4) |
| `stable-handles.ts` | 737 | Flow-wide `tN` numbering in five tiers | S | Core id continuity; G17 accepted; G18 for restarts |
| `tool-rejection.ts` | 799 | Refusal results carrying the page | S | `environmentRefusal` plus the view; refusal wording moves to G rows |
| `tools.ts` | 560 | The web binding: 20 hooks, `web.show_more`, session choice | S, N | `registerEnvironment`; hooks need G2; sessions need G8 |
| `vocabulary.ts` | 101 | Closed tool ids and result codes | D | Nothing outside `LE` imports it |
| `withheld.ts` | 52 | Per-string secret screen of the packet | S | Needs G4 (per-value render screen); `target-reacquire` also imports it and goes too |

### `LE/` small directories

| Path | Lines | What it does | Class | Destination, gap, rule |
|---|---|---|---|---|
| `action-failure/` | 580 | Closed refusal codes read off a failed page action (read shortfall, list not on page) | X, K | The client answers its own code and message (screened by Core); `list_not_on_page` stays with `read_list` (E-e) |
| `control-intent/` | 126 | Classifies controls as accepting or declining (way out versus offer) | N | G24 (used by `took-offer`, `target-packets`) |
| `control-spot/` | 589 | Stateful-control places and states, the value witness, item and dialog tokens for permission | N | G9, G29 (Core reset settlement) and the permission target tokens |
| `dataset-capture/` | 5 | Trusted reader port for complete records | N | G6, G30 |
| `definition-capability/` | 0 (1 test) | Binding test only | D | Port its assertion to the environment binding test |
| `evidence-summary/` | 38 | Page text for the step log `page.txt` | S | Core logs the rendered view |
| `full-page/` | 67 | `core.full_page` with hidden elements | N | G10 (decision pending) |
| `gateway/` | 15 | Host gateway port | S | `framework/environments/client/port.ts` |
| `handle-spelling/` | 31 | `target.N` read as `tN` | D | No backward compatibility (2026-12-02) |
| `judge-evidence/` | 356 | Semantic state and read facts for the judge | N, K | G2 `projectJudgeEvidence`; K behind a definition `judge` hook if kept |
| `observed-state/` | 59 | View and read-row keys declared to Core | S, N | `observedStateKeys:["view"]`; read rows need G2 `readRowsKey` and G6 |
| `packet-fingerprint/` | 120 | Packet element to saved identity | S | `environmentNodeIdentityRecord` |
| `page-groups/` | 109 | Option groups and result count as data (`host-runtime.ts`) | B | `group` attribute; result count in `view.context` |
| `refusal-diagnostic/` | 107 | Pre-call structural account on refusals | S | Core failure record |
| `rejection-next/` | 458 | Fixed "what to do now" sentences per refusal | G, X | `wait-words` comes from the client rate-limit notice (X); the rest becomes web `guidance` or client messages |
| `result-observation/` | 42 | Passive page for a result check, hidden state included | N | G2 `observeResult` (default: newest view) plus G10 |
| `runtime-contract/` | 192 | Binding types and the deprecated capture hook | S, D | Superseded by environment binding types |
| `shown-page/` | 26 | Page text read back from `pageView` | S | Core rendering text |
| `start-state/` | 274 | `startState`: the page at build start; differences in view words | N | G2 `startState` (default: view-digest diff). Rule: judge the change from the before-state (2026-10-27) |
| `target/` | 96 | Repair candidates for a failed parameter; handle stability | S | Per-node actions plus id continuity and `readsDifferently` |
| `tool-rejection/` | 33 | Refusal carrier (page, `personNeeded`) | S, N | `environmentRefusal`; `personNeeded` needs G27 |
| `way-out-handles/` | 62 | Handle of a trial's pressed way out | N | G2 `clearedControlHandles`, G24 |

### `LE/node-run/` (10,922 lines)

| Path | Lines | What it does | Class | Destination, gap, rule |
|---|---|---|---|---|
| `run.ts` | 773 | Runs one library node live: resolve, gate, dispatch, outcome, draft | S, N | `live-call.ts`, missing G19-G21, G23, G25, G26 |
| `replay.ts`, `replay-answer.ts` | 628 + 486 | Runs a draft step again with no model; closed replay codes | S, N | `replay-call.ts`; missing G19, G16 and reset (G9) |
| `verify.ts` | 255 | Checks a lasting step without taking it | S | `replay-call.ts` `verify` |
| `hidden-target.ts` | 40 | What hid a step's target in a dry run | D | Core verify gives the reason; the extra detail goes |
| `missing-target.ts` | 125 | Replay answer when the target is not on the page | S | `resolve-saved.ts` codes |
| `named-control-shown.ts` | 62 | A `not_found` that the page still showed by name | S | Identity resolution in the view; the client never searches |
| `written-step.ts` | 156 | `write: true` step | S | `run-node/written-step.ts` |
| `node-call.ts`, `outcome.ts`, `call-record/` | 106 + 176 + 64 | Draft `ranWith` and `input`; outcome; per-call record | S, N | `run-node/statement.ts`; the outcome's change facts need G23 |
| `catalog.ts`, `context.ts` | 143 + 60 | Which nodes are the domain's; per-call context | S | `nodes/definition.ts`, `call-context.ts` |
| `call-words.ts` | 199 | Chat words for a call | N | G2 `describeCall` (default: the node's shown attributes) |
| `observed-control.ts`, `control-words/`, `act-verb/` | 96 + 13 + 24 | The control named for the person; the act verb for permission and the reset ledger | S, N | The permission declaration's target words; the act verb needs G9 |
| `nested-consequences.ts` | 30 | Reads consequences written one level in | D | Environment calls take declared consequences in one place; a malformed one is refused |
| `handle-shape/` | 60 | A bare `selector: t3` becomes `{handle}` | D | Node parameters take ids only |
| `held-literals/` | 186 | Which parameters the model wrote when a round continues a Flow | S | Node parameters take ids only (live-call refuses a non-id) |
| `refusal-detail/` | 48 | Refusal for a node the domain cannot run or a malformed handle | S | `environment.invalid_params` and unknown action |
| `page-record.ts` | 96 | Keeps the page's record out of the node's answer | S | `environment.result` and the screen |
| `cleared-wait.ts` | 27 | A robot check that cleared itself (`checkWait`) | X | The client reports it in its result message |
| `timing/` | 119 | Time spans of a step (`adapter.ts`, `host-runtime.ts`) | K | Keep in the domain host (outside `LE`) or port to Core timing. Not a rule; speed work S0 |
| `arrival.ts`, `start-location.ts` | 215 + 95 | A build told its start refuses acts until it has arrived | N | G25 |
| `location/` | 15 | Where a step found the page | N | G29 place (`returnToSourcePlace`), G7 |
| `reach-page/` | 48 | A forward run first reaches the step's page | N | G7, G29 |
| `shown-addresses.ts` | 300 | Navigation goes only to shown addresses, same origin | K | Web definition `check` hook (G26); the origin part is superseded by `scope.allows` |
| `covered-target.ts` | 151 | A press on a covered control is refused, naming the cover's own controls | X | `content/action-runtime/interference/press-guard` answers `target_covered`, and the cover's controls are child nodes |
| `layer/` (element, member, own-controls, runtime-clears) | 265 | What is a layer, membership, the cover's own controls, whether the popup defence clears it | X, N | The client interference code acts on and clears layers (X); the "runtime clears" decision needs G24 |
| `own-layers/` | 349 | Layers the build opened by its own act; persisted (t193, t869) | X, N | The client must not clear a layer the run's last act opened (X). Persistence across restart needs G18 and G24 |
| `press-effect/no-effect.ts`, `settled.ts`, `repeat-press.ts`, `uncertain.ts`, `unchanged-page.ts` | 90 + 92 + 51 + 23 + 65 | A press that changed nothing gets one settle retry; uncertain versus no effect | N, X | G21 (Core judgement); the client's `ignored-press/press-again` already re-presses. Rule 2026-10-07 |
| `press-effect/self-change/` | 246 | Lines that change by themselves are never credited to a press | N | G21 (per-run self-change mask by id) |
| `press-effect/page-changes.ts`, `change/`, `text-line.ts`, `press-words.ts` | 114 + 211 + 13 + 14 | What a call changed, in view-line terms, for the model and the draft `changed` | N | G23 (a node diff by id is neutral) |
| `press-effect/acted-on.ts`, `acted-on-card.ts`, `keyed-item.ts` | 66 + 63 + 54 | Which list item an act was on, in its own words | N | G23 (the item from the view's ancestor runs); the chat item names come from Core `act-record/item-names.ts` |
| `press-effect/choice.ts`, `chosen-state.ts`, `toggle.ts`, `toggle-signature.ts` | 38 + 47 + 34 + 44 | The pressed control's chosen state before and after; the toggle signature for idempotent steps | N | G23 plus G9 (reset pairs presses by toggle). Rule 2026-10-27 |
| `press-effect/answered-layer.ts`, `cleared-layer.ts`, `took-offer.ts` | 65 + 92 + 47 | The press answered or cleared a layer; offer versus way out | N | G24 |
| `press-effect/notice.ts` | 67 | Quotes the page's refusal notice | X | The client message (screened) |
| `standing-choices/` | 274 | Options standing chosen per page, stated on drafts (t1023) | N | G23 (chosen flags by id) plus G18 for persistence |
| `retries/dispatch.ts`, `look.ts`, `wait.ts`, `answer.ts` | 212 + 43 + 22 + 65 | Explore and test calls under Core's default retries; which attempt answers | N | G19. Rule 2026-10-07 |
| `retries/effect-check.ts`, `page-effect.ts`, `page-move.ts`, `uncertain-outcome.ts` | 97 + 82 + 64 + 30 | Lost-acknowledgement lasting act: checked on the page; uncertain told as uncertain | N | G20 (the uncertain part exists in Core: `lastingAct:"uncertain"`) |
| `retries/reacquire.ts`, `looked-up-reacquire.ts`, `replay-row-reacquire.ts`, `replayed-reads.ts`, `scoped-look.ts` | 81 + 82 + 47 + 66 + 54 | Stale target found again from its source step, during exploration and the build's test | N | G16, G19, G29. Rule 2026-10-28 |
| `frozen-execution/` | 671 | The web producer for Core's rerun provenance (prior-node reruns) | N, D | G22. If Core gives environments a producer this is superseded; otherwise it is required. **Not verified** |
| `printed-handles/` | 128 | Shown handles kept across a host restart (t1122) | S | G18 (Core persists run views and the id key) |
| `build-state/` | 364 | Build memories written through to Core's domain build state | K | Stays only while the domain keeps memories (own-layers, standing choices); Core's own memories replace it under G18 and G23 |
| `list-pages/` | 236 | A read's list must stand on the page it read; lists a Next page moved (t1022) | K, N | `read_list` in the domain (E-e) plus G7 place |
| `list-read/` (answer-keys, code, condition-account, flow-refused, own-detection, record-schema) | 344 | Draft `reads` code, condition account, record schema; a read detects its own list | N, X | G30 (Core read evidence); own-detection moves to the client builder offering `read_list` on detected lists (X/B) |
| `read/` (row-preview, private-rows, projection, result, screened, capture-data, metadata, selection-data) | 212 | Rows shown while they fit the token allowance; screened; complete rows kept private | N | G6 (Core preview and `core.show_more` over rows). Rule: preview limits never limit captured data (2026-11-28) |
| `read-result.ts` | 2 | Re-export seam | D | |
| `shown-rows/` | 210 | A read's account: list page, link origin, first kept rows | N | G6, G30 |
| `rejected-rows.ts`, `left-out-together/`, `numeric-text-filter.ts` | 318 + 89 + 100 | Rows the `where` conditions turned down; grouped exclusions; numeric-text notice | N | G30 (or Core data-processing nodes, separate from actions: 2026-11-28) |

### `LE/plan-resolution/` (6,441 lines)

| Path | Lines | What it does | Class | Destination, gap, rule |
|---|---|---|---|---|
| `resolve-plan-node.ts` | 800 | Opaque handles in a plan node become run parameters | S, N | `evidence/plan-parameters.ts`; nested ids and `$row` need G5 |
| `target-packets.ts` | 799 | Handles shown per page, used to resolve to a selector | S | Core run views (`run-views.ts`), G18 |
| `handle-tokens.ts`, `first-target-handle.ts`, `issue-position.ts`, `dotted-keys.ts` | 47 + 30 + 77 + 73 | Finds handles in plan values; refusal positions; dotted keys | S, D | Node-id params are zod-typed |
| `element-identity.ts`, `identity-guard.ts`, `same-target-identity.ts`, `read-identity.ts` | 356 + 25 + 19 + 65 | Saved identity of a handle's element; the one-attribute guard; a read keeps its words as its value | S, N | `environmentNodeIdentityRecord` plus `sameNodeAt`; read-identity needs G28 |
| `written-literals.ts` | 123 | Refuses selectors and elements written by the model (2026-10-10) | S | Node params accept only shown ids |
| `control-fit.ts`, `pressable-targets.ts`, `typing-targets.ts` | 156 + 39 + 62 | Wrong node for a control; nothing to press or type into | S | Per-node `actions` plus `action_not_offered` refusal |
| `step-permission.ts` | 185 | Puts a Flow step to Core's permission gate | S | `permission/call-consequences.ts` |
| `act-effect.ts` | 42 | Saves the act's effect (route signature) for `effect_holds` | N | G23, G29 |
| `self-changing/` (names, page-raised, state-words) | 421 | Self-changing names and page-raised layers left out of effects; state words (t1071) | N | G21, G23; state words need G28 (or a B stable-name attribute) |
| `control-intents/` | 202 | Host-absolute targets and their source witnesses (t1071 F3) | S, N | Identity records plus G24 |
| `handle-control/` | 39 | Learned toggle signatures per Flow | N | G23, G9 |
| `step-views/`, `view-history.ts`, `view-merge/` | 261 + 75 + 145 | Where a candidate's step stands (dialogs); handles kept after the page moved; merge and renumbering | S | Core id continuity and retired ids; the dialog-place tie needs G24 |
| `printed/` | 79 | Which handles a result printed | S | `views/session.ts` (only shown ids resolve) |
| `frame-url-path.ts` | 30 | A child frame's document path beside a handle | B | The `frame` attribute plus the ref (`frameId:nodeToken`) |
| `row-context-keys.ts`, `state-binding.ts` | 15 + 28 | Row-context key; `$row` and `$input` bound values | N | G2 `rowContextKeys`, G5 `$row` |
| `next-page-slot.ts`, `own-extraction-list.ts` | 199 + 70 | The Next page node's list; a literal `extractList` that is the Flow's own list | K, N | `next_page` with nested ids (G5) in the web definition |
| `extraction/columns.ts`, `conditions.ts`, `slot.ts`, `element-record.ts`, `column-reading.ts` | 487 + 311 + 305 + 110 + 9 | Columns, `where` conditions and slot of a read written against a detected list | K, N | The `read_list` action params in the web definition (G5); conditions go to Core data processing or G30 |
| `extraction/stored-columns.ts`, `retained-*.ts`, `run-record-output.ts`, `site-names.ts`, `saved-list.ts` | 150 + 121 + 55 + 19 + 140 | Record output and labels read at submit as dispatch reads them; a saved read needs no memory | K | The domain's `read_list` mapping (E-e) |
| `extraction/list-family.ts`, `list-stands.ts` | 24 + 58 | Whether a saved read's list stands on the page read (t1022) | K, N | G7 place plus a domain check |
| `extraction/*-issues.ts`, `slot-refusal.ts`, `refusal-issues.ts` | 110 | Refusal issues held to Core bounds | S, K | zod issues plus the client `read_list` errors |

### `LE/harness-options/` (646 lines)

| Path | Lines | What it does | Class | Destination, gap, rule |
|---|---|---|---|---|
| `options.ts`, `vocabulary.ts` | 133 + 25 | Web recovery options (wait, press, navigate, field entry) pinned to gather and iterate | N | G2 `harnessOptions`. **Not verified** whether failure exploration offers environment `core.run_node` |
| `execute.ts` | 380 | What each option does; binds handles through packets | S, X | Ids plus the client act |
| `exploration-terms.ts` | 108 | How a refusal reads and where the exploration is | N | G2 `classifyRefusal`, G7 |

### `LE/page-view/` (2,502 lines)

| Path | Lines | What it does | Class | Destination, gap, rule |
|---|---|---|---|---|
| `element/kind.ts`, `line/kind.ts` | 98 + 17 | The kind word | B | `kind` attribute, shown as a value |
| `element/words.ts`, `readable-words.ts`, `authored-name.ts`, `icon-hints.ts`, `doubling.ts`, `meaningful.ts`, `normalised.ts`, `quoted.ts` | 216 | Words per element (W1 doubling, authored name, icon hints) | B, S | The `text` attribute computed by the builder; quoting is superseded by `modelFormat:"quoted"`. `readable-words` is also used by `route-state/project.ts` (outside) |
| `element/state-tokens.ts` | 94 | State after the words, in order | B, N | Attributes; booleans need `modelFormat:"flag"` (W1) |
| `element/group-token.ts`, `group-names.ts` | 15 + 128 | `group="…"` from a legend or ARIA group | B | `group` attribute |
| `element/traits.ts`, `where.ts`, `line/choice.ts`, `line/control-holders.ts` | 108 + 37 + 187 + 40 | Which elements get a line; screen position | B | The builder decides nodes and shown attributes; `where` (below the fold) becomes a shown attribute |
| `element/repeat-fold.ts`, `fragment-merge.ts` | 22 + 135 | F3 repeat fold and F4 letterless fragments | B | Builder text merge |
| `element/attribute-value.ts` | 11 | Reads one attribute | D | |
| `line/render.ts`, `line/facts.ts`, `view-line.ts`, `written-lines.ts`, `page-text.ts`, `joined-text.ts`, `keyed-line.ts`, `keyed-view.ts`, `evidence-view.ts`, `page-tree.ts` | 52 + 38 + 22 + 42 + 13 + 11 + 17 + 22 + 11 + 38 | Writes lines and keyed views; line facts for diffs | S | `view/render.ts`, `line-text.ts`, `build-entries.ts`; line facts become node attributes by id |
| `header.ts` | 201 | PAGE, URL, VIEW, COVERING, DIALOG, LOADING, FRAMES, SELECTED | B, N | `view.context` plus G3 (Core renders context) |
| `structure-markers.ts` | 67 | `--- below the fold ---` and item markers `- 1/8` | B, S | Position attribute; item counts come from Core run collapse (some loss, R6) |
| `link-writer.ts`, `lean/short-address.ts`, `link-repeats.ts` | 52 + 12 + 36 | Short `~/x` links; repeats | B, D | The client writes `link` relative to the page; `link-repeats` is dropped (map Q3) |
| `location-key.ts`, `published-page.ts`, `schema-version.ts` | 32 + 48 + 11 | Page key without query; `web-llm-page.v5` | S, D | Core view channel |
| `handle-free-lines.ts` | 47 | Lines without handles for comparing captures | S | `view-digest.ts` |
| `full-view.ts` | 95 | Hidden elements as `extra` lines | N | G10 |
| `lean/view.ts`, `lean/lists.ts`, `lean/token-projection.ts`, `lean/allowance.ts` | 92 + 43 + 69 + 21 | Lean view; semantic list shortening past the token allowance | S | `render.ts` collapse plus `core.show_more`; the allowance for rows needs G6. Rule 2026-11-28 (cap by tokens) |
| `retained/` | 191 | Retained lists and `web.show_more` ranges | S | `show-more/*`, `views/session.ts` |

### `LE/structure/` (3,390 lines) and other in-depth modules

| Path | Lines | What it does | Class | Destination, gap, rule |
|---|---|---|---|---|
| `structure/detect.ts`, `first-item/*`, `target-around.ts`, `refusal.ts` | 406 + 698 + 44 + 199 | Detects a repeating list over a capture tree; walks selectors | X, B | Client list detection (`content/action-runtime/extract.ts` plus the builder offers `read_list`) |
| `structure/packet.ts`, `handles.ts`, `held-now.ts` | 625 + 342 + 28 | The detection as shown (`extraction.N`, columns); handle binding | S, D | Core ids on the list node; `extraction.N` goes |
| `structure/column-*.ts`, `field-sample.ts`, `container-words.ts`, `generated-label.ts`, `sampled-label.ts`, `stored-label(s).ts`, `list-name.ts`, `list-paging.ts`, `item-row.ts`, `list-items/` | 200 + 172 + 72 + 20 + 17 + 73 + 134 + 27 + 101 + 177 | Column names and types, samples, labels, list name and paging, row identity and marks | X, K, N | Client extraction (X); the domain `read_list` schema (K); row identity and marks are read evidence (G30) |
| `state-digest/` | 424 | The page state as one comparable string; route state of a capture | S, N | `view-digest.ts`; the self-change and frame nuances need G21; route state needs G29 |
| `system-instructions/` | 96 | What every web request is told (site, view format, rules) | G | Web `guidance.instructions`, rewritten for `[n…]` |
| `script-guidance/` | 16 | Web operation paragraphs in Core's act slot | G | `guidance`; needs G2 `flowScriptGuidance` (only `guidance.examples` reaches the system text today) |
| `script-examples/` | 287 | Worked web examples (act, format, loop, state) | G | `guidance.examples` rewritten for `[n…]`; also Core's `exists t5` examples (G12) |

### `D/domain/src/runtime/target-reacquire/` (987 lines incl. tests)

| Path | Lines | What it does | Class | Destination, gap, rule |
|---|---|---|---|---|
| `element-match.ts`, `text.ts` | 185 + 8 | Finds a control again among a fresh look's controls by identity signals | S | `matchEnvironmentNode`, once G29 gives environments a `reacquireTarget` (G16) |
| `row-match.ts`, `row-key-columns.ts`, `volatile-text.ts` | 70 + 73 + 66 | Finds a read's row again by key columns, ignoring volatile values | N | G16 (a neutral row re-find in Core). Rule 2026-10-28 |
| `reacquire-target.ts`, `index.ts` | 33 + 19 | The web host's `reacquireTarget` | S, N | Core-side for environments (G29) |
| `return-to-source-place.ts`, `source-places.ts` | 50 + 38 | The page must stand where the source step ran | N | G29, G7 place |
| `reacquire-unbound-target.ts`, `identity/*` (capture, candidates, classify-observation, frame-id-agrees, places, provenance, refresh, scope…) | 87 + about 340 | Source-less refind in the prior document; frame and capture provenance | S, D | Refs carry the frame; Core identity |

### `D/apps/extension/src/content/identity/` (4,435 lines incl. tests)

| Path | Lines | What it does | Class | Destination, gap, rule |
|---|---|---|---|---|
| `score.ts`, `veto.ts`, `candidates.ts`, `corroboration.ts`, `place.ts`, `page-tokens.ts`, `destination/*` | 407 + 369 + 322 + 76 + 29 + 71 + 138 | On-page re-find of a recorded target (Levels 1 and 2, gates) | S | Core re-finds in the view and sends `target:{ref}` (map W5 deletes these) |
| `reportable-text.ts`, `bounded-text.ts` | 109 + 12 | Quotes candidates in failure reports | D | Goes with the scorer |
| `accessible-name.ts`, `label.ts`, `implicit-role.ts`, `normalized-text.ts`, `context.ts` | 193 + 159 + 100 + 18 + 273 | Identity signals: name, label, role, form, landmark and list context | B | Weighted node attributes (`accessibleName`, `label`, `role`) |
| `record.ts`, `action-link.ts`, `control-bar.ts`, `own-run.ts`, `control-row/*` | 766 + 22 + 62 + 127 + 395 | Which record or row a control belongs to | B | `recordKey` attribute, exact weighted (map Q3) |
| `dialog.ts` | 146 | Which dialog a control sits in | B | `dialogName` attribute |
| `drawing.ts`, `drawing-attribute.ts` | 204 + 13 | Digest of a wordless icon | B | `drawing` attribute |
| `stable-name.ts` | 187 | The part of a name that does not change | B | A stable-name attribute (weighted text), so G28's state words need no Core flag |
| `read-words.ts` | 57 | A read step's words are its value, not identity | N | G28 |
| `joined-row-value.ts` | 30 | A row value read as joined lines | X | Client extraction |
| `scoped-memo.ts`, `index.ts` | 37 + 113 | Per-capture memo; barrel | B | Keep for the builder |

## Cutover split (5 briefs, partitioned by file, in dependency order)

These come after the map's W1-W5. E-b, E-e and E-a can run in parallel.

1. **E-b Core environment call parity** (Opus, Core). Owns `C/framework/environments/{evidence/run-node,dispatch,permission,offline}/**`
   plus a new `C/framework/environments/host-runtime/**`. Closes G19, G16, G20, G21, G22, G23, G24 (the Core part), G25,
   G26, G27 (the contracts change goes with W1), G28 and G29. Must not touch: `evidence/model-text/**` or `views/**` (W2).
   Acceptance is the ported retry, re-find, no-effect and statement tests below, rewritten on the made-up kiosk
   environment.
2. **E-e Data reads** (Opus). Owns Core `C/framework/environments/data/**` (new) for G6 and G30, plus `D/apps/extension/src/content/action-runtime/{extract.ts,extraction-continuation.ts,read-lookup/**,pass-row/**}`.
   Covers row preview and show-more, read evidence (condition account, `reads`, record schema, assumptions), client list
   detection offering `read_list`, and nested ids (G5, coordinated with W3).
3. **E-a Client act semantics** (Sonnet). Owns `D/apps/extension/src/content/action-runtime/**` except E-e's paths. The
   client already holds most of this: `interference/press-guard` refuses covered presses, `ignored-press/press-again`
   re-presses, and there is a rate-limit notice. The new work is answering each refusal with its own code and message
   (`action-failure`, `notice`, `cleared-wait`, `wait-words`), the person-needed status (G27), and not clearing a
   layer the run's last act opened (`own-layers`).
4. **E-c Web definition hooks and guidance** (Opus). Owns `D/domain/src/environment/**` (W4's home). Writes the `check`
   hook (`shown-addresses`), state-flag and layer declarations (G23, G24), the `read_list` and `next_page` actions,
   the domain `read_list` mapping (K rows of `plan-resolution/extraction/*`, `list-pages`, `name-assumption`), the judge
   hook if kept, and guidance rewritten for `[n…]` (`system-instructions`, `script-guidance`, `script-examples`,
   `rejection-next`). Depends on E-b and E-e.
5. **E-d Switch and delete** (Opus). Owns `D/domain/src/runtime/llm-evidence/**`, `D/domain/src/runtime/target-reacquire/**`,
   `D/domain/src/element-fingerprint/**`, `D/domain/src/runtime/offline-reads/**`, the scorer files of
   `content/identity` (rows marked S/D above), and the outside importers (`host.ts`, `web-panel-host.ts`,
   `runtime/service.ts`, `host-runtime.ts`, `adapter.ts`, `reusable-evidence.ts`, `runtime/{state-diff,route-state,route-reach,runtime-repeat,facts}/**`,
   `output-nodes/**`, `client/index.ts`, `index.ts`, the test-runner readers). It first ports every test listed
   below to its new home and shows them passing, then flips registration to `registerEnvironment` and deletes.
   Depends on all of the above.

## Tests that encode required behaviour (port, do not delete)

All paths are under `LE/` unless noted. Each must be re-expressed on the new home (Core environment tests on the kiosk
environment, client action-runtime tests, or the web definition) before E-d deletes the original.

- **Retries (2026-10-07):** `node-run/retries/tests/{dispatch,actionability,transient,answer,lasting-act,effect-check,page-effect,uncertain-outcome}.test.ts`, `harness-options/tests/actionability.test.ts`, `node-run/tests/run.test.ts`.
- **Stale re-find from the source step (2026-10-28):** `node-run/retries/tests/reacquire.test.ts`, `tests/lineage.test.ts`, `D/domain/src/runtime/target-reacquire/tests/{element-match,row-match,reacquire-unbound-target}.test.ts`, `target-reacquire/identity/tests/refresh.test.ts`.
- **No effect and self-change:** `node-run/press-effect/tests/{no-effect,no-effect-press,press-settled,self-changing-page}.test.ts`, `node-run/tests/reload-click.test.ts`.
- **Draft facts (framework draft, judge the change):** `node-run/press-effect/tests/{press-changes,page-changes,press-toggle,press-toggle-signature,press-choice,acted-on,acted-on-card,keyed-item}.test.ts`, `node-run/standing-choices/tests/standing-choices.test.ts`, `plan-resolution/tests/{act-effect,pressed-with-effect}.test.ts`, `plan-resolution/self-changing/tests/*.test.ts`, `start-state/tests/*.test.ts`, `control-spot/tests/*.test.ts`.
- **Covers, layers and interruptions:** `node-run/tests/{covered-press,covered-target}.test.ts`, `node-run/layer/tests/*.test.ts`, `node-run/own-layers/tests/*.test.ts`, `node-run/press-effect/tests/{answered-layer,cleared-layer,took-offer}.test.ts`, `way-out-handles/tests/*.test.ts`, `tests/build-state/tests/way-outs.test.ts`.
- **Permission for lasting acts:** `plan-resolution/tests/plan-step-permission.test.ts`, `tests/judged-lasting-act.test.ts`, `node-run/tests/unwritten-consequences.test.ts`, `node-run/tests/replay/tests/replay-permission-reason.test.ts`.
- **Replay by identity:** `node-run/tests/replay/tests/{replay,replay-verify,replay-ambiguous-target,replay-remembered,replay-read-account}.test.ts`, `node-run/tests/other-record/tests/replay-other-record.test.ts`.
- **Whole page and previews (2026-11-28):** `tests/whole-page.test.ts`, `full-page/tests/full-page.test.ts`, `page-view/tests/full-view.test.ts`, `node-run/read/tests/{row-preview,shown-read-rows}.test.ts`, `page-view/lean/tests/*.test.ts`, `node-run/tests/shown-handle-past-cap.test.ts`.
- **Secrets:** `tests/withheld.test.ts`, `tests/sanitize.test.ts` (the secret cases), `tests/packet-carries-no-selector.test.ts`.
- **Start, arrival, scope:** `node-run/tests/{arrival,start-location,shown-addresses,unreadable-after-arrival}.test.ts`.
- **Person needed:** `node-run/tests/person-needed.test.ts`, `harness-options/tests/person-needed.test.ts`.
- **Lists and reads (t1022, t1038, read evidence):** `plan-resolution/extraction/tests/{list-stands,saved-list,stored-columns,run-record-output,columns,conditions}.test.ts`, `node-run/list-read/tests/*.test.ts`, `node-run/tests/{rejected-rows,rejected-rows-once,captured-read}.test.ts`, `action-failure/tests/*.test.ts`, `rejection-next/tests/list-handle-elsewhere.test.ts`, `plan-resolution/tests/next-page.test.ts`.
- **Restart (t1122, G18):** `node-run/printed-handles/tests/restart.test.ts`, `tests/build-state/tests/{kept,ended,failure}.test.ts`.
- **Identity parity (port as Core-engine cases with web weights, as W6 did):** `D/apps/extension/src/content/identity/tests/{record,record-veto,record-repeated-row,record-subject,dialog,veto,veto-read-target,read-words,stable-name,drawing,created-node-identity,score}.test.ts`, `tests/stable-handles/tests/same-element.test.ts`, `plan-resolution/tests/{identity-guard,identity-stable-facts,record-identity,dialog-identity,shadow-host-identity}.test.ts`.
- **Guidance:** `system-instructions/tests/instructions.test.ts`, `script-examples/tests/*.test.ts`, `script-guidance/tests/guidance.test.ts`. Rewrite them for `[n…]`; the no-teaching-to-the-test rule still applies.

Rendering tests (`page-view/tests/*`, `page-view/element/tests/*`) become the W4 builder's tests plus the
eight-page proof. They are not required behaviour on their own.

## Commands run and observed results

- Read-only `find`, `wc -l`, `grep`, `sed` and `awk` over both trees. I saved header comments to scratch files
  (`.../scratchpad/r1e-heads.txt`, 89 KB; `r1e-core-heads.txt`, 25 KB) and read them. 382 `LE/` source files were
  listed, without barrels or tests.
- `node .../scratchpad/r1e-importers.mjs <D> <out>`: an import-graph count per module (174 rows). Examples:
  `sanitize` has 111 importers inside `LE`; `control-intent` has 2; `vocabulary` has 0 outside `LE`; `page-groups`
  has 1, in `host-runtime.ts`.
- Core checks:
  - `grep automationStudioDispatchWithNodeRetries` lists only `engine/automation/*` in Core.
  - `grep reacquireTarget` lists only `engine/automation/target-reacquire/*` and `boundary.ts:242`.
  - `grep hostRuntime|HostRuntime framework/environments` returned nothing.
  - `grep personNeeded|USER_INTERVENTION` over environments and contracts returned nothing.
  - `ClientGatewayActionResultStatus` is `"succeeded"|"failed"|"timed_out"|"cancelled"|"unknown"`.
- I ran no tests and no builds.

## Not verified

- G22: whether Core's prior-node rerun refuses environment calls in practice. I did not run it. I found only that
  `framework/environments` never references rerun provenance.
- Whether Core's failure exploration (gather and iterate stages) offers environment nodes through `core.run_node`
  (`harness-options` row).
- Whether Core data-processing nodes can replace a read's `where` conditions and its condition account, or whether
  G30 must carry them on read evidence.
- The line counts for `target-reacquire/identity/*` and `content/identity/control-row/*` are summed from per-file
  `wc` and are approximate.
- Class choices rest on header comments and importer counts. I did not read every file whole. The S rows in
  `plan-resolution/` assume Core's id-only node parameters cover what the handle checks did.

## Open questions or contradictions found

1. The brief's six classes have no home for capture and view logic, so I added **B**. The lead should confirm
   that W4 owns it.
2. G24 (layers) needs a design decision: either a neutral layer declaration in Core, or everything
   client-side except way-out versus offer. I recommend the split shown (client-side covers and clearing; Core
   only for way-out and offer, and for interruption branches). The decision is the lead's.
3. The map listed G16 and the retry rule as "unverified". They are now confirmed missing (findings 1 and 2), and
   G29 (an environment host runtime) is the root of G9, G16 and state routing. E-b is large (Opus, about 15-20
   files). If it is too big for one brief, split it as host-runtime (G29, G16) versus the call path (G19-G21,
   G23, G25-G28).
