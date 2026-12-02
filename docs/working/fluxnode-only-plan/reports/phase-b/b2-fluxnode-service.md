# B2: the FluxNode service as the one door (t1114 phase B, I-2)

## Outcome

Done, with two engine-side gaps reported below: take over needs a run-control gate the attempt does not open, and `interpretationSpend` is carried but ignored. All six items are built in `K/` (`packages/fluxiq/src/framework/automation-service/service/fluxnode/`), each with provider-free tests. My files typecheck with no errors and add no structure-audit violations. The FluxNode suite has 174 passing tests. Its 2 failures are pre-existing: both are in `managed-hosts.test.ts` and both were already in the baseline I took before editing.

## Public API changes (from the `K/` barrel)

- **`FluxNodeCaller`** has a new variant: `{ principal: "person"; policy: "FluxNodeRunner"; via: "panel_session" | "paired_client"; actorUserId; actorSessionId }`.
- **`FluxNodeService.control(caller, runId, { action: "take_over" | "hand_back" })`** is new and required. It returns `FluxNodeServiceOutcome<FluxNodeRunStateBody>`.
- **`FluxNodeServiceSource`** gains two fields:
  - `runtimes?: Pick<AutomationStudioRuntimeBundles, "forRuntime">` (exported as `FluxNodeRuntimes`);
  - `runStore?: FluxNodeRunStore`. When omitted, a service with storage uses the project store and a service without storage uses memory.
- **New exports:** `createMemoryFluxNodeRunStore`, `createProjectFluxNodeRunStore`, and the types `FluxNodeRunStore`, `FluxNodeRunRecord`, `FluxNodeRunOwner`, `FluxNodeRuntimes`.
- **Results** now set `projectId` always, `attemptId` when an attempt ran, and `waitingReason` (`setup` or `person`) on every `waiting_for_person`. A person's Stop gives `resumeHandle` on `stopped`.

## What changed and why

1. **Person callers** (`callers/`).
   - `get`, `events`, `answer`, `stop`, `control`, `list` and resume refuse another person's run as `unknown_run`.
     - The contracts have no `not_found` code, so I used `unknown_run`, which looks the same as a run that does not exist. See Open questions.
   - The owner sees every run.
   - A person's model calls carry `caller: { actorUserId, actorSessionId }`, which goes to `generateFlowBootstrapAdaptation` through `run.payer`. Child runs of a pipeline inherit the parent's owner and payer.
   - Idempotency keys are per person, both in the registry slot and in the durable claim (`act-scope/idempotency-keys.ts`). The owner's slot hash is unchanged, so its existing keys still match.
2. **`context` on start** (`run-context/`, `homes/`, `owner-flows.ts`, `target-of.ts`, `caller-key.ts`, `caller-options.ts`).
   - **Home project.**
     - The project must exist, otherwise the run is refused `invalid_request` before anything is made.
     - The home keeps one Flow per name: a new spec hash under a known name reuses that Flow.
     - A name met for the first time on a words-keyed run takes the task's known Flow. The lookup is the same `automationStudioAnswerFirstKnownFlow` the chat's shortcut uses, and the Flow is taken only if it is no other FluxNode's.
     - The goal is written with `saveFlowGenerationInstruction`, the chat's own goal writer. This keeps the Flow at one `generation` goal, so the words key matches the chat's.
   - **`taskIdentity: "words"`.**
     - The run's execution binding keeps the marker `fluxnode:<name>:<hash>:words`, which is allowed in `execution-task.ts`.
     - The caller options leave out `taskKey`, so `task-key.ts` computes the key from the words and origin.
   - **`confirmActs: "at_start"`.** This reproduces what the chat door passes:
     - the request has `permittedConsequences: []`, `taskActs` set to the spec's classes, and `permissionAskTimeoutMs: AUTOMATION_STUDIO_FLOW_BOOTSTRAP_PERMISSION_ASK_TIMEOUT_MS`;
     - the caller options leave out `scope`, so `caller/applied.ts` routes the existing start gate's question through the person sink;
     - the question arrives as `person_needed` with need `confirm`, and `done` grants.
   - **`conversationId`.** Noted with `locator.noteConversation` before the attempt. If the note fails, a failed `step` event says so and the run goes on.
   - **`evidence.recordingIds`.**
     - Needs a home project.
     - Checked at admission with `supportingAutomationRecordings`.
     - Linked as `linkedRecordingIds` on the goal.
   - **`processing`, `interpretationSpend`, `humanness`.** These are passed as the chat passes them: `taskProcessing`, `interpretationCostUsd`/`interpretationCalls` and request `humanness`. An unreadable `processing` and a non-integer `humanness` are refused.
     - When `humanness` is absent, the service reads the person's stored level. This works because the request's `caller` is now the person (`service.ts:1567`, `AutomationStudioPersonHumanness.startingFor`).
   - **`clientSessionId`.** I traced how the chat door picks the acting client, and it does not pick one:
     - `generate.ts` passes only `caller.actorSessionId`, the authenticated session, which decides whose key pays.
     - The client that acts is chosen by `client-gateway-transport.ts:131-143` `selectSession`: the newest ready, paired session that matches the command. A `preferredSessionId` is honoured only if the dispatch context carries one, and builds never do.
     - So "carry it the same way" means the id is kept on the run's carried context and record, and it selects nothing. See Open questions.
