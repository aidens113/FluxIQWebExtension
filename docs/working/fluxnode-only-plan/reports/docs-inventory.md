# Docs inventory against the FluxNode-only direction

Read-only sweep of both repositories on `dev` (Core `C:/Users/osrs_/FluxStuff/!FluxIQ`, downstream `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension`), 2026-11-30. Scope: root and package/app READMEs, `docs/**` except `docs/working/**` and generated output.

Points referenced: P1 FluxNodes are the only door (no chat-only build endpoint, Studio run/build endpoints, project parts, candidate/project/legacy modes). P2 `@fluxiq/sdk` is the one client library, any server. P3 chat is a FluxNode wrapper every client uses. P4 Core knows nothing of the web; `defineEnvironment`, "environment node", Core scores attributes and mints ids, model sees only ids, showToModel attributes and actions. P5 no look tools, no page diffs or page budget (current views with token-allowance previews).

Method and honesty note: I read every root/package README in full, the FluxNode docs README/spec, and the heads and grep hits of the large architecture docs. The Studio documents are huge (llm-flow-bootstrap.md 4563 lines, automation-studio.md 3323, client-gateway.md 1740, extension-client.md 3502, testing-facility.md 4655); for those I give the contradicting sections plus hit counts, not every line. "Sweep needed" means a whole-document pass with the stated grep is required during the rewrite.

Grep recipes that reproduce the counts (run from each repo root, over the in-scope files):
- P4 vocabulary: `\b(web ?page|pages?|sites?|browser|dom|selectors?|xpath|clicks?|scrolls?|tabs?|urls?|elements?)\b`
- P1 modes: `FLUXIQ_AUTHORING_MODE|authoring mode|candidate|legacy|answer-first|project agents|project build`
- P5: `\blook\b|find_on_page|core\.full_page|core\.page_window|pageChannel|PAGE_BUDGET|budgetChars|fullPage|page diff|once per address`

---

# Part A. Core (`!FluxIQ`)

## README.md (root, 151 lines)

Covers today: one-paragraph framework pitch; goals; repository shape; Automation Studio as thin controller; domain boundary (importers register domain manifests, inputs, outputs, components); importing from a host (`FluxIQ.create({rootDir})`, `.fluxiq/config.json`, env vars); development commands (`pnpm install/check/test/build`); Client Gateway pointer; license.

Contradictions:
- L3-5, "building scoped control panels, automation studios, flow engines..." — P1. Never mentions FluxNodes or `@fluxiq/sdk`. Should lead with: FluxIQ runs FluxNodes; the SDK is how every client uses it.
- L17-18, "Make Automation Studio the central authoring surface for tasks, routines, recordings, and generated policies." — P1. Should say FluxNodes are the authoring and run surface; Studio is the panel's configuration/projects controller.
- L24-36 repository shape omits `packages/sdk`; lists `client-gateway-websocket` as "Typed WebSocket client for FluxIQ web-panel clients" and `ui-components` as "the web panel and the extension mount it through ports" — P1/P2/P3. Add `sdk`; reposition the gateway client as an internal transport under the SDK; say chat is a FluxNode wrapper.
- L38-46, Automation Studio section — P1. Should state Studio is the panel controller only and builds/runs go through FluxNodes.
- L48-79 Domain Boundary: "domain manifest; input definitions...; output definitions...; component specs and handlers; capabilities and runtime adapters; task/routine/interface documents" — P4. Should say an environment plugs in through one `defineEnvironment` (attributes with weights and showToModel, actions per node).
- L81-99 "Importing From A Host Project" shows `FluxIQ.create` as the way in — P1/P2. Should show `FluxIQ.connect()` from `@fluxiq/sdk` (local or hosted) and `defineFluxNode`.
- L135-140 "Client Gateway: WebSocket-capable clients such as browser extensions can connect through the global client gateway" — P1/P2. Should say clients connect through the SDK, which handles the transport.

Quick start gaps (a developer cannot go from this README to a first FluxNode): no install of `@fluxiq/sdk`; no `fluxiq init` / `fluxiq dev` (local engine) and no "point `FluxIQ.connect({url, apiKey})` at a hosted, self-hosted or cloud server"; no first `defineFluxNode`; no `fluxiq.run(...)`; no reading `run.status` / `run.outputs`; no model-key setup (panel Secret Keys); no environment step (what executes `runtime: "web"`: an extension or `defineEnvironment` client must be attached). All of these exist only in `docs/fluxnodes/README.md` and `packages/sdk/README.md`; the root README points to neither.

## packages/sdk/README.md (68 lines)

