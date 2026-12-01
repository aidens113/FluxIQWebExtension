# s1: home-project access and the engine-failure ending (t1114 phase B2)

Worker report. Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`, package `packages/fluxiq`. Paths below are under
`src/framework/automation-service/service/fluxnode/` unless they start with `src/`.

## Outcome

Partial. Both goals are built and tested inside the owned paths, and every acceptance check passes for my files. One step
is left for the lead: goal 1 needs a single wiring line in `src/programs/_shared/runtime.ts`, which this brief forbids me
to touch. Until that line lands, the production FluxNode service has no project access port, and a person's named home
is still only checked for existence. Exact code for the line is below.

## What changed and why

### Goal 1: a person's home project must be one they may use

- **The access decision is a port.** The framework declares it and the program side satisfies it. The layering rule
  (`scripts/structure-audit/config.mjs`, "A program depends on the framework, never the reverse") stops `framework/`
  importing the program registry's IAM decision. That decision is the check that refuses another member's
  `list-flows`/`get-flow` with `authorization.forbidden`: `GlobalProgramApiRegistry.authorize` / `decideUnrecorded`
  on `{ kind: "project", projectId }`, the project owner resolver registered in
  `programs/automation-studio/api/handlers/register.ts`, under the `service` IAM profile.
  - `homes/project-access.ts` (new) adds `FluxNodeProjectAccess = (person, projectId) => Promise<boolean>` and
    `FluxNodePersonCaller`.
  - `create-fluxnode-service.ts` adds the optional `FluxNodeServiceSource.projectAccess`.
  - The fluxnode barrel exports both types.
- **`homes/home-refusal.ts` (new) holds the one home check, `fluxNodeHomeRefusal`.**
  - Person callers (`panel_session`, `paired_client`, `api_key`): a project that does not exist and a project the
    person may not use both get the same `invalid_request` message: "No project you may use has the id given as
    context.home." (or "... as home."). The refusal does not say whether the project exists.
  - If the port rejects, the answer is `internal`. The message names only the error's class, never its text, and the
    call is never allowed.
  - Owner callers (open mode) keep today's existence-only check and today's words.
- **Where it applies:**
  - Every run that names `context.home`, through `run-context/admission.ts`, now `fluxNodeContextRefusal(given, caller,
    context)` (renamed from `fluxNodeContextProblem` because it now returns a refusal). This also covers a run by a
    Flow's id (`flow`) and a run filed under a Flow (`context.flowId`). The check runs before `fluxNodeTargetOf`
    registers anything.
  - `exportFlow` (by name, `home`).
  - `exportFlowById` (`by-flow/export-of-flow.ts`, which now takes the caller).
  - `importFlow` (`flow-import/import-flow.ts`, which now takes the caller; checked before anything is filed).
  - A resume, which does not name a home: it is checked against the first run's home, so a person who has lost access
    cannot continue writing there. Refused with "This run's home project is not one you may use now, so it cannot be
    continued."
- **Tests:**
  - `tests/homes/tests/run-homes.test.ts` and `tests/homes/tests/flow-homes.test.ts` (new), with
    `tests/homes/tests/two-members.ts`: two members, each owning a project. For run by spec, run by name, run by Flow
    id, run bound to a Flow, resume, import, export by name and export by Flow id, the person's own project is accepted
    and the other member's is refused with the exact words. Each refusal case checks that nothing was written in the
    other project (its `listFlows` is unchanged, the other member's Flow is not bound, and the person's run list holds
    only their own run). The owner case checks that open mode keeps the existence check.
  - `run-context/tests/admission.test.ts` was rewritten for the new signature: same words for missing and not yours,
    `internal` without leaking the error text when the decision fails, and the owner unchanged.
  - `tests/home-projects.test.ts`: its person refusal now expects the person wording.
  - `tests/library-lane.ts` gained a `projectAccess` option.
- **Mutation check:** I made `fluxNodeHomeRefusal` allow every existing project. All four tests in the access file
  failed (`expected { ok: true ... } to deeply equal { ok: false ... }`). I then reverted the change.

### Goal 2: a run whose offline engine cannot run ends truthfully

- **`run-fluxnode.ts`:** the attempt's call to `generateFlowBootstrapAdaptation` now catches only
  `flow_bootstrap.offline_engine_failed` (`offline/engine-failed.ts`, read through
  `parseAutomationStudioFlowBootstrapGenerationError`). Any other throw still reaches `finish()` as Core failing.
  For this ending the run:
  - reads back the attempt it stored. `offline/kept-attempt.ts` returns the attempt that ended on the run's Flow since
    the run started, from the Answer First attempt store. `answer-first/offline-engine/tests/engine-failure.test.ts`
    asserts this same record is stored before the throw;
  - sets `segmentRunId`, so evidence finds the attempt;
  - tells a failed step with `stepId: "flow_bootstrap.offline_engine_failed"` and the label "This run failed because
    the offline engine could not run the Flow on its recordings.";
  - ends `stopped` with no `resumeHandle`. `result-of.ts` gained `failed: true`, and its `answered` input is narrowed
    to the fields it reads;
  - returns the attempt's real `cost` (calls, tokens, usd), its `attemptId` and `path`, and the `offline` block. That
    block's `note` is the engine's own cause, for example "The Flow's recordings could not be read, so the offline
    engine cannot run the Flow on them (Error).";
  - does not record the Flow as learned.
- **Wording file: `src/runtime/automation-activity/wording/failure-code-words.ts`.** I added
  `offline_engine_failed$` → "the offline engine could not run the Flow on its recordings". The build's activity row
  now reads "Build failed: the offline engine could not run the Flow on its recordings" instead of the stage's "what
  the model wrote could not be used".
- **`tests/phase-c/tests/offline-in-runs.test.ts` now asserts the true ending:**
  - `stopped`, `path: "explored"`, no resume handle;
  - the failed step under the build's code comes after the offline row, and there is no `fluxnode.run` step;
  - `attemptId` is present;
  - `cost.calls` equals the three model decisions, and `usd > 0`;
  - `offline: { ran: false, note: <cause>, settings: offlineEngine true }`;
  - evidence lists the same attempt id;
  - the activity event says the real cause, and "what the model wrote could not be used" appears nowhere on the stream.

## Commands run and observed results

- `npx vitest run src/framework/automation-service/service/fluxnode src/server/fluxnode-api` in `packages/fluxiq`
  - Final run: `exit=0`, "Test Files 61 passed (61)", "Tests 303 passed (303)".
  - An earlier run, before I regrouped the access tests, also passed: 60 files and 302 tests.
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` in `packages/fluxiq` → `exit=0`, no
  output (run after the final edits).