3. **Results** (`result-of.ts`, `run-fluxnode.ts`, `fluxnode-run.ts`).
   - **Setup needed.** A `setup_needed` answer, which `run-fluxnode.ts:127` used to swallow, now ends `waiting_for_person` with `waitingReason: "setup"`, the setup step's words cleaned to fit `personText`, and a resume handle.
     - The check reads the status directly instead of importing `answer-first/setup` at runtime. That import closed a 129-module import cycle.
   - **A person's Stop.** `run.stop(reason, byPerson)` gives a `stopped` run a resume handle. The program's Stop, a timeout and the service closing give none.
   - **`addBudgetUsd` on resume.** It raises the first run's resolved budget, with a ceiling of $100,000.
   - **Every result** now carries `projectId`, and `attemptId` when an attempt ran.
4. **`control`** (`run-control/`).
   - Each run follows its activity-hub `run` subjects on its project and Flow, through `fluxNodeSessionRuns`.
   - `take_over` calls `service.runControl.pause(project, newestLiveSession, { holder: "person" })`.
   - `hand_back` calls `service.instructionAuthority.resume(..., { afterManualAction: true })`, which is what the panel endpoint does.
   - With no live session the call is refused `invalid_request` in words. An ended run answers `run_ended`.
5. **Run store** (`run-store/`, `run-registry.ts`).
   - **`FluxNodeRunStore = { load(); save(record) }`.**
     - The memory implementation is the port's default.
     - The project implementation writes each record into its run's project through `ProgramJsonStore`. That uses the project's own SQLite where the project has an owning layout, and otherwise a file.
     - Each project keeps a run index, and the owner project keeps the list of projects that hold runs.
     - Saves of one run are serialized and coalesced.
   - **The registry** keeps live runs in memory as before, writes every change through, and reads all records back once (`ready()`).
     - **Interrupted runs.** A record with no result reads back as `waiting_for_person`, "Core restarted …", with a handle.
     - **Secrets.** Secret values are withheld from `carried`. Such a run reads back but cannot be resumed after a restart, and it is refused in words.
     - **Unreadable records.** An unreadable record fails `load`, and the service answers `internal`. It never reads a run as absent.
   - **Kept semantics:** idempotency, flow tails, close draining (now also awaiting saves), listing and cursors.
6. **Runtime selection** (`runtime-view/`).
   - `forRuntime(spec.runtime)`:
     - returning `undefined` refuses `invalid_request` at start, and for pipeline children;
     - returning a fallback that names no runtime uses the bound domain, as today;
     - returning anything else passes the view as `callerOptions.runtime` on every engine call, resumes included.
   - No registry is created.

**Existing tests changed** (all in my owned folder):