Covers: `defineFluxNode`, `FluxIQ.connect`, `run`, `stream`, `pipeline`, credential chain, `fluxiq` CLI. Closest thing to the quick start.
- L8-18, `runtime: "web"`, `start: "https://market.example/"`, `scope: { sites: [...] }` — P4. Example hard-codes web spec fields; should use an environment-neutral example or label web as one environment (`defineEnvironment`) and name the spec fields neutrally.
- L19, `FluxIQ.connect(); // finds the local engine` and L41 "address defaults to http://127.0.0.1:3000" — P2. Only local is shown first; add a hosted/self-hosted/cloud example (`url`, `apiKey`, browser use) and state the SDK works in a browser as well as Node (the package-boundaries row says "Node.js 22 or newer" only; also `docs/architecture/custom-apps.md` says "The browser SDK must use a separate browser-safe entry").
- Missing: how a client attaches an environment/chat; no mention that every client (extension, panel, Lab) uses this library.

## packages/fluxiq/README.md (24 lines)
- L5-10, `FluxIQ.create({rootDir})` / `setup()` as the package's entry — P1. Should say the engine is started with `fluxiq dev` and used only through FluxNodes. No mention of FluxNodes. L12-14 "Importer-owned domain manifests provide the names, labels, recording contracts" — P4: replace with `defineEnvironment`.

## packages/client-gateway-websocket/README.md (233 lines)
- L1-12 and L21-24, "client half of the gateway ... The FluxIQ web extension is one such host"; `FluxIQAutomationStudioWebSocketClient` "mirrors the Automation Studio recording methods (`createRecording`, `appendRecordingEvent`...)" — P1/P2. A hand-written connection to Core and a recording door. Should say this is the SDK's internal transport for environment hosts, not a client-facing entry, and drop the recording facade.
- L27-38, L70-89, `clientType: "custom"`, `ws://127.0.0.1:4777/client` examples — P2. Should connect via `@fluxiq/sdk`.
- L211-217, `serves: (capability) => capability.id.startsWith("web.")` — P4. Use an environment id.
- L135-137 "queued page data" — P4 wording (minor).

## packages/ui-components/README.md (249 lines)
- L3-4, L17-21, "FluxIQ's chat UI ... `ChatTransport` for FluxIQ's conversation, live activity, run controls and optional recordings, model keys and change feed" — P3. Should say the chat is a wrapper over FluxNode runs; its one port is a FluxNode run stream (via `@fluxiq/sdk`); no recordings, no conversation endpoints.
- L66-73 `ChatConversationPort` (`newThread`, rename, delete, `listAllThreads`) — P3: conversation/thread commands are another door unless they are FluxNode runs.
- L74-78, "asks for a fresh thread about the host's open project" and L105-109 "the web panel with no project open ... the extension" — P1/P3 (project coupling; panel-owned per the 2026-11-27 rule, not a client concept).
- L162-172 `ChatTaskSettingsPort` (humanness) — P3 check: must go through FluxNode options (`humanness` is a documented option).
- L189 "Chrome 123 ... extension's Chrome 116" — P4 (client names in Core README; keep only if framed as a client constraint).

## packages/contracts/README.md (19 lines), packages/cloud/README.md (21 lines)
- contracts L5-8 shows `@fluxiq/contracts/client-gateway` as the headline import — P1/P2. Should headline `@fluxiq/contracts/fluxnode`. cloud README: no contradiction.

## packages/fluxiq/docs/reference/framework-reference.md and docs/reference/framework-reference.md (891 lines each, generated)
- Generated by `pnpm docs:reference`; 317 rows are `ClientGateway*` exports, plus `ClientGatewayActivityProjectCard` (L149, "a card of the supervisor's work" — P1 project parts). Do not hand-edit: regenerate after the exports change. Row at L33 `ACTIVITY_HISTORY_LIMITS` ("the chat's step messages") — P3.

## apps/web/e2e/README.md (137 lines), deploy/cloud/README.md, patches/README.md
- Not read in detail. patches/README.md has 7 DOM/selector hits (patched third-party packages) — likely fine, check wording only if it describes automation.

## docs/README.md (65 lines)
- L21-44 index: no link to FluxNode quick start as the entry; lists "Client Gateway WebSocket Integration", "Automation Studio Importer Guide", "Automation Studio Legacy Retirement Runbook", "Adaptive Release Checklist", "Scale Certification" with equal weight — P1. Reorder: FluxNodes first, Studio/gateway docs marked as panel and transport internals; rewrite or retire the importer guide.
- L21 links `working/codebase-audit-remediation-plan.md`, a working doc — should not be a public index entry.

