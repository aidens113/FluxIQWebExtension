# B13: run evidence, Flow import, Flow binding (t1114 phase B)

## Outcome

Done in my owned paths, with two follow-ups outside them (apps/web IAM rows; see Open questions) and one Core finding
about what an answer-first replay keeps (see Not verified). All three are built end to end: contract, service, HTTP
route on both the open-mode handler and the authenticated mount (both answer through `answerFluxNodeCall`), SDK method
on the browser-safe client, reference docs, provider-free tests.

## Public API changes

### Contracts (`@fluxiq/contracts/fluxnode`, additive)

- **Paths.** `FLUXNODE_API_PATHS.runEvidence` = `/api/fluxnode/v1/runs/{runId}/evidence` (GET) and
  `FLUXNODE_API_PATHS.flowImport` = `/api/fluxnode/v1/flows/import` (POST); both in `FLUXNODE_API_METHODS`, so
  `FluxNodeApiEndpoint` gains `"runEvidence" | "flowImport"`.
- **Evidence** (`http/run-evidence.ts`): `fluxNodeRunEvidenceSchema` / `FluxNodeRunEvidence`,
  `fluxNodeAttemptEvidenceSchema`, `fluxNodeEvidenceDatasetSchema`, `fluxNodeEvidenceGapSchema`,
  `parseFluxNodeRunEvidence`. Word lists in `http/evidence-kinds.ts`: `FLUXNODE_ATTEMPT_ROUTES`,
  `FLUXNODE_ATTEMPT_STATUSES`, `FLUXNODE_ATTEMPT_WAIT_REASONS`, `FLUXNODE_ATTEMPT_SIMULATION_VERDICTS`,
  `FLUXNODE_EVIDENCE_PARTS`.
  - Body: `{ runId, name, specHash?, state, startedAt, cost, projectId?, flowId?, result? (exactly when ended), events (every run event), attempts[] (max 64), gaps[] }`.
  - Attempt: `{ attemptId, flowId, ordinal, route, path, status, waitingFor?, startedFrom?, spend{calls,inputTokens,outputTokens,usd,ms}, budgetUsd, liveSteps, simulation?, loopsCaught, startedAt, endedAt?, sessionRunId?, candidateId?, draftKept?, replay?, trail[], steps[], tried?, taskResult?, runDetail?, actions[], runtimeEvents[], datasets[] }`.
  - Dataset: `{ datasetId, runId, recordCount, summary, rows[] }` (all rows).
  - Core's own records (`trail`, `steps`, `tried`, `taskResult`, `replay`, `runDetail`, `actions`, `runtimeEvents`,
    `summary`, `rows`, `loopsCaught`) travel as JSON objects as stored; only the frame is typed.
  - Gap: `{ part: attempt|session|actions|runtime_events|datasets, attemptId?, reason }`.
- **Import** (`http/import-flow.ts`): `fluxNodeImportFlowRequestSchema` `{ flow: FluxNodeFlowExport, name?, home?: {projectId}, replace (default false) }`,
  `FluxNodeImportFlowRequest(Input)`, `fluxNodeImportFlowResponseSchema` `{ name, specHash, projectId, flowId, flowPath, stepsDigest, created, previousSpecHash? }`,
  `parseFluxNodeImportFlowRequest`.
- **Run context.** `fluxNodeRunContextSchema` gains `flowId?: id`. The run request refuses `context.flowId` without
  `context.home` (issue `/context/flowId`, code `run_request.flow_without_home`).
- **Export** (shape unchanged, `flow` is an opaque JSON object): `flow.processing` now carries the learned task's
  data declaration when it has one, so an import replays the steps as they were written.

### Service (`service/fluxnode/` barrel, `FluxNodeService`)

- New required methods: `evidence(caller, runId)` and `importFlow(caller, request)`. Owner check on evidence is the
  same `runs.visible` as `get`: another person's run is `unknown_run`.
- `FluxNodeRun.withheld(value)`: a value with every secret input withheld (evidence goes through it).
- `FluxNodePins.learn(registered, saved, processing)` (makes `saved` the learned Flow an unpinned run replays);
  `FluxNodePinView.processing`.
- `FluxNodeOwnerFlows.register(spec, { knownFlowId?, boundFlowId? })`.

### SDK (`@fluxiq/sdk`, browser-safe client and Node subclass)

- `getRunEvidence(runId): Promise<FluxNodeRunEvidence>` (answer checked against the contract).
- `importFlow(flow, { name?, home?: projectId, replace? }): Promise<FluxNodeImportFlowResponse>`.

## What changed and why

1. **Evidence** (`fluxnode/evidence/`). `fluxNodeRunEvidence` reads the run's own state, events and result, then for
   the attempt its result names (`result.attemptId`): the attempt record through the attempt store, found by the
   locator's `flowOfAttempt` (so a pinned run's attempt in its proposal Flow is found); its `judgeEvidence.trail` as
   `trail`; `steps`, `tried`, `result`, `replay`, `candidateId`, `draftKept`; the runtime session it ran under
   (`attempt.runId`): `getFlowRunDetail`, every page of `listFlowRunActions` and `listFlowRunEvents`; and every dataset
   of that session and of the result's rows run, with all rows via the existing JSON export
   (`runDatasets.streamRunDataset`, no total ceiling; it writes the export's audit event, actor = the person or
   `fluxnode.owner`). No new capture. Every read that fails is a `gaps` entry with its reason; an unreadable attempt
   record is a gap, never "no attempt" (structure audit's failure-as-empty rule holds). A running run, a run stopped
   before its attempt began, and a pipeline have `attempts: []`.
2. **Import** (`fluxnode/flow-import/`). Reads the spec from the export's own Flow metadata (`flow.artifact.metadata.fluxNode.spec`),
   refuses it unless it hashes to `specHash`; refuses a pipeline's Flow; reads `flow.saved` (non-empty steps, its
   digest must equal the export's `stepsDigest`) and `flow.processing` (must read as a declaration). Renames the spec
   to `name` when given; checks the home exists; refuses a name registered there with another spec unless `replace`,
   a pipeline's name, and a FluxNode pinned at the same spec. Registers the spec as a run would (home or owner
   project), then `pins.learn` writes the steps as the task memory's `best` under the unpinned caller key, plus the
   declaration. The steps keep the export's digest as their identity (Core's save-time digest is not reproducible
   from the exported steps, see Open questions).
