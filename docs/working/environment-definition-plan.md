# Environment Definition Plan

Status: Active
Status detail: Phase 1 (t1113), reconcile across restarts (t1119), Phase 2 Unit 1 (t1134), Phase 2 Unit 2 (t1156 — full web cutover onto `defineEnvironment`/`registerEnvironment`), and Live Chrome Extension Waves 1–10 (`t1164`–`t1183`, Core `fluxiq@0.89.9`->`0.89.10`, 0 legacy `tN` IDs; GitHub/HN/YouTube PASS 2/2 with 0 A2 decisions, real-site fan-out drill-down implemented & verified) are merged to `dev`. Live Wave 11 paused pending Anthropic API credits — see [handoff-2026-12-06-chrome-extension-waves-1-10.md](./language-driven-flow-loop-plan/reports/handoff-2026-12-06-chrome-extension-waves-1-10.md). Phases 3–4 remain.
Created: 2026-11-30
Last updated: 2026-12-06
Owner: Senior supervisor agent
Scope: One `defineEnvironment` through which any environment (web, Android, desktop, custom) plugs into FluxIQ Core; a Core-owned, weight-declared identity system for environment nodes; Core-minted ids as the only identifier the model sees; then the web domain's move onto it and the removal of every web concept from Core's logical parts.
Paired document: ../!FluxIQ/docs/working/environment-definition-plan.md (t1113)
Related: [full-page-model-input-plan.md](./full-page-model-input-plan.md) (phase 0 audit: the move list; current view, previews and batches this builds on)

## Current State

- **Phase 2 runs in two units (lead, 2026-12-02), because t1131 edits the same domain folders. Unit 1 running as t1134 (`fxwork/t1134/`, map `briefs/t1134/_map.md` in its tree): Core hooks the web needs (15 of 25 missing), view gaps, act-only completion. Unit 2, the web cutover, is a new task after t1131 and unit 1 merge.** Unit 1 rulings: `core.full_page` keeps exactly what the web offers today, no new look tool; cover references stay (by the cover's Core id), since the model uses them to dismiss overlays. Scope of phase 2: the web onto `defineEnvironment` (Core-minted ids, the domain's handles, scorer and renderer go), `$row` bindings, act-only completion, the offline act guard and the `controlIntent` companion t1125 found. No backward compatibility; no multi-environment serving.
- **The user's direction (2026-11-30), recorded in both AGENTS.md files:**
  1. "we need to completely remove ALL mentions of web related stuff from core ... this will be used on many platforms such as mobile, pc, and other custom clients"; "Core should really be able to autoamte ANY environment! Given simply the input environment data ..., available output actions, results from actions, and input->output mappings for the recording".
  2. Scope: "when i said any mention of web i meant in the logical core parts obviously not the control panel".
  3. "I want you to 100% implement the define environment shape today."
  4. "a GENERALIZED point scoring system for environmental nodes (elements, data pieces, etc), where the client inputs the attributes (such as text, xpath, or whatever else) and the core generates a hash id ... clients will need to be able to define all of the weights for each attribute type, and the model should ONLY see an id next to each environmental node. Also i want to standardize this language of node rather than element."
  5. "teh android client is just an exaple for now, but later we will": no Android host is built now; it appears as a documented example only.
  6. The same day: "the point scoring matching algo is in core BUT the client is repsonsible for defining envrionmentnodes and the llm DOES NOT see the raw data, but rather just IDs & available actions to interact with envrionment nodes". Each node therefore carries the actions that apply to it, and the model view shows id, what a person sees and those actions, never the identity attributes (sent to the t1113 supervisor 2026-11-30).
  7. Then: "when defining the environment, the CLIENT should determinie which envrionmentnode attributes a model sees. For instance web client would want visibleText visible to LLM." All node data is now attributes; the definition's `attributes` table gives each one a matching weight and an opt-in `showToModel` (with `modelFormat`), replacing the fixed role/text/value fields (sent to the t1113 supervisor the same day).
  8. Then, asked: "when building flows automatically and all that, the state based engine for automated iteration of flow building and testing works with fluxnodes in the exact same way on web as any otehr client right?" Lead's answer: that is the requirement and not yet true. The build loop parses web addresses for task keys and scope, the offline simulation finds targets through the web domain's resolver, the build and repair guidance teaches web, and a FluxNode's runtime-to-environment selection is untraced. Phase 1 acceptance 7 now proves parity on the made-up environment, and phases 2 to 4 remove the web-only pieces.
  9. And: "in fact the web client should just be using fluxnodes in general right?" Lead's answer: yes. A chat request becomes a FluxNode run (goal from the message, start at the current view, scope the current target, outputs only when asked), so every client has one path for build, test, simulation, save and replay. Phase 2 carries the change.
  10. On 2026-12-02, about a phase 5 for environments with no node tree (screenshots and coordinate targets), which a lead had added: "i never asked for screenshot based detection. REmove that from plan for now unless you can cite a reason that would be genuinely useful for mvp". The lead found no MVP reason (every MVP page has a DOM the node tree covers), so the phase is removed. Do not plan screenshot or coordinate targets unless the user asks. The user then gave the principle (now in both AGENTS.md files): "the point is that devs/official client handle tthe inputs and outputs (via client) and we handle that automation in core with what is presented" "via a standardized data structure (environment nodes for instance)". A client turns what it shows into environment nodes; Core never perceives an environment itself.