## docs/fluxnodes/** (README, reference/*, guides/*, examples/*) — the target docs, but web-specific
- README.md L6-18 and every example (`examples/*.md`, `guides/customizing-prompts.md` L14-17, `reference/overrides.md` L12-15, `examples/per-run-overrides-http.md` L27, `reference/http-api.md` L50): `runtime: "web"`, `start: "https://..."`, `scope: { sites }` — P4. Examples are all web; add a non-web example and name web as one environment.
- reference/spec.md L34 "`web`, `android`, `linux` and `windows` are the ones Core knows", L36 "`start` ... For `web`, an `http` or `https` address inside `scope.sites`", L60 `sites` row; reference/errors.md L85 `spec.start_out_of_scope`; reference/limits.md L29 `scope.sites`, L92 "The views of the site go first" — P4. Core's spec should define `runtime` as an environment id supplied through `defineEnvironment`, with `start` and `scope` defined by that environment (web's `sites` documented under the web environment).
- guides/safety.md L27 "When a site shows a check meant for people", L52 "a page or a tool result", L58-59 "rows a site displays"; reference/options.md L71-74 (humanness: "centre-first click ... scroll dwell"); guides/retries-and-deadlines.md L3, L82; guides/pinning.md L16, L98, L103; guides/choosing-models.md L7 "live on the site"; examples/scraping-with-check.md L73 "clear a check on the page" — P4 wording; replace "site/page/click/scroll" with "environment/view/act".
- README.md L49-114 quick start: the best existing one, but gaps: only the local engine (no hosted/self-hosted/cloud `connect` example, P2); does not say what executes a `web` node (an attached environment client); the key paragraph is long and mixes setup with data-directory ownership (move to a guide); README.md L153 "Coming soon" fine.
- Missing page: a guide for building a client or environment with `defineEnvironment` and for the chat wrapper (P3/P4).

## docs/architecture/README.md (267 lines)
- L9-15, "the automation runtime, services, stores and model loop that Automation Studio controls: documents, recordings, policy artifacts, Flow building and runs; a reusable chat UI any client can mount" — P1/P3. Say Flow building and runs are reached only through FluxNodes; chat is a FluxNode wrapper.
- L17-21 "Downstream projects provide ... input definitions for observable state ... output definitions" — P4: `defineEnvironment`.
- L103-108 "The chat UI ... each client mounts through ports" — P3.
- L96 `src/flows` row "recordings" mentions — P1.

## docs/architecture/package-boundaries.md (1928 lines)
- L9-14 package table: `@fluxiq/client-gateway-websocket` row (client half of the gateway, listed as an independent package) and `@fluxiq/sdk` row "a thin client of the FluxNode HTTP API ... Node.js 22 or newer" — P2. SDK should be the one client library, browser and Node, any server; gateway client described as the SDK's transport.
- L13 `@fluxiq/ui-components` row "ports (`ChatTransport` for conversation, live activity, run controls, recordings, model keys and the change feed ...)" — P3.
- L141 `fluxiq/runtime/target-matching` "does not interpret selectors, XPath, HTML tags, URL metadata ... Domains register their matcher explicitly" — P4. Replace with the generalized point-scoring: client declares attribute weights, Core mints ids.
- L906-925 "Next minor (unreleased): the model sees the whole page" — P5: "the page" and "Core no longer caps ... what a model call is shown" conflict with current views with token-allowance previews; reword to environment view.
- L428 `flow.improve` writes a `flow-graph-diff` turn — P1/P3 (chat command door).
- L965 `core.describe_nodes` — P5 check: not a look, but confirm it stays.
- Sweep needed: 64 web-vocabulary hits; 11 `client-gateway` hits; the `fluxiq/automation*` entry descriptions should drop any direct-use guidance.

