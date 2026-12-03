# t1134 map-pipeline: the web page pipeline onto Core's environment nodes (read-only design map)

Paths: `D/` = `fxwork/t1134/!FluxIQWebExtension/`, `C/` = `fxwork/t1134/!FluxIQ/packages/fluxiq/src/`, `K/` = `fxwork/t1134/!FluxIQ/packages/contracts/src/`.

## Outcome

Done (read-only). The headline finding: this is not a renderer swap. The web's evidence binding is
`D/domain/src/runtime/llm-evidence/` (454 source files, 34,555 lines). Core's environment evidence runtime
(`C/framework/environments/`, about 1,300 source lines) implements 10 of the 25 binding hooks the web uses
(`C/runtime/llm/harness-options/binding.ts`). Removing `tN`, the web scorer and the domain renderer with no
second path left means replacing that whole binding. So Core has to gain the neutral pieces listed in Q5
first, and every web behaviour in `node-run/` and `plan-resolution/` (17.4k lines) needs a stated home.
Section 7 gives 8 briefs and puts an inventory brief (W0) first for that reason.

## 1. Capture: where it is built, its wire shape, its signals, and what the domain does to it

- **Where.** `D/apps/extension/src/content/dom-snapshot.ts:53` `captureSnapshot` produces a flat list:
  `renderedElements` (`:190`), then each element's descriptor through `describeElement` (`describe-element.ts`,
  314 lines). Snapshot-only facts are added at `:227-238` (`repeatCount`, `frontLayer`, `leadStatement`,
  `cursor`, `setApart`, `listWayOn`). `withStructure` (`:273-281`) adds `nodeToken` (a per-document serial,
  `:262-271`), `ownText`, `readableText` and `parent`, which is the index of the nearest listed ancestor.
  `includeHidden` adds hidden elements, flagged `hidden` (`:246-250`). The page `evidence` comes from
  `pageEvidence` (`content/evidence/*`: dialogs, overlays/covers, loading, regions, repeating, forms,
  navigation, counts). The background merges frames: `background/connection/dom-snapshot.ts:187`
  `captureMergedTabSnapshot`.
- **Wire shape.** `DomSnapshot` (`D/apps/extension/src/shared/protocol.ts:595-625`) is
  `{url,title,viewport,frame,focusedElement?,selectedText?,interactiveElements: DomElementDescriptor[],evidence?}`.
  It travels as the payload of the `web.dom.capture_snapshot` action
  (`D/domain/src/runtime/llm-evidence/capture.ts:556`). It is not a tree: the tree is the `parent` indexes.
- **Signals per element** (`D/apps/extension/src/shared/dom-element.ts:14-250`):
  - Basics: `tagName`, `selector`, `nodeToken`, `xpath`, `id`, `classNames`, `visibleText`, `text`, `ownText`,
    `readableText`, `value`, `role`, `implicitRole`, `name`, `accessibleName`, `label`, `testId`, `href`,
    `inputType`.
  - State: `checked`, `hasValue`, `selectedValue`, `options`, `sensitive`, `hidden`, `cursor`, `setApart`.
  - Geometry and events: `bounds`, `documentBounds`, `isVisibleOnViewport`, `hasClickHandler`, `drawing` (a
    digest of what a wordless icon draws).
  - `attributes` (the full attribute map).
  - `context`: `formId/Name/Action`, `fieldsetLegend`, `landmark(+Name)`, `dialog`, `heading`, `listPosition`,
    `tablePosition`, `record{keyAttribute,key,text,values}`, `subject`, `shadowHosts`.
  - Page facts: `repeatCount`, `frontLayer`, `leadStatement`, `listWayOn`, `changed`, `recentlyInteracted`.
