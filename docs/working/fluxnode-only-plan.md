# FluxNode-Only Plan

Status: Active
Status detail: Phase A done; phase B and C running under one sub-supervisor (t1114). The user, 2026-11-30: "just dont cut corners. Get it done even if it takes a bit longer. Use subagents", so completeness and proof come before the clock.
Created: 2026-11-30
Last updated: 2026-11-30
Owner: Senior supervisor agent
Scope: Make FluxNode runs the only way any client uses FluxIQ Core: the chat UI package becomes a FluxNode wrapper every client uses, the extension's chat creates FluxNode runs, every other entry into the build and run engine goes, runtime selection picks the environment, and a structure rule keeps it that way.
Paired document: ../!FluxIQ/docs/working/fluxnode-only-plan.md (t1114)
Related: [environment-definition-plan.md](./environment-definition-plan.md) (phase 2 carried this before the hard rule; its path map is the starting point), [full-page-model-input-plan.md](./full-page-model-input-plan.md)

## Current State

- **The user's hard rule (2026-11-30), in both AGENTS.md files and the FluxIQ family lessons:** "FLUXNODES ARE THE ONLY WAY TO USE FLUXIQ CORE PERIOD. Clients simply wrap that, there is NO alternative pathway." "All clients share the same unified sdk core system which is fluxnodes. Doestn matter what type of client." "Regarding the chat widget stuff, that should be a WRAPPER for fluxnodes that also has all the UI components for chat in ts so other clients can use that same ui componenets package wrapper thing. Check out where we are with that, you might need to audit it." And on the path map's findings: "yeah ok that needs to get sorted today then."
- **Starting point (path map, verified by the lead; detail in environment-definition-plan Current State):**
  - The chat (`flow-bootstrap-requests/generate.ts:132`) and the FluxNode runner (`fluxnode/run-fluxnode.ts`) are the only two production callers of `generateFlowBootstrapAdaptation`, the default Answer First entry.
  - The two doors differ in goal, scope, result check, task key, where the Flow is saved and whether runs persist.
  - `AutomationStudioRuntimeBundles` has no production caller, so one process serves one environment.
  - Offline simulation and the framework draft appear only in non-default authoring modes.
- **Phase A done (report `fluxnode-only-plan/reports/phase-a.md` in the t1114 tree); phase B approved and running (2026-11-30).**
  - **Findings beyond the path map:**
    - Nine other production doors into the engine.
    - The FluxNode API is loopback-only, acts as a fixed owner and is not mounted in the panel, so the extension cannot reach it yet.
    - The framework-drafted Flow already runs in every default round, but no offline simulation does (`offline-trial/state/run.ts` is wired into no live path).
    - The runtime registry has no instance.
  - **Decisions approved by the lead:**
    - D1: a message becomes a spec on the server, and the conversation service calls `FluxNodeService.start`.
    - D2: message-made FluxNodes keep today's words-plus-origin key, so saved Flows replay with zero calls. The origin part moves behind the environment later.
    - D3: Flows live in the person's project.
    - D4: runs persist in the home project's database.
    - D5: the panel session and paired-client tokens act as the person on an `apps/web` mount, with CSRF, IAM, tenant isolation and revocation tests. Open mode stays loopback-only.
    - D6: run control on the FluxNode API.
    - D7: improve becomes a FluxNode run; the candidate, project and legacy modes are deleted after their callers move.
    - D8: simulation fed from the attempt's trail.
    - D9: Lab builds and runs onto SDK FluxNode runs.
    - D10: `run-project-part` removed.
  - **Coordination:**
    - t1113 creates the one registry as `fluxiq.runtimeBundles`, and t1114 only reads it.
    - t1114 owns `service.ts`, the native-nodes target-hooks type, `programs/_shared/runtime.ts`, the FluxNode service, the conversations and the chat package.
    - The public-barrel narrowing waits for t1113's merge.
    - The Lab lane stays off t1109's half-written files.
- **Core dev is not green (found 2026-12-01; t1117).** A broad run found 55 failing tests in 30 files on Core dev `7552e2f93`. They are real assertion failures left by merges gated only on narrow checks (wording strings, a node registry count, a drifted IAM catalog, JSON serialization).
  - t1117 (`fxwork/t1117/`, brief `fluxnode-only-plan/briefs/t1117-core-dev-sweep.md`) runs Core's whole test run as the day's first full sweep and fixes every failure at its cause.
  - Four failing files in t1114's paths go to t1114: the panel-assistant `register` and `project-chat` tests, the conversations `panel-assistant` test, and the FluxNode `managed-hosts` test.
  - t1113 keeps its own paths, and its second review fix round also owns Core's command reconciliation stores, so t1114 stays off them.