## docs/architecture/automation-studio.md (3323 lines) and docs/architecture/automation-studio/*
All of these document Studio endpoints, the chat command path, recordings and authoring modes as live surfaces — P1. They need a framing note at least ("panel internals; the only automation entry is a FluxNode run") and removal of the run/build endpoint docs.
- automation-studio.md L5-10 "authoring surface for explicit task instructions, supporting recordings, generated policy graphs" — P1. L590-592 "The typed `generate-flow-bootstrap-adaptation` endpoint builds a blank Flow" and L2487-2489 "Flow bootstrap generation: `generate-flow-bootstrap-adaptation`" and L3303 `cancel-flow-bootstrap` — P1 (Studio build endpoints). L3127 "Task and Routine authoring modes" — P1. L117 "Project agents (supervisor, builders, repair)" — P1 (project parts).
- automation-studio/client-gateway.md L1-12 "Browser extensions are one client type ... CLI workers, mobile clients ... connect without importing FluxIQ directly" — P1/P2. L689-690 `flow.createHere` = `create-flow` + `generate-flow-bootstrap-adaptation`..., L449 `run-task-again`, L775 "'Run it' is the Automations Run", L692 `flow.improve` — P1 chat-only build door; replace with "the chat starts a FluxNode run". L816 "Cards cover click, type, navigate, read, look, wait ..." — P5 (`look` action kind) and P4. L1018 "A project build has several agents (the project supervisor, subflow builders ...)" — P1. 36 `client-gateway` hits, 89 web-vocab hits.
- automation-studio/llm-flow-bootstrap.md L70-135 "Authoring mode": `FLUXIQ_AUTHORING_MODE` = `project` (default), `candidate`, `legacy`, `answer-first`; L109-135 "Authoring mode `project`" (project supervisor and builders); L1053 `FLUXIQ_AUTHORING_MODE=legacy`; L1385 "authoring mode (above), website panel Explore/Improve and conversation"; 46 mode hits — P1 (candidate/project/legacy modes). Should say there is one build path, run by a FluxNode. L799, L820, L871, L1102, L2692 `look` as a step disposition; L3915-3920 "There is no look command now: each result names its page delivery, and the pages ride in `core.page_window`" and L1708-1737 `core.describe_nodes` — P5 (page delivery/diff channel, look). L421 "web: `{ selector, element }`", L481-488 "Page destinations ... in one tab", L1215 `pageNotRead` — P4. Largest sweep: 264 web-vocabulary hits.
- automation-studio/flow-authoring.md L119 `look` ("it only looked"), L164-166 "There is no look command. The page arrives whole once per address, then as changes, and `core.full_page` gives the whole page again; a step that only looked is out of the Flow as `look`" — P5 (this is the run-scoped diff design). Say: the model gets the current view with token-allowance previews; no diffs, no full-page request. L770 `flow.explore` chat capability — P1. L40, L318 "browser command", "a Web click" — P4.
- automation-studio/evidence-window.md L45-52 "`pageChannel` ... `budgetChars` and `fullPage` are accepted but have no delivery effect"; L108-109 "A look Core takes for itself (`core.attempt_look.N`)"; L241-262 "Page views for a judge ... `AUTOMATION_STUDIO_LLM_PAGE_BUDGET_CHARS`" ("whole lines only", "linesNotShown") — P5 (page budget; replace with token-allowance previews, drop deprecated channel text). L259 "Pages are found by shape (a key and keyed lines)" — P4.
- automation-studio/persistence.md (37 mode/legacy hits, 50 web hits), workspace.md (104 web hits: tabs/selectors are the panel UI, mostly fine; check L801-884 "selectors, labels, statuses, routes, URLs", "clicks, types, or submits" — P4), failure-control.md, dataset-captures.md, subflow-library.md (11 hits), result-data-graphs.md, client-action-effects.md: sweep for P4 words and for chat/Studio-endpoint entry points. persistence.md L964 `POST /api/client-gateway/approve-pairing` is a panel/pairing API; keep but label as such.
- automation-studio-native-nodes.md (41 web hits, L261 "selector or XPath", L295 "the navigation a click caused", L604), automation-studio-flow-dsl.md, automation-studio-flow-regions.md — P4 sweep.

## docs/architecture/current-system.md (426 lines)
- L9-10 "Host projects provide domains, inputs, outputs, programs, policies, private data, and runtime adapters through explicit registrations" — P4. L12-15 `FluxIQ` creation as the entry — P1/P2. L267-269 "recording and extraction still belong to the connected browser and extension" — P4/P1.

## docs/architecture/platform.md (1273 lines), runtime-ownership.md, runtime-kernel.md, program-layout.md
- platform.md L1044 "Core and the extension do not add a password dialog", L1227 "Get the extension" onboarding card — P1/P2 (client-specific; onboarding should offer the SDK and clients). platform.md L186 `FluxIQUserAccess` `studio`, `secrets`, `gateway` actions — P1 (IAM actions named for Studio and gateway).
- runtime-ownership.md L26 `runtime/project-agents` row ("supervisor, builders and repair agents") and L34 `flows/authoring` ("recordings, evidence, policies") — P1.
- runtime-kernel.md and integrations/client-gateway-websocket.md L8-12 "gateway is also projected into the runtime kernel as a websocket transport ... `execute_action` commands are delivered as `server.execute_action`" — P1/P2 (fine as transport internals if framed that way).
- program-layout.md L9-35 Studio as "the reference controller": fine as long as it says the controller never starts builds or runs.

## docs/integrations/client-gateway-websocket.md (818 lines)
- L1-6 "global WebSocket client gateway for browser extensions, recorders, workers ... Automation Studio can use connected clients for recordings, snapshots, and actions" — P1/P2. Reframe: transport the SDK uses for environment hosts; a client never speaks it directly. L21-35 development endpoint `ws://127.0.0.1:4777/client` as a client setup step — P2. 21 gateway hits, 16 extension hits: sweep.

## docs/integrations/automation-studio-importing-repos.md (716 lines)
- Whole document — P1/P4. "Importing repositories provide domain facts ... reducers ... factual state element descriptors for text, static IDs, selectors, statuses, routes" (L12-25), "Register a domain with `AutomationStudioService.registerRecordingDomain`" (L40), 22 `element` and 40 web hits. This is the importer/recording door that `defineEnvironment` replaces. Rewrite as "Building an environment" or retire.