- `model-routing`: an unknown model now expects the setup ending.
- `act-scope`: the two restart cases now expect the key to be answered by the stored run.
- `corrupt-scoped-memory` (2), `pin-act-scope` (2) and the `idempotency` facade test now use a new lane option, `forgetRuns`. With it, each FluxNode service keeps records in memory only, so the durable-claim guards are still exercised the way they were written to be.
- `library-lane.ts`, additive changes:
  - options `runtimes`, `noModel`, `forgetRuns`;
  - run option `caller`;
  - `person()` helper;
  - `payers`, the caller each model resolution was made for.

**Docs changed:**

- New: `docs/fluxnodes/guides/runs-and-people.md`. It covers callers, home projects, `context`, endings and carrying on, persistence, take over and runtime.
- Corrected: `README.md` (endings table, missing-key setup ending, page list), `reference/http-api.md` (`resumeHandle`, `addBudgetUsd`, `context`, persistence, per-person keys, result fields, stop) and `reference/errors.md` (`unknown_run`, `internal`).
- No HTTP `/control` route is documented, because the server does not serve it yet.

## Commands run and observed results

- **Baseline, before edits:** `npx vitest run src/framework/automation-service/service/fluxnode` printed `Tests 2 failed | 130 passed (132)`. The 2 failures are `managed-hosts.test.ts > refuses a pipeline leaf runtime undefined before admission` (nested false and true), with `TypeError: Cannot serialize a value that is not JSON`.
- **Final:** the same command printed `Test Files 1 failed | 43 passed (44)` and `Tests 2 failed | 174 passed (176)`. The only failures are the same two baseline ones.
- **New unit tests:** callers, runtime-view, run-context (2), run-control, run-store, run-context-shapes and run-registry-store printed `Test Files 9 passed`, `Tests 33 passed`. These were run before the two context-shape files were merged into one.
- **New service tests:** `one-door.test.ts` (with the runtime tests merged in) and `home-projects.test.ts`: 11 tests passed.
- **Mutation check:** forcing `confirmAtStart: false` made "asks its one question at start" fail with `expected [] to deeply equal [ Array(1) ]`. I restored the code.
- **Typecheck:** `tsc --noEmit` over packages/fluxiq, which is `pnpm --filter fluxiq check`'s command run directly, printed no errors in my files. Other files in flight:
  - `answer-first/attempt/offline-engine/tests/offline-fixture.ts(56)` TS2322 (offline lane);
  - `server/fluxnode-api/tests/fake-fluxnode-service.ts(51)` TS2322. This is caused by the new required `control` method; that fake needs a `control` method.
- **Structure audit:** `node scripts/structure-audit.mjs` printed `19 violation(s) across 3 rule(s)`, none in my files. They are all offline-engine: `imports` 1, `naming` 16 (path depth), `statement-packing` 2. Advisory warnings in my area:
  - `create-fluxnode-service.ts` is 403 lines (the advisory threshold is 400);
  - `fluxnode/tests/` has 24 files;
  - `library-lane.ts` has 9 exports.

  The audit also printed "1 baseline entries can be lowered"; I did not run `structure:baseline`, because baselines are out of scope.

## Not verified

- **Take over / hand back on a real attempt.**
  - Answer-first attempts, both their rounds and their saved-Flow replay, never open `service.runControl`. I grepped `answer-first/` and found no `runControl`.
  - So for a FluxNode run, `control` will normally answer "Nothing in this run is at a step that can be handed over". It works only where a live runtime session on the run's Flow has run control open.
  - Unit tests prove the mapping. Making take over real needs the engine to open a run-control gate for attempts; those are `service.ts` and `answer-first/` changes, outside my scope.
- **`interpretationSpend` is passed but does not reach the purse.** `service.ts:1556` opens the creation purse with `repair: … || authoringMode === "answer-first"`, which zeroes `interpretationCostUsd` (`creation-purse.ts:81`). The chat door has the same behaviour today.
- **Person's stored humanness with a bound reader.** The mechanism is the service's, and I did not test it end to end.
- **The project store on an SQLite owning layout.** It was tested on the lane's data directory and on plain files only.
- **The HTTP/server mount, SDK, extension, full repository suites and live runs.** Not run; these are out of scope under the narrow-checks rule.