- **Downstream dev is not green either (found 2026-12-01).** A run of the domain's `runtime/llm-evidence`, `io` and `client` tests on dev `3c16fe6c7` failed 96 of 2,057. t1118 fixed seven of them (one product regression from t1103, tests that lagged t1106), leaving 89 there. The day's downstream full sweep and a fix-forward task follow, outside t1113's and t1114's paths.
- **Earlier:** phase A (audit and design) under one sub-supervisor on paired task t1114 (`fxwork/t1114/`), brief `fluxnode-only-plan/briefs/phase-a-supervisor.md`.

## Target (all of it, done properly: the user put completeness before the clock, 2026-11-30)

1. **One entry.** The FluxNode service is the only caller of the build and run engine. The chat's own door (`flow-bootstrap-requests/generate.ts`) goes, and so does any other door phase A finds (Studio run endpoints, candidate or trial endpoints, run-flow commands, Lab shortcuts, panel buttons).
2. **The chat package is a FluxNode wrapper.** `@fluxiq/ui-components` carries the chat UI and a TypeScript binding that turns a person's message into a FluxNode run and renders that run's events. Every client (extension, panel, future clients) uses it and supplies only its transport and host ports.
3. **A chat request is a FluxNode run.** Its spec is written from the message: the goal from the person's words, the start at the current view, the scope from the read acts and target, the runtime from the environment, and outputs only when asked. Its Flow is saved in the person's project. Its runs persist. The thread, "run again", "carry on" and the permission card follow the run's events. A stable name from the words keeps "the same request runs with zero calls".
4. **Runtime selection.** A FluxNode's `runtime` picks its environment through the runtime-bundle registry, which t1113's `registerEnvironment` fills.
5. **Simulation.** Trace whether the default Answer First attempt runs the offline simulation and the framework-drafted Flow the user's rules require (2026-11-03, 2026-11-25). If it does not, bring them in, the same for every client.
6. **One client library that reaches any server** (user, 2026-11-30: "regardless of what client is connecting to (local or hosted server or cloud server), the client uses the fluxnode sdk which should take in params for connecting to any type of server").
   - `@fluxiq/sdk` takes `FluxIQServerConnection` (`packages/contracts/src/connection/`): `{ url?: string; credential?: { kind: "api-key"; key: string } | { kind: "paired-client"; token: string } | { kind: "panel-session" } }`. Omitted url means the local engine.
   - Its client entry runs in a browser. The Node-only key sources stay in a Node entry.
   - The chat wrapper, the panel chat and the extension reach Core only through it.
   - t1113's environment client takes the same type, and the SDK re-exports it after both tasks merge (lane B11).
7. **Enforcement.** A structure-audit rule lets only the FluxNode service call the engine entry, with an empty baseline once the doors are gone.

## Phases

### Phase A: Audit and design (first; the lead approves before code)
- The chat package today: components, stream models, ports, its transport (the conversation API), how the extension adapter and the panel use it, and what makes it a FluxNode wrapper.
- Every production entry into the build and run engine other than the FluxNode service, with file and line.
- The simulation trace (target 5).
- The design: the wrapper's TypeScript API, spec synthesis, persistence and project placement, thread and permission mapping, task-key continuity for Flows the chat already saved, runtime selection, the enforcement rule, and the migration order.

### Phase B: Implementation (today, after approval)
- Core: the wrapper, the chat's move onto FluxNode runs, run persistence, runtime selection, the doors' removal, the rule.
- Downstream: the extension's chat adapter supplies only ports; nothing here calls another engine entry.