- **Path map (read-only agent, 2026-11-30; the lead verified the three load-bearing claims):**
  - **One engine already, two doors.** The chat (`flow-bootstrap-requests/generate.ts:132`) and the FluxNode runner (`fluxnode/run-fluxnode.ts`) are the only production callers of `generateFlowBootstrapAdaptation`, the Answer First entry, which has been the default authoring mode since 2026-11-27 (`authoring-mode.ts:52`).
  - **What differs between the doors:**
    - goal: the person's words, or the spec's goal with its inputs filled in;
    - start;
    - scope: the chat's `taskActs` plus its one permission question, or the spec's `acts` and `sites`;
    - outputs and check: the judge alone for chat, or a typed check plus the judge for a FluxNode;
    - task key: words plus origin, or name plus spec hash;
    - where the Flow is saved: the person's project, or the FluxNodes owner project.
  - **Chat only:** message interpretation, the known-task shortcut, thread read-back, run again and carry on, the chat permission question.
  - **FluxNode only:** spec registration, idempotency, act scope, secrets, run events, pins and managed hosts; FluxNode runs are kept in memory only.
  - **Runtime selection:** `AutomationStudioRuntimeBundles` has no production caller (lead checked). A FluxNode's `runtime` is only compared with the process's single bound domain, so one process serves one environment today.
  - **Simulation and drafting:** offline simulation, trials and the framework-drafted Flow run only in older non-default modes (`offline-first`, `offline-trial`, `candidate-trial`, `project`), per the map, which did not trace them in detail. The default Answer First attempt does exploration, repair, replay and zero-call reuse inside itself. Read against the user's rules "One live exploration, then simulation" (2026-11-03) and "The framework drafts the Flow" (2026-11-25, recorded as not built), this is a gap, to be traced before phase 2 relies on simulation.
- **Phase 1 is built and merged (t1113, 2026-12-01).** The lead's independent review found defects in id continuity, secret handling, what reaches the model, and permission checks; two fix rounds fixed each at its root, from a failing test, and the lead re-ran every review probe against the result (all safe). As built:
  - An id is kept only while no exact weighted attribute or weightless `idFrom` value differs between views.
  - One whole-token text screen (`@fluxiq/contracts/environment-nodes`) withholds whole any text that names a value the model is not shown, on live, replay, the dispatcher and failure records; the client screens its own result text the same way.
  - Model text from identity records comes only from Core's typed records; anything record-like is withheld whole.
  - The environment client sends to `wss:`/`https:` anywhere and `ws:`/`http:` only to loopback.
  - An interrupted act that cannot be lasting is a retryable failure that did nothing; a lasting one stays unknown.
  - `server.retire_commands` replaces the reconcile count limits.
  - The saved-Flow dispatcher shares the live consequence function, and replay refuses a re-find that lands anywhere but the approved target.
- **The attribute flag stays `showToModel` (user, 2026-12-01):** "Yes keep showto model", answering whether to rename it `showToLLM`.
- **Lead's decisions on round 2's open points (2026-12-01), not the user's words:**
  - A hidden value needs at least three letters or digits before the model-text value screen holds it. Secret values never reach Core's stores, and the live client-text screen has no floor.
  - Saved records gain no marker key: the closed `{ attributes }` shape is the typed record.
  - A weighted flag or counter that changes gives its node a new id. The docs tell authors to declare `compare` or give it no weight.
- **Reconcile state is right across restarts (t1119, merged 2026-12-01).** Before it, the web's session storage claimed to be durable but empties when the browser closes, so a lasting act in flight then could be made again (this predates t1113). Now:
  - **The client side:**
    - a client vouches for `not_seen` only for sessions its own storage recorded;
    - a lasting act runs only after its received mark and in-flight record are kept, and is refused as unacted when they cannot be;
    - each command is tagged with the session it arrived on.
  - **Core's declaration and acknowledgement:**
    - Core declares at each session start what it may still ask about (`server.outstanding_commands`);
    - the client acknowledges what it forgot (`client.commands_forgotten`), through an ordered send that never overtakes a queued result.
  - **What Core keeps:**
    - Core keeps a route while its command is open, and a late-result record until the client acknowledges, with no count limit;
    - an answered command is dropped at once.
  - **Other changes:**
    - the `durable` flag is gone;
    - the environment client has the `allowUnencryptedConnection` opt-in, never with an API key.
  - **Review:** an independent adversarial review and re-review (held outside the repositories) found four defects, one new defect in the fix round and five nits. All are fixed, and every probe comes out safe.
  - **Lead's decisions:**
    - an older client that never acknowledges keeps its timed-out commands while it is registered;
    - the acknowledgement is untraced;
    - two installations sharing one client id are not supported.