3. **Binding** (`fluxnode/bound-flow/`, `owner-flows.ts`, `target-of.ts`, `run-context/admission.ts`). With
   `context.flowId` (needs `home`), registration files the FluxNode under that Flow: it must be listed in the home
   project (another project's Flow is not), not a read-only legacy entry, not another FluxNode's or a pipeline's; a
   name that already lives in another Flow there keeps it. Registration then writes the `fluxNode` metadata on that
   Flow (the existing `flowFor` save). A run by `name` with `flowId` runs only when the name lives in that Flow.
   Refusals are `invalid_request`, issue `/context/flowId` code `run_context.flow_not_bound`, thrown
   (`FluxNodeBoundFlowRefused`) before anything is written. A bound run skips the words-key known-Flow lookup.
4. **HTTP.** `route-fluxnode-path.ts` (`runs/{id}/evidence`, `flows/import`) and `answer-fluxnode-call.ts` dispatch;
   the mount uses the same route and method tables. Server test fake gains both methods.
5. **Small refactor.** The attempt-path map moved from `result-of.ts` to `attempt-path.ts` so result and evidence say
   `path` the same way. `run-evidence.ts`'s word lists moved to `evidence-kinds.ts` (exported-values advisory).
6. **Docs.** `docs/fluxnodes/reference/http-api.md`: endpoint table, `GET /runs/{runId}/evidence`,
   `POST /flows/import`, "Binding a run to an existing Flow", `context` row, export `flow.processing`.
   `sdk-connect.md`: the two SDK methods.

## Commands run and observed results

- `npx vitest run src/fluxnode` (packages/contracts): `Test Files 36 passed (36)`, `Tests 217 passed (217)` (includes new `http/tests/evidence-import.test.ts`, 8 tests).
- `npx tsc --noEmit -p tsconfig.json` (packages/contracts): exit 0, no output.
- `npx tsc --noEmit -p tsconfig.json` (packages/sdk): first run 2 errors in my new `connect.test.ts` (export literal's `format` widened to string); fixed; rerun exit 0.
- `npx vitest run` (packages/sdk): `Test Files 24 passed (24)`, `Tests 124 passed | 2 skipped (126)`, including `client-entry-bundle.test.ts` (browser bundle has no Node built-in) and the new connect route test.
- `npx vitest run src/server/fluxnode-api/tests/api-handler.test.ts` (packages/fluxiq): `Tests 31 passed (31)` (2 new).
- `npx vitest run src/framework/automation-service/service/fluxnode/tests/evidence-import-bind.test.ts`: first run 2 failed (replay had no action records; recomputed digest differed from the export's), fixed as described; rerun `Tests 5 passed (5)`.
- `tsc --noEmit` (packages/fluxiq, `NODE_OPTIONS=--max-old-space-size=8192`; the default heap ran out of memory): run 2 printed 3 errors, all in `server/cli/tests/run-dev.test.ts` (not mine, `made.services[0]` possibly undefined); run 3 exit 0 with no output. Run 4: see Final runs.
- `pnpm --filter @fluxiq/contracts build`: exit 0. `pnpm --filter @fluxiq/sdk build`: exit 0.
- `node scripts/structure-audit.mjs`: first run 1 violation, mine (`failure-as-empty` in `evidence/attempt-evidence.ts`); fixed; rerun `structure-audit: passed (592 warning(s), 1731 baselined)`. Only advisory of mine was `run-evidence.ts` 10 exported values, then split out.

### Final runs

- `npx vitest run src/framework/automation-service/service/fluxnode src/server/fluxnode-api` (packages/fluxiq, after every change but the pin-view read below): `Test Files 53 passed (53)`, `Tests 264 passed (264)`, exit 0.
- Mutation: with the import's `pins.learn` call disabled, "files it under a name ... replays it with no model call" failed (`expected [ { …(12) } ] to have a length of +0 but got 1`: the model was asked). Restored; `grep` confirms the original line.
- `tsc --noEmit` (packages/fluxiq, 8 GB heap), last run after all edits: exit 0, no output.
- `node scripts/structure-audit.mjs`, last run: `structure-audit: passed (591 warning(s), 1731 baselined)`. No FAIL anywhere. Advisory in my area: `create-fluxnode-service.ts` 425 lines (was 411; threshold 400).
- After the directory run I changed `FluxNodePins.view` to read the task memory once instead of twice (same values). Rerun after it: `npx vitest run .../tests/pinning.test.ts .../tests/fluxnode-registry.test.ts .../tests/evidence-import-bind.test.ts` printed `Test Files 3 passed (3)`, `Tests 12 passed (12)`.

## Not verified

- **What an answer-first replay keeps.** In the library lane a saved Flow's replay writes no action records to its
  runtime session (`runDetail.summary.actionAttemptCount` 0, `actions` []), and the attempt's `judgeEvidence.trail` is
  empty because the lane's environment supplies no semantic judge evidence. The web domain does supply
  `projectJudgeEvidence`, so on the web the trail should be kept, but that is not exercised here. So the Lab's
  `assertFlowActions` and recovery attribution, which read runtime-session `actionAttempts`, `interventions` and
  `recoveryAttempts`, will find those only where Core writes them; for answer-first attempts the per-step record is
  the run's `step` events and (on the web) `trail`. The brief said no new capture, so I added none.
- No live run, browser, panel, or real server. The authenticated mount is exercised in `mount-person-runs.test.ts`
  with a stand-in `select` (evidence: the owner reads it, another person gets `unknown_run`); the web panel's real IAM
  table refuses both new endpoints until the follow-up below.
- Evidence of a pinned run's attempt (proposal Flow), of a run read back after a restart, of a run with secret inputs,
  and of a dataset too large for memory: code paths exist, not tested.
- Import across two separate engines: tested within one engine into another project (the Lab's clone mode case).

## Open questions or contradictions found

1. **apps/web IAM rows (must-not-touch for me).** `apps/web/src/lib/app-route-iam/contracts.ts` decides each FluxNode
   endpoint; it needs `fluxNode("GET", "runEvidence", ..., "programs.read")` and `fluxNode("POST", "flowImport", ..., "flows.write")`
   (action names and IAM catalog entries are the lead's call). Until then the panel mount refuses them, and
   `apps/web/src/lib/app-route-iam/tests/contracts.test.ts` "decides every FluxNode endpoint and method" will fail
   because it compares against `FLUXNODE_API_METHODS`.
2. **Steps digest.** Recomputing `automationStudioAnswerFirstStepsDigest` over an export's `flow.saved.steps` gave a
   different value from the saved Flow's own `stepsDigest`, so the import keeps the export's digest as the version's
   identity (checked equal to the export's own `stepsDigest`). I did not trace why the save-time digest differs.
3. **Dataset rows through the export** write an `exported` audit event on every evidence read. Intended (rows leave
   Core), but a client polling evidence will fill the audit; say if evidence should read pages instead.
4. **Lab clone mode** can now be `exportFlow` then `importFlow({ home })` then run by name with `context.home`; the
   Lab still has to switch (D2a's lane).
5. `runs-and-people.md` (guides, outside my paths) does not yet mention `context.flowId`; the reference does.

## Follow-up (B13 wave 2): run a Flow, evidence audit, steps digest

### Outcome

Partial. All three items are built and their own tests pass. One acceptance check is not clean: the full fluxnode
directory run had 3 failures, three long pipeline tests that time out, and they fail again when run alone on this
saturated machine. They are not on the code this wave changed, except one read that returns the same values (see
Commands run), but I could not prove load is the cause, and they need a rerun on a quiet machine. Open questions 2 and
3 from wave 1 are resolved at their root; question 1 (the apps/web IAM rows) still stands.

### Public API changes

- **Contracts.** The run request gains `flow: { flowId, start? }` (`run/flow-target.ts`: `fluxNodeRunFlowSchema`,
  `FluxNodeRunFlow`).
  - It is exactly one of `spec`, `name`, `resumeHandle`, `pipeline` or `flow`; the target issue now names all five.
  - `flow` without `context.home` is refused as `run_request.flow_without_home`.
  - `flow` with `context.flowId` too is refused as `run_request.flow_named_twice`.
  - `start` must be 1 to 2048 characters with no control characters, the same as a spec's start.
- **Service.** `FluxNodeRuntimes` is now `Pick<bundles, "forRuntime"> & Partial<Pick<bundles, "forDomain">>`. This is
  additive: the process's registry already has `forDomain`.
  - `FluxNodeTargetSource.ofFlow` is new.
  - The `by-flow/` barrel is new: `fluxNodeOfFlow`, `fluxNodeChatName` and `fluxNodeProjectRuntime`.
- **SDK.** `startFlowRun(flowId, home, { start?, inputs?, options?, context?, idempotencyKey?, ... })` is new. It sends
  `POST runs` with `flow` and `context.home`, and answers like `startRun`.
- **Route.** `flow` goes through the existing `POST /runs` on both handlers, the open-mode listener and the
  authenticated mount, since both parse the run request schema in `answerFluxNodeCall`. No new path.
- **Evidence.** Behaviour change: a dataset's `rows` are now read through the page reader, and no `exported` audit
  event is written. The shape is unchanged.

### What changed and why

1. **Run this Flow** (`service/fluxnode/by-flow/`, `target-of.ts`, `create-fluxnode-service.ts`). One resolution in
   Core that every client reaches through `flow`.
   - **Owner and home checks, as for binding.** The Flow must be listed in `context.home` (a Flow of another project is
     not found there) and must not be a read-only legacy entry. `context.home` must exist; that is the existing
     admission check.
   - **Metadata present** (`fluxNode.spec` parses). The run is that FluxNode, which must live in this Flow; if the name
     is not registered in the home yet, it is registered bound to the Flow. A pipeline's Flow is refused with words.
   - **Metadata absent.** I followed B6's `run.execute` (`runtime/conversations/commands/run-flow.ts`,
     `fluxnodes/flow-task.ts`, `run-request.ts`, `name.ts`, `environments.ts`; read only):
     - words: the Flow's generation goal (`automationStudioAnswerFirstGoalWords`);
     - start: the start the task kept (`automationStudioAnswerFirstTaskOfFlow`), else `flow.start`;
     - name: `chat.` plus 40 hex of `automationStudioAnswerFirstTaskKey({ words, start })`, the chat's own name;
     - runtime: the project's environment;
     - spec: `{ goal: words with braces doubled, start, scope: { acts: [] } }`, registered bound to this Flow, so the
       Flow's metadata then says which FluxNode it is.
   - **Task identity.** It is the caller's `context.taskIdentity` when given. Otherwise it is `spec` when a spec-keyed
     run saved the Flow's learned steps (`pins.view(...).learned`), else `words`, where the chat and the panel keep a
     Flow's task. So what any client saved replays, and later runs name the same FluxNode.
   - **Runtime** (`project-runtime.ts`):
     - a managed host pool's own domain;
     - else the registry's `forDomain(project.domainId).runtime`, refused in words when that environment names none;
     - else, with no registry, where the bound environment runs everything, the project's domain, then the instance's.
   - **Refusals** are `invalid_request`, issue `/flow/flowId`, code `run_flow.not_runnable`, made before anything is
     written. A task memory that cannot be read answers `internal`, never a guess.
2. **Audit noise** (`evidence/dataset-evidence.ts`). The root fix is to read rows without the export: every page
   through `runDatasets.getRunDatasetPage` (the reader the Data window, the result check and the attempt's copy use),
   200 at a time to the last page, in the reader's view (the answer's rows once processed, else collected), with no
   ceiling.
   - Why not "one evidence audit event": Core audits an export (`exported`, data leaving as a file) and audits no page
     read. Evidence is a read a caller is already allowed, like `GET runs/{id}`. A new audit kind for it would record
     reads Core records nowhere else, and would still fill the audit for a client that reads evidence after every run.
   - A dataset that disappears between pages is a gap, never a short list.
   - The `actorId` plumbing for the export audit is removed.
3. **Steps digest** (`flow-import/imported-steps.ts`). The cause was on my side.
   - Core saves `stepsDigest` over the steps the Flow proposes: `answer-first/attempt/remember.ts:34-37`,
     `proposed = run.steps.filter(automationStudioFlowDraftStepIsProposed)`, and the same filter in
     `attempt-store/outcome-of-record.ts:63`.
   - The kept `steps` also hold the non-proposed ones, such as a round's opening look. Route signatures are on
     `step.routeSignatures`, not in the input, so they do not change the digest.
   - My import digested every kept step, so it differed.
   - Fix: the import digests the proposed steps and requires that digest to equal both the export's `stepsDigest` and
     `flow.saved.stepsDigest`. Steps that hash otherwise are refused as `import_flow.steps_mismatch`; an export with no
     proposed step is refused as `import_flow.no_steps`.
   - The wave-1 workaround (keep the export's digest unchecked) is gone.
4. **Docs.** `reference/http-api.md`: the `flow` row, "Running an existing Flow", and the evidence `datasets` row (page
   reads, no audit). The import's `stepsDigest` text now says how it is taken. `reference/sdk-connect.md`:
   `startFlowRun`.

### Tests added or changed

- **Contracts** (`http/tests/evidence-import.test.ts`): `flow` accepted with home and with start. Refused without
  home, with another target, with `context.flowId`, with an unknown key, and with an empty start.
- **Service** (`fluxnode/tests/evidence-import-bind.test.ts`, now 9 tests):
  - **Evidence:** `exportRunDataset` and `streamRunDataset` are spied and not called during a read, and
    `getRunDatasetPage` is. Rows still equal `recordCount`.
  - **Digest.** The import's `stepsDigest` equals the export's. The replay's evidence `startedFrom.stepsDigest` equals
    it too. An import into the owner project re-exported gives the same `stepsDigest` and `flow.saved.stepsDigest`.
    Changed steps are refused as `steps_mismatch`.
  - **Run a Flow, metadata present:** the panel Flow bound to `panel.loans` runs by `flow` as that FluxNode and replays
    with zero model calls.
  - **Run a Flow, metadata absent:** a Flow the chat made, with its `fluxNode` metadata cleared and the registry
    restarted.
    - With no kept start and no `flow.start` it is refused as `run_flow.not_runnable`.
    - With a start it runs as `chat.<40 hex>`, records that on the Flow (goal, start, runtime `library`) and replays
      with no exploring decision. The only model requests are the judge's: the FluxNode synthesized from words declares
      no options, so its replay is judged, as the chat's is.
    - A second run names the same FluxNode and spec hash.
  - **Another project:** a Flow of another project is refused, a `flow` with no home is refused, nothing is written,
    and no run is listed.
- **HTTP** (`server/fluxnode-api/tests/api-handler.test.ts`): `POST /runs` with `flow` reaches `service.start` as the
  open-mode owner, and is refused 400 without a home.
- **SDK** (`client/tests/connect.test.ts`): `startFlowRun` bodies, with and without `start`, `context` and
  `idempotencyKey`.

### Commands run and observed results (wave 2)

- First run of `vitest ... evidence-import-bind.test.ts src/server/fluxnode-api/tests/api-handler.test.ts`: 2 failed,
  both in my tests.
  - Re-export from the home project was refused, because `exportFlow` only reads the owner project.
  - The Flow-from-goal run made one model request, the judge's, as explained above.
  - After fixing the tests the rerun printed `Test Files 1 passed (1)`, `Tests 9 passed (9)`.
- `npx vitest run src/fluxnode` (contracts): `Test Files 36 passed (36)`, `Tests 219 passed (219)`.
- `npx vitest run` (sdk): `Test Files 24 passed (24)`, `Tests 125 passed | 2 skipped (127)`.
- `tsc --noEmit`: contracts exit 0, sdk exit 0, fluxiq (8 GB heap) exit 0 with no output.
- `pnpm --filter @fluxiq/contracts build`: exit 0. `pnpm --filter @fluxiq/sdk build`: exit 0.
- `node scripts/structure-audit.mjs`: `structure-audit: passed (592 warning(s), 1731 baselined)`, no FAIL. The only
  advisory of mine is `create-fluxnode-service.ts` at 428 lines (threshold 400).
- `npx vitest run src/framework/automation-service/service/fluxnode src/server/fluxnode-api` (fluxiq):
  `Test Files 3 failed | 50 passed (53)`, `Tests 3 failed | 266 passed (269)`. The 3 failures are the long pipeline
  tests B2 wave 4 reported as failing under load:
  - `act-scope` "a pipeline resumes each intentional equal-input invocation..." (180 s timeout);
  - `pin-act-scope` "retains an admitted child version..." (180 s timeout);
  - `source-continuation` "keeps equal occurrences... across... full Core restart" (180 s timeout).

  Rerun of those three files alone: `Tests 3 failed | 8 passed (11)`. Two timed out, and `pin-act-scope` ended with
  the wrong status (`expected {…} to match object { status: 'achieved', … }`), the symptom B2 reported.

  All three passed in my wave-1 directory run (264/264). The machine while they ran: 42 node processes, CPU load
  100%, 531 MB free physical memory.

  The only wave-2 change on their path is `FluxNodePins.view`, which `launch` calls to pick a task key
  (`create-fluxnode-service.ts:203`). It now reads the task memory once, as the code before B13 did through
  `learnedOf`, and returns the same values. Nothing else on the pipeline path changed: `flow` is a new target-of
  branch after `name`, evidence and import are not on it, and `FluxNodeRuntimes` only gained an optional member.

  So I believe these are load (B2's explanation: a still-working pipeline is stopped by the lane's 90 s run guard).
  I have not proven it. **They need one rerun on a quiet machine before merge.**
- Files were written only through file tools in this wave.

### Not verified (wave 2)

- Nothing B6 owns calls `flow` yet. The chat's `run.execute`, the panel's Run (B9b) and the extension's automations
  still resolve a Flow themselves until they switch to `flow` / `startFlowRun`.
- `forDomain` with a real registry (t1113) and a managed host pool on a `flow` run: covered by code, not by a test.
- A kept start from a real task memory: the lane keeps none, so only the `flow.start` path is exercised.

### Open questions (wave 2)

1. A FluxNode synthesized from a Flow's words declares no options, as the chat's does, so its replays are judged (one
   model call). Whether such FluxNodes should carry the person's own judge setting is not decided here.
2. `exportFlow` reads only the owner project, so a FluxNode living in a home project cannot be exported yet. It needs
   `home` on the export request, like the import has; say if wanted. (Done in wave 3.)

## Follow-up (B13 wave 3): evidence fidelity, dataset schema, home export, SDK context and follow

### Outcome

Done. All four items are built, with tests, and the acceptance checks pass in my files. The full fluxiq typecheck and the
audit still fail, in files other workers are changing now (candidate authoring being removed); none of those errors or
violations is in a file I own (see Commands run). The three long pipeline tests that timed out in wave 2 passed this
time.

### Public API changes

- **Contracts.**
  - Attempt evidence gains `flowRun?: { sessionRunId, runDetail, actions, runtimeEvents }`
    (`fluxNodeEvidenceFlowRunSchema`, `FluxNodeEvidenceFlowRun`).
  - Dataset evidence gains `schema` (required): the stored schema.
  - `fluxNodeExportFlowRequestSchema` gains `home?: { projectId }`.
- **answer-first/flow-run.**
  - `AutomationStudioAnswerFirstFlowRunEngine.sessions?` (`openSession`, `writeSession`); `engine-of.ts` binds the trial
    environment's.
  - In `flow-run.ts`, exported from the barrel: `automationStudioAnswerFirstFlowRunSession(attemptRunId, stepsDigest)`
    and `automationStudioAnswerFirstFlowRunSessionId(runId)`, which is `${runId}.flow-run`.
- **SDK.**
  - `RunOptions.context` (used by `run` and `stream`). `ResumeOptions` omits it; a JS caller passing one is refused as
    `run_request.context_on_resume`, a new `SdkErrorCode`.
  - `follow(runId, after | FollowOptions, signal?)`: `FollowOptions` is new, `{ after?, signal?, node?, onPersonNeeded?,
    transforms?, onEvent? }`, exported.
  - `exportFlow(name, { ..., home? })`.

### What changed and why

1. **Evidence fidelity (root cause and fix).**
   - **Cause.** A later attempt runs its saved Flow through `runAutomationStudioDetachedCandidate`
     (`flow-run.ts`, `run()`), which returns the engine's full trace (`executed.trace`). That trace went only to the
     judge trail, through `automationStudioResultTrailOfAttempts`, which keeps neither the action, the retry rung, the
     readiness nor the target resolution. The trail is persisted only where the environment keeps semantic judge
     evidence.
   - **Why the sessions had nothing.** Nothing wrote the trace to a runtime session. A build's candidate trial does
     (`candidate-trial/run.ts`, `runIn`: open a session, write it with `trace`). The attempt's own session (the
     exploration session, where its rows live) is written by `rows/exploration-session.ts` without a trace, and that
     file is not mine.
   - **Fix** (`flow-run/flow-run.ts`, `engine-of.ts`, `ports.ts`). The saved Flow's run is recorded
     where it happens, as a trial records its run:
     - a runtime session of its own, `<attempt run id>.flow-run`, with metadata `attemptFlowRun: { attemptRunId,
       stepsDigest }`;
     - opened `running` before the run, through the trial environment's `openSession` / `writeSession`;
     - written once as it ends, with the engine's own trace (the merged one, when a run was handed over past an unseen
       effect), and status `succeeded`, `failed` or `cancelled`.
   - **Result.** Core's one projection, `runtimeSessionToFlowRunDetail`, now produces the per-step facts from what the
     engine traced and nothing else:
     - action records with node (`nodeId`), action (`definitionId`), status, route, comparison and output shape;
     - for a retry, `recoverySelected` on the failed press and `metadata.retry` (`attemptNumber`, `maxAttempts`,
       `backoffMs`, `rung`) on the retry;
     - recovery attempts naming the attempt they answered and why they were chosen;
     - `failureCounts`;
     - and, where the engine traced them, readiness (`actionability`), target resolution (`hostTargetResolution`),
       state routing and recovery trace, by the same projection.
   - **Recording never costs the run its answer.** A session that cannot be opened or written is said in the step log.
     The rows stay under the attempt's run.
   - **Evidence** reads that session as the attempt's `flowRun`. An attempt that ran no saved Flow has none, which is
     no gap; a session that is there but unreadable is a gap.
2. **Dataset schema** (`evidence/dataset-evidence.ts`). Each dataset carries the stored schema. The reader's default
   view answers only the view's columns, so the schema is read from a one-row page asked with `retained: "collected"`,
   which the store answers with its stored schema. Rows stay the reader's view, read in full.
3. **Export from a home project** (`create-fluxnode-service.ts`, contract). `exportFlow` takes `home` and finds the
   name in that home's registry.
   - The home is checked as a run's is (`fluxNodeContextProblem`: the project must exist).
   - Ownership is otherwise the same as for runs and imports: Core keeps no per-project owner, and the mount's IAM
     decides on the workspace.
   - A pin works there too, since pins write by the registration's own project.
4. **SDK** (`client/`).
   - `run` and `stream` take `options.context`, merged with the connection's settings as before.
   - The answering loop moved out of `execute-run.ts` into `answering-events.ts`, which both `run` and `follow` use.
   - `follow` given handlers answers what it has a handler for before yielding (`follow-answer.ts`): a `node`'s check, a
     person-only moment, a registered transform. Anything else waits for whoever can answer it; nothing is answered with
     a refusal here.
   - `follow(runId, after, signal)` still only reads, so the chat wrapper's structural use is unchanged.
5. **Docs.** `reference/http-api.md`: the evidence `flowRun` row, dataset `schema`, and export `home`.
   `reference/sdk-connect.md`: `run` / `stream` context, `follow` with handlers, `exportFlow` `home`.

### Tests added or changed

- **Contracts** (`http/tests/evidence-import.test.ts`): `flowRun` accepted, and refused without its run detail.
  `schema` required.
- **Library lane** (`fluxnode/tests/evidence-import-bind.test.ts`, now 10 tests):
  - **Replay:** `flowRun.sessionRunId` is `<sessionRunId>.flow-run`. Its single action record is `{ definitionId:
    domain.library.find_loans, status: succeeded, route: success, nodeId: node... }`; the run detail summary says
    `actionAttemptCount: 1`, with empty recovery attempts and interventions. The exploring attempt has no `flowRun`.
    The dataset schema lists `title` and `due`.
  - **New retry test:** the site fails the saved step's first press once (`retryable`), and the engine retries.
    - The evidence shows `[find_loans failed, find_loans succeeded]`.
    - The failed press has `recoverySelected.kind: retry_node`, aimed at the same node.
    - The retry has `retry: { attemptNumber: 2, rung: "retry_node" }`.
    - The summary has `failureCounts.retries: 1`.
    - `recoveryAttempts` holds one entry for `<node>.attempt.1`, `selectedKind: retry_node`, status `selected`.
  - **Home export:** the imported FluxNode exports from its home with the same `stepsDigest`. Without `home` it is
    `unknown_fluxnode`; an unknown home is `invalid_request`.
- **flow-run** (`answer-first/flow-run/tests/run-session.test.ts`, new):
  - the session id and metadata, and one end write carrying the trace;
  - a Stop reads `cancelled`, and a run that threw reads `failed`;
  - no sessions records nothing; a refused open or write never throws.
- **HTTP** (`api-handler.test.ts`): export `home` passes through, and a bad `home` is refused 400.
- **SDK** (`connect.test.ts`):
  - `run` and `stream` send `context` with `clientSettings`, and a resume with a context is refused;
  - `follow` without handlers answers nothing;
  - `follow` with a node, `onPersonNeeded` and one transform answers the person, the check and that transform, and
    leaves the unregistered transform waiting.

### Commands run and observed results (wave 3)

- A first run of the evidence test showed the flow-run session, its action record and the dataset schema as listed
  above. That was a debug print, since replaced by assertions.
- The retry debug run printed the run detail quoted above; the test now asserts it.
- Two test runs died with `Worker exited unexpectedly` while the machine had 344 MB free with 39 node processes (other
  tasks). Rerun once memory freed up (4.5 GB free): `run-session.test.ts` plus `api-handler.test.ts` gave
  `Test Files 2 passed (2)`, `Tests 35 passed (35)`.
- `npx vitest run` (sdk): `Test Files 24 passed (24)`, `Tests 127 passed | 2 skipped (129)`. `tsc` (sdk): exit 0.
- `npx vitest run src/fluxnode` (contracts): `Test Files 36 passed (36)`, `Tests 220 passed (220)`. `tsc` (contracts):
  exit 0.
- `pnpm --filter @fluxiq/contracts build`: exit 0. `pnpm --filter @fluxiq/sdk build`: exit 0.
- `npx vitest run src/framework/automation-service/service/fluxnode src/framework/automation-service/service/answer-first/flow-run src/server/fluxnode-api`
  (fluxiq): `Test Files 1 failed | 79 passed (80)`, `Tests 1 failed | 453 passed (454)`.
  - The three wave-2 pipeline timeouts passed.
  - The one failure was my new home-export assertion. After the Birds replay, the learned Flow is a new version: the
    replay's attempt kept its steps with the declaration's fallback now `"Birds"`, so their input and digest changed
    (Core's `remember`). The test now exports from the home right after the import (digest equal to the export's) and,
    after the replay, checks that the export names the replay's own saved version.
  - Rerun of that file: `Test Files 1 passed (1)`, `Tests 10 passed (10)`.
- `tsc --noEmit` (fluxiq, 8 GB heap), last run: exit 2, `8` errors in all. None of them is in `service/fluxnode/`,
  `answer-first/flow-run/` or `server/fluxnode-api/` (filtered run printed nothing). They are in other workers' files
  (candidate authoring removal: `public/index.ts`, `candidate-trial`, `trial-ports`, `gateway-trace` and service-bootstrap
  tests).
  - An earlier run listed 3 errors of mine, all fixed:
    - `engine-of.ts`: the trial's `writeSession` returns `Promise<unknown>`, so it is now wrapped;
    - my retry test used the invalid failure category `"transient"`, now `"action_failed"`;
    - `flow-run/tests/flow-run.test.ts` used `prepareCandidateStart`, a service option another worker removed (no longer
      in any source). I removed that one test case, which checked the removed hook was never called.
- `node scripts/structure-audit.mjs`, last run: `2 violation(s) across 2 rule(s)`, neither mine.
  - `directory-files` on `automation-service/tests/` (26 files; not my path);
  - `web-vocabulary` on `candidate-start-hook/from-environment.ts`, which another worker removed.
  - My earlier violations, fixed: `as never` casts in `run-session.test.ts` (typed stubs now); `flow-run/` over 25
    files; then a `flow-run/run-session/` folder over the 9-segment depth limit.
  - So the recorder now lives in `flow-run.ts`, the module that owns the run (351 lines), and its test in
    `flow-run/tests/run-session.test.ts`.

### Not verified (wave 3)

- Readiness (`actionability`) and target resolution (`hostTargetResolution`) on a real web step. The library's native
  node traces neither, so they are proven only to pass through the projection the web runtime sessions already use.
- A session write refused mid-run on a real store (unit-tested with a refusing port only).
- A carry-on segment that runs the saved Flow again overwrites `<attempt run>.flow-run` with its own run; the earlier
  segment's run is not kept separately. (Corrected in wave 4: a carry-on never runs the saved Flow, and each segment has
  its own run id. The real gap was evidence losing the first segment's run after a carry-on.)

### Open questions (wave 3)

1. The recorded run appears in the Flow's run list as a plain run (`attemptFlowRun` in its metadata), as an
   exploration session already does. The panel may want to label it; that is apps/web.
2. `rows/exploration-session.ts` writes the attempt's own session without a trace. Writing the engine's trace there too
   would put the action records on `sessionRunId` itself; I recorded the run beside it instead (owned paths only).

## Follow-up (B13 wave 4): carry-on segments, export by Flow, stale comments

### Outcome

Partial. All three items are built and their own tests passed. The fluxiq directory acceptance run could not finish:
57 of its 80 test files failed to load because of another worker's in-flight deletion in
`runtime/flow-authoring/bootstrap/reset-admission/` (`step/gaps.ts` still imports the deleted `./reach.ts`). Any test
that loads the service fails at collection; no test failed on an assertion. My lane tests had passed in targeted runs
just before that change appeared. Contracts, SDK, builds and the audit are clean in my files.

### Public API changes

- **Contracts.**
  - Attempt evidence: `flowRun?` is replaced by `flowRuns` (required array, oldest first). Each entry gains
    `segmentRunId`.
  - New `export-flow-by-id.ts`: `fluxNodeExportFlowByIdRequestSchema` `{ flowId, start?, home: { projectId } }` (strict;
    the `flow` run target's fields plus `home`), `FluxNodeExportFlowByIdRequest`, `parseFluxNodeExportFlowByIdRequest`.
  - Path `flowExport` = `POST /api/fluxnode/v1/flows/export`.
- **Service.**
  - `FluxNodeService.exportFlowById(caller, request)`, which answers a `FluxNodeFlowExport`.
  - `by-flow/` gains `spec-of-flow.ts` (`fluxNodeSpecOfFlow`, `fluxNodeFlowRefused`): the read-only resolution that the
    `flow` run and the export share. It also gains `export-of-flow.ts` (`fluxNodeExportOfFlow`).
  - `evidence/` gains `flow-runs.ts` (`fluxNodeFlowRunsOf`).
- **SDK.** `exportFlow({ flowId, home, start? })` is an overload beside `exportFlow(name, options)`.
- **HTTP.** `POST flows/export`, routed in `route-fluxnode-path.ts` and dispatched in `answer-fluxnode-call.ts`, so it
  works on both the open-mode handler and the authenticated mount. The apps/web IAM table needs a row for `flowExport`
  too (see Open questions).

### What changed and why

1. **Carry-on segments.** I traced it before changing anything, and the premise did not hold.
   - **What I found.**
     - Every segment opens with a new run id (`answer-first/attempt/run-attempt.ts:219`, `explore.<uuid>`), so its
       `.flow-run` session already has its own id.
     - The saved Flow runs only in the segment that opens an attempt (`attempt/flow-stage.ts:68`:
       `if (route.kind !== "use" || run.prior) return undefined`).
     - The carry-on header confirms it: a carried-on attempt "never runs again". Run again is a new attempt.
     - So no session was overwritten; my wave-3 note was wrong, and I corrected it above.
   - **The real defect.** The attempt record names only its latest segment's run. After a carry-on, evidence looked for
     `<carry-on segment>.flow-run`, found nothing, and lost the first segment's Flow run.
   - **Fix** (`evidence/flow-runs.ts`). Evidence finds every recorded Flow run of the attempt, whichever segment the
     attempt is on, from what Core already keeps:
     - the Flow's runs started since the attempt began (`listFlowRunSummaries`, newest first, stopping at the first
       that started before it);
     - the `.flow-run` sessions among them;
     - each one kept only when its segment's own session says so (`metadata.explorationAttempt.attemptId`, written as
       every segment opens).
   - The result is `flowRuns`, oldest first, each with its `segmentRunId`. Nothing is guessed from a name alone, and a
     failed read is a gap.
2. **Export by Flow.** `POST flows/export` with `{ flowId, home, start? }` returns the same document an export by name
   does.
   - **The choice: name the spec, resolved as a run of `flow` resolves it, registering nothing.**
     - An export with no spec would push the same resolution onto every importer, and import refuses one today
       (`import_flow.no_spec`).
     - A chat-made Flow's learned steps are kept under its words-keyed task, not any FluxNode's key, so an export that
       read only a FluxNode's learned Flow would have nothing to give.
     - So the resolution moved into `by-flow/spec-of-flow.ts`, a pure read shared by `fluxNodeOfFlow` (which still
       registers, bound to the Flow, for a run) and `fluxNodeExportOfFlow` (which does not).
   - **The export's contents.**
     - The spec is written into the exported copy's `flow.artifact.metadata.fluxNode`, never into the Flow itself.
     - The steps are exactly the export by name where the Flow's FluxNode is registered and has learned a Flow.
       Otherwise they are the learned Flow of the task the Flow holds (the newest, where several live under it), with
       its data declaration.
     - Secret inputs' defaults are dropped, as in an export by name.
   - **Owner checks.** The home must exist, as a run's must (`fluxNodeContextProblem`). The Flow must be listed in that
     home and not be read-only, as for a run of `flow`. There is no `pin`; pin a FluxNode by its name.
3. **Stale comments.** Four `fluxnode/` comments pointed at the deleted `flow-bootstrap-requests/generate.ts`:
   `callers/model-caller.ts`, `run-context/admission.ts`, `run-context/attempt-request.ts` and
   `run-context/conversation-note.ts`. They now say that the chat's work is a FluxNode run too, through
   `runtime/conversations/fluxnodes/run-request.ts`, so these modules are where those values reach the attempt for
   every client. `conversation-note.ts` now names `noteConversation` in `answer-first/attempt-store/locator.ts`.
4. **Docs.**
   - `reference/http-api.md`: the endpoint row, a `POST /flows/export` section, and the evidence `flowRuns` row.
   - `reference/sdk-connect.md`: the `exportFlow({ flowId, home, start? })` row.

### Tests added or changed

- **Contracts:**
  - `flowRuns` with two entries is accepted; it is required, and each entry needs `runDetail` and `segmentRunId`;
  - the `flowExport` path and method;
  - the export-by-id body: `home` required, unknown keys refused, a bad id refused.
- **Library lane** (`evidence-import-bind.test.ts`, now 13 tests).
  - **New carry-on test:**
    - The saved step fails with no budget, so the attempt ends `budget_out`.
    - `automationStudioAnswerFirstCarryOn` around a FluxNode resume (as the chat's press does it) carries the same
      attempt on, in a new segment.
    - The carried run's evidence names the same attempt, and its `flowRuns` holds the first segment's run (the failed
      `find_loans`), whose `segmentRunId` differs from the attempt's current `sessionRunId`.
    - The first run's evidence names the same session.
  - **New export test, Flow that is no FluxNode's:** a chat-made Flow, its metadata cleared and the registry restarted.
    - `exportFlowById` with a start gives `chat.<hex>`, the spec in the artifact copy, the saved steps' digest and the
      declaration.
    - The Flow still says no FluxNode.
    - Imported into another project, run by name: replayed with no exploring decision.
  - **New export test, Flow that is a FluxNode's:** the export by id equals the export by name, apart from
    `exportedAt`. Another project's Flow and an unknown home are refused.
  - The evidence and retry tests now read `flowRuns[0]`.
- **HTTP:** `POST flows/export` reaches `exportFlowById` as the open-mode owner. A refusal shows 400, a missing home
  400, and GET 405.
- **SDK:** both `exportFlow` forms leave as the right route and body.

### Commands run and observed results (wave 4)

- The first run of the three evidence tests after the `flowRuns` change printed `Tests 3 failed`, with `flowRuns` empty
  in all three.
  - A debug run of the same code then showed the listing holding the `.flow-run` session, and the segment's metadata
    naming the attempt.
  - That run and a rerun of all three passed (`Tests 3 passed | 8 skipped (11)`), with no code change in between other
    than adding the debug print.
  - I could not reproduce the first result. See Not verified.
- `-t "by its id"` (5 tests, the export-by-id and run-by-id tests): `Tests 5 passed | 8 skipped (13)`.
- `npx vitest run src/fluxnode` (contracts): `Test Files 36 passed (36)`, `Tests 222 passed (222)`. `tsc` (contracts):
  exit 0.
- SDK:
  - First run: `Tests 1 failed | 127 passed`. My new export test's by-name call had no route in the recording fetch;
    I added it.
  - Rerun: `Test Files 24 passed (24)`, `Tests 128 passed | 2 skipped (130)`. `tsc` (sdk): exit 0.
- `pnpm --filter @fluxiq/contracts build`: exit 0. `pnpm --filter @fluxiq/sdk build`: exit 0.
- `node scripts/structure-audit.mjs`: `1 violation(s) across 1 rule(s)`. It is the `web-vocabulary` entry for
  `candidate-start-hook/from-environment.ts`, which is not mine. Nothing in my files.
- `tsc --noEmit` (fluxiq, 8 GB heap): exit 2, 3173 errors in all.
  - None are in `service/fluxnode/`, `answer-first/flow-run/` or `server/fluxnode-api/` (the filtered run printed
    nothing).
  - They sit in `runtime/flow-authoring/bootstrap` (1122), `framework/automation-service/service` outside `fluxnode/`
    (456), service tests, project agents and recovery.
  - The most common is `Property 'runRuntimeSession' does not exist on type 'AutomationStudioService'` (165), from
    another worker removing the legacy runtime-session path.
- `npx vitest run src/framework/automation-service/service/fluxnode src/framework/automation-service/service/answer-first/flow-run src/server/fluxnode-api`
  (fluxiq): `Test Files 57 failed | 23 passed (80)`, `Tests 128 passed (128)`.
  - Every failure is a file that did not load. Running `flow-run/tests/run-session.test.ts` alone printed
    `Error: Failed to load url ./reach.ts (resolved id: ./reach.ts) in .../runtime/flow-authoring/bootstrap/reset-admission/step/gaps.ts. Does the file exist?`
  - `git status` shows that folder mid-deletion by another worker (`reach.ts`, `resources.ts`, `admission.ts` and
    others deleted, `step/index.ts` modified).
  - I waited about five minutes and it had not settled.
  - The 23 files that loaded, my `api-handler.test.ts` with the new `POST flows/export` test among them, passed.

### Not verified (wave 4)

- The full fluxiq directory run, blocked as above. Rerun it once `reset-admission/` loads again:
  `npx vitest run src/framework/automation-service/service/fluxnode src/framework/automation-service/service/answer-first/flow-run src/server/fluxnode-api`.
  The last full green run of these directories was wave 3's (453/454, then 10/10 on the fixed file). This wave's lane
  changes passed only in the targeted runs quoted above.
- The one run where `flowRuns` came back empty. I suspect the Flow-run summary index was not caught up when the
  evidence was read, but I did not prove it. If it recurs, look at whether `listFlowRunSummaries` lags
  `writeRuntimeSession`.
- `forDomain` with a real registry for a Flow exported from its goal (the lane has no registry, so the runtime label is
  the project's domain).
- An export of a Flow whose FluxNode is registered with learned steps under the words key only (it falls back to the
  task's own learned Flow; not tested separately).

### Open questions (wave 4)

1. The apps/web IAM table needs a row for `POST flowExport` (`flows.read` or `flows.write` is the lead's call), beside
   the wave-1 rows for `runEvidence` and `flowImport`.
2. Evidence now lists the Flow's runs started during the attempt to find its Flow runs. For a Flow with very many runs
   in that window this is one listing page per 100 runs, plus one session read per `.flow-run` session; say if a direct
   index from attempt to segments is wanted (that would be an attempt-store change, not mine).