### Phase D: Authored docs and READMEs, by hand (user, 2026-11-30)
- "update normal docs and readme manually to properly reflect new directions, how fluxnodes and entire sdk works, etc".
- Each task writes the docs for what it built: t1114 the FluxNode service and API, the SDK and its connection settings, the chat wrapper's README; t1113 the environment docs and the Android example.
- After t1113 and t1114 merge, the lead runs one pass over both repositories' READMEs and authored docs (not generated output, not working documents). It works from the inventory in `reports/docs-inventory.md` so the whole set tells one story: FluxNodes are the only way in, the SDK connects to any server, environments plug in through `defineEnvironment`, the chat is a FluxNode wrapper, and the panel owns configuration.
- **READMEs are written for developers** (user, 2026-11-30): "there should be good examples for setup, using fluxnodes, etc written in a easy to understand way on the readme. Remember this needs to be dev freiendly".
  - Each root README opens with a short quick start a developer can follow top to bottom: install, start a local engine or point at a hosted one, write a first FluxNode, run it, read the result.
  - Then examples, each small and complete:
    - inputs, outputs and a check;
    - permissions (`acts`);
    - connecting to local, hosted and cloud servers with each credential;
    - learning and pinning a Flow;
    - testing with no device and no model calls;
    - defining an environment, with weights and `showToModel`.
  - Plain words, no internal codes. Every example matches the code as built: its imports and calls are checked against the exported API before the pass is done.
- **Replay and the offline build engine are the headline feature** (user, 2026-11-30): "in readme and docs please also go over the replay & offline build engine. this needs to be a KEY AND CORE FEATURE THAT IS PROMINITELY DISPLAYED!"
  - Both root READMEs present it near the top:
    - the first run explores live with the model and saves a Flow;
    - the build tests that Flow offline: Core's state engine plays back the recorded exploration and feeds each step exactly the inputs the real exploration got, with no live actions and no model calls of its own; the model fixes what the simulation reports and re-runs it offline, paying only for its own calls and never acting on the live environment;
    - later runs replay the saved Flow with zero model calls;
    - a run that breaks repairs itself and saves the repair.
  - A worked example shows the model-call count falling to zero.
  - Core's docs get a dedicated page on replay and offline building.
  - The claim waits on proof: B10 connects the offline simulation (today wired into no live path), and phase C must show it running inside a real build with zero provider calls before the docs say so.
- **The model can use the offline engine directly, and the chat shows when it runs** (user, 2026-11-30): "for ui/ux when we get to that regarding chat. it needs to be clear when the offline testing/flow build engine (that llm should be able to access and test on easily) is being run, it should show that on the chat widget with a different primary color like blue or something".
  - Now, in B10: the model gets a simple tool that runs its Flow, or part of it, offline against the recorded state and returns what happened, as well as the automatic run after a draft is saved. It costs no provider calls beyond the call that asks for it.
  - Now, in B3: run events mark the start and end of offline work distinctly from live work, so any client can tell which is happening.
  - Later, the chat UI/UX phase: while offline testing or building runs, the chat widget switches to a different primary color (blue, or similar) so a person can see at a glance that nothing is happening on the live page. Recorded here so the UI work picks it up.