## Open questions or contradictions found

1. **`not_found` versus `unknown_run`.** The brief and I-2 say `not_found`, but `FLUXNODE_ERROR_CODES` has no such code. I used `unknown_run`. If `not_found` is wanted, B1 must add it.
2. **Take over is only nominal on attempts** (see Not verified). It needs a lane that owns `service.ts` and `answer-first/`.
3. **`clientSessionId` selects nothing**, because nothing in the build path carries a preferred session. Picking the acting client would need a `preferredSessionId` threaded into the build's dispatch context: the domain evidence binding or the runtime service, outside `K/`.
4. **`confirmActs: "at_start"` drops the spec's `sites` limit.** Any caller `scope` suppresses the ask (`caller/applied.ts`), so a run cannot have both. Keeping the sites would need `applied.ts` to accept sites without a grant.
5. **Server fake needs `control`.** `server/fluxnode-api/tests/fake-fluxnode-service.ts` needs a `control` method for the new required method. That file belongs to the server lane.
6. **Restart now keeps runs.** The project store is the default when the service has storage. After a restart, a repeated idempotency key now returns the stored run (as it did before a restart) instead of launching a new execution. Existing tests that assumed restart forgets now opt into `forgetRuns`.
7. **Owner project created on first read.** On a fresh engine, the first `get` or `list` creates the owner project "FluxNodes", because the run locator lives there.

## Follow-up (wave 3)

### Outcome

Done. All seven items are built. The FluxNode directory, the transport tests and the caller tests pass with no failures. That includes the two `managed-hosts` tests that were failing before this follow-up started. Wave 2's open questions 4, 5 and 7 are now resolved.

### What changed and why

1. **Import cycle.**
   - **Root cause.** My first pass had a runtime import in `run-fluxnode.ts` of `../answer-first/setup/`. That made a loop: `setup-needed` → `attempt` → `run-attempt` → `runtime/result-verification` → `recovery/annotation/annotate.ts` → `service/index.ts` → `fluxnode` → `run-fluxnode`.
   - **Fix, part 1** (already in place before this wave). That import is now type-only. A static value-import walk from `fluxnode/index.ts` no longer reaches `annotate.ts` (my script printed "no path").
   - **Fix, part 2** (this wave). `packages/fluxiq/src/runtime/adaptation/recovery/annotation/annotate.ts` now imports `flowRunSummaryWithInterventionSummaries` from `service/summaries/index.ts` instead of `service/index.ts`, as the brief directed. It is a one-line change, outside my listed paths.
   - **Still on the service barrel.** `adaptation-promotion.ts`, `annotation/patches.ts`, `step-evidence-resolution.ts` and `target-evidence-check.ts` still import `service/index.ts`. They need `isJsonRecord`, `compactJsonObject` and `adaptationRequiresChangeProposal`, which sit in loose files that only that barrel exposes. None of them closes a cycle now; the audit's import-cycles rule names no fluxnode or annotate module.
2. **Offline settings layers and the `offline` result** (`fluxnode/offline/`).
   - The engine call runs inside `AutomationStudioOfflineSettingsCallerLayers.within({client, fluxnode, run}, ...)`. The layers are `context.clientSettings`, the spec's options and the run's options, each trimmed to `recordings` and `offlineEngine`.
   - The settings are resolved under the same layers with `automationStudioOfflineSettingsFor`.
   - Every FluxNode spec result now carries `offline: {ran, verdict?, passed, failed, notCovered, note?, settings}`, with each setting's `setBy`.
   - **Where the counts come from.** The attempt's `simulation` slot holds only `{verdict, flags}`, with no counts. So the counts and the note come from the engine's own `detail.kind: "offline"` activity rows on the run's project and Flow; a pass after the draft is preferred over a tool pass.
   - When nothing ran, the note says why, in plain words.