- **What the domain does before the model sees it.** In order:
  1. `captureEvidence` (`capture.ts:543-634`) checks for robot-check and unreadable pages.
  2. `sanitizeWebLlmSnapshotWithBindings` (`sanitize.ts:214`) drops sensitive controls (`elements.ts`), screens
     every string for credential shapes and card numbers (`withheld.ts`), checks the origin (`location.ts`),
     mints positional handles (`sanitize.ts:246-250,343-360`: `t${n}`) and parent handles (`:365-381`), marks
     layers and covers (`layers.ts`, `front-layer.ts`) and adds look-alike cues (`look-alikes.ts`). Selectors,
     records, shadow hosts and node tokens are kept beside the packet and never shown.
  3. `createWebLlmStableTargetHandles().restamp` (`stable-handles.ts:247`) renumbers each element to its Flow-wide
     number.
  4. `targetPackets.remember/printed` and `retainedViews.project` keep the packet for plan resolution and show-more.
  5. The lean view `webLlmLeanPageView` (`page-view/lean/view.ts`) or the token view adds header lines
     (`page-view/header.ts:46`), nested lines `tN kind "words" state…` (`state-tokens.ts`), group names, and
     `LIST tN: k of n` (`lean/lists.ts`).
  6. `publishedWebLlmPage` (`published-page.ts:34`) produces `{schemaVersion, location, failed*, pageView:{key,lines}, judgeState}`.
  7. Core receives it through `observedStateKeys` and the page channel `member: "pageView"` (`tools.ts:186`). The
     full page goes through `core.full_page` (`full-page/full-page.ts:46`, `includeHidden` plus `extra` lines).

## 2. Handles: where `tN` is minted, who consumes it, and which Core files read the spelling

Minting happens at `sanitize.ts:343-360` (positional numbers), then `stable-handles.ts:247-…` (737 lines, five
re-binding tiers, the six-digit pattern at `:166,173`). `handle-spelling/canonical-target-handle.ts` reads
`target.N` as `tN`. The direct importers, outside tests, are 22 files. Counting the handle-spelling and
handle-token users too, 75 files including tests. By responsibility:

| Responsibility | Files (under `D/domain/src/runtime/llm-evidence/` unless noted) |
|---|---|
| Tool input and rejection | `tools.ts` (`boundedTargetHandle`, the `web.show_more` list pattern `:213-216`), `tool-rejection.ts`, `node-run/handle-shape/`, `refusal-diagnostic/*` |
| Plan resolution (an id becomes a saved target) | `plan-resolution/target-packets.ts` (799 lines), `handle-tokens.ts`, `element-identity.ts`, `resolve-plan-node.ts`, `step-views/*`, `view-merge/*`, `printed/*`, `extraction/*` (8 files), `first-target-handle.ts` |
| Retained lists, show-more and full page | `page-view/retained/*`, `page-view/full-view.ts`, `full-page/full-page.ts`, `structure/held-now.ts`, `structure/first-item/locate.ts`, `structure/handles.ts` (`extraction.N`) |
| Restart persistence of numbering (t1122) | `node-run/printed-handles/memory.ts`, `node-run/own-layers/memory.ts`, `node-run/standing-choices/memory.ts` |
| Recovery harness | `harness-options/execute.ts`, `harness-options/options.ts` (`authorizeTarget` via `targetPackets.resolveOn`), `way-out-handles/cleared-control-handles.ts` (Core's `clearedControlHandles`) |
| State digest and press effects | `state-digest/state-digest.ts`, `node-run/press-effect/*` (3 files), `node-run/list-read/*` |
| Extension (comments only) | `apps/extension/src/content/repeat-exemplars.ts:101`, `apps/extension/src/shared/dom-element.ts:23` |

- **No `tN` in:** offline-reads (`state-domain/run-handles.ts` is about tab and frame ids), recording (it saves
  selector plus fingerprint), judge evidence (`judge-evidence/structure.ts:5`). The judge does read `tN` inside
  the page-view text it is sent.
- **Core files that read the `tN` spelling:**
  - `C/runtime/automation-activity/call-context.ts:93,99` parses `t12 link "Friends"` view lines for chat-card
    names. `[n4f2] …` will not match, so cards lose control names.
  - `C/runtime/activity/text/reason-text.ts:17,38` strips `[tde]\d{1,6}` from person-facing text. `n…` ids will
    leak into chat text.
  - The model-facing script examples `exists t5` and `text t7 contains`
    (`C/runtime/flow-authoring/bootstrap/script-statements/fact-condition.ts:9-13,69-85`,
    `entry-points.ts:5,108`).
  - The generic handle syntax `C/runtime/llm/harness/structured-response.ts:165` already accepts `n…`.

## 3. The domain renderer against Core's `render.ts`

Core (`C/runtime/environment-nodes/view/render.ts:14-62`, `layout.ts`, `line-text.ts`, `build-entries.ts`)
renders: `[id] attr… · actions`, nesting by depth, folding of nodes with nothing to show, collapse of
same-shape consecutive siblings past a 20k-token estimate with a `core.show_more` line (`layout.ts:45`), and
an unsettled line. It never renders `view.context` (`render.ts` does not read it).

| Domain output | Where it goes | Why |
|---|---|---|
| Kind word (`button`, `link`, `field`, `select`, `heading`, tag) (`element/kind.ts`) | Node attribute `kind`, `showToModel`, `modelFormat:"value"`, weight 0, computed by the client | It is what a person sees the thing as; it is derived, so it gets no weight |
| Words (`webLlmElementWords`, own text, authored name `element/authored-name.ts`) | Attribute `text`, shown, `quoted`, weight 24 (`text`) | Today's `visibleText` weight; the client picks the words, as the lean view does today |
| State tokens (`state-tokens.ts`): placeholder, `="value"`, select `[a\|b]`, checked, open, selected, pressed, current, marked, disabled, `@column`, link, focused, modal, layer kind, `covers n` | Attributes with `showToModel`, in that declared order; booleans need a **new neutral `modelFormat:"flag"`** (print the name when true, nothing when false) | Without it the line reads `checked=true disabled=false`: more tokens and a changed text |
| Link short form `~/x` with base `~` (`lean/short-address.ts`, `link-writer.ts`, `link-repeats.ts`) | Attribute `link` (shown, the client writes it relative to the page) plus `href` (weight, hidden); `link-repeats` (depends on earlier lines) is dropped | Line-dependent writing cannot be a per-node attribute |
| `group="…"` (`group-names.ts`) | Attribute `group`, shown; the client computes it (fieldset legend or ARIA group) | It is a per-node fact |
| `frame N` | Attribute `frame`, shown and weighted exact | It tells controls apart and the web refuses a cross-frame match |
| Header: PAGE, URL, VIEW, COVERING, DIALOG, LOADING, FRAMES, ARRIVED, SELECTED, CAPTURE (`header.ts:46-60`) | `view.context`, **with Core rendering context as header lines** (neutral extension) | The wire already has `context` (`K/environment-nodes/view.ts:4`) and nothing renders it; without the extension these facts are lost |
| `covered-by tA,tB` and `COVERING … close tN` (handles of other nodes) | Drop the references: `covered` flag on the covered node, `covers n` on the cover; the cover's close control is its own child line with its id | Attribute values are client data and cannot carry Core ids. Alternative: a contracts ref-valued attribute (rejected as scope creep; lead decision) |
| `LIST tN: k of n captured records shown … web.show_more` (`lean/lists.ts`, `retained/*`) | Core's run collapse plus `core.show_more` | The same idea; Core detects shape-equal siblings, while the web detects semantic `li`/`article`/`tr` and excludes `nav` (a visible difference past the allowance only) |
| Look-alike cues `within`/`dialog`/`alike` (`look-alikes.ts`) | Not shown (the lean view already does not show them, `sanitize.ts:153`); the record and dialog become weighted identity attributes (`recordKey`, `dialogName`, exact) | Nesting shows context; the cues were gates for matching |
| Withheld values (`withheld.ts`: credential shape and card numbers become a marker) | **Core neutral: `render.ts` screens each shown value** with Core's secret-shape and card helpers. The client still drops sensitive controls and marks `secret` | Without it, one token-shaped page string makes Core's pre-send screen refuse the whole request (`withheld.ts` header) |
| Hidden elements and attributes in full (`full-view.ts`, `core.full_page`) | **Decision needed (G10):** keep hidden nodes out of the ordinary view and give environments a "full view" request, or send hidden nodes with nothing shown (matchable, never rendered) | Core has no full view and no hidden notion |
| Dataset rows and row preview (`node-run/read/row-preview.ts`, token allowance) | **Core neutral:** a preview and `core.show_more` over a `returns:"data"` action's rows | Core passes data through whole (`live-call.ts:106`) and has no allowance on it |
| `judgeState` facts (`judge-evidence/state.ts`) | Stays domain logic, behind a new environment `judge` hook, or is dropped for the rendered view | The judge needs a projection hook (G2) |

## 4. Every caller of the web scorer and what replaces it

| Caller | Uses | Replacement |
|---|---|---|
| `D/domain/src/output-nodes/native-runtime.ts:9,29,64` | `createWebElementMatcher` as the `elementMatcher` slot | `environmentNodeMatcher(rules)` (`C/framework/environments/nodes/matcher.ts`), bound by `registerEnvironment` |
| `D/apps/extension/src/content/identity/score.ts:13,156` (and `veto.ts`, `candidates.ts`, `corroboration.ts`, `place.ts`, `destination/*`) | On-page re-find of a recorded target | Removed. Core re-finds by identity in the view and sends `target:{ref}`; the client resolves ref to element (`nodeToken` plus frame) and answers "gone" when it is gone |
| `D/domain/src/runtime/target-reacquire/element-match.ts:30`, `row-match.ts:27` | `webElementIdentitySignals`, `MINIMUM_SIGNALS`, `webRecordedRecordMatches` | Core's identity engine (`matchEnvironmentNode`). The record gate becomes an exact-weighted `recordKey`. The source-step re-find (AGENTS rule, 2026-10-28) must exist in Core for environments: **not verified (G16)** |
| `D/domain/src/runtime/llm-evidence/plan-resolution/element-identity.ts:120`, `identity-guard.ts:18`, `packet-fingerprint/from-packet.ts:27`, `elements.ts:9` | Building and checking a saved identity from a packet element | `environmentNodeIdentityRecord` (Core) in `resolveEnvironmentPlanParameters`. The "one attribute alone" shortfall becomes the `sameNodeAt` threshold plus ambiguity refusal |
| `D/domain/src/web-panel-host.ts:9,226` | `webElementIdentityShortfall` on a recorded step | The recording mapper (`definition.recording`) plus Core's identity record |
| `D/domain/src/output-nodes/payloads.ts:3,70` | `webElementFingerprintFromDescriptor` | The client sends an `EnvironmentNode` built by the same node builder |
| `D/domain/src/client/index.ts:2,37`, `D/domain/src/index.ts:30` | Re-exports | Delete |
| `D/apps/extension/src/content/identity/drawing.ts` (comment), `packages/test-runner/.../node-labels.ts:5` (comment) | No code dependency | Update the text |

## 5. Registration today, and what Core's `registerEnvironment` lacks

- **Today.**
  - `registerWebAutomationDomain` (`D/domain/src/host.ts:11-30`) and `registerFluxIQHost`
    (`D/domain/src/web-panel-host.ts:39-104`) call: `registerDomain`, `registerDomainIo` (a GatewayInputHub with
    web input ids, output dispatch `dispatchWebAutomationOutput`), `registerRecordingDomain`,
    `bindNativeNodeRuntime` (the web output manifest, `createWebElementMatcher`, the recording mapper, and
    `bindTraceStateDomain(webTraceStateDomain)`).
  - `registerWebAutomationRuntime` (`D/domain/src/runtime/service.ts:8-31`) adds the runtime adapter, the
    runtime service plus host runtime, and `bindWebAutomationLlmEvidenceRuntime` (`tools.ts:492`).
  - The web binding sets these hooks: `observeResult`, `clearedControlHandles`, `startState`,
    `deniedEvidenceKeys`, `projectJudgeEvidence`, `judgeEvidenceVersion`, `observedStateKeys`, `pageChannel`
    (`fullPage`), `readRowsKey`, `rowContextKeys`, `systemInstructions`, `flowScriptExamples`,
    `flowScriptGuidance`, `harnessOptions`, `classifyRefusal`, `describeCall`, `tools` (`web.show_more`),
    `resolveExtractionHandle`, `resolvePlanNodeParameters`, `buildEnded` (`tools.ts:166-235`).
- **Core's environment binding** (`C/framework/environments/evidence/evidence-runtime.ts:45-75`) sets only
  `domainId`, `deniedEvidenceKeys`, `projectForModel`, `observedStateKeys:["view"]`, `systemInstructions`,
  `tools` (`core.show_more`), `runsNodes`, `executeTool`, `captureStateDigest` and `resolvePlanNodeParameters`.
- **Gaps in Core** (each to be neutral, with no web words):
  - **G1. One environment per instance.** It refuses when another domain is active
    (`register-environment.ts:75-80`). This is acceptable for the MVP only if the web's old registrations are
    removed in the same cutover.
  - **G2. Missing hooks.** `observeResult` (result check and judge), `startState`, `projectJudgeEvidence`,
    `describeCall` (chat words), `flowScriptExamples/Guidance` (only `guidance.examples` reaches the system
    text), `classifyRefusal`, `harnessOptions` (recovery), `clearedControlHandles`, `stateDigestsOnCalls`,
    `validateActionContinuation`, `buildEnded`, `readRowsKey` and `rowContextKeys`. Most can be default
    implementations built from the view (observe means present the newest view; start state means a
    view-digest diff; describeCall means the shown attributes of the named node). The rest are optional
    definition hooks.
  - **G3.** `view.context` is not rendered (Q3).
  - **G4.** There is no per-value secret or card screen in the render (Q3).
  - **G5.** Node-id parameters are top-level only (`K/environment-nodes/definition/action/node-params.ts`). The
    web needs nested ids (extraction columns, the next-page control plus its list) and `$row` binding, which
    phase 1 refused (plan Current State, answer 7).
  - **G6.** Data results have no preview, allowance, show-more over rows, or dataset capture
    (`readDatasetCaptureRecords`).
  - **G7.** The trace-state domain has no page moves, normalisations, one-time layers, computeRead or
    recordedAnswerFits (`C/framework/environments/offline/trace-state-domain.ts`, "An environment has no page
    moves"). The web's own domain has 13 hooks (`D/domain/src/runtime/offline-reads/state-domain/web-trace-state-domain.ts:15-31`).
    So the definition needs a `trace` override, or an action flag `moves` plus a context address.
  - **G8.** Session choice refuses more than one ready session (`C/framework/environments/views/client-session.ts:12-17`).
    The web leases per managed host and capability (`tools.ts` `eligibleWebSessionIds`).
  - **G9. Reset.** Environment replay answers `reset_failed` (parity table #15). The web resets through site
    controls (`webResetResource`).
  - **G10.** Full view and hidden nodes (Q3).
  - **G12.** Core text that parses `tN` (Q2).
  - **G16.** The source-step re-find for environments is unverified.
  - **G17.** There is no "same document" scoping for a serial. The web's tier-0/4 rule (never move a number within
    one document) has no Core equivalent. Core's `readsDifferently` refusal (`session.ts:82-92`) is the safety
    net, so I accept it rather than add a compare kind.
  - **G18. Ids do not survive a restart.** `C/framework/environments/evidence/run-views.ts:25-30` keeps a random
    per-process key and run views in memory, while the web persists its numbering across a host restart
    (t1122, `printed-handles/`). After a restart, every id the model holds is refused as unknown. That means
    extra calls, and it regresses t1122.
- Fact conditions (`when: exists <id>`) and environment entry points: whether Core resolves them for an
  environment binding is **not verified**.

## 6. A sketch of the web `EnvironmentDefinition`

```ts
defineEnvironment({
  id: "web-automation", runtime: "web", title: "Web page",
  words: { view: "page", node: "control" },
  attributes: {                         // shown ones in this order; then hidden identity attributes
    kind:   { showToModel: true, modelFormat: "value" },                    // weight 0
    heading:{ showToModel: true, modelFormat: "value" },                    // "h2"
    text:   { weight: 24, compare: "text", showToModel: true, modelFormat: "quoted" },
    placeholder: { showToModel: true }, value: { showToModel: true },       // field contents, never weighted
    options: { showToModel: true }, checked: { showToModel: true, modelFormat: "flag" /* new */ },
    expanded/selected/pressed/current/marked/disabled/focused/covered/modal: { showToModel: true, modelFormat: "flag" },
    column: { showToModel: true }, link: { showToModel: true, modelFormat: "value" },
    group:  { showToModel: true }, layer: { showToModel: true, modelFormat: "value" }, covers: { showToModel: true },
    frame:  { weight: 20, compare: "exact", showToModel: true },
    accessibleName: { weight: 24, compare: "text" }, label: { weight: 20, compare: "text" },
    testId: { weight: 28, compare: "exact" }, elementId: { weight: 26, compare: "exact" },   // client drops volatile ids
    role: { weight: 10, compare: "loose" }, tag: { weight: 7, compare: "loose" },
    selector: { weight: 14, compare: "path", separators: "/.>[]()=:" }, xpath: { weight: 11, compare: "path", separators: "/.>[]()=:" },
    href: { weight: 10, compare: "path", separators: "/.?=&" }, classNames: { weight: 5, compare: "set" },
    attributes: { weight: 6, compare: "pairs" }, drawing: { weight: 6, compare: "exact" },
    recordKey: { weight: 20, compare: "exact" }, dialogName: { weight: 10, compare: "exact" }
  },
  identity: { idFrom: ["frame", "testId", "elementId", "role", "tag", "text"] },  // thresholds: engine defaults
  actions: {   // N = takes environmentNodeId()
    click: N target · hover: N target · type: N target, text · clear: N target · select: N target, option ·
    upload: N target, files · scroll: N target? , direction · keypress: key, N target? ·
    read_list: N list, columns (nested N: G5), returns "data" · read: N target, returns "data" ·
    next_page: N list, N control (G5) · navigate: url · tab: op · dialog: accept|dismiss · download: N target ·
    wait_for_text: text
  },
  lastingAct: (call) => /* the web's permission.ts classifier, by the target's words and kind */,
  recording: { "dom.click": …→click, "dom.input": …→type, "dom.change": …→select, "dom.submit": …→click,
               "dom.keydown": …→keypress, "data.extract": …→read_list },
  scope: { start: webStartCheck, allows: (view, scope) => sitesAllow(view.context.url, scope) },
  guidance: { instructions: WEB_GUIDANCE /* rewritten for [n…] ids */, examples: WEB_FLOW_SCRIPT_EXAMPLES },
});
```

Per-node `actions` are set by the client: pressables get `click`; fields get `type, clear`; selects get
`select`; file inputs get `upload`; detected lists get `read_list`. `hover`, `scroll` and `read` are offered
only where they apply, because each action costs `· name` on every line (see risk R5). Weights come from
`WEB_ELEMENT_FINGERPRINT_WEIGHTS` (`D/domain/src/element-fingerprint/matcher.ts:6-26`) and compare kinds from
`core-identity-equivalence.test.ts:16-37`. `visibility` and `bounds` are dropped there, as the equivalence
test and `build.ts` already do.

## 7. Work breakdown (disjoint files; the order is the dependency order)

- **W0. Inventory** (Opus, read-only, about 1 report). Classify every module of `llm-evidence/node-run/**`,
  `plan-resolution/**` and `harness-options/**` as superseded by identity or view, moved to client action
  semantics (`content/action-runtime`), needs Core (G2 to G18), or guidance. Its output splits W7. Risk: low.
- **W1. Core contracts plus view** (Opus).
  - Files: `K/environment-nodes/**`, `C/runtime/environment-nodes/view/**`. **Both outside owned paths.**
  - Scope: `modelFormat:"flag"`, context header lines, per-value secret and card screen, nested node-id params
    and `$row` (contracts side), data-row preview type, hidden-node decision (G10).
  - Size: about 15 files, about 500 lines plus tests. Risk: it changes every environment's model text.
- **W2. Core evidence parity** (Opus).
  - Files: `C/framework/environments/{evidence,register,names,permission}/**`, plus
    `C/runtime/automation-activity/call-context.ts` and `C/runtime/activity/text/reason-text.ts` (**outside**).
  - Scope: G2 hooks, data preview and show-more over rows (G6), G12, and G18 (persist run views and the id key
    through Core build state).
  - Size: about 25 files, about 1,000 lines. Depends on W1.
- **W3. Core offline, dispatch and sessions** (Opus).
  - Files: `C/framework/environments/{offline,dispatch,targets,views,client}/**`.
  - Scope: the `trace` override (G7), nested and `$row` targets in the dispatcher (G5), session routing (G8),
    reset (G9), and verifying or adding the source-step re-find (G16).
  - Size: about 15 files, about 700 lines. Depends on W1; runs in parallel with W2.
- **W4. Web definition plus node builder** (Opus).
  - Files: the new `D/domain/src/environment/**` (**outside owned: the definition is shared by host and client,
    so it cannot live in content**), the new `D/apps/extension/src/content/environment-view/**`,
    `content/dom-snapshot.ts`, `describe-element.ts`, and `content/evidence/*` for context.
  - Scope: build the `EnvironmentNode` tree from the parent indexes; refs are `frameId:nodeToken`. Move kind,
    words, state, group and link writing from `page-view/element/*` into the builder.
  - Proof: a script rendering the same `DomSnapshot` through today's lean view and through the builder plus
    `renderEnvironmentView`, comparing text and controls and the estimated tokens (under `D/scripts/`,
    **outside**).
  - Size: about 30 files, about 1,800 lines. Depends on W1.
- **W5. Extension wire and acting by ref** (Opus: lifecycle and concurrency).
  - Files: `D/apps/extension/src/background/**` and `shared/protocol.ts` (**outside**); `content/message-handler.ts`,
    `content/action-runtime/resolve-target.ts` (ref resolution; Level 1 and 2 removed); delete
    `content/identity/{score,veto,candidates,corroboration,place,destination}`.
  - Scope: send `client.state_update{view}`, handle `server.execute_action{target:{ref}}`, merge frames into
    one tree.
  - Size: about 40 files touched, about 3k lines removed. Depends on W4.
- **W6. Recording** (Sonnet).
  - Files: `D/domain/src/recording/**`, `content/recorder.ts`.
  - Scope: recorded events carry `EnvironmentNode` targets through `definition.recording`; the web-state
    reducers become `<id>.view`.
  - Size: about 25 files, about 1,500 lines. Depends on W4.
- **W7. Cutover and deletion** (Opus; split by W0 into 3 or 4 briefs by subdirectory).
  - Files: `D/domain/src/runtime/llm-evidence/**`, `element-fingerprint/**`, `runtime/offline-reads/**`.
    **Outside:** `host.ts`, `web-panel-host.ts`, `runtime/service.ts`, `runtime/target-reacquire/**`,
    `output-nodes/**`, `client/index.ts`, `index.ts`, `io/**`, the readers in `packages/test-runner/src/**`
    (`scripted-model/scripts/evidence.ts`, `lab-runs/write-playback-steps.ts`, `loop-replay/read-steps.ts`,
    `web-flow-exploration.ts`), and the llm-evidence importers in `actions/**`, `runtime/state-diff/**`,
    `runtime/route-state/**` (about 40 files outside llm-evidence import it).
  - Size: about 500 files, about 35k lines removed, plus guidance rewritten for `[n…]` ids. Depends on all.

## 8. Risks, and the recorded pages

- **R1. Lost header facts** (title, URL, loading, dialog, cover, selection) unless W1 renders `context`.
- **R2. Whole-request refusal on a token-shaped page string** unless W1 screens per value.
- **R3. Hidden elements and full attributes become unreachable** (no `core.full_page` for environments) until G10
  is decided.
- **R4. Fewer facts about covers.** `covered-by` and the cover's `close tN` lose their references, so the model
  may press covered controls more often.
- **R5. Tokens.** Per-node `· actions` and boolean formatting add tokens on control-dense pages (bbc 1,426
  elements, ikea and nike).
- **R6. Collapse shape.** Run collapse is by shape, not semantics, so navigation lists may collapse past the
  allowance.
- **R7. More `environment.node.changed` refusals** on live-changing text (prices, counters, timers). Each one is
  an extra model call.
- **R8. Ids lost after a restart (G18).**
- **R9. Chat cards and person text** lose names or leak `n…` ids (G12).
- **R10. Offline simulation** loses page-move and normalisation semantics (G7).
- **R11. Replay.** Saved Flows re-explore once (no compatibility, user 2026-12-02).
- **Recorded pages** (`fxwork/recorded-evidence/t1102-phase1b/phase1b-reviewed-2026-11-28/`):
  - Contents: 8 directories (bbc, eldorado, hackernews, ikea, lobsters, nike, python, remoteok), each with
    `capture.json` (`{tree:{tag,handle:"tN",attributes,children:[…|{text}]},counts,coverage,metadata}`; 2.1 MB in
    all), the prototype renderings `all.txt`, `first5.txt` and `first10.txt` (`tag @tN attr=…`),
    `metrics.json` and `page.png`. At the top level: `summary.json`, `structure-audit.txt` and
    `tokenizers.json` (no real tokenizer was installed, so every count is an estimate).
  - It is the t1102 prototype's own DOM tree, **not a `DomSnapshot`**: no accessible name, label, role, state,
    record or dialog.
  - The existing script is `node scripts/page-input-measure/replay.mjs <run>`. It reads
    `test-runs/page-input-measure/<run>/*/capture.json` and writes `metrics.json` and `summary.json` through its
    own `measure.mjs`/`serialize.mjs`.
  - No script renders them through the domain's lean view or through Core's `renderEnvironmentView`. They can
    prove text coverage only (every text string and control tag present). A real-builder proof needs saved
    `DomSnapshot`s, which means recapturing the eight pages live with the extension, provider-free (W4).

## Commands run and observed results

- Read-only: `grep`, `sed`, `find`, `wc` and `node -e` key listings over the two trees and the recorded
  directory. I ran no tests and no builds.
- Line counts I quote:
  - llm-evidence: 454 files, 34,555 lines.
  - node-run: 174 files, 10,922 lines.
  - plan-resolution: 66 files, 6,441 lines.
  - page-view: 51 files, 2,502 lines.
  - element-fingerprint: 12 files, 908 lines.
  - content/identity: 36 files, 4,435 lines.
  - content/action-runtime: 164 files, 12,504 lines.
  - target-reacquire: 24 files, 987 lines.
  - Recorded `capture.json` files: 2,106,909 bytes in all.

## Not verified

- Whether Core resolves fact conditions and entry points (`exists <id>`) for an environment binding.
- Whether Core's environment path re-finds a stale target from its source step (G16).
- How the judge's `found.view` and `found.pageView` handling treats environment views
  (`C/runtime/result-verification/judge-evidence/trail-pages.ts:8-9`).
- Which test-run step files hold raw `DomSnapshot`s that W4's proof could reuse offline.
- The token effect of R5: it is estimated only, not measured.

## Open questions or contradictions found

1. The brief's owned paths cannot hold the change. The definition shared by host and client needs a domain
   home outside `llm-evidence`. Background, shared protocol, `host.ts`, `web-panel-host.ts`, `output-nodes`,
   `target-reacquire` and `packages/test-runner` all need edits. Core's `contracts` and
   `runtime/environment-nodes/view` need W1.
2. G10 (hidden and full view) and the ref-valued attribute (R4) are design decisions for the lead.
3. The plan says "4-8 worker briefs", but W7 alone removes about 35k lines carrying web behaviour (press effects,
   own layers, arrival, list pages, retries). Without W0, deleting them risks dropping product behaviour that
   earlier user rules require (retries, stale re-find, no-effect detection).