- **Every run's recording joins its Flow's offline suite** (user, 2026-11-30, after the lead repeated the engine back and the user confirmed it): "ANY further exploration runs/repair runs should be added to the recordings for that flow, and used in the offline engine to improve that flow now or in the future. The offline engine should be able to run the flow in the offline engine with every previous state recording, see results, fix problems seen in offline engine, and try agian till it works or something else stops model."
  - B10 saves every exploration and repair run's recording with its Flow, persisted in the home project and deduplicated. The engine and the model's tool run the Flow against all of them and report per recording and step. The model fixes and re-runs until every counted recording passes or the purse, a Stop or loop detection ends it; no try count ends it.
  - The model may mark a recording as replaced by a newer one of the same place (lead's reading); a replaced recording is deleted, with the reason noted on the Flow (user: "replaced recordings should be deleted").
- **HARD RULE: the offline engine is never left out** (user, 2026-11-30): "there is no situation where the offline engine should be silently excluded from fluxnodes. Since fluxnodes are the ONLY way to utilize fluxiq from now on regardless of client, every single test run will use that offline engine unless its just running a already created flow successfully with no required repairs/exploration." Every build, repair or improve route runs it; only a saved Flow that runs to its end successfully with nothing to repair skips it. Refined the same day: "a run shouldnt fail just because agent couldnt use the offline engine, unless it should have been able to" and "users SHOULD be able to turn off both exploration/repair recordings & the offline engine if they want, but its ON by default, and ALL test runs that we do live will use it". So both are on by default; a person turns either off only through a panel setting or a FluxNode's options; a run that has its recordings and still cannot run the engine fails with the cause; a run with it off, or with nothing to run it on, says so and goes on; the Lab refuses a live run with it off. Phase C tests every route, the setting and the Lab refusal.
  - Phase C proves a two-recording fix with zero provider calls inside the engine.

### Phase E: One settings system with overrides at every layer (after t1114)
- The user (2026-11-30): "clients/individual fluxnodes should be able to override any config setting"; "people who self-host their panel should be able to change all config values via a file"; "global values that is".
- **One registry in Core.** Every setting is declared once: key, schema, default, description, and where it can be set. Nothing reads a setting any other way.
- **One resolution order, lowest first:**
  1. Core's default;
  2. the self-hoster's config file (global values);
  3. the panel (workspace, then project);
  4. the client;
  5. the FluxNode;
  6. the single run.
- **The self-host file** is hand-editable, read at start from a path given on the command line or in an environment variable, and validated with plain errors naming the key and the problem. The panel shows which values came from the file.
- **Overrides on both client paths.** The SDK's connection and run options (the client and run layers) and a FluxNode's `options` and `overrides` (the FluxNode layer) accept any registered setting. Today's fixed sets (`retries`, `judge`, `budgetUsd`, `model`, `mode`, `timeoutMs`; `prompts`, `judgeCriteria`, `tools`, `models`, `deadlines`, `retryWaits`, `pace`) become registry entries.
- **Provenance.** Every run records each setting's effective value and the layer it came from, shown in the run's details.
- **Lead's reading, not the user's words:** overrides change behaviour, never permissions. Sign-in, IAM, tenant isolation and which keys and servers exist are not settings.
- **Sequencing.** Phase E follows t1114, which owns the SDK and the FluxNode contracts. t1114 resolves its two offline settings (recordings, the offline engine) through this same order in one small function that phase E absorbs.
- **Docs:** the README shows the config file and an override at each layer.

### Phase C: Verification
- Provider-free: an extension chat request builds and replays through a FluxNode run on a fixture harness (the ten-scenario rule still binds provider-free harness checks); the panel shows the Flow in the person's project; the rule fails on a second caller.
- Live: one reviewed run once t1109's real-site Lab is ready; not before.

## Coordination

- t1113 (environment definition, phase 1) is running. It registers runtime bundles through `registerEnvironment`; this work consumes the registry through its existing interface (`AutomationStudioRuntimeBundles.register` / `forRuntime`). This work must not touch t1113's areas: `packages/contracts/src/environment-nodes*`, `packages/fluxiq/src/runtime/environment-nodes/`, the environments area, `runtime/target-matching/`, and the environment client helpers in `packages/client-gateway-websocket`.

## Risks

- **Chat features regress** (the known-task shortcut, the one permission question, run again, carry on). Phase A maps each one to its FluxNode equivalent before anything is removed.
- **Flows the chat already saved** are keyed by words plus origin. Phase A decides how they keep running with zero calls.

## Work Ledger

### 2026-11-30 - Hard rule recorded and work planned
- Changed: both AGENTS.md files (the hard rule in the user's words); MeritPrompts `lessons/fluxiq/fluxnodes-only-way-to-use-core.md`; this document.
- Validation: `node C:/Users/osrs_/MeritClaude/install.mjs --check` -> passed. No code yet.

### 2026-12-01 - Five domain tests that failed on dev (t1118)
- Owner: worker (causes and fixes), lead (verification). Brief and report: `fluxnode-only-plan/{briefs,reports}/t1118-domain-dev-red.md`.
- Changed: `domain/src/client/tests/structure-detection-wire.test.ts` (21 action types since t1106 added `web.dom.extract_hierarchy`); `domain/src/io/tests/gateway-output-dispatcher-definition.test.ts` (reads now need a complete capture under a build scope, since t1106); `domain/src/runtime/llm-evidence/{plan-resolution/target-packets.ts,tools.ts,node-run/press-effect/self-change/watch.ts}`: a product regression from t1103, where the cleared way-out handles the model is told by name were never marked shown, so a saved step naming one was refused. Only those handles count as shown; every other path keeps the rule that a handle the model never saw is refused.
- Validation: `DOMAIN_TEST_BUILD_LABEL=t1118 node scripts/test-domain.mjs client/tests/structure-detection-wire io/tests/gateway-output-dispatcher` -> "# tests 60, # pass 60, # fail 0" (55 of 60 before); lead's side-by-side run of `runtime/llm-evidence/ io/ client/` -> dev "# tests 2057, # pass 1961, # fail 96", t1118 "# pass 1968, # fail 89", no failure only on t1118; `pnpm --filter @fluxiq-web-extension/domain check` -> exit 0; `node scripts/structure-audit.mjs` -> "passed (267 warning(s), 579 baselined)".