- `node scripts/structure-audit.mjs` at the Core root → `exit=1`, "1 violation(s) across 1 rule(s)". The one violation
  is in a file outside my ownership: `[statement-packing]
  packages/fluxiq/src/framework/environments/offline/tests/engine-in-fluxnode-runs.test.ts` lines 34-37
  (`framework/environments/**` is on my must-not-touch list). My files raise no failure. My first audit run also showed
  `[directory-files] fluxnode/tests/: 26 source files`, caused by my new test file. I fixed it by moving the access
  tests into a `tests/homes/tests/` group (3 files). The original file, `tests/home-access.test.ts`, was created and
  then removed by me in this session, with `rm`.
- Extra checks: `npx vitest run src/runtime/automation-activity/wording` → 19 files and 183 tests passed.
  `npx vitest run src/runtime/conversations/commands/tests/plain-failure.test.ts src/runtime/automation-activity/tests`
  → 20 files passed.

## Not verified

- **Production wiring of goal 1.** `src/programs/_shared/runtime.ts` does not pass `projectAccess`, so the real panel,
  paired client and API key mount still only check that a named home exists. Suggested wiring, at the
  `createFluxNodeService({...})` call (`api` and `identityAccess` are already in scope there; resolve the actor the way
  `programs/_shared/key-access/authority.ts` `directoryActor` and `project-focus/paired-read.ts` `pairedReader` do, from
  `options.secretKeyIdentityAuthority ?? identityAccess` on a hosted tenant):

  ```ts
  projectAccess: async (person, projectId) => {
    const directory = await (options.secretKeyIdentityAuthority ? await options.secretKeyIdentityAuthority() : identityAccess).snapshot();
    const user = directory.users.find((u) => u.id === person.actorUserId && u.enabled);
    const role = user && directory.roles.find((r) => r.id === user.roleId);
    if (!role) return false;
    const paired = person.via === "paired_client";
    const actor = { userId: person.actorUserId, sessionId: person.actorSessionId, roleId: role.id, permissions: paired ? role.permissions.filter((p) => PAIRED_CLIENT_PERMISSIONS.includes(p)) : role.permissions, ...(paired ? { channel: "paired-client" as const } : {}) };
    const decided = await api.decideUnrecorded({ actor, action: "studio:ListFlows", permission: "programs.read", resources: { kind: "project", projectId }, programId: "automation-studio" });
    if (!decided.allowed && (decided.decision === null || decided.decision.failure !== undefined)) throw new Error("project access undecided");
    return decided.allowed;
  }
  ```

  A test that this wiring refuses another member's project through the real registry would belong in
  `packages/fluxiq/src/tests/` or the apps/web mount tests: framework tests may not import programs. In this brief, the
  access decision is stood in for by an owner map.
- Under the `local` and `self-hosted` IAM profiles, the registry's decision is `permissions.includes(permission)` alone
  (`ProgramIamGate`). Two members there can read each other's projects through the panel too, so wiring the same
  decision gives the same answer: refusal holds under `service` only. That matches "never a second rule", but it means
  the refusal depends on the profile.
- What the chat's closing line says for this ending: see the first open question.
- No live browser or paid run.

## Open questions or contradictions found

1. **The run result contract has no place for an ending code.**
   - `fluxNodeRunResultSchema` is strict. Its four statuses (`FLUXNODE_RUN_STATUSES`) have no `failed`, and it has no
     ending or code field. So "the result carries the real ending (`flow_bootstrap.offline_engine_failed`)" is met only
     in part: the code is on the run's failed step event, the cause is in the result's `offline.note`, and `status` is
     `stopped` with no resume handle.
   - The chat's closing line (`src/runtime/conversations/fluxnodes/ending-words.ts`, outside my ownership) therefore
     says "This was stopped before it finished. What I found so far is kept." after the "Build failed: the offline engine
     could not run the Flow on its recordings" row.
   - The rule "the run fails with the cause" needs a contract decision in `@fluxiq/contracts/fluxnode`: a `failed`
     status, or an ending block carrying the code and the cause. After that, ending-words should read it.
2. I read the stored attempt from the attempt store, not the held answer. The answer the attempt holds is keyed by the
   generate call's input in `answer-first/attempt/stop-answer.ts`, which only returns it for an `AbortError` and is not
   in my paths. The store read relies on one build of a Flow running at a time (its generation lock). Exporting a
   reader from `stop-answer.ts` would be the more exact source.
3. The remaining audit failure (`framework/environments/offline/tests/engine-in-fluxnode-runs.test.ts`, statement
   packing) belongs to the worker who owns `framework/environments/**`.