## docs/architecture/dedicated-browser-environments.md, managed-hosts.md, custom-apps.md, cloud-platform.md, humanness.md, model-presentation.md, code-structure.md
- dedicated-browser-environments.md L1-11 "a browser of their own" — P4 only at the product level; the doc already says the source says *environment*. Acceptable; keep as one environment's hosting.
- custom-apps.md L25 "Registered third-party app authorization/PKCE is distinct from the existing fixed extension client. The browser SDK must use a separate browser-safe entry, not the Node SDK credential chain" — P2. Say `@fluxiq/sdk` has one browser-safe connection path.
- humanness.md L3-28 "clicks land on the point the actionability gate chose, centre first", "Content script, scroll" — P4 (web-specific wording in a Core doc; the setting itself is a FluxNode option).
- model-presentation.md L1-84: "complete processed JSON in token-bounded pieces ... allowance in estimated tokens" — this is the P5 target design (token-allowance previews). Keep; the "Consumers (pending)" section (L76-84) should be updated when wired.
- cloud-platform.md (20 web hits, 6 extension hits), managed-hosts.md (FluxNode lease; consistent) — sweep for "extension connects" claims.

## docs/operations/self-hosting.md (617 lines)
- L19-26 "gateway (the WebSocket the browser extension connects to) on port 4777 ... server never runs a browser: the extension does every page action" — P2. Add how an SDK program or any client points at this server (`url`, key, credential chain).
- L125-134 `FLUXIQ_CLIENT_GATEWAY_ALLOWED_ORIGINS` "the extension origins the gateway admits", L163-170 "Connect The Extension", L307, L318-319 "The name discovery gives the extension", L378 `/.well-known/fluxiq` "the discovery document the extension reads", L590-593 `fluxiq-client: browser-extension` — P2 (SDK-based connection missing; discovery should serve SDK clients). L539 is the only FluxNode mention: "These endpoints alone do not enable hosted FluxNode execution."
- operations/data-and-state.md (17 mode/legacy hits), automation-studio-legacy-retirement.md (L1-14 "Automation Studio is Flow-first ... Legacy Task, Routine ... remain readable") — P1 wording; retirement runbook is about stored documents, keep but update the framing. automation-studio-scale-certification.md, adaptive-release-checklist.md — P1/P4 sweep (40 web hits).

## Core docs with no contradiction found
legal/licensing.md, architecture/ui-theme.md (panel only), architecture/migration-plan.md, roadmap.md, docs-system.md, retained-records.md, pure-data-processing.md, workspace-http-routing.md, client-session-metadata.md. (Not read line by line; hits were panel UI or neutral.)

---

# Part B. Downstream (`!FluxIQWebExtension`)

## README.md (root, 190 lines)

Covers today: one-line description; user doc links; repo shape (extension src folders, `domain/`); development (`pnpm install`, `pnpm dev`, `pnpm fluxiq:setup`, checks, build outputs, store ZIPs); default gateway/Core API endpoints; input/output contract; a very long automated-testing-facility section (existing/clone/persistent-isolated modes, demo scripts).

Contradictions:
- L3-9, "The extension does not run the FluxIQ framework. It connects to a local or hosted FluxIQ web panel through FluxIQ's generic client WebSocket gateway and acts as one browser-side recorder, observer, and action executor client." — P1/P2/P3. Should say the extension is a FluxNode client: it connects through `@fluxiq/sdk`, hosts the web environment (`defineEnvironment`) and mounts the chat wrapper.
- L34-44 shape: `src/background/ WebSocket session`, `src/panel/chat/ thin adapter over Core's shared chat UI`; `domain/` "FluxIQ domain manifest, registered inputs/outputs, recording contracts" — P2/P3/P4. Replace with environment definition.
- L53-56 "`pnpm dev` ... registers the `web-automation` domain, then starts the FluxIQ web panel" — P4 (domain registration). Rewrite as starting the engine (`fluxiq dev`) and the panel.
- L89-99 "Default Gateway: ws://127.0.0.1:4777/client, Core API http://127.0.0.1:3000" — P2. Settings should be SDK connection settings (url, credential) for local/hosted/self-hosted/cloud.
- L101-114 "Input and output contract ... `StateSnapshot` ... action inputs" and L110-114 "`visualTarget` ... DOM element fingerprint used for `web.elements.*` state paths" — P4 (element vocabulary; Core now mints ids from client-declared attributes). Replace with the environment node attribute and action declaration.
- L116-190 testing facility: "paired the production extension, persisted its Core recording, and proved Core-issued navigate and type actions" (L121-124), "clone mode ... imports the Flow with new IDs into a run-owned isolated Core project" (L138-145), `pnpm demo:record` / `pnpm demo:run` (L173-180) — P1 (recording/project/Flow-import doors). Per the Lab rule the Lab wraps FluxNode runs; rewrite around `pnpm lab fluxnode-host` (documented in repository-layout.md L108). Also 75 lines of Lab mode detail do not belong in a developer README; move to testing-facility.md.

