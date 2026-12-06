# Settings Plan

Status: Complete
Status detail: All ten phases E1–E10 complete and independently verified (E1 t1133, E2 t1135, E3 t1137, E4 t1157, E5 t1160, E6 t1158, E7 t1161, E8 t1159, E9 t1162, E10 t1163), plus one-purse $0.25 default (t1146), panel per-call cost cleanup (t1149), and Lab one-$0.25-budget cleanup (t1148). Access-layers decision approved by user (2026-12-03).
Created: 2026-12-01
Last updated: 2026-12-05
Owner: Senior supervisor agent
Scope: Phase E of the FluxNode-only plan: one registry of every FluxIQ setting, one resolver over seven layers (default, self-host file, panel workspace, panel project, client, FluxNode, run), the self-host settings file, overrides on both client paths, and a record of every effective value and its layer on each run.
Paired document: ../!FluxIQ/docs/working/settings-plan.md (Core owns the registry contract)
Related: [fluxnode-only-plan.md](./fluxnode-only-plan.md) (phase E is binding, with the user's words), [ui-unification-plan.md](./ui-unification-plan.md) (the panel owns configuration)

## Current State

- **What this is.** The implementation plan for phase E of [fluxnode-only-plan.md](./fluxnode-only-plan.md). Written by worker t1128 from a read of Core dev `15f361bcd` (after t1114 and t1124). No source changed.
- **The user's words (2026-11-30), binding:** "clients/individual fluxnodes should be able to override any config setting"; "people who self-host their panel should be able to change all config values via a file"; "global values that is".
- **Path legend used throughout.** Core is `C:/Users/osrs_/FluxStuff/!FluxIQ` (read here from `fxwork/!FluxIQ`).
  - `F/` = Core `packages/fluxiq/src/`
  - `C/` = Core `packages/contracts/src/`
  - `S/` = Core `packages/sdk/src/`
  - `W/` = Core `apps/web/src/`
  - `K/` = Core `packages/cloud/src/`
  - A path with no prefix is this repository's.
- **What exists today (findings, detail in "Findings"):**
  - Settings are declared in at least nine places with nine shapes. The FluxNode `options` (`C/fluxnode/spec/options.ts`) and `overrides` (`C/fluxnode/overrides/`) are zod schemas; everything else is a constant, an environment variable read at import time, a panel record, or a Flow's stored metadata.
  - Only two settings, `recordings` and `offlineEngine`, already resolve through all seven layers with provenance (`F/framework/automation-service/service/offline-settings/resolve.ts`, t1114). That resolver is the pattern phase E generalises.
  - Every other FluxNode setting resolves through two layers only: the spec's, then the run's (`resolveFluxNodeOptions`, `resolveFluxNodeOverrides`). Client, panel and file layers do not exist for them.
  - The "server" layer exists only as a code option no production host passes (`GlobalProgramRuntimeOptions.offlineSettings` in `F/programs/_shared/runtime.ts`; `FluxIQOptions` in `F/framework/index.ts` has no such field). There is no settings file.
  - About 60 `FLUXIQ_*` environment variables configure the server; three change run behaviour: `FLUXIQ_LLM_DEFAULT_MODEL`, `FLUXIQ_LLM_RUN_COST_CEILING_USD` with `_SCOPE`, `FLUXIQ_CLIENT_GATEWAY_TRACE`.
  - `FLUXIQ_LLM_BUILD_CALL_LIMIT` with `_SCOPE` has no production reader (dead).
  - A run records only the two offline settings with their layer (`result.offline.settings`), the overrides digest, and its raw carried options. No UI shows any of it. The Lab reads `result.offline.settings`.
  - Three settings do not follow "highest layer wins", and moving them naively would change behaviour:
    - the purse: today the minimum of the caller's budget, the Lab ceiling and a Flow's chosen limit;
    - humanness: a stored Flow or task level beats the client's starting value;
    - the model: a task keeps the model it first ran on.
- **Design decisions (detail in "Design"); lead's reading, not the user's words, unless quoted:**
  - **One registry, two halves.** Behaviour and access settings live in Core contracts at `C/settings/`, browser-safe, so the SDK, the panel and the server validate against the same declarations. Server-only settings (ports, folders, origins) live at `F/platform/server-settings/`. One resolver serves both halves.
  - **Three kinds of setting:**
    - **behaviour:** settable at all seven layers;
    - **access:** settable at default, file, panel workspace and panel project only, through one switch, `SETTINGS_ACCESS_LAYERS` (approved by the user 2026-12-03, Open Questions 1);
    - **server:** default and file only, read at start.
  - **Merge rules per entry:** `replace` (highest layer wins, the usual case); `lowest` for ceilings; `entries` for the prompt and tool maps. Plus a `fallback` key, which is how humanness keeps "a starting value never overrides a stored level".
  - **Wire shapes stay.** A FluxNode's `options` and `overrides` keep their field names and nesting. The registry generates their schemas, so the spec's canonical form and hash do not move and saved Flows still replay with zero calls.
  - **The self-host file** is `fluxiq.settings.json`, given by `fluxiq dev --settings <file>` or `FLUXIQ_SETTINGS_FILE`, never found by searching. It is validated at start, with every problem reported at once as `<file>: settings.<key>: <problem>`. Its values feed the existing `server` layer: `FLUXNODE_SETTING_SOURCES` keeps its seven values, and its `from` names the file.
  - **The behaviour variables** move to the file: no aliases (MVP scope below).
  - **Provenance:** each FluxNode run stores `settings` (every effective value, its layer and its source) on its record and result. `result.offline.settings` stays, derived from it. No panel display for the MVP (below).
- **MVP scope (2026-12-02; the lead proposed it after the user asked "is there anything else in the plan not really needed for mvp?", and the user approved: "no backwards compatability, rest are good"):** nobody outside uses FluxIQ yet, so no backward-compatibility layer is built. Where the design below says otherwise, this wins:
  - no legacy variable aliases: each behaviour variable (`FLUXIQ_LLM_DEFAULT_MODEL`, the cost ceiling pair, the trace switch) moves into the file and its variable read is deleted; the Lab writes the file (E9) in the same unit;
  - no reader for old `automation.offline-settings` records and no alias route: the new route replaces the offline route outright;
  - no "Settings this run used" panel on the run page (E7's `RunSettings.tsx`); the run's record keeps its settings, the Lab's guard and the SDK CLI read them;
  - kept because they cost nothing extra: the wire shapes of `options` and `overrides`, so spec hashes do not move.
- **E1 merged (t1133, 2026-12-02; report `settings-plan/reports/t1133-e1.md`):** `@fluxiq/contracts/settings` (0.37.0) holds the registry (27 behaviour, 8 access), `resolveSettings` over the seven layers, `settingsPurseUsd`, `checkSettingsAtLayer`, the run settings schema and the optional `settings` on the run result. `options` and `overrides` keep their shape, built from the registry's own schemas. No `aliases`, no `locks`. `SETTING_LAYERS` lives in settings; `FLUXNODE_SETTING_SOURCES` re-exports it. Client settings accept every client-settable behaviour key. No runtime reads the registry yet.
- **E2 merged (t1135, 2026-12-02; report `settings-plan/reports/t1135-e2.md`):** Core `framework/settings/**` (panel store for workspace and project, per-service `SettingsBinding`, calling layers, `resolveSettingsForRun`) and `runtime/run-settings/**` (the run frame and server layer, shared by two copies of Core in one process). `offline-settings` is thin wrappers until E4. The process-wide server layer (`bindAutomationStudioServerSettings`) is separate from the per-service binding: E3 and E4 must bind both. Nothing reads old `automation.offline-settings` records.
- **E3 merged (t1137, 2026-12-03; reports `settings-plan/reports/t1137-{e3,e9-trace}.md`):** Core `platform/server-settings/**` reads `fluxiq.settings.json`, named by `fluxiq dev --settings` or `FLUXIQ_SETTINGS_FILE` (the flag wins), reports every problem at once and stops a start that names a missing file. Its values reach the `server` layer of both the per-service binding and the process. The web panel and `fluxiq-cloud` carry it too. `server.gatewayTrace` replaces `FLUXIQ_CLIENT_GATEWAY_TRACE`, and the Lab writes a settings file per run (`launch-settings.mjs`).
  - **Not announced to self-hosters yet.** Only `recordings`, `offlineEngine` and `server.gatewayTrace` act; the rest resolve with no reader until E4, E5 and E8.
  - E8: delete `runtime/recording/gateway-trace/{environment,from-environment}.ts`; the server half needs its own schemas (contracts' or zod in `fluxiq`).
  - E5: move `FLUXIQ_LLM_DEFAULT_MODEL` and the cost ceiling pair; the Lab sets both until then.
  - E6 and E7 need the plain problem words of `platform/server-settings/problems/`, so they may move to contracts.
- **Carried into later phases (lead's decisions on E1's questions):**
  - E4: a spec or run request that fails to parse reports `checkSettingsAtLayer`'s named issue ("a FluxNode cannot set ..."), not zod's generic unknown key; the schema stays typed. Read the client's humanness as `context.humanness ?? clientSettings.startingHumanness`.
  - E5: a test in `packages/fluxiq` that each registry default equals the runtime constant it replaced (20000, 10 minutes, 5000, 60000, [250, 1000, 2000], 0.5 were copied by hand); `budgetCeilingUsd` is accepted as a FluxNode option and does nothing until E5 moves its reader.
  - `fluxnode/overrides/refusals.ts` keeps its own list of override keys: a new key goes there too, until a phase derives it from the registry.
  - Pointer entries (`models.keys`, `models.keyChoice`, `iam.policies` at default and workspace; `tenancy.isolation` at default and server) are the worker's reading, accepted.
- **One purse merged (t1146, 2026-12-04; report `settings-plan/reports/t1146-one-purse.md`):** the user's "THE NEW LIMIT IS $0.25 per task" is the one default budget, `FLUXNODE_DEFAULT_BUDGET_USD` 0.25 in the registry. A run's purse is its budget, lowered only by a Flow limit a person chose and the Lab's test ceiling; the model setup names no money (Core's keyed setup, `runtime/llm/keyed-provider-resolution.ts`, which the harness uses too). The decisions-left count prices a coming decision at what it costs with the cache, while the purse still refuses one it cannot pay uncached.
  - Left for t1148: the Lab's own $5 default (`CLAUDE_LIVE_BUILD_COST_USD`) and Core's $0.10 test default still exist; neither raises a purse above $0.25, but the Lab's plan and spend reports print them. The panel's per-call `llmExecutionSettings.maxEstimatedCostUsd` and a Flow's unchosen stored limit hold nothing any more.
- **Next:**
  1. The access question was answered (2026-12-03, Open Questions 1).
  2. E4 (the FluxNode service), E6 (the SDK) and E8 (server-only settings) in parallel: they touch disjoint files. E4 waits for t1131 and t1138, which own the FluxNode service now.
  3. E5 (the engine readers) follows E4.
  4. E7 (the panel) follows E4.
  5. E9 (downstream) and E10 (docs) go last.
- **Blocked:** E1 may start without the access answer, because the switch is one constant, but E7's panel access controls and E10's docs wait for it.

## Findings

### Every setting today

| Setting | Declared (schema, default) | Read by | Layers that can set it today |
| --- | --- | --- | --- |
| `retries` | `C/fluxnode/spec/options.ts` (3 to 100, floor 3, `FLUXNODE_MIN_RETRIES`) | `F/framework/automation-service/service/fluxnode/overrides-frame.ts` (as `nodeAttempts`), then `F/engine/automation/retry-policy.ts` (default 4 attempts, waits 250, 1000, 2000 ms) | FluxNode spec, run |
| `judge` | `C/fluxnode/spec/options.ts` (`auto`, `always`, `off`; default `auto`) | `F/framework/automation-service/service/fluxnode/caller-options.ts` | FluxNode, run |
| `budgetUsd` | Since t1146 (2026-12-04): `C/settings/registry/option-values/default-budget-usd.ts` (`FLUXNODE_DEFAULT_BUDGET_USD` 0.25, the user's "$0.25 per task"), the one default; the answer-first copy and the hidden $0.25 model-setup ceiling are deleted | `F/runtime/answer-first/attempt-purse/budget-usd.ts`: min of the caller's value or $0.25, the Lab test ceiling, and the Flow's chosen limit | FluxNode, run; Flow (as a ceiling); env (as a ceiling, test scope only) |
| Flow cost limit | Flow metadata `adaptationPolicySettings.maxEstimatedCostUsdPerRun` (stored default 0.25, honoured only when marked chosen) | `F/runtime/answer-first/attempt-purse/explicit-limit.ts`, `F/framework/automation-service/service/flow-settings/cost-limit-choice.ts` | panel (per Flow) |
| Per-call cost | Flow metadata `llmExecutionSettings.maxEstimatedCostUsd` | `F/runtime/llm/flow-execution-limits/resolution-within-flow-settings.ts` (only lowers) | panel (per Flow) |
| Lab ceiling | `F/flows/authoring/model/run-cost-ceiling/run-cost-ceiling-env.ts` (`FLUXIQ_LLM_RUN_COST_CEILING_USD`, only with `_SCOPE=test`, default 0.10, max 10) | `budget-usd.ts`, `F/framework/automation-service/service/flow-bootstrap-commands/creation-purse.ts`, `F/runtime/agents/budget/purse.ts`, `F/runtime/flow-authoring/bootstrap/creation-spend/record.ts` | env |
| `model` | `C/fluxnode/spec/options.ts` (id pattern); default derived in `F/runtime/models/catalog/default-model.ts` (`FLUXIQ_LLM_DEFAULT_MODEL` at import time, else the key's provider default) and `F/runtime/llm/role-routing/starting-model.ts` | `F/framework/automation-service/service/answer-first/task-model/resolve.ts` (a task keeps its first model), `F/runtime/models/secrets/caller-key-choice.ts` (the key decides the provider) | env, FluxNode, run; the key's own model |
| `models.explore` (`judge`, `repair` read nowhere) | `C/fluxnode/overrides/shape.ts` | `F/runtime/llm/role-routing/resolution.ts` | FluxNode, run |
| `mode` | `C/fluxnode/spec/options.ts` (`auto`, `explore`) | `caller-options.ts`, `F/framework/automation-service/service/fluxnode/pin/` | FluxNode, run |
| `timeoutMs` | `C/fluxnode/spec/options.ts` (none, at most 7 days) | `F/framework/automation-service/service/fluxnode/run-fluxnode.ts` (a Stop on a clock) | FluxNode, run |
| `humanness` | `C/humanness/schema/`; precedence in `C/humanness/resolve.ts`: run option, then task, then Flow, then the request's starting value, then the person's | `F/framework/automation-service/service/answer-first/flow-run/flow-run.ts`, `F/framework/automation-service/service/person-humanness/person-humanness.ts`, `F/framework/automation-service/service/flow-settings/flow-humanness.ts` | FluxNode, run (option); client (`context.humanness`); task and Flow (panel, and the extension's `apps/extension/src/background/panel/humanness-relay.ts`); person (`F/programs/identity-access/runtime/preferences/stored-starting-humanness.ts`) |
| `recordings`, `offlineEngine` | `C/fluxnode/spec/options.ts`, `C/connection/client-settings.ts`, `F/framework/automation-service/service/offline-settings/values.ts` (default on) | `offline-settings/resolve.ts`, `for-project.ts`; the offline engine under `F/framework/automation-service/service/answer-first/offline-engine/` | all seven (server only through code) |
| `prompts`, `tools` | `C/fluxnode/overrides/{shape,section-ids,tool-policies,refusals}.ts` (append or replace by policy; locked sections refused) | `F/runtime/run-overrides/overridden-text.ts` | FluxNode, run |
| `judgeCriteria` | `C/fluxnode/overrides/shape.ts` (at most 20 of 500 characters) | `F/runtime/run-overrides/judge-criteria-text.ts` | FluxNode, run |
| `deadlines.llmCallMs` | `C/fluxnode/overrides/shape.ts` (1000 to 45000); default `AUTOMATION_STUDIO_LLM_DEFAULT_TIMEOUT_MS` 20000 in `F/runtime/models/failures/contracts.ts` | `F/runtime/llm/harness/run.ts`, `F/runtime/result-verification/flow-less/judge.ts` | FluxNode, run |
| `deadlines.judgeMs` | same schema; default derived in `F/runtime/result-verification/deadline.ts` | `F/runtime/result-verification/flow-less/judge.ts` | FluxNode, run |
| `deadlines.personWaitMs` | same schema; default `PERSON_WAIT_MS` 10 minutes in `F/framework/automation-service/service/fluxnode/create-fluxnode-service.ts` | `run-fluxnode.ts`, `F/framework/automation-service/service/fluxnode/events/person-sink.ts` | FluxNode, run |
| `deadlines.modelSilence` | same schema; default 5000 and 60000 ms in `F/runtime/answer-first/keep-going/backoff-schedule.ts` | `F/runtime/answer-first/keep-going/backoff.ts` | FluxNode, run |
| `retryWaits` | same schema; defaults in `retry-policy.ts` and `F/engine/automation/defensive/retry-wait.ts` (60 s per node, 300 s per run) | those two files | FluxNode, run |
| `pace.minStepGapMs` | same schema (none) | `F/engine/automation/pacing/arrival-pause.ts` | FluxNode, run |
| Assistant allowance | `F/programs/secret-keys/runtime/model-key-settings.ts` | the panel assistant (`F/programs/_shared/runtime.ts` `bindSettings`) | panel (workspace) |
| Model key choice | `F/programs/secret-keys/` (`resolveAssistant`), `F/runtime/models/secrets/caller-key-choice.ts` | the chat and Flow calls | panel (workspace); access |
| The question at start | `C/fluxnode/run/context.ts` `confirmActs: "at_start"` | `F/framework/automation-service/service/fluxnode/run-context/attempt-request.ts`; the chat always asks it (`F/runtime/conversations/fluxnodes/run-request.ts`) | client (per run) |
| Gateway trace | `FLUXIQ_CLIENT_GATEWAY_TRACE` in `F/runtime/recording/gateway-trace/environment.ts` | gateway tracing | env |
| Authoring mode | `FLUXIQ_AUTHORING_MODE` in `F/flows/authoring/model/authoring-mode/authoring-mode.ts`: only refuses an old value | start check | env (not a setting) |
| Build call limit | `F/flows/authoring/model/build-call-limit/` | nothing in production | dead |

**Other stored Flow settings.** `interventionMode`, `executionDefaults`, `training`, `adaptation`, `llm` and `safety` live in the `flow_settings` table (`F/framework/persistence/automation/project/flow-resource-repository.ts`) and are edited in `W/features/automation-studio/settings/flow-settings-model.ts`. Since t1114 nothing interprets most of them (`F/framework/automation-service/service/flow-settings/index.ts` says so). Only the three readings above are live: humanness, the chosen cost limit and the per-call cost.

**Server configuration (environment only).** The variables and where they are read:

- **Deployment.** `FLUXIQ_PROFILE`, `FLUXIQ_PUBLIC_ORIGIN`, `FLUXIQ_TRUST_PROXY`, `FLUXIQ_DRAIN_SECONDS`, `FLUXIQ_LOG_FORMAT`, `FLUXIQ_SIGNUP`, `FLUXIQ_SETUP_CODE_FILE`, and `FLUXIQ_CLIENT_GATEWAY_{ENABLED,HOST,PORT,PATH,ALLOWED_ORIGINS}` with `FLUXIQ_PUBLIC_CLIENT_WS_URL`. Read in `F/platform/profile/resolve/deployment-settings.ts` and its neighbours, the nearest thing to a server-settings resolver today.
- **Storage folders.** `FLUXIQ_{ROOT,DIR,DATA_DIR,DATABASES_DIR,INPUTS_DIR,OUTPUTS_DIR,STREAMS_DIR,DOMAINS_DIR,DOMAIN_*_DIR,RECORDINGS_DIR,POLICIES_DIR,LOGS_DIR,TEMP_DIR}`. Read in `F/framework/index.ts` and `W/lib/workspaces/create-tenant.ts`.
- **The host and domain.** `FLUXIQ_HOST_MODULE`, `FLUXIQ_HOST_DOMAIN`, `FLUXIQ_DOMAIN_ID`, `FLUXIQ_HOST_ROOT`, `FLUXIQ_IMPORTER_ROOT`. Read in `F/server/host-module/` and `W/lib/fluxiq.ts`.
- **Models.** `FLUXIQ_MODEL_PROVIDERS_ENABLED` (`W/lib/model-provider-admission/resolve.ts`) and `FLUXIQ_LLM_STEP_LOG_DIR` (`F/runtime/llm/step-log/directory.ts`).
- **Workspaces.** `FLUXIQ_WORKSPACE_{ID,IDLE_MS,CACHE_MAX}` (`W/lib/workspaces/`).
- **Email.** `FLUXIQ_EMAIL_*` (`W/server/provisioning-listener/resolve-email-sender.ts`).
- **Environments.** `FLUXIQ_ENVIRONMENT_*` (`W/server/environments/hosted/environment-driver-from-env.ts`).
- **Provisioning.** `FLUXIQ_PROVISIONING_*` (`F/platform/provisioning/cli/`, `W/server/provisioning-listener/`).
- **Discovery.** `FLUXIQ_DISCOVERY_MAX_AGE_SECONDS`, `FLUXIQ_INSTANCE_{ID,NAME}`, `FLUXIQ_SIGN_UP_URL`.
- **Keys and billing.** `FLUXIQ_SECRET_KEYS_KEYRING_FILE`, `FLUXIQ_COMMERCE_CONFIG_FILE`.

**Not server settings.**

- **The SDK's client side:** `FLUXIQ_ENDPOINT`, `FLUXIQ_KEY`, `FLUXIQ_KEY_FILE`, `FLUXIQ_KEY_PROFILE`, `FLUXIQ_CONFIG_DIR` (`S/node/`, `S/keys/`).
- **Tests and builds:** `FLUXIQ_E2E_*`, `FLUXIQ_TEST_GROUP`, `FLUXIQ_REGENERATE_*`, `FLUXIQ_WEB_STANDALONE`, `FLUXIQ_CORE_WEB_BUILD_CACHE`, the `*_PROBE` and `*_DUMP` switches, and `FLUXIQ_STORAGE_LAYOUT_VERSION`.
- **Cloud's compose values:** `FLUXIQ_IMAGE`, `FLUXIQ_HTTP_PORT` and the like in `K/plan/render/compose-env.ts`.
- **Code constants,** not variables: `FLUXIQ_SESSION_COOKIE`, `FLUXIQ_CONNECT_*` and `FLUXIQ_RUNTIME_WITHHELD_VALUE`.

### Every layer today, and how it reaches the code

| Layer | Today |
| --- | --- |
| Core default | Constants beside their readers (the table above); `FLUXNODE_DEFAULT_BUDGET_USD` and `AUTOMATION_STUDIO_ANSWER_FIRST_DEFAULT_BUDGET_USD` said $5 twice (one $0.25 default since t1146). |
| Environment | `process.env` read at import time (`AUTOMATION_STUDIO_LLM_DEFAULT_MODEL`, 15 non-test users) or at the call site (the Lab ceiling, deployment settings). |
| File | No settings file. Other files are not settings files: `.fluxiq/config.json` (the storage-layout marker, `F/framework/storage-layout.ts`), `config/fluxiq.config.json` (the v1 path record, `F/framework/index.ts`), the SDK's project `fluxiq.config.json` (profile and endpoint only, `S/keys/project-config.ts`), `fluxiq-cloud.config.json` (`K/config/`, which has a JSON Schema and plain per-field errors, the model to follow), and the commerce file. |
| Server (code) | `GlobalProgramRuntimeOptions.offlineSettings`, bound per service by `F/framework/automation-service/service/offline-settings/binding.ts`. No host passes it. |
| Panel workspace | The offline pair (`offline-settings/panel-store.ts`, records of kind `automation.offline-settings`, route `W/app/api/panel/offline-settings/route.ts`, section `W/features/settings-page/offline/`); the assistant allowance and the key choice (secret-keys); the person's starting humanness (identity preferences). |
| Panel project | The offline pair per project. Per Flow: Flow settings (humanness, cost limit, per-call cost). Per task: the task's humanness and starting model (answer-first task memory, `F/framework/automation-service/service/answer-first/task-memory/`). |
| Client | `FluxIQ.connect({ settings })` (`S/connection/connect-options.ts`, checked in `S/connection/checked-client-settings.ts`), sent per run as `context.clientSettings` (`S/client/start-run-body.ts`). It holds only the offline pair. Also `context.humanness` and `context.confirmActs` (`C/fluxnode/run/context.ts`). |
| FluxNode | `spec.options` and `spec.overrides` (`C/fluxnode/spec/definition.ts`). Options are part of the canonical form but not the spec hash (`C/fluxnode/spec/hash.ts`). |
| Run | The request's `options` and `overrides` (`C/fluxnode/run/request.ts`). The SDK takes one flat `overrides` and splits it (`S/client/split-run-overrides.ts`). A resume keeps the first run's. |

**Inside a run** the resolved values travel in two ways:

1. as the attempt's caller options (`caller-options.ts`): model, budget, judge, humanness;
2. as the run's overrides frame, an `AsyncLocalStorage` held process-wide under `Symbol.for` so that two loaded copies of Core share it (`F/runtime/run-overrides/`).

The engine's readers call `automationStudioRunOverrides()`. The offline pair uses its own frame (`offline-settings/caller-layers.ts`).

### Where a run's settings are recorded

- `result.offline.settings`: the offline pair, each `{ value, setBy }` (`C/fluxnode/run/offline/result.ts`), with `setBy` from `FLUXNODE_SETTING_SOURCES` (`C/fluxnode/run/setting-sources.ts`).
- `result.overridesDigest` (`C/fluxnode/run/result.ts`), also in the step log's `promptVersion` (`F/runtime/llm/harness/context-packet.ts`).
- The raw request options, overrides and context, on the run record (`F/framework/automation-service/service/fluxnode/fluxnode-run.ts`, `run-store/`). These are not resolved values.
- Nothing records the other settings' effective values, nor where they came from.
- No panel view shows `setBy`: only `W/app/api/fluxnode/server/tests/mount.test.ts` reads it. The panel's run page is `W/features/runs/detail/RunPage.tsx`.
- Downstream, `packages/test-runner/src/flow-lane/fluxnode-run/offline-settings-on.ts` and `scripts/lab/live-guards/rules/offline.mjs` read `result.offline.settings`.

## Design

### The registry

One declaration per setting. The type lives in `C/settings/definition.ts`:

```ts
type SettingKind = "behaviour" | "access" | "server";
type SettingLayer = FluxNodeSettingSource; // "default" | "server" | "workspace" | "project" | "client" | "fluxnode" | "run"

type SettingDefinition<T> = {
  key: string;                 // a dotted path: "budgetUsd", "deadlines.llmCallMs", "server.publicOrigin"
  schema: z.ZodType<T>;        // the one validation, with plain messages
  default: T | undefined;      // undefined: Core derives it (`derivedDefault` says how, in words)
  derivedDefault?: string;
  description: string;         // plain words for the panel and the docs
  kind: SettingKind;
  layers: readonly SettingLayer[]; // behaviour: all seven; access: within SETTINGS_ACCESS_LAYERS; server: default and server
  merge: "replace" | "lowest" | "entries";
  fallback?: string;           // another key whose value stands when no layer set this one
  carrier?: "options" | "overrides" | "context" | "none"; // which existing request field carries it
  scopes?: readonly ("flow" | "task" | "person")[]; // finer panel scopes this key reads
  secret?: false;              // a setting is never a secret; a secret is a *File path setting
};
```

**Where the registry lives.**

- `C/settings/registry/entries/<key>.ts` holds one exported definition per file, under Core's one-export rule.
- `C/settings/registry/behaviour-registry.ts` and `access-registry.ts` assemble them.
- The server half is `F/platform/server-settings/registry/`, since its keys mean nothing to a client.
- `C/settings/access-layers.ts` exports `SETTINGS_ACCESS_LAYERS = ["default", "server", "workspace", "project"]`. This is the one switch (approved by the user 2026-12-03). A registry test refuses any access entry whose `layers` reach outside it, so widening or narrowing access is one edit.

**The first entries.** Every current setting, with today's names, defaults and bounds:

- **Behaviour, all layers, `replace`:**
  - `retries`, `judge`, `budgetUsd`, `model`, `mode`, `timeoutMs`, `humanness`, `recordings`, `offlineEngine` (carrier `options`);
  - `models.explore` (`judge` and `repair` stay readable and unused, as today), `deadlines.llmCallMs`, `deadlines.judgeMs`, `deadlines.personWaitMs`, `deadlines.modelSilence.baseMs`, `deadlines.modelSilence.capMs`, `retryWaits.backoffMs`, `retryWaits.perNodeMs`, `retryWaits.perRunMs`, `pace.minStepGapMs` (carrier `overrides`);
  - `judgeCriteria` (carrier `overrides`; it replaces as a whole, as today).
- **Behaviour, `entries`:** `prompts` and `tools`. They merge by id, and a higher layer's entry replaces a lower one whole; `{ mode: "default" }` drops it, which is today's run-over-spec rule extended to every layer. Their refusals stay in `C/fluxnode/overrides/refusals.ts`: locked sections, append-only sections and tools, and safety words. The same refusals now apply at every layer.
- **Behaviour, `lowest`:** `budgetCeilingUsd`. This is new, so the purse keeps today's arithmetic. It merges a Flow's chosen limit (the project layer at Flow scope) with the Lab ceiling (the server layer: the file's test ceiling, which replaces `FLUXIQ_LLM_RUN_COST_CEILING_USD` with `_SCOPE=test`) and any layer that sets one. The purse is `min(budgetUsd, budgetCeilingUsd)`, exactly `budget-usd.ts` today.
- **Behaviour, finer scopes:**
  - `startingHumanness`: client (`context.humanness`, kept as its carrier), panel at person scope, workspace and file.
  - `humanness` gets `fallback: "startingHumanness"` and `scopes: ["flow", "task"]`, so the order is run option, then task, then Flow, then starting value, then person. That is `C/humanness/resolve.ts` unchanged.
- **Behaviour, workspace-wide:** `assistant.allowanceUsd`, the panel assistant's spending allowance. Its layers are default, server and workspace, because it belongs to no run.
- **Access:**
  - `permissions.askAtStart`: `"when-asked"` (default, today's behaviour: ask when the request says `confirmActs: "at_start"`, as the chat always does) or `"always"`. A client may still ask; it can never lower `"always"`.
  - `models.keyChoice`: a pointer entry. Its value stays in secret-keys; the registry lists it so the panel and the docs show one list.
  - `server.signup`, `server.profile` and `server.modelProvidersEnabled`: access, but server layers only.
  - IAM policies, tenant isolation and which keys and servers exist are records, not values. They stay in their own programs (`F/platform/iam/`, `F/programs/identity-access/`, `F/programs/secret-keys/`). The registry adds a pointer entry for each, with `layers` within `SETTINGS_ACCESS_LAYERS`, so that "who may set this" is answered in one place.
- **Server, default and file only, read at start:**
  - everything listed under "Server configuration", under `server.*`;
  - `server.gatewayTrace`;
  - `server.lab.costCeilingScope`, the Lab's test scope, read by `creation-purse.ts`;
  - `server.llmStepLogDir`.

  Secrets are never values. Only their `*File` paths are settings (`server.email.smtpPasswordFile`), which matches `K/plan/render/service-env.ts`. `FLUXIQ_EMAIL_API_KEY` keeps working as an environment variable only, and the file refuses a key named like a secret.
- **Deleted, not registered:**
  - `FLUXIQ_LLM_BUILD_CALL_LIMIT` with `_SCOPE` (dead; the user's 2026-11-24 rule forbids call limits);
  - `FLUXIQ_AUTHORING_MODE`'s start check moves into `F/platform/server-settings/` as a refusal of the old variable, not a setting.

**Flow settings nothing reads** are not registered: registering one would revive a dead switch. E5 lists them, and the lead decides whether to delete them. See Open Questions 4.

### The resolver

`C/settings/resolve.ts`, pure and browser-safe, generalises `offline-settings/resolve.ts`:

```ts
resolveSettings(input: {
  registry: SettingsRegistry;
  layers: Partial<Record<Exclude<SettingLayer, "default">, LayerValues>>; // LayerValues: { values, from? , scoped? }
  locks?: ReadonlySet<string>;                                            // keys the file locks (Open Questions 3)
}): ResolvedSettings // Record<key, { value: unknown; setBy: SettingLayer; from?: string; applied?: { value: unknown; why: string } }>
```

- **Order, lowest first:** default, server (the file, or a host's code option, which the file wins over), workspace, project, client, fluxnode, run. The project layer reads, from least to most specific, the project's value, then the Flow's own, then the task's, for keys that declare those `scopes`. Its `from` names which (`flow:<id>`). The workspace layer reads the person's value for keys with `scopes: ["person"]`.
- **Merging:** `replace` takes the highest layer that sets the key; `lowest` takes the minimum over every layer that sets it; `entries` merges by id. `fallback` applies only when no layer set the key.
- **Refusing:** a layer that sets a key outside its `layers` is refused where the value enters (below), never silently dropped. Resolution assumes clean layers and drops nothing.
- **`applied`** records where the engine then applies a rule over the resolved value, so the record never claims a value the run did not use:
  - `retries` below the floor;
  - a continuation's model, kept by the task (`task-model/resolve.ts`);
  - a pinned run.
- **The run-level wrapper** is `F/framework/settings/resolve-for-run.ts`, the successor of `offline-settings/for-project.ts`. It gathers the server layer (bound per service), the panel store (workspace, project, Flow, task, person) and the caller's layers (client, fluxnode, run), and returns `ResolvedSettings`.

**Validation where each value enters.** One message shape: `<where>: <key>: <problem>`.

| Entry | Check | Example message |
| --- | --- | --- |
| The file, at start | every problem at once; the server does not start | `fluxiq.settings.json: settings.deadlines.llmCallMs: must be from 1000 to 45000 milliseconds; it is 90000.` |
| The file, unknown key | nearest registered name | `fluxiq.settings.json: settings.retrys: is not a setting. Did you mean retries?` |
| The panel, on save | 400 with each key's problem | `budgetUsd: must be 0 or more dollars.` |
| A client | `SdkError("invalid_settings")` before any call; the server checks again | `settings.permissions.askAtStart: is an access setting: only the server's settings file or the panel can set it.` |
| A FluxNode spec, a run request | contract parse issue with `params.code` `settings.not_at_layer`, `settings.locked` or `settings.invalid` | `options.server.publicOrigin: is a server setting, read when the server starts; a FluxNode cannot set it.` |

### The self-host file

- **Name and format.** `fluxiq.settings.json`, JSON with a `$schema` key for editors. The JSON Schema is generated from the registry and shipped as Core `packages/fluxiq/schemas/fluxiq.settings.schema.json`. A test keeps it equal to the registry, as `K/config/cloud-config-schema.ts` does.

  ```json
  {
    "$schema": "https://getfluxiq.com/schemas/fluxiq.settings.json",
    "version": 1,
    "settings": {
      "budgetUsd": 2,
      "judge": "always",
      "deadlines": { "llmCallMs": 30000 },
      "offlineEngine": true,
      "server": { "publicOrigin": "https://fluxiq.example.org", "signup": "off" }
    },
    "locks": ["server.signup"]
  }
  ```

  `settings` takes the same nested shape a FluxNode's `options` and `overrides` take, merged into one object, so a value is written the same way at every layer. `locks` is proposed, pending Open Questions 3.
- **Location.** Given explicitly, never searched for, so a stray file can never change a server's behaviour:
  - `fluxiq dev --settings <file>` (`F/server/cli/dev-arguments.ts`, `run-dev.ts`);
  - `FLUXIQ_SETTINGS_FILE` for the web panel (`W/lib/fluxiq.ts`) and `fluxiq dev`;
  - the flag wins over the variable.

  Start prints `Settings file: <path> (N values)`. A path given but missing stops the start with that path.
- **Read once, at start.** It is loaded by `F/platform/server-settings/load-file.ts` and bound into the server layer. A change needs a restart, and the panel says so beside each file value. Values for the server half are applied before the instance opens, because folders and ports come from it.
- **Legacy variables: none (MVP scope, Current State).** Each behaviour variable moves into the file and its read is deleted; the Lab writes the file instead.
- **How the panel shows file values.** A new Settings section, "Engine settings" (`W/features/settings-page/engine-settings/`), replaces `W/features/settings-page/offline/`. For each behaviour and access setting it shows:
  - the effective value;
  - its layer, in plain words ("Core's default", "this server's settings file (fluxiq.settings.json)", "this workspace", "this project");
  - the workspace control.

  A file value the workspace overrides reads "The server's file says 2 dollars; this workspace uses 5." A locked file value shows no control. Server-kind values are listed read-only under "Server", with their file or variable source.
- **Cloud.** `K/config/cloud-config-schema.ts` gains a `settings` block. `K/plan/render/` writes it as the deployment's `fluxiq.settings.json`, mounts it, and sets `FLUXIQ_SETTINGS_FILE`. A local rehearsal and a real server use the same file (per the cloud-local rehearsal rule).

### Overrides on both client paths

- **The registry generates the contract schemas.**
  - `fluxNodeOptionsSchema` and `fluxNodeOverridesShape` become the registry's entries for each carrier. Each existing field keeps its name, nesting, bounds and messages, and an E1 fixture test proves it.
  - A setting added later goes under `options`, unless it is a nested override group.
  - Unknown keys stay refused.
  - `canonicalFluxNodeSpec` and `fluxNodeSpecHash` (`C/fluxnode/spec/hash.ts`) are unchanged, so existing saved Flows keep their keys.
- **The client layer.** `FluxIQConnectOptions.settings` (`S/connection/connect-options.ts`) and `fluxIQClientSettingsSchema` (`C/connection/client-settings.ts`) accept every behaviour setting in the same nested shape. The SDK sends them as `context.clientSettings`, as now, and a run's own `context.clientSettings` wins key by key (`S/client/start-run-body.ts`). The extension's paired client (`apps/extension/src/background/panel/fluxnode-run/connect-paired-client.ts`) sends none today and needs no change.
- **The run layer.**
  - `RunOptions.overrides` (`S/client/run-types.ts`) accepts every behaviour setting.
  - `S/client/split-run-overrides.ts` splits it by the registry's `carrier`, not by today's key list.
  - A resume still refuses new settings and keeps the first run's caller layers. The panel and file layers are read again at each segment, as the offline pair is today.
- **The FluxNode layer.** `defineFluxNode({ options, overrides })` (`S/define/types.ts`, `S/define/overrides-input.ts`) accepts the same keys.
- **Today's fixed sets become registry entries,** with nothing removed: `retries`, `judge`, `budgetUsd`, `model`, `mode`, `timeoutMs`, `humanness`, `recordings`, `offlineEngine`, `prompts`, `judgeCriteria`, `tools`, `models`, `deadlines`, `retryWaits`, `pace`.

### Inside a run

- **Resolving once.** `run-fluxnode.ts` resolves once, before the attempt starts:
  - the server layer comes from the service binding;
  - the panel layers come from the generalised panel store (`F/framework/settings/panel-store.ts`, record kind `automation.settings`; old `automation.offline-settings` records are not read, MVP scope);
  - the client, FluxNode and run layers come from the request.
- **The run's frame.** `F/runtime/run-overrides/` becomes `F/runtime/run-settings/`: one frame holding the resolved values, under the same `Symbol.for` store pattern. `automationStudioSetting(key)` returns the frame's value, or outside any run the server layer over the default. Every reader in the table above calls it; nothing calls `process.env` for a registered key. `automationStudioOverriddenText` and `automationStudioJudgeCriteriaText` keep their signatures and read the frame.
- **The caller options** (`caller-options.ts`) are built from the resolved values. The two-layer `resolveFluxNodeOptions` and `resolveFluxNodeOverrides` go once their callers move (E4); `fluxNodeOverridesDigest` is kept and computed over the resolved `overrides` group, so `overridesDigest` and the judge digest stay comparable.

### Provenance

- **The contract.** `C/fluxnode/run/settings.ts` holds `fluxNodeRunSettingsSchema`: a record from key to `{ value, setBy, from?, applied? }`.
  - Prompt, tool and criteria values are recorded as ids, modes and a digest, never their text, because the text is already in the spec and the request.
  - A value is never a secret: the registry refuses secret-format settings.
- **On the result and the record.** `FluxNodeRunResult.settings` is optional, so the change is additive, and the run record stores it (`run-store/record.ts`, `snapshot.ts`). `result.offline.settings` stays, filled from it.
- **Shown in the run's details:**
  - not the panel run page for the MVP (Current State, MVP scope);
  - the SDK's `fluxiq runs` and `fluxiq inspect` (`S/cli/runs-command.ts`, `inspect-command.ts`).

  The panel's run page lists attempt runs. The FluxNode run id is carried onto the attempt's record (E4), so the page reads the FluxNode run's state through the FluxNode API (`C/fluxnode/http/run-state.ts`).

### Access settings

- **The rule.** Lead's reading, **pending the user's answer**: overrides change behaviour, never permissions.
- **Who may set them.** Core's default, the self-host file and the panel (workspace and project) may set access settings. Clients, FluxNodes and runs may not.
- **The switch.** `SETTINGS_ACCESS_LAYERS`, with the registry test that holds it.
- **What counts as access:**
  - sign-in (`server.signup`, `server.profile`, setup code);
  - IAM policies;
  - tenant isolation;
  - which model keys exist and which one serves the workspace;
  - which servers exist (gateway, origins, providers enabled);
  - `permissions.askAtStart`.
- **The panel needs its own IAM action** to change access settings, beside the behaviour one. The offline-settings route's contracts in `W/lib/app-route-iam/contracts.ts` are the pattern, and the generated IAM catalog is regenerated with `FLUXIQ_REGENERATE_IAM_CATALOG=1`.
- **A FluxNode's `scope.acts` is not a setting.** It is part of the spec's identity: the grant a developer declared, hashed with the task. It stays as it is. `permissions.askAtStart: "always"` is how a self-hoster or workspace makes every run ask anyway. See Open Questions 2.

### Migration, with no behaviour change

Each of these holds in the phase that touches it, and the phase's tests prove it:

1. Every default equals today's constant, including the derived ones (model, judge deadline).
2. No legacy variables (MVP scope): the Lab moves from `FLUXIQ_LLM_DEFAULT_MODEL` and the cost ceiling variables to the file in the same unit (E9).
3. Stored offline records keep their values; Flow humanness, the Flow cost limit and per-call cost keep their reading paths through the registry's Flow scope.
4. A spec's canonical form, hash and overrides digest are unchanged on fixtures taken before E1.
5. `result.offline.settings` keeps its shape. `FLUXNODE_SETTING_SOURCES` keeps its seven values.
6. Purse, humanness and model keep their arithmetic through `budgetCeilingUsd`, `fallback` and `applied`.
7. Import-time constants (`AUTOMATION_STUDIO_LLM_DEFAULT_MODEL` and its 15 users) become reads at call time of the server layer, which is bound before the first run.

## Phases

Each phase is a paired task unless it says otherwise. Workers own exactly the listed paths. "Narrow checks" means the tests in the touched directories (Core: `FLUXIQ_TEST_GROUP=parallel vitest run <dirs>` in the package, plus `real-sql` where a store is touched), the package typecheck (`pnpm --filter <package> check`), and `node scripts/structure-audit.mjs` in each repository touched. These are the project's narrow-merge rule; full suites wait for the day's sweep.

- **E1. The registry and the resolver (Core contracts; Opus, since it is the contract every phase builds on).**
  - **Owns:** `C/settings/**` (new); `C/fluxnode/spec/options.ts`; `C/fluxnode/overrides/{schema,shape,resolve,resolved}.ts`; `C/fluxnode/run/{context,result,settings,setting-sources,index}.ts`; `C/connection/client-settings.ts`; `C/index.ts` and the package exports; `packages/contracts/package.json` (minor bump).
  - **Tests in `C/settings/tests/`:** every key unique; every default parses; every access entry within `SETTINGS_ACCESS_LAYERS`; every current option and override key registered; the resolver's order, `lowest`, `entries` and `fallback`; humanness equal to `C/humanness/resolve.ts` on a table of cases; purse equal to `budget-usd.ts` on a table.
  - **Tests in `C/fluxnode/spec/tests/`:** a fixture test that every spec and run request accepted before E1 parses to the same value, with the same canonical form, hash and overrides digest.
  - **Accept:** narrow checks green; no runtime file changed.
- **E2. The runtime pieces (Core; Sonnet).**
  - **Owns:** `F/framework/settings/**` (new: the panel store, binding, caller layers, run resolver); `F/runtime/run-settings/**` (new); `F/framework/automation-service/service/offline-settings/**` (absorbed, then deleted once E4 moves its callers; until then its exports re-export the new ones).
  - **Tests:** the store writes and clears per key (no reader for old `automation.offline-settings` records, MVP scope); resolve-for-run matches `offline-settings/tests/resolve.test.ts` for the offline pair.
  - **Accept:** narrow checks green.
- **E3. The self-host file (Core; Sonnet).**
  - **Owns:** `F/platform/server-settings/**` (new: load, validate, refuse); `F/server/cli/{dev-arguments,run-dev}.ts`; `F/framework/index.ts` (the `settingsFile` option); `F/programs/_shared/runtime.ts` (the server layer bind); `W/lib/fluxiq.ts` (`FLUXIQ_SETTINGS_FILE`); `packages/fluxiq/schemas/fluxiq.settings.schema.json` (generated); `K/config/**`, `K/plan/render/**`.
  - **Tests:** every error message in the table above; a missing file; each moved variable no longer read; the flag over the variable; the schema equal to the registry; cloud renders the file and the variable.
  - **Accept:** narrow checks green; `fluxiq dev --settings <fixture>` prints the line and serves.
- **E4. The FluxNode service and provenance (Core; Opus, since it is where behaviour could change silently).**
  - **Owns:** `F/framework/automation-service/service/fluxnode/{run-fluxnode,caller-options,overrides-frame,fluxnode-run,result-of,target-of}.ts`, `fluxnode/offline/**`, `fluxnode/run-store/**`, `fluxnode/pipeline/run-fluxnode-pipeline.ts`, `fluxnode/run-context/**`; the attempt record's FluxNode run id.
  - **Tests:** a run records every key with the right layer for a value set at each of the seven layers; `result.offline.settings` is unchanged; the existing FluxNode service suite is green unchanged.
  - **Accept:** narrow checks green, with the fluxnode, answer-first and run-overrides directories run.
- **E5. The engine readers (Core; Sonnet, after E4).**
  - **Owns:** every reader in the Findings table (`retry-policy.ts`, `retry-wait.ts`, `arrival-pause.ts`, `harness/run.ts`, `role-routing/{resolution,starting-model}.ts`, `models/catalog/default-model.ts`, `answer-first/task-model/resolve.ts`, `attempt-purse/*`, `run-cost-ceiling/*`, `creation-purse.ts`, `agents/budget/purse.ts`, `creation-spend/record.ts`, `keep-going/backoff.ts`, `flow-less/judge.ts`, `fluxnode/events/person-sink.ts`, `answer-first/flow-run/flow-run.ts`, `person-humanness/`, `flow-settings/{flow-humanness,cost-limit-choice}.ts`, `flow-execution-limits/`); deletes `F/flows/authoring/model/build-call-limit/`; `F/runtime/run-overrides/**` (deleted after its readers move).
  - **Tests:** each reader's existing tests unchanged and green; one test per reader that a registry value from the file layer reaches it.
  - **Report:** lists the stored Flow settings nothing reads, for Open Questions 4.
- **E6. The SDK (Core; Sonnet, parallel with E5).**
  - **Owns:** `S/connection/{connect-options,checked-client-settings,link-to-server}.ts`, `S/node/connect-options.ts`, `S/client/{run-types,split-run-overrides,build-run-request,start-run-body}.ts`, `S/define/{types,overrides-input}.ts`, `S/cli/{runs-command,inspect-command,help-text}.ts`, `packages/sdk/package.json` (minor bump).
  - **Tests:** an access key refused at connect and at run with the message above; any behaviour key reaches the request at the right carrier; the CLI prints a run's settings.
- **E7. The panel (Core apps/web; Sonnet, after E4).**
  - **Owns:** `W/app/api/panel/settings/route.ts` (new; replaces the offline route outright); `W/features/settings-page/engine-settings/**` (new; replaces `offline/`); `W/lib/app-route-iam/contracts.ts`; the IAM catalog (regenerated).
  - **Tests:** the route's IAM for the behaviour and access actions; file values shown with their source; a locked key with no control; the run page lists settings.
  - **Accept:** narrow checks; a manual look at the Settings page and one run's page on `pnpm dev`, which needs the user's authorisation to manage the panel.
- **E8. Server-only settings (Core; Sonnet, parallel with E5).**
  - **Owns:** `F/platform/profile/resolve/**`, `F/framework/index.ts` folder reads (after E3 merges), `F/runtime/llm/step-log/directory.ts`, `F/runtime/recording/gateway-trace/environment.ts`, `F/flows/authoring/model/authoring-mode/`, `W/lib/model-provider-admission/resolve.ts`, `W/lib/workspaces/{manager-limits,primary-workspace-id,create-tenant}.ts`, `W/server/{provisioning-listener,environments}/**` (their environment readers only).
  - **Change:** each reads its key through the server layer (the file), and its old environment variable read is deleted.
  - **Tests:** each resolver's existing tests green; one file-over-default case per resolver.
- **E9. Downstream (this repository; Sonnet).**
  - **Owns:** `packages/test-runner/src/live-llm/{default-model-env,cost-ceiling-env,build-cost-ceiling}.ts`, `packages/test-runner/src/flow-lane/fluxnode-run/{client-settings,offline-settings-on}.ts`, `scripts/lab/live-guards/**`, `scripts/lab/live-campaign/lab-run/command.mjs`.
  - **Change:**
    - The Lab writes a per-run `fluxiq.settings.json` (model, test ceiling, scope) instead of variables. No alias remains, so this lands in the same unit as E3.
    - The live guard reads `result.settings` and refuses on any layer turning the offline pair off.
    - The extension needs no change. Its client settings, if it ever sends any, go through `FluxIQ.connect({ settings })`.
  - **Tests:** the guard's and the runner's tests; `node scripts/structure-audit.mjs`.
- **E10. Docs (both repositories; Sonnet, after E7 and the user's access answer).**
  - **Owns:** Core `README.md`, Core `docs/fluxnodes/guides/settings.md` (new, linked from the FluxNodes index), Core `docs/architecture/` settings page, this repository's `README.md` (one paragraph and a link).
  - **Must show:**
    - the whole `fluxiq.settings.json` with `$schema`, flag and variable;
    - an override at each layer: the file, the panel workspace, the panel project, `FluxIQ.connect({ settings })`, `defineFluxNode({ options })`, `run(..., { overrides })`;
    - reading a run's `settings` and what `setBy` means;
    - which settings are access and who may set them;
    - every example checked against the exported API before the pass is done.

## Risks

- **Behaviour drift.** Purse, humanness and model are not "highest wins", and a uniform resolver would quietly change them. E1's equivalence tables and E4's unchanged suites are the guard.
- **Saved Flows losing zero-call replay** if `options` or `overrides` change shape and so the canonical form or digest. E1's fixture test is the guard.
- **Import-time constants.** `AUTOMATION_STUDIO_LLM_DEFAULT_MODEL` is read when Core loads, before any file. Its 15 users must move to call-time reads, or the file's `model` silently loses to the variable.
- **Two copies of Core in one process** (the web panel bundles Core while the domain imports `dist`). The run frame and the server binding must use the `Symbol.for` store pattern of `F/runtime/run-overrides/store.ts`, or a value set in one copy is invisible to the other.
- **Widening the client layer to every behaviour setting** lets a paired client raise a person's `budgetUsd` or rewrite prompts for that person's runs. That is the user's rule ("override any config setting"). Workspace and file `locks` (Open Questions 3) are how an operator holds a value.
- **Panel above file for access settings.** Without locks, a workspace admin can open sign-up that the self-hoster closed. This is why `server.signup` and similar keys are server-layer-only, and why locks are proposed.
- **Refusing where a value enters** can break an existing FluxNode program once a key becomes locked or access-only. The messages name the key, the layer and who can set it. Nothing existing is access-only today except `confirmActs`, which keeps working.
- **Provenance size.** About 30 keys per run, prompts as digests. This is bounded and small.
- **Dead Flow settings.** The panel still edits fields nothing reads. Registering them would revive dead switches; leaving them misleads people. The lead decides (Open Questions 4).
- **Restart to apply the file.** The panel must say so beside every file value, or a self-hoster will think an edit failed.

## Work Ledger

### 2026-12-01 - Phase E design written (t1128)
- Agent: worker t1128 (worker-heavy), design only.
- Changed: `docs/working/settings-plan.md` (new); `docs/working/README.md` regenerated by the audit's `--update`.
- Why: phase E of the FluxNode-only plan needed a plan another agent can execute: the inventory of every setting and layer, and the registry, resolver, file, provenance, access and migration design.
- Validation: `node scripts/structure-audit.mjs --rule working-docs --update` -> "baseline already current, not rewritten: 524 entries across 10 rules (0 lowered, 0 removed). Re-evaluated working-docs only"; `node scripts/structure-audit.mjs` -> "structure-audit: passed (245 warning(s), 524 baselined)", none naming this document. No code was run: design only.
- Outcome: Partial (design only; awaiting the lead's review)
- Follow-up: the lead reviews, asks the user Open Questions 1, creates the Core paired document, starts E1.

## Open Questions

1. **Decided by the user (2026-12-03): the lead's recommendation.** Only Core's default, the self-host file and the panel set access settings, never clients, FluxNodes or runs, as `SETTINGS_ACCESS_LAYERS` is built. The user's words: "For your waiting on you points, for points 1 and 2 do your recommended". The constant's doc comment in `C/settings/access-layers.ts` still calls it a reading awaiting an answer; the local command-line task corrects it.
2. **Decided by the lead (2026-12-01): yes.** `permissions.askAtStart` defaults to `"when-asked"`, as today, and the file or panel may require `"always"`. A FluxNode's declared `scope.acts` stays part of its identity: the developer's grant, made when the FluxNode is defined. This keeps the user's rule (one plain question at the start, never mid-Flow, no PIN) and does not change existing SDK programs.
3. **Decided by the lead: no locks.** The user asked for global values in a file and for clients and FluxNodes to override any setting, not for locks. The budget is already a ceiling (lowest wins), so no client can raise it past the operator's ceiling. Drop `locks` from E1. Revisit only if the user asks for operator-held values.
4. **Decided by the lead: delete them,** with the panel fields that edit them, in E5. A switch that does nothing misleads people. Saved Flows that still carry these fields read without error and ignore them.
5. **Decided by the lead: accepted** (person scope inside the panel workspace layer; no eighth layer).
6. **Decided by the lead: accepted:** `fluxiq.settings.json`, given only by `fluxiq dev --settings` or `FLUXIQ_SETTINGS_FILE`, never searched for. The README shows both.

### 2026-12-02 - Approved with an MVP cut; E1 next

- Owner: lead, after the user asked "is there anything else in the plan not really needed for mvp? other than features i explicitely asked for like core being only accessible via fluxnodes regardless of client".
- Changed: Current State "MVP scope"; phases E2, E3, E7, E8 and E9 and the design text: no legacy variable aliases, no reader for old offline-settings records, no alias route, no run-page settings panel. The user approved: "no backwards compatability, rest are good". The Core paired document now exists.
- Validation: `node scripts/structure-audit.mjs --rule working-docs` -> "passed (0 warning(s), 2 baselined)".

### 2026-12-02 - E1: the registry and the resolver (t1133)
- Owner: worker-heavy t1133-e1; lead (decisions, verification). Brief and report: `settings-plan/{briefs/t1133-e1.md,reports/t1133-e1.md}`.
- Changed: Core `packages/contracts/src/settings/**` (new), `settings.ts` (new export), `fluxnode/spec/options.ts`, `fluxnode/overrides/shape.ts`, `fluxnode/run/{context,index,result,setting-sources,settings}.ts`, `connection/client-settings.ts`, their tests; contracts 0.37.0.
- Lead's decisions: Current State, "Carried into later phases".
- Validation: lead, in the task's Core tree.
  - `npx tsc --noEmit -p .` (contracts) -> exit 0; `npx vitest run` -> "162 passed (162)", 1418 tests.
  - `pnpm --filter @fluxiq/contracts build` and `--filter @fluxiq/sdk build` -> reused, stamps match; `npx tsc --noEmit -p .` (sdk) -> exit 0; `npx vitest run` (sdk) -> "24 passed (24)".
  - `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` (fluxiq) -> exit 0.
  - `node scripts/structure-audit.mjs` -> "passed (457 warning(s), 1325 baselined)".
- Not verified: registry defaults against the runtime constants (E5 adds that test); no runtime reads the registry yet.

### 2026-12-02 - E2: the runtime pieces (t1135)
- Owner: worker t1135-e2; lead (verification). Brief and report: `settings-plan/{briefs/t1135-e2.md,reports/t1135-e2.md}`.
- Changed: Core `packages/fluxiq/src/framework/settings/**` and `runtime/run-settings/**` (new), `framework/automation-service/service/offline-settings/**` (thin wrappers); fluxiq 0.70.0.
- Validation: lead, in the task's Core tree.
  - `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/framework/settings src/runtime/run-settings src/framework/automation-service/service/offline-settings src/framework/automation-service/service/flow-recordings src/framework/automation-service/service/fluxnode src/programs/_shared src/framework/environments/offline` -> parallel "74 passed (74)"; real-sql "3 failed | 36 passed (39)" under heavy load.
  - The three failing files alone, through the heavy-slot gate -> "3 passed (3)", 9 tests; the same three on plain `dev` -> "3 passed (3)" alone and 2 failed under the same load. Load only (a run ending `stopped`, a 180 s timeout), not E2.
  - `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` -> exit 0; `node scripts/structure-audit.mjs` -> "passed (457 warning(s), 1325 baselined)".
- Not verified: no host binds the server layer yet (E3); no runtime reader uses the new code outside the offline wrappers (E4, E5).

### 2026-12-03 - E3: the self-host settings file, and the Lab's trace setting (t1137)
- Owner: workers t1137-e3 and t1137-e9-trace; lead (the stale `web-workspaces.test.ts` expectation, integration, verification). Briefs and reports: `settings-plan/{briefs,reports}/t1137-*.md`.
- Changed: Core `platform/server-settings/**` (new), `schemas/fluxiq.settings.schema.json` (generated), `server/cli/**`, `framework/index.ts`, `programs/_shared/runtime.ts`, `apps/web/src/lib/**`, `packages/cloud/**`; fluxiq 0.72.0. Downstream `packages/test-runner/src/{environment,coordinator,demo-workspace}**`, `scripts/lab/live-guards/launch-settings.mjs`.
- Validation: lead, in the task's trees with `dev` (t1130) merged in, through the gate.
  - `pnpm --filter @fluxiq/contracts --filter @fluxiq/sdk --filter fluxiq --filter @fluxiq/client-gateway-websocket --filter @fluxiq/ui-components build` -> all Done; `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` in `packages/fluxiq` and `apps/web` -> exit 0 each (the web one on its default heap ran out of memory first).
  - `vitest-groups --groups=parallel,real-sql` over server-settings, cli, programs/_shared, settings, run-settings, offline-settings, gateway-trace and the README test -> "71 passed (71)", 492 tests; "15 passed (15)", 60 tests.
  - The same over `apps/web` `src/lib/tests src/lib/workspaces src/app/api/panel/offline-settings` -> "31 passed (31)", 306 tests; "5 passed (5)", 68 tests (three of these failed on `dev` before).
  - Core `node scripts/structure-audit.mjs` -> "passed (459 warning(s), 1325 baselined)".
  - Downstream: `node --test dist/tests/environment.test.js dist/tests/coordinator-existing.test.js` (test-runner, built) -> 21 pass, 0 fail; `node --test scripts/lab/live-guards/tests/rules.test.mjs` -> 9 pass, 0 fail; `node scripts/structure-audit.mjs` -> its one violation was this document's index row, regenerated with `--rule working-docs --update`.
- Not verified: a real `next start`, a cloud deployment, a Lab run.

### 2026-12-04 - One purse per run, $0.25 by default (t1146)
- Owner: worker t1146-one-purse (worker-heavy); lead (the decisions-left count added to the brief, integration, verification). Brief and report: `settings-plan/{briefs,reports}/t1146-one-purse.md`.
- Why: the first live FluxNode run (records/owing-list, fluxnode-only-plan ledger) had a $5 budget but a hidden $0.25 ceiling from the model setup, and a decisions-left count priced every decision uncached, so the wrap-up began at decision 2 and the run ended with nothing.
- Changed: Core `runtime/answer-first/attempt-purse/**`, `runtime/llm/{session-key-provider,keyed-provider-resolution,loop-budget}.ts`, `flows/authoring/model/**` (run-cost-ceiling reduced to the Lab's test ceiling), `contracts/src/settings/registry/option-values/default-budget-usd.ts`, `scripts/any-environment/lib/live-model.mjs`, `apps/web/.../settings/flow-settings-model.ts` and its round-trip test; fluxiq 0.76.0, contracts 0.42.0. Merges: Core e88ec9429, downstream 044362c5c.
- Validation: lead, in the task's trees with `dev` merged in.
  - `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <t1146 Core tree>` -> "96 file(s) in 3 project(s), 0 error(s)".
  - `vitest-groups --groups=parallel,real-sql` over the changed fluxiq directories (one-purse, loop-budget-cached-price, keyed-provider-resolution, attempt-purse, run-budget), through the gate -> "6 passed (6)", 63 tests; "1 passed (1)", 3 tests; exit 0.
  - Core `pnpm task finish t1146` -> contract tests passed; "structure-audit: passed (474 warning(s), 1278 baselined)"; "typecheck-changed: 96 file(s) in 3 project(s), 0 error(s)". Downstream finish -> `node scripts/structure-audit.mjs` passed.
- Not verified: `apps/web` `settings-round-trip.test.tsx` (its vitest config needs a rebuilt Core library; it reads source text, and both strings it pins were confirmed by grep); no live run yet.

### 2026-12-05 - Remove unused panel per-call cost limit (t1149)
- Owner: worker t1149 (`Panel Cost Cleanup Finisher (t1149)`); lead (verification, merge). Report: `settings-plan/reports/t1149-panel-flow-cost-limit.md`.
- Changed: removed the dead per-call `maxEstimatedCostUsd` panel setting and its untouched resolution path across Core `packages/fluxiq` and `apps/web`; bumped `fluxiq` to 0.77.0. Merges: Core `11c3ff71d`, downstream `0871badbb`.
- Validation: lead verified typecheck, targeted Core tests, and `structure-audit` in both repos before merging via `pnpm task finish t1149`.

### 2026-12-05 - Lab one-$0.25-budget cleanup (t1148)
- Owner: worker t1148 (`Lab Budget Finisher (t1148)`); lead (verification, merge). Report: `settings-plan/reports/t1148-lab-one-budget.md`.
- Changed: deleted the Lab's leftover `$5` default (`CLAUDE_LIVE_BUILD_COST_USD`) and Core's `$0.10` test default, made `$0.25` the single default budget across Core and Lab, refused higher limits, and ensured multi-attempt Lab tasks share one `$0.25` purse; bumped `fluxiq` to 0.78.0. Merges: Core `3ae36b666`, downstream `2e5a84302`.
- Validation: lead verified Core budget reader tests, Lab guard/runner tests, typechecks, and `structure-audit` in both repos before merging via `pnpm task finish t1148`.

### 2026-12-05 - E6: SDK client settings, carrier-based run overrides, and CLI provenance (t1158)
- Owner: worker t1158 (`Settings Plan E6 SDK Worker (t1158)`); lead (independent verification, merge, build). Report: `settings-plan/reports/t1158-e6.md`.
- Changed: Core `packages/sdk/src/connection/{checked-client-settings,connect-options}.ts`, `node/connect-options.ts`, `client/{build-run-request,run-types,split-run-overrides,start-run-body}.ts`, `define/{overrides-input,types}.ts`, `cli/{help-text,inspect-command,runs-command}.ts`, and tests; bumped `@fluxiq/sdk` to `0.12.0`. Core merge: `5a916d207`.
- Validation: lead independently verified in `fxwork/t1158/!FluxIQ`: `node scripts/typecheck-changed.mjs --cwd ...` -> `18 file(s) in 1 project(s), 0 error(s)`; `node scripts/structure-audit.mjs --changed` -> `passed (477 warning(s), 1134 baselined)`; `pnpm.cmd --filter @fluxiq/sdk exec vitest run` -> `29 passed (29), 163 passed | 2 skipped (165)`; `@fluxiq/sdk` built and cached (`425 files`).

### 2026-12-05 - E8: Server-only settings on file/server layer (t1159)
- Owner: worker t1159 (`Settings Plan E8 Server Settings Worker (t1159)`); lead (independent verification, merge). Report: `settings-plan/reports/t1159-e8.md`.
- Changed: Core `packages/fluxiq/src/platform/{server-settings,profile}/**`, `framework/index.ts`, `runtime/llm/step-log/directory.ts`, deleted `runtime/recording/gateway-trace/{environment,from-environment}.ts`, `flows/authoring/model/authoring-mode/**`, regenerated `schemas/fluxiq.settings.schema.json`, `apps/web/src/lib/{model-provider-admission,workspaces}/**`, `apps/web/src/server/{provisioning-listener,environments}/**`, and tests; bumped `fluxiq` to `0.85.0`. Core merge: `550d99423`.
- Validation: lead independently verified in `fxwork/t1159/!FluxIQ`: `typecheck-changed` -> `0 error(s)`; `structure-audit --changed` -> `passed (476 warning(s), 1134 baselined)`; `packages/fluxiq` `vitest-groups --groups=parallel,real-sql` -> `36 passed (36), 202 tests` + real-sql passed; `apps/web` `vitest-groups --groups=parallel,real-sql` -> `41 passed (41), 324 tests` + `11 passed (11), 58 tests`.

### 2026-12-05 - E4: FluxNode service 7-layer settings resolution and provenance (t1157)
- Owner: worker-heavy t1157 (`Settings Plan E4 Worker (t1157)`); lead (independent verification, merge). Report: `settings-plan/reports/t1157-e4.md`.
- Changed: Core `packages/fluxiq/src/framework/automation-service/service/fluxnode/{caller-options,fluxnode-run,overrides-frame,result-of,run-fluxnode,target-of}.ts`, `fluxnode/{offline,pipeline,run-context,run-store}/**`, `answer-first/{attempt,attempt-store,caller}/**` (`fluxNodeRunId` linkage), `flow-bootstrap-commands/contracts.ts`, and tests (`fluxnode/tests/run-settings/**`); bumped `fluxiq` to `0.86.0`.
- Validation: lead independently verified in `fxwork/t1157/!FluxIQ`: `typecheck-changed` -> `27 file(s), 0 error(s)`; `structure-audit --changed` -> `passed (477 warning(s), 1134 baselined)`; `vitest-groups --groups=parallel,real-sql` -> `24 passed (24), 158 tests` + `4 passed (4), 12 tests` (including 7-layer provenance, `offline.settings` derivation, pipeline provenance, and `fluxNodeRunId` attempt linkage).
- Follow-up: Requirement 3a (`checkSettingsAtLayer` named refusal on spec/run-request parsing in `packages/contracts/**` + `server/fluxnode-api/**`) stays noted for a small contracts+API pass.

### 2026-12-05 - E7: Unified /api/panel/settings route, behaviour/access IAM, and engine-settings UI (t1161)
- Owner: worker t1161 (`Settings Plan E7 Panel Worker (t1161)`); lead (unblock authorization, independent verification, merge). Report: `settings-plan/reports/t1161-e7.md`.
- Changed: Core `packages/fluxiq/src/settings.ts`, `package.json` (`./settings`), `framework/index.ts`, `programs/_shared/runtime.ts` (`fluxiq.programs.settings`), `platform/iam/catalog/**`, `packages/contracts/src/iam/actions.generated.ts`, `apps/web/src/app/api/panel/settings/**` (replacing `offline-settings/**`), `features/settings-page/engine-settings/**` (replacing `offline/**`), `SettingsPage.tsx`, `lib/app-route-iam/contracts.ts`, and tests; bumped `@fluxiq/contracts` to `0.46.0` and `fluxiq` to `0.87.0`. Core merge: `0c140de81`.
- Validation: lead independently verified in `fxwork/t1161/!FluxIQ`: `typecheck-changed` -> `25 file(s) in 3 project(s), 0 error(s)`; `structure-audit --changed` -> `passed (476 warning(s), 1134 baselined)`; `packages/fluxiq` IAM catalog tests -> `3 passed (3), 14 tests`; `apps/web` `vitest-groups --groups=parallel,real-sql` -> `4 passed (4), 34 tests` (route IAM, file source, workspace/project edit & clear).

### 2026-12-05 - E5: Engine readers wired to runtime/run-settings (t1160)
- Owner: worker t1160 (`Settings Plan E5 Engine Readers Worker (t1160)`); lead (`stopped-note.test.ts` E8 update, independent verification, merge). Report: `settings-plan/reports/t1160-e5.md`.
- Changed: Core `packages/fluxiq/src/runtime/run-settings/**`, `runtime/run-overrides/**` (thin bridge while `framework/environments/**` migrates), `engine/automation/{retry-policy,defensive/retry-wait,pacing/arrival-pause}.ts`, `runtime/llm/**`, `runtime/models/**`, `runtime/answer-first/attempt-purse/**`, `runtime/result-verification/flow-less/judge.ts`, `runtime/agents/budget/purse.ts`, `runtime/flow-authoring/bootstrap/creation-spend/record.ts`, `flows/authoring/model/{run-cost-ceiling/**,deleted build-call-limit/**}`, `framework/automation-service/service/{answer-first,person-humanness,flow-settings,flow-bootstrap-commands,fluxnode/events}/**`, and tests; bumped `fluxiq` to `0.88.0`. Core merge: `954d3d778`.
- Validation: lead independently verified in `fxwork/t1160/!FluxIQ`: `typecheck-changed` -> `57 file(s) in 1 project(s), 0 error(s)`; `structure-audit --changed` -> `passed (476 warning(s), 1134 baselined)`; `vitest-groups --groups=parallel,real-sql` -> all parallel + 16/17 real-sql passed, then fixed `flow-run/tests/stopped-note.test.ts` off deleted `FLUXIQ_LLM_STEP_LOG_DIR` onto `bindAutomationStudioServerSettings` -> `1 passed (1), 2 tests`.
- Follow-up: `deadlines.modelSilence.baseMs` default drift (`5_000` in contracts vs `1_000` runtime) and dead `flow_settings` fields documented in `t1160-e5.md`.

### 2026-12-05 - E10: Settings documentation across Core and downstream (t1163)
- Owner: worker t1163 (`Settings Plan E10 Docs Worker (t1163)`); lead (independent verification, commit, push). Report: `settings-plan/reports/t1163-e10.md`.
- Changed: Core `README.md`, `docs/fluxnodes/{README.md,guides/settings.md}`, `docs/architecture/{README.md,settings.md}` (`ed7148eb4`); downstream `README.md` (`508d35bd5`).
- Validation: lead independently verified `structure-audit --changed` in both repos (`passed`) and Core `readme-quick-start.test.ts` (`1 passed (1), 4 passed (4)`).

### 2026-12-05 - E9: Downstream Lab settings file and live-guard provenance cutover (t1162)
- Owner: worker t1162 (`Settings Plan E9 Downstream Lab Worker (t1162)`); lead (independent verification, commit, push). Report: `settings-plan/reports/t1162-e9.md`.
- Changed: `packages/test-runner/src/{environment,coordinator}.ts`, `demo-workspace/core-process.ts`, `live-llm/{default-model-env,core-default-model,cost-ceiling-env,build-cost-ceiling}.ts`, `flow-lane/fluxnode-run/offline-settings-on.ts`, `scripts/lab/live-guards/{index,launch-settings,result-settings,rules/guard-state,rules/offline}.mjs`, `scripts/lab/live-campaign/lab-run/command.mjs`, and tests.
- Validation: lead independently verified `typecheck-changed` -> `15 file(s) in 1 project(s), 0 error(s)`; `structure-audit --changed` -> `passed (242 warning(s), 524 baselined)`; `node --test` across `scripts/lab/live-guards/tests/*.test.mjs`, `scripts/lab/live-campaign/tests/command-line.test.mjs`, and 7 `packages/test-runner/dist` suites -> `136 pass, 0 fail`.