- **Earlier phase 1 summary.** Core has `defineEnvironment`, `registerEnvironment`, the identity engine (client weights, `n…` ids kept across views, retired ids refused, ambiguity refused), the view (only `showToModel` attributes plus each node's actions), `fluxiq.runtimeBundles`, `createEnvironmentClient` and `createTestEnvironmentClient`, and default-export host modules in both loaders. A made-up kiosk environment's FluxNode ran through the same FluxNode runner and Answer First path the web uses: explored to `achieved`, then replayed by identity after every control moved with 0 decisions (0 calls with `judge: "off"`). The web scorer's 8 fixtures pick the same candidate through Core's engine. The 16 web-only pieces the parity run passed through are tabled in `environment-definition-plan/reports/phase1/w5a-parity-proof.md` for phases 2 to 4. Supervisor report: `environment-definition-plan/reports/phase1-supervisor.md`.
- **Lead's answers to phase 1's open questions (2026-11-30), not the user's words:**
  1. A replay with the judge on still pays one judge call, as the web does today. Unchanged here: `judge` becomes an ordinary setting under the fluxnode-only plan's phase E, so a person or a FluxNode can turn it off for a proven Flow.
  2. An act-only task must call `core.set_result_processing` with `process: null` before Core accepts its completion. Moved to phase 2: a task that asks for no data finishes without that call, since chat requests become FluxNode runs and most of them only act.
  3. Kept: a candidate that shares no weighted attribute with the saved node is never that node, nor its rival.
  4. Kept: `compare` is inferred from each value, so an author whose values can change kind (3 and "3") declares `compare`. The phase D docs pass says so.
  5. Kept: a short changing label keeps its id only when stable attributes carry enough weight (`"Total 12.50"` to `"Total 14.00"` scores 0.324 against 0.35 under the kiosk weights). The docs advise giving stable attributes weight.
  6. Done in t1113: `z` is re-exported from `@fluxiq/contracts/environment-nodes` (and already from `fluxiq/automation`), the examples import it from FluxIQ, and the client fixture no longer reaches into contracts' `node_modules`. An author's own zod 4 cannot then break action parameters.
  7. A node parameter bound to `$row` is refused for now. Phase 2 needs it (the web's row-bound steps), so it is a phase 2 requirement.
- **Hand-overs to t1114 (sent 2026-11-30):** delete t1113's temporary `framework/environments/permission/act-consequences.ts` for t1114's exported table (T2); replace the local `FluxIQServerConnection` in `client-gateway-websocket/src/environment-client/` with the contracts type; call `environmentScopeAllows` and the `scope.start` check at FluxNode start, failing closed (T1).
- **Core dev defect found while verifying (not t1113's):** `packages/contracts/src/tests/runtime.test.ts` "independently importable boundary" fails on Core dev since t1106 (`f506cae45`), because `records.ts` re-exports `dataset-captures/digest.ts`, which imports `@noble/hashes`. Fixed as its own change, t1115, which lands before t1113: the digest moves to its own entry, `@fluxiq/contracts/dataset-capture-digest`, and the dependency-free JSON helpers the records entry needs move to `fluxnode/json-portable/` (contracts 0.32.0). t1113 takes the next contracts minor when it merges.

## Why The Web Domain Moves In Phase 2, Not Today

Today the web domain mints the ids the model sees (`tN`, `domain/src/runtime/llm-evidence/stable-handles.ts`) inside a 35,000-line page pipeline (`domain/src/runtime/llm-evidence/`), and tool rejection, plan resolution, retained-list ranges and Core's published-handle check all read that spelling. Moving it changes what the model receives on every web run, so it needs the offline replay on the eight recorded real pages (`fxwork/recorded-evidence/t1102-phase1b/`) and a reviewed live run before it can be accepted. Phase 1 builds and proves the destination; phase 2 moves web onto it whole, with no second path left behind.

## Design (frozen for phase 1; changes go through the lead)

### Words

- **Environment node** is anything in an environment the model can see, act on or read: a control, a text, a list row, a data piece. Code says `EnvironmentNode`; docs say "environment node".
- Never bare "node" for it: FluxIQ already uses node for a Flow's steps (action, data and native nodes) and for FluxNode. New code and text never say "element" for it.

### Public API (Core, exported from `fluxiq/automation`)

```ts
export function defineEnvironment<A extends EnvironmentActions>(definition: EnvironmentDefinition<A>): Environment<A>;
export function registerEnvironment(fluxiq: FluxIQ, environment: Environment): void;
export function environmentNodeId(): ZodType<string>;   // marks an action parameter as an environment node id

export type EnvironmentDefinition<A extends EnvironmentActions> = {
  id: string;                         // also the domain id, e.g. "android"
  title: string;
  runtime: string;                    // the FluxNode runtime id it serves, e.g. "android" (one per environment; lead, 2026-11-30)
  attributes: EnvironmentNodeAttributes; // every attribute: its matching weight and whether the model sees it
  identity: EnvironmentNodeIdentity;  // which attributes form the id, and the match thresholds
  actions: A;                         // what can be done
  recording?: Record<string, EnvironmentRecordingMapper>; // a person's recorded act -> an action call
  result?: (reply: EnvironmentActionReply) => EnvironmentActionResult; // default reads payload.view / payload.data
  lastingAct?: (call: EnvironmentActionCall) => FluxNodeActClass | undefined; // per call: a tap on "Send" is "send"
  scope?: {
    start?: (start: string) => true | string;                       // validates a FluxNode's start
    allows?: (view: EnvironmentView, scope: FluxNodeScope) => boolean; // is this view inside the node's scope
  };
  guidance: { instructions: string; examples?: readonly string[] }; // the environment's own model guidance
  words: { view: string; node: string };  // nouns for Core's own text with no model call: "screen", "control"
};

export type EnvironmentActions = Record<string, EnvironmentAction>;
export type EnvironmentAction = {
  description: string;                 // what the model reads
  params: ZodObject<ZodRawShape>;      // node-id parameters use environmentNodeId()
  returns?: "view" | "data";           // default "view"
  lasting?: FluxNodeActClass;          // when the action itself is lasting, whatever it targets
};
export type EnvironmentRecordingMapper = (event: EnvironmentRecordingEvent) =>
  { action: string; params: Record<string, JsonValue | EnvironmentNode> } | null;
export type EnvironmentActionCall = { action: string; params: JsonObject; nodes: Record<string, EnvironmentNodeAttributeMap> };
// nodes: each node-id parameter's full non-secret attributes (environment code, never the model)

export type EnvironmentNodeAttributes = Record<string, {
  weight?: number;                    // how much it counts toward "the same node"; absent or 0 = not used for matching
  compare?: EnvironmentNodeCompare;   // inferred from the value when omitted
  showToModel?: boolean;             // the model sees it; absent or false = never
  modelFormat?: "named" | "value" | "quoted"; // when shown: name="value" (default), the value alone, or "value"
}>;
```

The client decides what the model sees (user, 2026-11-30: "when defining the environment, the CLIENT should determinie which envrionmentnode attributes a model sees. For instance web client would want visibleText visible to LLM."). Visibility is opt-in: an attribute without `showToModel`, and every undeclared attribute, never reaches the model.

### On the wire (contracts, portable)

```ts
export type EnvironmentNode = {
  ref: string;                 // the client's own pointer; never shown, never part of identity
  attributes: Record<string, EnvironmentNodeAttributeValue>; // all node data; the definition says what each is for
  secret?: readonly string[];  // attribute names secret on this node: never shown, hashed or stored
  actions?: readonly string[]; // which declared actions apply to this node; always shown
  children?: EnvironmentNode[];
};
export type EnvironmentNodeAttributeValue =
  | string | number | boolean | readonly string[] | Readonly<Record<string, string>>
  | { x: number; y: number; width: number; height: number };
export type EnvironmentView = { nodes: EnvironmentNode[]; settled: boolean; context?: Record<string, string> };
```

- Client to Core: `client.state_update { state: { view }, metadata: { domainId, inputId: "<id>.view" } }`; `client.action_result { commandId, status, payload: { view?, data? } }`; `client.recording_event { domainId, eventType, payload }`.
- Core to client: `server.execute_action { actionType: "<id>.<action>", target: { ref }, parameters }`. Node-id parameters arrive as the client's own refs, so a client never handles Core's ids.
- Settling is the client's report (`settled`), never a fixed wait in Core.

### Identity

```ts
export type EnvironmentNodeIdentity = {
  idFrom: readonly string[];      // attributes hashed into a node's id, in this order
  sameNodeAt?: number;            // least normalized score for "the same node"
  ambiguousWithin?: number;       // a runner-up this close means ambiguous: refuse, never guess
};
export type EnvironmentNodeCompare = "exact" | "loose" | "text" | "path" | "set" | "pairs" | "bounds";
```

- **Comparisons** generalize the web scorer (`domain/src/element-fingerprint/matcher.ts`): `exact` (stable ids; a mismatch contradicts), `loose` (kinds and roles), `text` (normalized; containment; word overlap; low similarity counts against), `path` (structural path similarity), `set` (overlap of lists), `pairs` (share of matching key/value pairs), `bounds` (position and size closeness). An attribute missing on either side adds nothing. Exact constants are carried over from the web scorer so phase 2 reproduces today's decisions.
- **Weights.** The score is the sum of weight times similarity over the weighted attributes the SAVED node has, divided by the sum of those weights: a candidate missing one scores 0 for it, and an attribute only the candidate has adds nothing (lead's correction, 2026-11-30: the first formula, which skipped attributes missing on either side, let a node sharing only its role score 1.0; W2b's tests and W6's web equivalence caught it; this is how the web scorer works).
- **Ids.** `n` plus lowercase base32 of a portable hash of the environment id and the `idFrom` values; at least four characters, lengthened on a collision within the run. Identical identity keys in one view are told apart by occurrence order.
- **The same node across views in one run.** An unchanged key keeps its id. Otherwise the new node is scored against the previous view's unmatched nodes, and an unambiguous match at or above `sameNodeAt` inherits the id, so a changed counter or label keeps its id. A node that is gone retires its id for the rest of the run, and a call naming a retired id is refused as gone.
- **Replay.** A saved step stores the target's full identity attributes (never secret values), not its id. Replay scores the view and acts on the unambiguous best match, with no model call; otherwise the step fails into the existing recovery (re-find from the source step).
- **One scorer.** Core's existing neutral `createElementMatcher` is rebuilt on this engine (its tests unchanged), so Core has one scoring implementation. Its rename to environment-node words is phase 3.

### What the model sees

- One line per environment node with something to show: its id, each shown attribute present on it in the definition's declared order, then its actions, e.g. `[n4f2] button "Send" · tap` and `[n9fa] text field "Message" value="" · type, tap` for `role: { showToModel: true, modelFormat: "value" }`, `text: { showToModel: true, modelFormat: "quoted" }`, `value: { showToModel: true }`. Nesting by indentation; a node with nothing to show and one child is folded into it. Attributes without `showToModel`, secret attributes and refs never appear.
- A call naming a node that does not list that action is refused before anything reaches the client, and the model is told why.
- Attributes a node sends that the definition does not declare are kept with its fingerprint at weight 0 and never shown, so weights and visibility can change without recapture; secret attributes are never stored, hashed or shown.
- A long run of repeated siblings is shown whole while the view fits the model-view token allowance; past it, the first records, an explicit captured/shown count, and a `core.show_more` range request. Captured data is never cut (full-page plan rule).
- Each action is a registered node the model runs through Core's existing `core.run_node`, the same path the web's actions take, so drafting, batches and replay are one path for every client (lead, 2026-11-30); a node-id parameter accepts only an id shown in the current view. Batches (full-page plan D8), permissions and retries work unchanged.

### Developer experience (user, 2026-11-30)

"Programmers should be able to easily define their envrionments, automate specific tasks, etc". So an environment is one package with three short parts, and the defaults carry the rest:

- **The definition** (`defineEnvironment`) is shared by the host and the client.
- **The host module** default-exports it: a package's `fluxiqHostModule` may `export default` an `Environment`, and Core registers it. No hand-written registration. `registerEnvironment(fluxiq, env)` stays for programs that build their own host.
- **The client** uses `createEnvironmentClient(environment, { url, pairingToken, capture, perform, record? })` from `@fluxiq/client-gateway-websocket`. It handles hello, pairing, reconnects, view updates, executing actions on refs, results and recording events, and checks nodes against the definition (declared actions only, secrets never sent as shown values).
- **Testing without a device:** `createTestEnvironmentClient(environment, { screens, on })` is an in-memory client driven by recorded views and transition rules. It is the phase 1 proof's client and a public helper for testing FluxNodes provider-free.
- **Defaults.** `compare` may be omitted and is inferred from the attribute's value: a string is `text`, a list `set`, a map `pairs`, a box `bounds`, a number or boolean `exact`. `weight` is the client's own call (absent means the attribute is not used for matching), and so is `showToModel` (absent means the model never sees it; user, 2026-11-30: "it should be a clearer var name like showToLLM or something", named for Core's "model" vocabulary). `result` and `words` have defaults.
- **Scope fails closed.** A FluxNode whose scope restricts where it may run only runs on an environment that declares `scope.allows`.

### What `registerEnvironment` compiles into (internal; the six registrations stay Core's plumbing)

`registerDomain` (view input with role "state", recording inputs with role "action" mapped to outputs, outputs with safety from `lasting`), `registerDomainIo` (view stream; action outputs dispatched through the client gateway), `registerRecordingDomain` (events from `recording`), the native node runtime bundle (one implementation per action; `elementMatcher` from `identity`), the runtime adapter, `bindLlmEvidenceRuntime` (tools, the view, `guidance`), and one runtime bundle for its `runtime` in `fluxiq.runtimeBundles`.

## Phases

### Phase 1: The destination, proven provider-free (today)
- W1 contracts: the wire types and identity declaration in `packages/contracts`.
- W2 identity engine: comparisons, ids, continuity, ambiguity, secrets; `createElementMatcher` rebuilt on it.
- W3 view: node tree to model text, folding, ids, previews and show-more, stale-id refusal.
- W4 `defineEnvironment` and `registerEnvironment`: the compile step above.
- W5 proof and docs: a made-up environment in Core tests and `docs/architecture/environments.md`, plus an Android example in `docs/fluxnodes/` marked as an example.
- W6 downstream: an equivalence test scoring the web scorer's own fixtures through Core's engine with a web identity declaration.
- W7 developer experience: `createEnvironmentClient` and `createTestEnvironmentClient` in `@fluxiq/client-gateway-websocket`, the default-export host module, `compare` inference and fail-closed scope. W5's proof uses the test client, and its docs walk from setup to running FluxNodes.
- Order: W1, then W2 and W3 together, then W4, then W7, then W5; W6 after W2.

### Phase 2: The web domain onto `defineEnvironment`, and every client onto FluxNodes
- Capture produces environment node trees with identity attributes; Core mints the ids and renders the view; `tN` handles, the web scorer and the domain's renderer go.
- The extension's chat creates FluxNode runs: one path for every client, and the chat's own call into the build entry goes. From the path map, that takes:
  1. a spec the chat writes from its reading of the message: the goal from the person's words, the start at the current view, the scope from `taskActs`, the runtime from the environment, and outputs only when asked (with none, the run is judged alone, as chat is today);
  2. FluxNode Flows saved in the project they are run for (the person's own, shown in the panel), not only in the FluxNodes owner project (lead's decision);
  3. thread read-back, run again, carry on and the person-needed card pointed at the FluxNode's Flow and its `person_needed` events, with the chat answering them;
  4. FluxNode runs persisted, not held only in memory, so the chat's history survives a restart;
  5. a stable canonical name from the person's words, so "the same request runs with zero calls" holds under name plus spec hash.
- The offline simulation resolves targets through Core's identity engine on recorded environment views, not a domain resolver. One process serving several environments at once (a FluxNode's `runtime` choosing among registered ones) waits until a second environment exists: the MVP has only the web (cut 2026-12-02, approved by the user).
- Node parameters bound to `$row` (refused in phase 1), so row-bound steps work for every environment.
- A task that asks for no data completes without a `core.set_result_processing` call (phase 1 found act-only tasks must send `process: null`).
- Before any of this relies on simulation: trace whether the default Answer First attempt runs the offline simulation and the framework draft the user's rules call for, and if not, bring them into it.
- Proof: the eight recorded real pages render with no lost text or controls and comparable estimated tokens; the extension and domain suites; one reviewed live run.

### Phase 3: Words and public contracts
- Element to environment node across Core (`ElementFingerprint`, `elementMatcher`, `StateElementKind`, the `selector` kind to an opaque locator). No converter for Flows saved under the old names: nobody outside uses FluxIQ yet, so saved test Flows re-explore once (the user, 2026-12-02: "no backwards compatability").
- Public contracts (compatibility note and version bumps): FluxNode scope and start owned by the environment (`sites` and `checkWebStart` leave Core; `apps` is enforced), task results without `{site, pages}`, no `server.set_active_tab`, open client types.
- **A FluxNode names its environment, not a second string (user, 2026-12-02: the README's `runtime` is "just an arbitrary string, and its not clear where that even comes from till you scroll down").** `runtime` becomes `environment` in the FluxNode spec, SDK and HTTP API; `defineFluxNode` takes the environment definition (`environment: kiosk`) or its id; `defineEnvironment` has one name, `id`, and the separate `runtime` goes. The web-only rules in the contract (`scope.sites`, `checkWebStart`, `FLUXNODE_KNOWN_RUNTIMES`) leave with it. Pre-launch, so no alias for `runtime`. Lead's design, for the user to veto. The README (t1136) already uses `runtime: kiosk.runtime`; update it and every page in the same unit.

### Phase 4: The rest of the phase 0 audit
- The 24 logic moves and 27 renames; Core's model guidance becomes neutral, with the web guidance moved into the web environment's `guidance`, proved by the web model input staying the same on recorded runs; Core test fixtures recorded from web runs replaced by the made-up environment; `web-vocabulary` ratcheted to zero.

## Phase 1 Acceptance (provider-free)

1. Identity tests: every comparison kind; ids stable across runs; collisions; a changed label keeps its id; a removed node's id is retired and refused; reordering; ambiguity refused; secrets never hashed or shown.
2. Core's existing target-matching tests pass unchanged on the rebuilt scorer.
3. W6: the web scorer's fixtures pick the same best candidate through Core's engine; any difference is reported with its cause.
4. View tests: ids on every shown node; no attribute or ref shown; folding; collapse only past the allowance with explicit counts; show-more ranges; stale ids refused.
5. End to end with the made-up environment and a scripted model: a FluxNode on its runtime runs to `achieved`; a lasting action takes the permission path; a recorded act maps to the right action; a replay after the target moves finds it by identity with zero model calls.
6. The new areas add no web term (`web-vocabulary`), and both structure audits pass without baseline growth; typecheck of each touched package.
7. Parity: the made-up environment's FluxNode goes through Core's real build engine, the same one the web uses (exploration, the framework-drafted Flow, a judged whole run, later attempts with zero model calls), not a test-only path. Every place that engine needed a web-only piece to do so is listed in the report with file and line. Those are phase 2 to 4 work, not worked around.

## Risks

- **A generic scorer could change web matching.** W6 measures it before phase 2 relies on it.
- **Two ways to plug in until phase 2.** The six registrations are Core's internal plumbing that `registerEnvironment` compiles into; only the web domain still calls them directly, and phase 2 ends that.
- **Hash ids for look-alike nodes.** Ten identical "Add" buttons share a key; occurrence order separates them in a view, and continuity scoring with `path` or `bounds` keeps each id attached across views.

## Work Ledger

### 2026-12-06 - Phase 2 Unit 2 merged (t1156, web domain and extension cutover onto `defineEnvironment`)
- Owner: `t1156` sub-supervisor (7 workers, 0 escalations); lead (Core `dev` + WebExt `dev` merges, `act-only.test.ts` update, `fluxiq@0.89.0` bump, independent verification, integration). Report: `docs/working/environment-definition-plan/reports/t1156-unit2-supervisor.md`.
- Changed: Downstream cut `domain/src` and `apps/extension/src` exclusively onto `registerEnvironment(fluxiq, webEnvironment)` with Core-minted `n…` IDs (`1,505` files changed, `+13,318 / -123,398` lines; legacy `tN` handles, on-page scorer, domain renderer, and `llm-evidence` deleted); Core merged `cc5a79757` (`fluxiq@0.89.0`).
- Validation: Core `typecheck-changed` -> `49 files, 0 errors`, `vitest-groups --groups=parallel,real-sql` -> `parallel` 6 files `49/49` (`no-web-words.test.ts` `2/2`), `real-sql` 4 files `12/12`, `structure-audit` -> `passed (475 warning(s), 1134 baselined)`; Downstream `typecheck-changed` -> `263 file(s) in 3 project(s), 0 error(s)`, `DOMAIN_TEST_BUILD_LABEL=t1156lead node domain/scripts/test-domain.mjs` -> exit 0 (`478/478`), `scripts/environment-proof/index.mjs --core dist` -> exit 0 (`0/0/0` across all 8 pages), `pnpm --filter @fluxiq-web-extension/extension build` -> exit 0, `node scripts/structure-audit.mjs` -> `passed (178 warning(s), 482 baselined)`.

### 2026-11-30 - Planned on the user's instruction
- Changed: AGENTS.md in both repositories (the user's rules, in their words); this document.
- Validation: not validated: plan only. Phase 1 dispatched the same day.

### 2026-11-30 - Phase 1 verified by the lead (t1113)
- Changed: Core and downstream `task/t1113-environment-definition` (committed and pushed; not yet merged, waiting on the lead's independent review); this document (answers to phase 1's open questions, phase 2 additions).
- Validation: in `fxwork/t1113/!FluxIQ/packages/fluxiq`, `pnpm.cmd exec vitest run src/framework/environments src/framework/tests/environment-fluxnode-parity.test.ts src/tests/environment-host-module.test.ts src/runtime/environment-nodes src/runtime/target-matching src/platform/panel/host-modules` -> "Test Files 31 passed (31), Tests 159 passed (159)"; the matcher's other callers (`output-dispatch/tests/prepare-action.test.ts`, `automation-service/tests/{native-node-runtime,io-bridge,io-policy}.test.ts`, `runtime/native-nodes`, `runtime/output-dispatch`) -> "4 passed, 87 passed"; `client-gateway-websocket` `vitest run` -> "33 passed, 248 passed"; contracts `vitest run src/environment-nodes` -> "6 passed, 23 passed"; contracts whole `vitest run` -> 1 failed of 1260, `src/tests/runtime.test.ts`, which fails identically on Core dev `5206f4085` (pre-existing, t1106); downstream `DOMAIN_TEST_BUILD_LABEL=t1113-lead node scripts/test-domain.mjs element-fingerprint/tests` -> "# pass 34, # fail 0"; `FLUXIQ_BUILD_FORCE=1 pnpm.cmd --filter @fluxiq/contracts check` and `--filter @fluxiq/client-gateway-websocket check` -> exit 0; `fluxiq` check -> exit 0 (stamp reuse); `node scripts/structure-audit.mjs` -> Core "passed (591 warning(s), 1747 baselined)", downstream "passed (267 warning(s), 579 baselined)".

### 2026-11-30 - Core dev contracts boundary fixed (t1115)

- Owner: worker (contracts and Core importers), lead (extension importers, encoding repair, verification).
- Changed: Core `packages/contracts` (digest to `@fluxiq/contracts/dataset-capture-digest`, dependency-free JSON helpers to `fluxnode/json-portable/`, 0.32.0), the three Core importers, `docs/architecture/automation-studio/dataset-captures.md`; downstream `apps/extension/src/content/extraction/{capture-stream/stream.ts,hierarchy/snapshot.ts}`, which the worker's brief did not cover and which imported the digest from the old entry. Report: `environment-definition-plan/reports/t1115-contracts-records-boundary.md`.
- Found while verifying: `ed147b910` (t1106) had decoded and re-encoded several characters, so `WEB_AUTOMATION_EXTRACT_LINE_SEPARATOR` was a middle dot encoded three times over, which every joined multi-line read showed between its lines; two reader tests compared corrupted text with corrupted text. Restored exactly in both repositories (downstream 6 lines, Core 12), from the pre-corruption versions. A structure-audit rule refusing such text follows as t1116, so it cannot recur.
- Validation: contracts `vitest run` -> "141 passed, 1254 passed" (worker, boundary test included); extension `pnpm build` against the rebuilt t1115 Core -> chrome, firefox and e2e-chromium "verified 26 files"; `node scripts/test-extension.mjs content/extraction` -> "# tests 619, # pass 619, # fail 0" (618 of 619 before the separator repair); domain `node scripts/test-domain.mjs actions/extraction` -> "# pass 113, # fail 0"; Core `vitest run .../instructed-acts/tests/check.test.ts` -> "50 passed"; structure audits -> Core "passed (590 warning(s), 1747 baselined)", downstream "passed (267 warning(s), 579 baselined)".
- Not a t1115 regression: `capture-readback/tests/readback.test.ts` "reaches all 10002 source records" times out at 60 s with the machine at 100% CPU, identically on the unchanged shared Core (63.2 s against 62.0 s). It is rechecked on the next full sweep on an idle machine; its timeout is not raised.

### 2026-11-30 - Text-encoding guard and a stale For Each test (t1116)

- Owner: worker (the rule, its tests, the mirror, the report fixes), lead (verification, wording, the For Each test).
- Changed: Core `scripts/structure-audit/rules/text-encoding/{text-encoding.rule.mjs,tests/text-encoding.test.mjs}` and its entry in `docs/architecture/code-structure.md`; the same two files mirrored here; eight lines in seven old reports (six dashes restored, two quoted corrupted sequences written as code points). Brief and report: `environment-definition-plan/{briefs,reports}/t1116-encoding-guard.md`.
- The rule fails any line of a tracked text file holding UTF-8 that was decoded as cp1252 and saved again, with no baseline and no allow list; t1115 had found such text on dev twice (October and 2026-11-28).
- Also fixed: Core's `draft-from-flow.test.ts` expected a For Each `stopAfter` of 10,001 to be refused, but t1106 (`bc7be576c`) removed the 10,000-row ceiling under the no-arbitrary-limit rule, so it failed on Core dev. The case now asserts that 10,001 reads back as the repeat's most.
- Validation: Core `pnpm structure:test` -> "# tests 359, # pass 359, # fail 0"; extension `pnpm structure:test` -> "# pass 359, # fail 0"; `node scripts/structure-audit.mjs` -> Core "passed (590 warning(s), 1747 baselined)", extension "passed (267 warning(s), 579 baselined)"; `node scripts/check/core-mirror.mjs` -> "1 mirror set(s) match ... structure-audit (90 files)"; lead probe: a corrupted line planted in a Markdown doc and a `.ts` file in each repository -> `FAIL [text-encoding]` naming both, then `passed` after restoring; Core `vitest run src/runtime/llm/node-tools/tests/draft-from-flow.test.ts` -> "40 passed" (failed 1 of 39 on Core dev before).

### 2026-12-01 - Phase 1 merged after two review fix rounds (t1113)

- Owner: phase 1 sub-supervisor and its workers (both rounds); lead (independent review, re-review, decisions, verification, the missing browser bundle entry). Round 2 briefs and reports: `environment-definition-plan/{briefs,reports}/phase1-fixes-2/`, supervisor report `reports/phase1-fixes-2-supervisor.md`.
- Changed: Core contracts (0.33.0), client-gateway-websocket (0.6.0) and fluxiq (0.65.0) environment areas and command reconcile; downstream `apps/extension/src/background/connection/**`, `domain/src/client/interrupted-action/dispatch-reading.ts`, `docs/architecture/extension-client.md`. Also on Core dev (`da86f5928`): `packages/contracts/src/dataset-capture-digest.ts` listed as a browser bundle entry, which t1115 had left out, so the extension check failed.
- Validation: run by the lead on the branches with both dev branches merged in.
  - The review's probes and their variants, re-run against the result: all safe.
  - contracts `vitest run` -> "150 passed, 1306 passed"; client-gateway-websocket `vitest run src` -> "37 passed, 290 passed".
  - fluxiq `vitest run --changed origin/dev` -> "30 failed | 2992 passed | 3 skipped (3025)", the same 30 files, test for test (55), that fail on Core dev and belong to t1117 and t1114, none only on t1113.
  - Core `node scripts/structure-audit.mjs` -> "passed (591 warning(s), 1747 baselined)", text-encoding rule included.
  - Core libraries rebuilt (exit 0); downstream `pnpm --filter @fluxiq-web-extension/domain check` -> exit 0 and `--filter @fluxiq-web-extension/extension check` -> exit 0, both built fresh.
  - Domain `test-domain.mjs element-fingerprint/tests client/interrupted-action client/reconcile src/client/` -> "# pass 131, # fail 1", the detection-wire count t1118 fixed on dev.
  - Extension `test-extension.mjs background/connection` -> "# pass 410, # fail 0".
  - Downstream audit -> "passed (267 warning(s), 579 baselined)".

### 2026-12-01 - Reconcile state across restarts (t1119)

- Owner: sub-supervisor with worker-heavy and worker lanes over four rounds; an independent adversarial reviewer (two passes); lead (decisions, verification). Brief: `environment-definition-plan/briefs/t1119-reconcile-lifecycle.md`; report `environment-definition-plan/reports/t1119-reconcile-lifecycle.md`. The reviews and their probes stay outside both repositories.
- Changed: Core contracts (`client-gateway/reconcile/{outstanding,forgotten}.ts`, server and client messages; 0.34.0), client-gateway-websocket (reconcile, storage area, connection ordered send, environment client; 0.7.0), fluxiq client gateway (sessions, command history, reconcile declaration and acknowledgement reading, trace tap; 0.66.0), `docs/architecture/{environments.md,automation-studio/client-gateway.md}`; downstream `apps/extension/src/background/connection/**`, `apps/extension/src/background/connection.ts`, `domain/src/client/reconcile/record-not-kept-result.ts`, `docs/architecture/extension-client.md`.
- Validation: run by the lead on the branches with both dev branches merged in.
  - contracts `vitest run` -> "150 passed, 1308 passed"; client-gateway-websocket `vitest run src` -> "46 passed, 353 passed"; fluxiq `vitest run src/client-gateway src/framework/environments` -> "114 passed, 837 passed".
  - Before the dev merge: extension `test-extension.mjs background/connection` -> "# pass 421, # fail 0"; domain `test-domain.mjs client/reconcile client/interrupted-action` -> "# pass 11, # fail 0".
  - The reviewer's probes against the final code: every defect assertion now fails (restarted answers `unknown` with `lasting: true`, late results filed as `late`, the acknowledgement names the queued result `reporting: ["C"]`); one prune over 10,000 kept commands and 1,500 sessions takes 0.2 ms (17.3 ms before).
  - Core `node scripts/structure-audit.mjs` -> "passed (592 warning(s), 1747 baselined)".

### 2026-12-02 - Screenshot phase removed on the user's word

- Owner: lead.
- Changed: this document (the old phase 5, screenshots and coordinate targets for apps with no node tree, removed; the user's words in Current State, item 10).
- Why: the user never asked for it and the lead found no MVP need, since every MVP page has a DOM the node tree covers.
- Validation: `node scripts/structure-audit.mjs --rule working-docs` -> "passed (0 warning(s), 2 baselined)".

### 2026-12-02 - MVP cut: no multi-environment serving, no Flow converter

- Owner: lead, after the user asked "is there anything else in the plan not really needed for mvp? other than features i explicitely asked for like core being only accessible via fluxnodes regardless of client".
- Changed: phase 2 no longer makes one process serve several environments (only the web exists for the MVP); phase 3 builds no converter for Flows saved under the old names (nobody outside uses FluxIQ yet). The user approved: "no backwards compatability, rest are good".
- Validation: `node scripts/structure-audit.mjs --rule working-docs` -> "passed (0 warning(s), 2 baselined)".