Quick start gaps: no install of Core or the SDK; no "start a local engine or point at a hosted one" other than editing the gateway URL in the popup; no first FluxNode against the web environment; no `fluxiq.run`; no read-the-result step. The user path (docs/user) covers pairing and chat but is not the developer path. Missing: how to write a FluxNode that uses this extension as its web environment.

## apps/extension/README.md (75 lines)
- L5-9 "connect to a FluxIQ gateway over WebSocket; pair with the selected local or hosted FluxIQ web panel; stream `StateSnapshot` updates ... domain-tagged recording events" — P1/P2/P4.
- L11-14 "Durable projects, recordings, policies ... and the Automation Studio editor live in FluxIQ" — P1 (project/recording authoring). Should say runs are FluxNode runs; projects/config live in the panel (2026-11-27).
- L18-33 popup "saved recording summaries from FluxIQ Core"; "settings drawer for gateway/core API URLs" — P1/P2/P3 (recordings list; gateway URL).
- L48-55 "environment descriptor, sources, and action channels"; L52-62 "DOM snapshots are converted into factual `web` namespace state values ... visible candidates ... state elements and 300 visual region layers" — P4/P5 (element vocabulary, capture caps; new model: attributes with showToModel, token-allowance previews, no caps on capture).
- L66-75 `GET /api/recordings?page=1&pageSize=10` bearer-token request — P1 (a direct Core API call outside FluxNode runs).

## domain/README.md (29 lines)
- L1-14 "owns the domain manifest, accepted recording event contract, state reducers ... `createWebAutomationFluxIQ()` ... registers the general domain manifest and the Automation Studio `RecordingDomainDefinition`" — P4/P1. Should describe the web environment (`defineEnvironment`: attributes, weights, showToModel, actions per node).
- L16-21 "`client.recording_event` messages with `domainId: "web-automation"`" , L23-29 "`metadata.inputId` ... executable policy action" — P1/P4 (recording door, input/output domain model).

## apps/scenario-lab/README.md (68 lines), packages/boundary-audit/README.md, packages/real-site-policy/README.md, packages/test-evidence/README.md
- scenario-lab: loopback fixtures, no contradiction found in the part read (L1-40). boundary-audit has 7 candidate/legacy hits — read and check (likely audit vocabulary, not authoring modes). real-site-policy, test-evidence: not read in detail.

## docs/user/* (quickstart, install, permissions, privacy-policy, store-listing, README)
- quickstart.md L8-20 "Start FluxIQ: pnpm dev ... first-time setup ... open http://127.0.0.1:3000" and L23-42 "Pair your browser ... six-digit code" — P2 (user-facing pairing flow, fine until pairing is replaced by SDK credentials; mark for change if the extension moves to SDK connection).
- quickstart.md L58-63 "You add the key once, in the web app or in the extension ... In the extension, open Settings and find Model, or use the card in the empty chat" — conflicts with the 2026-11-27 rule that keys live in the panel for every client. Should say add the key in the panel.
- quickstart.md L94-108 "Automations live in a web automation project ... Create one first ... Automation Studio, Create project ... this project is not one" — P1/P4 (project-first model; creation belongs to the panel; the client shows projects).
- quickstart.md L118-127 "create an automation in Automation Studio ... New automation on the Automations tab" — P1.
- permissions.md L14 `tabs` "FluxIQ also tells your runtime which tab and address each step ran in"; privacy-policy.md L13-16, L35-36 "Open tabs ... your runtime sends a bounded, sanitized ..." — P4/P5 (accurate user-facing disclosure but names web concepts; update to "page view" wording and to the new model input).
- store-listing.md L15, L27-33 "Connects only to the FluxIQ runtime you run and pair" — P2 (also must allow hosted/cloud servers).
- install.md L7-16 "The runtime is two checkouts, FluxIQ Core and this repository, placed side by side", L127 "pull both checkouts" — P2 (no install of `@fluxiq/sdk` / `fluxiq` package; no hosted option).