3. **T1, environment scope** (`runtime-view/environment-scope.ts`).
   - t1113's `framework/environments/scope/` is not in this tree. I read its signature in `fxwork/t1113` without changing anything there.
   - The call is bound through a port, `FluxNodeServiceSource.environmentScope = { environmentOf(view), allows(environment, view, scope) }`. When t1113 lands, `allows` is `environmentScopeAllows`. The environment's own `scope.start(start)` is called here.
   - **When it runs.** At admission, on the view `forRuntime` selected (the fallback included), for both runs and pipeline children.
   - **Fails closed.** Each of these refuses `invalid_request` with a plain cause: an unknown environment, a start the environment refuses, a start check that throws, a scope it refuses, and a judgement that throws.
   - With no port bound, nothing is checked.
   - Tests use a local stub.
4. **T2, act-class table.** `FLUXNODE_ACT_CONSEQUENCES` (new file `act-consequences.ts`) and `fluxNodePermittedConsequences` are exported from `service/fluxnode/index.ts`.
5. **`confirmActs: "at_start"` keeps the site limit.**
   - The caller options now always carry the spec's scope.
   - `answer-first/caller/applied.ts`: when the request declares `taskActs` (the start question's classes), the caller scope is a limit only. The scope gate and the replay scope still hold its sites and the classes that may be granted. The scope grants nothing: the request's own permitted consequences stand, the instruction read is kept, and the start question goes through the person sink.
   - With no `taskActs`, the scope is still the standing grant, as before.
6. **Acting client** (`packages/fluxiq/src/runtime/client-gateway-transport.ts`).
   - New `ClientGatewayRuntimeTransport.actingFor({sessionId?, operatorUserId?}, work)`. It sets an AsyncLocalStorage frame that `selectSession` reads on every dispatch.
   - Only ready sessions matching the named `sessionId` and the person's `operatorUserId` remain. When none remains, the command is refused ("No paired client gateway session matches ...") and is never sent elsewhere.
   - **The gateway can tell owners apart.** `ClientGatewaySession.operatorUserId` is the approving person (`client-gateway/service/sessions.ts` `attachTrustedClient`), so nothing was missing.
   - The FluxNode run sets the frame around its engine call:
     - `sessionId` comes from `context.clientSessionId`;
     - `operatorUserId` comes from a person caller's user id;
     - an owner run with no `clientSessionId` sets no frame, as before.
7. **No owner project on first read.** The project run store's locator is now `{ find, make }`. `load` uses `find`, so a missing owner project means no runs and nothing is made. A save uses `make`, and lists the project in the owner project's list before the run goes in the project's index. The new `FluxNodeOwnerFlows.existingProjectId()` never creates the owner project.
8. **`managed-hosts` root cause.**
   - The failing tests delete `runtime` from an already-parsed spec to model a malformed caller in the same process.
   - The service then hashed that spec. `fluxNodeSpecHash` → `canonicalJson` now uses the strict serializer (contracts commit e63f3c90f), which refuses an `undefined` member, so registration threw a TypeError instead of refusing.
   - **Fix** (`spec-refusal.ts`). `register` and `start` check an in-process spec as the contract does, and refuse `invalid_spec` with the issues under `/spec`, before anything is hashed or registered.
   - The two managed-hosts tests (`refuses absent or different runtime bindings`, `refuses a pipeline leaf runtime undefined`) now expect `invalid_spec` at `/spec/runtime` where the runtime is missing. Every other expectation is unchanged.

**Docs.**
- `guides/runs-and-people.md`:
  - the site limit kept under `at_start`;
  - `clientSessionId` and `clientSettings`;
  - new sections "Which client a run acts in", "The offline engine" and "Checks at admission";
  - environment scope and the act-class table.
- `reference/http-api.md`: the result's `offline` row, and the `context` row.
- `reference/errors.md`: `invalid_spec` covers in-process specs.

### Commands run and observed results

- `npx vitest run src/framework/automation-service/service/fluxnode src/runtime/tests/client-gateway-transport-acting.test.ts src/runtime/tests/client-gateway-transport.test.ts src/framework/automation-service/service/answer-first/caller/tests` (from packages/fluxiq) printed `Test Files 54 passed (54)` and `Tests 245 passed (245)`.
- `npx vitest run src/framework/automation-service/service/answer-first/apply-proven/tests` printed `Test Files 2 passed (2)` and `Tests 14 passed (14)`, with no "not a function".
  - On my first run of this wave, `old-modes.test.ts` had one failure: a source regex over `service.ts`, which is another lane's file. On the rerun it passed.
- **Typecheck.** `tsc --noEmit` over packages/fluxiq, which is `pnpm --filter fluxiq check`'s command, printed 8 errors. None are in my files. They are all in B5's `programs/automation-studio/api/tests/`: `answer-first-chat-road`, `answer-first-run-task-flow`, `caller-paid-result-check` and `extension-chat` `.test.ts`. The wave-2 server-fake `control` error is gone.
- **Structure audit.** `node scripts/structure-audit.mjs` printed `35 violation(s) across 10 rule(s)`. None are in my files. They belong to the answer-first attempt and offline-engine lane, `runtime/conversations` (B6), `programs` (B5), `server/fluxnode-api` and `apps/web`.
  - Advisory warnings in my area: `create-fluxnode-service.ts` is 411 lines (the advisory threshold is 400), `fluxnode/tests/` has 24 files, and `library-lane.ts` has 9 exports.
- **Mutation check (wave 2, still valid).** Turning off the start question made its test fail. The wave-3 at-start test also checks that an off-site call is refused with "outside the sites this task may use".

### Not verified

- **The acting-client frame through the real web evidence binding.**
  - The transport filter is proven against a real `ClientGatewayService` (3 tests).
  - The FluxNode side is proven by spying on `actingFor`.
  - That a build's steps reach `ClientGatewayRuntimeTransport.dispatch` inside the run's async context depends on the domain evidence binding, which is not in this repository. The library lane does not cover that path.
- **Offline counts from a real offline pass.** The rows are tested with emitted activity, and the settings levels are tested on a real run. No test made the engine actually run against recordings.
- **T1 against the real t1113 module.** It is checked only against a stub.

### Open questions or contradictions found

1. **`clientSessionId` must be a gateway session id.** It is matched against `ClientGatewaySession.sessionId`, which is the id after `client-gateway:` in a paired client's actor session. B6, B7 and B11 must send that value.
2. **Take over is still nominal** (wave 2, Not verified). It needs an attempt-side run-control gate, which belongs to the `service.ts` / `answer-first` owner.
3. **`annotate.ts` is outside my listed paths.** I changed one line there as the brief directed.

## Follow-up (wave 4)

### Outcome

Partial. Both items are done: API-key callers are now carried as `api_key`, and I traced what each producer sends as `clientSessionId`. One acceptance check is not met: under the current machine load, two long fluxnode pipeline tests end `stopped`, even when run alone. Details are under Commands run.

### What changed and why

1. **API-key callers carried as `api_key`.**
   - `FluxNodeCaller`'s person `via` is now `"panel_session" | "paired_client" | "api_key"` (`service/fluxnode/fluxnode-service.ts`).
   - `server/fluxnode-api/mount/person-caller.ts` maps each credential kind to its own channel through a table: `panel-session` → `panel_session`, `paired-client` → `paired_client`, `api-key` → `api_key`. Before this, an API key was carried as `panel_session`.
   - Tests:
     - new `server/fluxnode-api/mount/tests/person-caller.test.ts`, covering each kind and the refusal without a user or session;
     - the API-key case in `mount-fluxnode-request.test.ts` now expects `via: "api_key"`.
   - Doc: `guides/runs-and-people.md` (the caller table, and how a person came in).
   - Nothing in `service/fluxnode` branches on `via`, so behaviour is unchanged apart from the label.
2. **What each producer sends as `clientSessionId`.** I read these files and edited none of them.
   - **B6 chat run request** (`runtime/conversations/commands/fluxnode-work.ts:15`, `runtime/conversations/fluxnodes/run-request.ts:33,53`). It sends the right kind of id.
     - For a paired client's turn, it sends `automationStudioConversationPairedClientId(context.sessionId)` (`commands/caller.ts:20`): the part of the actor session after `client-gateway:`.
     - The server builds that actor session as `client-gateway:${session.sessionId}` from the gateway session (`server/program-route/paired-client-actor.ts:83`). Model-key access reads the suffix back as the gateway session id (`programs/_shared/key-access/model-ports.ts:13`). So it is the client gateway session id, the value `ClientGatewayRuntimeTransport.actingFor` matches.
     - A panel turn sends none, so a person's run then acts only in that person's own sessions.
   - **SDK** (`packages/sdk/src/client/start-run-body.ts`, `fluxiq.ts:162`). It never sends one of its own.
     - `startRun(request)` passes the caller's `context` through, adding only `clientSettings`, so `clientSessionId` goes only if the caller put it there.
     - `run(node, inputs, options)` takes no `context` at all (`RunOptions`, `client/run-types.ts:27`).
     - Nothing in `packages/sdk/src` names `clientSessionId` or a gateway session.
     - An SDK client that also holds a gateway connection (the extension, through B7 or B11) must put its gateway session id in `context.clientSessionId` itself. I found no code in the SDK or `ui-components/src/chat/fluxnode` that does so today.

### Commands run and observed results

- **Combined run.** `npx vitest run src/framework/automation-service/service/fluxnode src/server/fluxnode-api` (from packages/fluxiq) printed `Test Files 4 failed | 48 passed (52)` and `Tests 4 failed | 253 passed (257)`. Every `server/fluxnode-api` test passed, including the new `person-caller.test.ts`. The 4 failures are all in long, multi-run fluxnode tests:
  - `idempotency` "performs owner cleanup if finish's fallback result builder rejects": `vi.waitFor`'s default 1 s wait ran out.
  - `act-scope` "a pipeline resumes each intentional equal-input invocation…": the test timed out at 180 s.
  - `pin-act-scope` "retains an admitted child version…": status `stopped` where `achieved` was expected.
  - `source-continuation` "keeps equal occurrences…": status `stopped` where `achieved` was expected.
- **Isolated reruns.**
  - `idempotency.test.ts` alone: all 7 passed.
  - `act-scope`, `pin-act-scope` and `source-continuation` alone: `act-scope` passed; `pin-act-scope` and `source-continuation` failed again in the same way (`stopped`), at 144 s and 149 s.
- **Why I think this is load, not a regression.**
  - All four passed in the wave-3 combined run: 245/245, with `pin-act-scope` at 118 s and `source-continuation` at 137 s.
  - The only wave-4 change to `service/fluxnode` is widening the person `via` type, and these tests use the owner caller.
  - The machine was saturated while they ran: 68 node processes, including other lanes' vitest suites in t1113, t1114 and t1115, and 933 MB of free memory.
  - A pipeline run that is still working stops when the test lane's run guard fires at 90 s (`RUN_GUARD_MS` in `library-lane.ts`), and these runs now take longer than that.
  - Other lanes have also changed `answer-first` and `fluxnode/events` since wave 3, so I cannot fully rule out a regression of theirs. I did not prove the cause beyond these timings.
  - I left the guard as it is: raising it would hide the slowdown, not fix it.
- **Typecheck.** `tsc --noEmit` in packages/fluxiq printed 8 errors, all in the 4 old B5 files: `programs/automation-studio/api/tests/answer-first-chat-road` (4), `answer-first-run-task-flow` (2), `caller-paid-result-check` (1) and `extension-chat` (1). None are in my files.
- **Structure audit.** `node scripts/structure-audit.mjs` printed `structure-audit: passed (593 warning(s), 1736 baselined)`.

### Not verified

- An SDK or extension client actually sending its gateway session id: none does today (see item 2).
- A full green run of the fluxnode directory under this wave's load: `pin-act-scope` "retains an admitted child version…" and `source-continuation` "keeps equal occurrences…" still end `stopped` when run alone (see above). They need one rerun on a quiet machine.

### Open questions

1. **Who sends `clientSessionId` for SDK clients.** The SDK and the chat wrapper send none. The extension (B7 or B11) must supply its gateway session id in `context.clientSessionId`. Without it, a person's run still acts only in that person's own sessions, but not necessarily in the window they are using.