## docs/architecture/extension-client.md (3502 lines)
- L3-5, L12-18, "The FluxIQ web extension is a client for FluxIQ's generic WebSocket gateway ... `clientType: "extension"`, `metadata.domainId: "web-automation"`" — P1/P2. L18-22 "FluxIQ owns durable projects, Automation Studio, recordings, normalization, policy generation" — P1.
- L59-110 Responsibilities: "connects to a local or hosted FluxIQ gateway URL", "reports browser, tab, and DOM state as FluxIQ `StateSnapshot` values", "lets the user pick one example item ... records an extraction", FluxIQ "maps domain-tagged client events into Automation Studio documents; chooses which actions to send" — P1/P2/P4.
- L152, L230, L765, L890, L1451-1491, L1553: panel UI opens chats and projects through Core conversation commands (`chat.open`, `open-conversation`, `panelConversationSend`, POST `/api/client-gateway/automation-studio-context`) — P1/P3 (chat-only door; chat must be a FluxNode wrapper).
- L2916-2945 "Page readiness and the kept look" (`runtime/look-reuse/`, "the look after an act is always a fresh capture"), L1223, L1730, L1814 — P5 (look as a model-facing concept). If `look` stays as an internal capture, rename ("capture") and drop the model-facing meaning.
- L1751-1762 `state-diff` — step diffs used for trial acts; P5 only if used for page delivery (they feed Core trial checks; confirm and label).
- L1995-2371 Recording Evidence, L2371-2746 Defining An Extraction, L2746-3247 Recording Proposals, L3247 Default Endpoint, L3342 Trace page capture, L3421 Recording-capture policy, L3465 Direct-request policy — P1 (recording/proposal doors) and P4. 33 mode/legacy hits, 21 gateway hits.
- Single FluxNode mention at L1506 (humanness).

## docs/architecture/page-evidence.md (1098 lines)
- L40, L98-99, L381 "The look (`web.dom.capture_snapshot`)", L554, L947, L1023 — P5 (look). L126, L242-258, L475-526 `web-state-diff.v3`, "reading a state diff", "step diff" — P5 only if it describes model delivery; as a trial verification diff it is domain-internal, relabel. L586 "never sends page differences, byte ..." — consistent with P5, keep. L7-8 "limits on the path to a model were removed ... No Limits On The Way To A Model" — P5: update to "current views with token-allowance previews".
- 17 mode/legacy hits and the whole document use page/element vocabulary — P4 applies to Core, not the web domain; keep web words here but align the doc with "environment node".

## docs/architecture/element-identity.md (625 lines)
- L1-4 "How an action finds the element it acts on", L22-37 "Level 2 — scoring", L120-122 "`normalizedScore` is below `TARGET_VETO_FLOOR`", L363-380 "Scoring (`identity/score.ts`) delegates to the web domain's browser-safe `createWebElementMatcher` ... The domain owns calibrated signal weights" — P4. Under the new rule the client only declares attributes and weights; Core scores and mints the ids; the model sees ids only. Rewrite the scoring section around `defineEnvironment`, rename "element" to "environment node" in the cross-repo contract (web domain internals may still say DOM element, labelled as such). 34 mode/legacy hits to review.

## docs/architecture/build-loop.md (827 lines)
- L88-104 "Core's single setting `FLUXIQ_AUTHORING_MODE`... Core's configured product default is `candidate` ... `legacy` by default ... Raw Core API requests that omit authoring mode retain legacy compatibility" (the L91-103 passage) — P1. One build path through FluxNode runs. Also L1-9 "when a FluxIQ build runs, writes and tests the steps of a Flow" is fine as the web side of the one build.

## docs/architecture/testing-facility.md (4655 lines)
- L1-8 "Automation generation uses the authored explicit-task created-Flow lane through the production instruction/chat contract" — P1/P3 (Lab must wrap FluxNode runs).
- L1643-1790 `FLUXIQ_AUTHORING_MODE`, `--authoring-mode candidate|project|legacy|answer-first`, `--llm-task create-flow`, `candidateOutcome.authoringMode`; L2180-2181, L2368, L4121, L4359-4363 `--authoring-mode answer-first` — P1. Drop the flag and mode matrix; the Lab runs FluxNodes (`pnpm lab fluxnode-host`, repository-layout.md L108).
- 102 mode/legacy hits, 13 gateway hits, 4 page-diff/budget hits: sweep. Document is far too large to maintain as authored docs; split and prune as part of the rewrite.

## docs/architecture/web-capabilities.md (1323 lines), dataset-captures.md, retained-extraction.md, browser-content-admission.md, sensitive-values.md, failure-taxonomy.md, release-packaging.md, repository-layout.md
- web-capabilities.md: `web.dom.*` capability list — P4 fine as the web environment's action list, but must be presented as that environment's `defineEnvironment` actions; 9 mode hits. dataset-captures.md L1-9 "`web.dom.extract_hierarchy` ... legacy `web.dom.extract` and `web.dom.extract_list`" and retained-extraction.md — P4/P5 wording only; consistent with "captured data is never previewed-limited". failure-taxonomy.md has one `look` hit (P5) and one WebSocket mention.
- repository-layout.md (985 lines): L94-125 FluxNode host lab section is the one correct description; the rest (gateway/web panel layout, `pnpm dev` domain setup) — P1/P4 sweep; 5 gateway hits.
- browser-content-admission.md, sensitive-values.md, release-packaging.md: no contradiction found beyond P2 wording ("approved client ... pairing").
- control-intent.md, frozen-node-reruns.md, recorded-offline-proof.md, web-script-examples.md: not read in detail (short).

---

# Part C. Cross-cutting rewrite list (for the lead)

1. Both root READMEs need a FluxNode-first rewrite and a real developer quick start (install `@fluxiq/sdk` and `fluxiq`; `fluxiq init` and `fluxiq dev`, or `FluxIQ.connect({ url, apiKey })` for hosted/self-hosted/cloud; model key in the panel; first `defineFluxNode`; `fluxiq.run`; read `run.status`, `run.outputs`, `run.path`, `run.cost`; attach an environment). The pieces exist in `docs/fluxnodes/README.md` and `packages/sdk/README.md`.
2. Retire or reframe as panel/transport internals: Core `docs/integrations/automation-studio-importing-repos.md`, `docs/integrations/client-gateway-websocket.md`, `docs/architecture/automation-studio/client-gateway.md` chat-command tables, `llm-flow-bootstrap.md` authoring-mode and project-agent sections, downstream `extension-client.md` recording/proposal sections, `testing-facility.md` authoring-mode matrix.
3. Add the missing pages: building an environment with `defineEnvironment`; building a client on the SDK and chat wrapper.
4. P5 text to change: Core `flow-authoring.md` L164-166, `llm-flow-bootstrap.md` L3915-3920 and the `look` step dispositions, `evidence-window.md` L45-52 and L241-262, `package-boundaries.md` L906-925; downstream `page-evidence.md` (look, "No Limits" heading) and `extension-client.md` L2916-2945.
5. Generated files (`framework-reference.md`, both copies) change only by `pnpm docs:reference`.

---

# Part D. Update after the docs pass (t1127, 2026-12-01)

The docs pass rewrote the READMEs and non-architecture docs listed in `reports/t1127-docs-pass.md`. Where today's code differs from what Parts A to C assumed:

- **Connection.** The hosted example is `FluxIQ.connect({ url, credential: { kind: "api-key", key } })`, not `{ url, apiKey }` (`apiKey` is a Node-only private-key option). The SDK takes `https://` anywhere and `http://` only on this computer, and it has **no** `allowUnencryptedConnection`. Only `createEnvironmentClient` has it, which also refuses the `api-key` credential today. `docs/architecture/environments.md` ("The SDK uses the same option name") and the plan's phase B decision say otherwise.
- **Spec fields are not environment-defined yet.** `runtime` is the environment definition's `runtime` field (not its `id`). `fluxNodeScopeSchema` validates only `sites`, `apps` and `acts`. Core checks `start` only for `web`.
- **Exports.** `registerEnvironment` comes from `fluxiq/automation`. `z` is not exported there, although a comment in `defineEnvironment`'s source says it is. `@fluxiq/client-gateway-websocket` still exports `FluxIQAutomationStudioWebSocketClient`, the recording facade. `registerRecordingDomain` still exists. The extension's recording messages (`client.start_recording` and the rest) are still live.
- **Web environment.** It is still the `web-automation` domain, not on `defineEnvironment`. `pnpm dev` still starts the panel with the web host module. `fluxiq dev` serves only the environment named by `FLUXIQ_HOST_MODULE`.
- **Keys.** The extension has no key entry: its key card opens the panel.
- **Adaptation switch.** The panel's AI Provider settings still show an Adaptation switch (`apps/web/src/features/automation-studio/settings/AiProviderSettingsSection.tsx`), but no FluxNode or Answer First code reads `adaptationMode`. The privacy policy no longer promises that switching it off stops provider calls.
- **Whole-page request.** A whole-page request exists (`domain/src/runtime/llm-evidence/full-page/`). The privacy policy now discloses that it includes hidden elements and their attributes.

Outcome: Done
Changed: C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/docs-inventory.md
Validation: not run (read-only inventory)
Not verified: Large Studio docs (llm-flow-bootstrap, automation-studio, client-gateway, testing-facility, extension-client) were sampled by grep and section heads, not read end to end; apps/web/e2e/README.md, deploy/cloud/README.md, patches/README.md, boundary-audit/real-site-policy/test-evidence READMEs and several short downstream docs were not read in detail; line numbers for grep-sampled hits are exact but the lists are representative, not exhaustive.
Report: C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/docs-inventory.md
Notes: Core's FluxNode docs and SDK README (the intended quick start) still use web-only fields (runtime "web", start URL, scope.sites) as the headline example, which P4 contradicts.
