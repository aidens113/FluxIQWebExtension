# B6: the chat's work as FluxNode runs (t1114 phase B, I-5, I-10)

## Outcome

Partial. Everything in the brief is built in the owned paths and tested provider-free with a fake FluxNode port. In my files, the typecheck and structure audit are clean.

It is Partial because four test files outside my owned paths (`programs/automation-studio/api/tests/`) still pin the old door. They now fail to typecheck, and 25 of their tests fail at run time. They need an owner (see Open questions 1).

Core paths below are relative to `packages/fluxiq/src/`.

## What changed and why

**1. The port (I-10)** is in the new folder `runtime/conversations/fluxnodes/`.
- `AutomationStudioConversationFluxNodes` = `{ start(caller, request), get(caller, runId), list?(caller, query) }`. `start` answers `FluxNodeServiceOutcome<{runId, name}>`, so B5's binding of the real service type-checks.
- `conversations.bindFluxNodes(port | null)` sets the port. `conversations.fluxNodesFor(actor)` returns the port bound to one person (I-5).
- The person caller is built from the turn's actor and its own session: `{principal:"person", policy:"FluxNodeRunner", via: panel_session | paired_client, actorUserId, actorSessionId}`.
- The command context gains:
  - `fluxNodes`, which is required (`conversation-requests/command-context.ts` builds it);
  - `runStarted?(run)`.
- With nothing bound, every call is refused in words ("This FluxIQ has no FluxNode service to run work through, so nothing was started.").

**2. The four work commands start FluxNode runs.** The shared step is `commands/fluxnode-work.ts`, and the request is built in `fluxnodes/run-request.ts` and `fluxnodes/start-run.ts`.
- **The spec:**
  - `name` = `chat.` + the 40 hex of Core's own words key (`answer-first/task-key`, so no new web logic);
  - `goal` = the person's message verbatim, with braces doubled;
  - `start` = `onScreen.pageUrl`;
  - `scope.acts` = the declared consequences mapped to act classes.
- **The context:** `{home:{projectId}, conversationId, confirmActs:"at_start", taskIdentity:"words", evidence?, processing?, interpretationSpend?, humanness?, clientSessionId?}`.
- **Idempotency:** the key is `chat.<answer turn id>`.
- **Validation:** the request is parsed with `parseFluxNodeRunRequest` before it is sent.
- **Per command:**
  - `flow.createHere`: checks the attached recording first. A task it already knows starts by name; anything else starts by its spec.
  - `flow.explore`: with a changed goal, runs the person's words from the page on screen. Otherwise it runs the Flow's own task.
  - `run.execute`: runs the Flow's own task (`fluxnodes/flow-task.ts`). That is the FluxNode named in the Flow's `metadata.fluxNode.spec.name`. Failing that, the task's name from the Flow's goal and its kept start, registered on the fly from its spec if the project does not hold the name yet.
  - `flow.improve` (D7): saves the person's words with `save-flow-instruction`, as a required instruction tagged `runtime`, then runs the Flow's FluxNode in the same way.
- None of them calls `generate-flow-bootstrap-adaptation`, `run-runtime-session`, `create-flow` or `save-flow-generation-instruction`.
- **Fallback by name:** a start by name that is refused `unknown_fluxnode` falls back to starting with the spec. Keyed by words, that run takes the Flow the task already lives under (B2's `target-of.ts`).
- **The ending:** the command waits for the run to end by reading `get` again every second. It then writes one plain line into the thread (`fluxnodes/ending-words.ts`). None of the four endings is a failure, and a setup step is shown in Core's own words.
- **Removed:** `commands/build.ts` (the legacy, candidate and project chat builds), `answer-first/{answers-first,outcome,task-of-flow}.ts`, and the mode switch in `instructions/prompt.ts`. Every chat task is now a FluxNode run, whatever the authoring mode.

**3. The known-task shortcut.** `instructions/known-task.ts` is unchanged, so its nine named misses stay. A hit invokes `flow.createHere` with no model call, and create-here starts the task by name. `answer-first/known-flow.ts` no longer checks the authoring mode, so the lookup is asked in every mode.

**4. The turn's answer carries the run.**
- `startsRun: true` marks the four commands. For those, `execute.ts` answers `started` once the run is under way, or once the command ended without starting one.
- `execution.run = {runId, name}`.
- `append-turn` puts `run` on its `response` as well.
- `candidate` and `answered` were removed from the outcome and execution types. I found no consumer in `packages/`, `apps/` or `domain/src`.

**5. Run again and carry on.**
- The logic is in `conversation-requests/run-task-again.ts` and `carry-on-task-attempt.ts`. The handlers now only call it, because the audit's controller budget refused the longer handlers.
- The shared press wrapper is `fluxnodes/pressed-run.ts`.
- **Run again:**
  - It keeps `answer-first/run-again`'s decision: the `stopped_part_way` refusal and the `other_task_on_flow` check.
  - The claim is now held until the run ends, because the press holds it until `get` says the run is no longer running.
  - It runs the task's FluxNode by name with a fresh `run-again.<uuid>` key, registering it from the Flow's goal and the kept start where needed.
  - The run starts inside the press's AsyncLocalStorage scope, so the attempt opens as the pressed attempt.
- **Carry on:**
  - `answer-first/carry-on` still decides whether it may start and keeps its row.
  - The attempt's run is found by listing the person's runs of the task's name and reading each one until a result names the attempt (`fluxnodes/run-of-attempt.ts`).
  - That run is resumed as `{resumeHandle, addBudgetUsd}`, inside the carry-on scope.
  - An attempt with no such run (made by the old door) goes on in a run of the task's FluxNode, inside the same scope.
- `run-again.ts` passes the goal `words`. `carry-on.ts` passes `startLocation` and the kept `caller`.
- Both presses answer with `run`.
- A run that cannot start answers with a new error code: `task_attempt.run_again_not_started` or `task_attempt.carry_on_not_started`.

**6. Known-flow lookup by Flow.** `handlers/task/known-flow.ts` also answers the Flow's `goal`, whether or not a task lives under it. That is what a Flow the old door made is registered from.

**Tests.**
- New: `fluxnodes/tests/{run-request,ending-words}.test.ts`, `commands/tests/fluxnode-commands.test.ts`, and `handlers/task/tests/carry-on-route.test.ts`.
- New test helper: `fluxnodes/tests/fake-fluxnodes.ts`.
- Rewritten: `run-again-route.test.ts`, `create-here-recording.test.ts`, `execute.test.ts`, `person-words.test.ts`, and two tests in `handlers/tests/conversations.test.ts` (that file tests the `conversations.ts` handler).
- Extended: `known-task-turn.test.ts` (a hit starts by name and the model is asked nothing) and `append-turn.test.ts` (the person-bound port, and `run` on the response).
- Deleted, as they pinned the removed build and run paths: `answer-first-{create-here,explore,known-flow,outcome,run-flow}.test.ts`, `build.test.ts`, `run-flow.test.ts`, `provider-unavailable-ending.test.ts`.
- Trimmed: `candidate-endings.test.ts` and `plain-failure.test.ts` keep only their `progress.ts` wording cases.

## Commands run and observed results

- **Owned tests.** Run from `packages/fluxiq`: `npx vitest run src/runtime/conversations src/framework/automation-service/service/conversation-requests src/framework/automation-service/service/answer-first/run-again src/framework/automation-service/service/answer-first/carry-on src/programs/automation-studio/api/handlers/task src/programs/automation-studio/api/handlers/tests/conversations.test.ts`
  - Printed `Test Files 1 failed | 62 passed (63)` and `Tests 1 failed | 380 passed (381)`.
  - The one failure is `assistant/tests/panel-assistant.test.ts > completes a chain of three tools`. It expects `**Looking for a way to do that** — ...` and receives `**...**: ...`.
  - It is pre-existing: `git status` shows no change to `runtime/conversations/assistant/`. The step wording dropped the em dash in `c5af60321`.
- **The press modules' own tests** (owned by B10c): `npx vitest run .../answer-first/tests/carry-on.test.ts .../answer-first/tests/same-words.test.ts` printed `Tests 30 passed (30)`. The run-again and carry-on folders have no tests of their own.
- **Mutation check.** I made `start-run.ts` never fall back from an unknown name. Three tests failed: `registers the spec when the project does not hold the name yet`, `registers the spec when the known task's FluxNode is not registered yet`, and `runs a Flow the chat made by its task's name...`. I restored the file from a copy (`grep -c unknown_fluxnode` gives 1).
- **Typecheck.** This is `pnpm --filter fluxiq check`'s tsc command run directly: `node --max-old-space-size=4096 node_modules/typescript/bin/tsc --noEmit --incremental ...`.
  - `npx tsc` without the heap flag ran out of memory.
  - Final: exit 2, with no errors in my files. The only errors are in four files I do not own:
    - `api/tests/answer-first-chat-road.test.ts` (73, 94-96);
    - `api/tests/answer-first-run-task-flow.test.ts` (66, 89);
    - `api/tests/caller-paid-result-check.test.ts` (293);
    - `api/tests/extension-chat.test.ts` (399).
  - Each is a missing `fluxNodes` in a hand-built context, or the removed `outcome.answered`.
  - The earlier errors in other lanes' files (`answer-first/attempt/draft-save.ts`, `run-attempt.ts`, `fluxnode/offline/tests/offline.test.ts`) were gone by the final run.
- **Those four files at run time:** `Test Files 4 failed (4)`, `Tests 25 failed | 12 passed (37)`. Every failure asserts the old door: `generate-flow-bootstrap-adaptation`, `run-runtime-session`, `review-flow-adaptation`, or candidate/legacy builds from the chat.
- **Structure audit:** `node scripts/structure-audit.mjs`, final exit 0.
  - The first runs failed in my files on: barrel bypasses, a commands/fluxnodes import cycle, the 20-line controller budget for both press handlers, `automation-address-parsing` (my `new URL` / `URL.canParse`), `web-domain-wording` (four of my strings), and statement packing in three tests. All are fixed.
  - Advisories left in my area:
    - `conversations.ts` has 32 methods (it was 30) and 623 lines;
    - `commands/` holds 25 files;
    - `handlers/tests/conversations.test.ts` is 472 lines.

## Not verified

- **Against the real FluxNode service.** Nothing ran against B2's service bound by B5's `runtime.ts:547`; every test uses the fake. Not exercised end to end:
  - person ownership;
  - the home project taking the chat's existing Flow;
  - the words key matching the one the chat saved;
  - `confirmActs` asking its question;
  - `noteConversation`;
  - resume with `addBudgetUsd`.
- **The press scopes reaching the attempt.** Run again and carry on start the run inside their AsyncLocalStorage scope. The fake shows the scope is set when `start` is called. I did not prove that B2's `launch` → `runs.add` → attempt chain keeps that async context, so the attempt might not open as the pressed or carried-on attempt. If it does not, run again would start with a non-empty act record, and carry on would open a new attempt. The ceiling would then use the FluxNode's raised budget instead of the hold's.
- **Budget on carry on.** When the resumed run's attempt reads the carry-on hold, `ceiling.ts` uses `hold.askedUsd` (what was left plus what was added). B2's resume also raises the run's options budget. Which one binds was not checked live.
- **Waiting for the ending.** It reads `get` every second for as long as the run runs. I did not measure that under a long run.
- **Not run:** the extension, the SDK, the HTTP mount, and live browser behaviour. Full suites were not run (narrow-checks rule).

## Open questions or contradictions found

1. **Four API test files I do not own pin the old door** (`programs/automation-studio/api/tests/{answer-first-chat-road,answer-first-run-task-flow,caller-paid-result-check,extension-chat}.test.ts`, 25 failing tests). They need rewriting onto FluxNode runs. They are the natural place for the missing end-to-end proof: they should bind a real `createFluxNodeService` to `service.conversations`. The `caller-paid-result-check` cases (which key pays for repair checks) map to B2's `payer` and need re-stating as FluxNode behaviour.
2. **I-5 asks for `scope.sites: [host]`, and the spec carries no `sites`.** Getting the host needs `new URL`, which the structure audit's `automation-address-parsing` rule refuses in `runtime/` (only the domain computes address identity), and D2 says to add no web logic to Core. An absent `sites` restricts nothing. With `confirmActs: "at_start"`, B2 holds no site limit anyway (B2 open question 4). If sites are wanted, the domain must provide the host, for example through the turn's `onScreen`.
3. **The port is `{start, get, list?}`.** I-10 names only `start` and `get`. `list` is optional and is used only to find the run an attempt belongs to for carry on. B5 binds the whole service, so it is present. A FluxNode lookup of the run by attempt id (or a resume handle kept on the attempt row) would be cheaper than listing the person's runs of a name and reading each one.
4. **Waiting for the ending reads `get` every second.** The port has no way to wait for a run to end. An `ended(runId)` method, or reading `events` up to `ended`, would replace the polling. That would change I-10.
5. **Flow names a person reads.** The old create-here named a new Flow from the person's opening words. Now the Flow is whatever B2 registers for `chat.<hex>`. The person-facing name is lost unless B2 or a client renames it.
6. **Explore with a changed goal** is a new task: new words give a new key, so a new FluxNode and possibly a new Flow, not the Flow the person named. Improve keeps its Flow only because its instruction is tagged `runtime`, not `generation` (`answer-first/attempt/task-words.ts`: two goals on one Flow would name another task).
7. **`registerCarryOnTaskAttemptEndpoint(dependencies, _generation?)`** keeps an unused second parameter, because `handlers/llm-generation.ts` (not owned) still passes `{failedBuilds}`. Drop it when that file is next changed.
8. **A stale comment:** `answer-first/completion/on-record.ts` (not owned) points at the removed `commands/answer-first/outcome.ts`. The same words now live in `fluxnodes/ending-words.ts`.
9. **Docs:** no authored docs were changed (none were in scope). The chat's switch to FluxNode runs and the `run` on append-turn's response need a line in the FluxNode and conversation docs.

```text
Outcome: Partial
Changed: packages/fluxiq/src/runtime/conversations/** (new fluxnodes/, commands/fluxnode-work.ts, 4 work commands, command.ts, execute.ts, caller.ts, conversations.ts, prompt.ts; build.ts and 3 answer-first helpers removed; tests), framework/automation-service/service/conversation-requests/{append-turn,command-context,index,run-task-again,carry-on-task-attempt}.ts + tests/append-turn.test.ts, answer-first/run-again/run-again.ts, answer-first/carry-on/carry-on.ts, programs/automation-studio/api/handlers/task/{attempt-run-again,attempt-carry-on,known-flow}.ts + tests, handlers/tests/conversations.test.ts
Validation: `npx vitest run <owned dirs>` -> 380 passed, 1 failed (pre-existing panel-assistant em dash); `tsc --noEmit` (fluxiq check) -> no errors in my files, 8 in 4 unowned api/tests files; `node scripts/structure-audit.mjs` -> exit 0
Not verified: anything against the real FluxNode service (all fakes); AsyncLocalStorage press scope reaching the attempt; carry-on budget interplay; live, extension, SDK
Report: C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b/b6-conversation.md
Notes: api/tests/{answer-first-chat-road,answer-first-run-task-flow,caller-paid-result-check,extension-chat}.test.ts (unowned) still pin the old door: 25 failing tests plus tsc errors.
Spec scope has no `sites`: the audit forbids URL parsing in runtime/, and at_start holds no site limit anyway.
Port adds optional `list`, used by carry-on to find the run an attempt belongs to.
```


---

# B6 wave 4 (2026-11-30)

## Outcome

Done in my paths. All the acceptance checks pass, with two exceptions:

- 3 tests in my wave-3 route tests now fail because of this wave's runtime change. They are in `handlers/task/tests/`, which is not in this wave's paths. The one-line fix is in Open question 1.
- Production names no runtime until the host binds the environments (Open question 2).

## What changed and why

**1. The runtime comes from the environment (root fix).** `run-request.ts` no longer writes `runtime: "web"`.

- **Where the runtime comes from.** Core knows no runtime of its own, and nothing in this tree named one: no runtime-bundle registry is wired yet (t1113), and neither client-gateway sessions nor the service's slots say what they run on. So the runtime is now the one the environment serving the conversation's project names.
- **The new port.** `fluxnodes/environments.ts` adds:
  - the type `AutomationStudioConversationEnvironments = { runtimeOf(projectId) }`;
  - the adapter `automationStudioConversationEnvironmentsOf(registry, projects)`. It reads t1113's registry (`forDomain(project.domainId ?? null).runtime`, which falls back to the instance's bound environment for a project with no domain). It takes the registry structurally, as `Pick<AutomationStudioRuntimeBundles, "forDomain">`.
- **Bindings.**
  - `conversations.bindEnvironments(environments | null)` is new.
  - The person-bound FluxNode port gains `runtimeOf(projectId)`.
  - `fluxnode-work.ts` and the two presses read the runtime through it.
- **No runtime named.** No spec is made. The thread says, in plain words, that the project's environment "does not say what it runs on", and nothing starts.
- **Tests:**
  - unit tests with a kiosk runtime and an android runtime;
  - an opaque start for a non-web runtime;
  - the contract's own http check only for `web`;
  - the refusal when no runtime is named;
  - end to end, the spec saved on the Flow carries the library environment's runtime `"library"`.

**2. The four API test files are rewritten against a real `createFluxNodeService`**, bound through `service.conversations.bindFluxNodes`.

- **The harness** is `runtime/conversations/fluxnodes/tests/chat-world.ts`. It lives in my paths because a helper under `api/tests/` would not be. It uses:
  - the lending library's real service with a scripted model (`fluxnode/tests/library-lane.ts`);
  - a project in the library's domain;
  - the conversations bound to the FluxNode service and to a registry whose environment names `library`;
  - the API's real registry and handlers;
  - commands run through `conversation-requests/command-context.ts`, now exported from its barrel.
- **What the four files now prove:**
  - **`answer-first-chat-road`:**
    - a chat turn is a run of the person's own, in their project, keyed by their words;
    - its Flow says it is that FluxNode, on the environment's runtime, with the words as its one goal;
    - the thread reads the attempt back by route;
    - the same words again start the FluxNode by name and replay;
    - explore with no new goal replays.
  - **`answer-first-run-task-flow`:**
    - Run replays by name, then with zero calls;
    - a Flow whose `fluxNode` metadata was cleared is registered on the fly after a FluxNode-service restart and takes the same Flow;
    - **Run again:** the run's `result.attemptId` equals the press's `attemptId`, so the press's scope reaches the attempt through B2's `launch`;
    - **Carry on:** a run the person stopped is resumed by its handle, and `result.attemptId` is the same attempt, so the carry-on scope reaches it too.
  - **`caller-paid-result-check`:**
    - every model resolution of a run asked from a paired extension, or from the panel, is for that person's own session;
    - a replay of the proven Flow costs zero calls and $0;
    - another person gets `unknown_run`.
  - **`extension-chat`**, through the real `append-turn` endpoint with a scripted reading:
    - a described job becomes a run, and the answer carries `run`;
    - the same words skip the reading (`source: "known_task"`) and start the FluxNode by name on the Flow it saved;
    - "run it" in a Flow's thread runs it;
    - improve saves the person's words as a required `runtime` instruction, keeps the one goal, and runs the FluxNode.
- **Zero-call replay, as measured.** The first replay of a newly explored Flow makes no decisions but asks the judge once. This is the engine's rule (`answer-first/completion/replay-stands.ts`, `flow_not_proven`): that replay becomes the Flow's one judged whole run. Every replay after it stands on that record with no model call (`cost.calls: 0, usd: 0`), and the thread says "I ran the saved Flow, and it went exactly as the run you accepted, so no check was needed." The tests assert exactly that.
- **Which budget wins on carry on: the press's hold.**
  - `answer-first/attempt/ceiling.ts` opens the attempt's purse from the hold (what was left plus what was added) before any caller budget, so the FluxNode resume's raised options budget does not override it.
  - The attempt's row budget is its old budget plus what was added.
  - The test asserts the row budget is old + 1 and the extra spend is at most what was left + 1.
  - Nothing to fix: this is the right behaviour, since a resumed run must not spend a fresh run's whole budget again.

**3. Stale items.**

- `assistant/tests/panel-assistant.test.ts` now expects the step words' colon form (`**X**: why`), which is what the code writes. The user's rule is no em dashes in person-facing words.
- The comment example in `assistant/loop/step-words.ts` drops its em dash.
- `answer-first/completion/on-record.ts` now points at `fluxnodes/ending-words.ts`, not the removed `outcome.ts`.

**4. Docs:** a new page, `docs/fluxnodes/guides/chat-runs.md`. It covers:

- which messages become runs;
- the spec (name, runtime from the environment, goal, start, scope with acts and no sites);
- the context table;
- who the run belongs to;
- the task key, and replay including the one proving judge call;
- starting by name or by spec;
- the known-task shortcut and its nine misses;
- the turn's answer and the closing lines;
- Run again and Carry on, including the budget rule;
- the two bindings a host makes.

It describes only what exists, including that `append-turn`'s on-screen reader passes only http(s) addresses today. I did not touch the docs README.

## What I found on the way

Things I found, and fixes made to the test setup (not product changes):

- **Harness, not product (two causes).** The replays first explored again. The harness project had no domain, so the library's domain-only nodes could not be assembled into its Flow (`saved.why: "not_assembled"`). I checked this against the lane's passing `home-projects` test, which creates its project with `domainId: "library"`. Separately, the harness's FluxNode service gives a run no start place, as the lane's own does, because the library has no step that opens one. The extension test keeps Core's default (start at the spec's start) and an https page, because `append-turn` only reads http(s) pages.
- **A runaway run.** A run whose model is never told the data declaration cannot complete, and goes on toward its purse. The chat's reading supplies the declaration in production; the harness now supplies it too. The harness also stops its own runs when the model is asked past the armed script, as a person would press Stop. The lane's own stop only reaches the lane's service.
- **Machine load.** The machine was saturated by other lanes (several `tsc` runs with 4 GB heaps, around 300 MB free, CPU at 100%). Collecting a test file took up to 766 s. The early "hangs" were that, not code. All my leftover processes are gone.

## Commands run and observed results

Run from `packages/fluxiq`.

| Command | Result |
| --- | --- |
| `npx vitest run src/runtime/conversations src/framework/automation-service/service/conversation-requests` | `Test Files 60 passed (60)`, `Tests 354 passed (354)` (panel-assistant included) |
| `npx vitest run src/programs/automation-studio/api/tests/{answer-first-chat-road,answer-first-run-task-flow,caller-paid-result-check,extension-chat}.test.ts` | `Test Files 4 passed (4)`, `Tests 16 passed (16)` |
| `node --max-old-space-size=4096 node_modules/typescript/bin/tsc --noEmit --incremental ...` (the `fluxiq check` command) | Exit 2. Zero errors in my files and the 4 files. The only 3 errors are in another lane's `src/server/cli/tests/run-dev.test.ts` (lines 62, 82: `source` and `service` on a possibly undefined value). |
| `node scripts/structure-audit.mjs` (from the Core root) | `structure-audit: passed (590 warning(s), 1731 baselined)`, exit 0 |
| `npx vitest run src/programs/automation-studio/api/handlers/task src/programs/automation-studio/api/handlers/tests/conversations.test.ts` (outside this wave's paths, run to report its state) | `Tests 3 failed \| 26 passed (29)`. The failures are the 3 in Open question 1. `conversations.test.ts` passes. |

The audit had first flagged two items in my files: an `as never` cast in `chat-world.ts` and a packed statement in `fake-fluxnodes.ts`. Both are fixed.

## Not verified

- **The production binding of the environments**, because nothing binds them yet (Open question 2).
- **A real non-web environment through `append-turn`.** Its on-screen reader drops non-http addresses (Open question 3). The non-web runtime is proven through the command path and unit tests only.
- **Live runs, the extension or SDK, and full suites.** Not run, under the narrow-checks rule.

## Open questions or contradictions found

1. **Three of my wave-3 route tests need one line each** (outside this wave's paths).
   - The tests:
     - `programs/automation-studio/api/handlers/task/tests/run-again-route.test.ts` ("starts the task's FluxNode under the press ..." and "holds its claim until the run ends ...");
     - `programs/automation-studio/api/handlers/task/tests/carry-on-route.test.ts` ("goes on in a run of the task's FluxNode ...").
   - The cause: their worlds bind a fake FluxNode service but no environments, so a fall-back to the spec now finds no runtime and correctly refuses.
   - The fix: after `service.conversations.bindFluxNodes(port)`, add `service.conversations.bindEnvironments(fakeEnvironments())`, and import `fakeEnvironments` from `runtime/conversations/fluxnodes/tests/fake-fluxnodes.ts`.
2. **Production binds no environments.** Until it does, a chat task that has to register its FluxNode by spec refuses in words: every new task, and every Flow made before FluxNodes. A task already registered under its name still runs by name.
   - The binding is one line in `programs/_shared/runtime.ts` (B5's file), once the process has t1113's registry: `automationStudio.conversations.bindEnvironments(automationStudioConversationEnvironmentsOf(fluxiq.runtimeBundles, automationStudio.projects))`.
   - Until t1113 lands, the active domain must declare its runtime somewhere Core can read it. The domain (this repository's web domain) is the only honest source.
3. **`append-turn`'s on-screen reader is web logic.** `conversation-requests/on-screen.ts`, via `commands/page.ts`, passes on only http(s) addresses, so a client of another environment cannot send its start through the chat.
   - I left it because it is outside the runtime fix and changes the expectation of an unowned test (`handlers/tests/conversations.test.ts`: "keeps an address that is not a web page ... out of what is on screen").
   - The neutral form would keep only the length and control-character screening and let the environment screen its own addresses.
4. **Two engine behaviours the docs now state, so the zero-call claim is honest:** the first replay of a newly explored Flow is judged once, and a run is told the data declaration only through `context.processing`. In the chat that comes from its reading; a press carries none.

---

# B6 follow-up 2 (2026-11-30)

## Outcome

Partial. Item 1 is done. Item 2 is waiting on B13: the contract has the new `flow` request field, but the FluxNode service does not resolve it yet.

## What changed and why

**1. The `append-turn` on-screen reader is environment-neutral (root fix for wave 4's open question 3).**

- **The change.** `conversation-requests/on-screen.ts` no longer reads where the person is as a web address. It drops the call to `automationStudioConversationPageShown`, which accepted only http and https.
- **What it does now.** It carries the client's own string, trimmed. It keeps the existing limits:
  - at most 2048 characters, the length a FluxNode spec's start may be;
  - no whitespace;
  - no control characters;
  - text only.
- **Who judges the start.** The environment, when the run is admitted: t1113's `scope.start` check, through B2's environment-scope port. A `web` spec still applies the contract's own http(s) check, so a `javascript:` start sent by a web client is refused there, in words.
- **Tests.**
  - The old handler test in `handlers/tests/conversations.test.ts`, "keeps an address that is not a web page ...", is replaced by two tests:
    - "carries where the person is as their client wrote it, in any environment": `screen://settings/wifi`, `library://account`, `ftp://...` and an https page with a query all pass through, trimmed;
    - "keeps a start that is too long, holds a space or a control character, or is not text, out of what is on screen".
  - A new end-to-end handler test sends `screen://settings/wifi` through `append-turn` with a scripted reading and environments naming `kiosk`. The run's spec is `{ runtime: "kiosk", start: "screen://settings/wifi", goal: "Turn the wifi off" }`, and the answer carries the run.
  - A new unit test, `conversation-requests/tests/on-screen.test.ts`, covers the reader itself.

**2. B13's "run this Flow" variant: not landed, so nothing is switched yet.**

- `contracts/src/fluxnode/run/request.ts` now has `flow: fluxNodeRunFlowSchema` (`{ flowId, start? }`, requiring `context.home`).
- The FluxNode service's target resolution, `service/fluxnode/target-of.ts`, does not handle `request.flow`. It handles `spec`, `pipeline`, `name` and resume, plus `context.flowId` binding. A `flow` request would fall through to the resume path and be refused `unknown_run`.
- So `run.execute` and improve still use `fluxnodes/flow-task.ts`: name from the Flow's metadata, else register from the Flow's goal and kept start. Switching now would break them.
- When the service resolves `flow`, the switch is:
  - `flow-task.ts` returns `{ flowId }`;
  - `start-run.ts` sends `{ flow: { flowId, start? }, context }`;
  - the registration-from-goal fallback is deleted, together with the `goal` answer in `handlers/task/known-flow.ts` if nothing else reads it.

## Commands run and observed results

Run from `packages/fluxiq`.

| Command | Result |
| --- | --- |
| `npx vitest run src/runtime/conversations src/framework/automation-service/service/conversation-requests src/programs/automation-studio/api/handlers/tests/conversations.test.ts src/programs/automation-studio/api/tests/{answer-first-chat-road,answer-first-run-task-flow,caller-paid-result-check,extension-chat}.test.ts` | `Test Files 66 passed (66)`, `Tests 395 passed (395)` |
| `node --max-old-space-size=4096 node_modules/typescript/bin/tsc --noEmit --incremental --tsBuildInfoFile node_modules/.cache/fluxiq-build/check.tsbuildinfo` | Exit 0, no errors |
| `node scripts/structure-audit.mjs` (from the Core root) | `structure-audit: passed (592 warning(s), 1731 baselined).`, exit 0 |

## Not verified

- **The environment's `scope.start` check on a non-web start at admission.** The FluxNode service in these tests has no environment-scope stub, so admission was not exercised.
- **A real non-web client end to end.** Not run.

## Open questions or contradictions found

1. **One sentence in `docs/fluxnodes/guides/chat-runs.md` is now false**, and the page is not in this follow-up's paths. In the spec section, the `start` bullet says the on-screen reader "passes on only an http or https address today, so a client of another environment cannot yet send its start that way". It should end after "where the person had open, as their client sent it", or say that the environment judges the start when the run is admitted.
2. **The model prompt still words the start as a web page.** `instructions/prompt.ts` shows the open place through `automationStudioConversationPageShown`, as "In their browser they are on the page ...". A non-web start is carried to the run but is not shown to the chat's reading, so the reading is not told where a client of another environment is. Making that neutral means re-wording a prompt line that recorded-request tests pin, so I did not change it here. The neutral form would be an environment-supplied description of the place.
3. **Item 2 is waiting on B13's service-side resolution of `flow`** (above).

---

# B6 follow-up 3: Flow runs go by `flow`, and the chat prompt is environment-neutral

## Outcome

Done.

- Explore, improve and `run.execute` now send the B13 run variant `{ flow: { flowId, start? }, context }`. The FluxNode service (`service/fluxnode/by-flow/`) is the one place that resolves a Flow to its FluxNode.
- The chat model's prompt no longer describes where the person is as a web page.

The acceptance vitest run passed. tsc and the audit both fail, but every failure is in another worker's in-flight files (details below). My files show no tsc errors and no audit findings.

## What changed and why

### Item 1: one resolution

- **`runtime/conversations/fluxnodes/flow-task.ts`** now returns only `{ flow: { flowId, start? } }`. `start` is the place the person has open, when there is one. The chat reads nothing of the Flow any more. Gone:
  - the `get-flow` read;
  - the goal read;
  - the register-from-goal fallback.
- **`fluxnodes/run-request.ts`** gained `automationStudioConversationFluxNodeFlowRequest`. It builds `{ flow, context, idempotencyKey }` with the same context as before:
  - `home`;
  - `conversationId`;
  - `confirmActs: "at_start"`;
  - `taskIdentity: "words"`.
- **`fluxnodes/start-run.ts`** sends a `flow` task through that request and maps the start result to a run or a problem. It does this with the same `outcome` helper the name and spec paths now share.
- **`commands/explore.ts`, `improve.ts` and `run-flow.ts`** pass `automationStudioConversationFlowTask(context, flowId)` straight to the FluxNode work. They no longer have a "could not read the Flow" branch: a missing Flow is the service's `invalid_request`, and the turn shows it as "the run could not start: ...".
- **Tests keep their proofs, re-pinned to the new request shape:**
  - **`fluxnodes/tests/fake-fluxnodes.ts`:** the fake accepts `flows: { flowId: name }` and refuses a Flow it does not hold, the way the service does.
  - **`commands/tests/fluxnode-commands.test.ts`:**
    - explore with no goal;
    - `run.execute` with its exact request;
    - no start, which sends `flow: { flowId }` only;
    - a Flow that is gone;
    - improve, which saves the instruction, then runs the Flow.
  - **`tests/person-words.test.ts`:** the saved-goal fakes are gone, and the test asserts `ranFlows()` is `["flow.kettle"]` with no goal registration.
  - **`handlers/tests/conversations.test.ts`:** the two run tests expect `flow: { flowId: "flow.kettle" }`.
  - **The four API files** run unchanged. `answer-first-run-task-flow` "registers a Flow saved before ..." now passes through `by-flow`.

### Item 2: the prompt says where the person is, as their client named it

- **`instructions/prompt.ts`**
  - The "In their browser they are on the page ..." line (via `automationStudioConversationPageShown`) is now:

    > Where they are, as their client names it: `<start>`. Something they ask to be made "here" starts there.

  - The described-job line now opens:

    > A job they describe for where they are -- something to find, check, list, collect, fill in, change, remove or buy there -- is a task to do from there ... They need not go anywhere first: it starts where they are and goes wherever the job needs.

  - The intent section had "on a website ... looked up on a site" and "unsure how the site is laid out ... reads the site itself". It now reads:

    > where they are, with a Flow, or in the panel. A question whose answer has to be looked up is a task

    > unsure how the place is laid out ... reads it itself
- **`commands/answer-first/summary.ts`**, the create-here and explore capability summary the model sees. The old opening was:

  > on the web in one live pass: it starts on the page they have open, goes wherever on the site the job needs (its search, menus, links and inner pages)

  The new opening is:

  > in one live pass: it starts where they are, goes wherever the job needs from there (searching, following menus and links, opening other parts)

  The t973 point is kept: the attempt starts where the person is and goes wherever the job needs, so a model is not told to go somewhere first.
- **Removals and pointers.** `commands/page.ts` is deleted, along with its line in `commands/index.ts`. Nothing else used it. The comment in `site-name.ts` now points to the prompt.
- **Does it still read well for a web start?** The rendered web prompt in `prompt.test.ts` reads:

  > Where they are, as their client names it: https://shop.example.test/kettles?q=blue. Something they ask to be made "here" starts there. A job they describe for where they are ... They need not go anywhere first: it starts where they are and goes wherever the job needs.

  The web domain's own instructions still follow, behind the domain lead, so the attempt is still told about working on a site.
- **Pinned tests updated.**
  - **`instructions/tests/prompt.test.ts`:**
    - the new job-line text;
    - a new test that shows a web start and a kiosk start (`screen://settings/wifi`) as written, with no "In their browser" or "on the page".
  - **`instructions/tests/recorded-chat-requests.test.ts`:** the old recordings are still parsed by their original wording, since they are history. The current instructions must:
    - contain the neutral place line, intent line, laid-out line and summary;
    - not contain "In their browser";
    - have no web wording on the `flow.createHere` line;
    - have none of "on a website", "looked up on a site" or "how the site is laid out" anywhere.

## Commands run and observed results

Run from `packages/fluxiq` unless noted.

| Command | Result |
| --- | --- |
| `npx vitest run src/runtime/conversations src/framework/automation-service/service/conversation-requests src/programs/automation-studio/api/handlers/tests/conversations.test.ts src/programs/automation-studio/api/tests/{answer-first-chat-road,answer-first-run-task-flow,caller-paid-result-check,extension-chat}.test.ts` (final run) | `Test Files 66 passed (66)`, `Tests 396 passed (396)`, exit 0 |
| The same, first run | 1 test failed. My new prompt test caught "on the page they have open" in the create-here summary, which led to the `summary.ts` change. `caller-paid-result-check.test.ts` failed to load with `Failed to load url zod/v4`. A middle run failed that file on `../recorded-trace-session/index.ts` in `offline-trial/reader-contracts.ts`. Both are another worker's files changing during the run, and the final run loaded and passed it. |
| `node --max-old-space-size=4096 node_modules/typescript/bin/tsc --noEmit --incremental --tsBuildInfoFile node_modules/.cache/fluxiq-build/check.tsbuildinfo` | Exit 2, 189 errors, **none in my paths**. A grep of the errors for my paths and the four API files found nothing. They are all in another worker's uncommitted change: `service.ts` options, `answer-first/flow-run/engine-of.ts`, `public/index.ts` importing a missing `service/recorded-trace-session/index.ts`, `"candidate"` no longer assignable to an authoring mode in many `flow-bootstrap-commands` / `project-build` / `service-bootstrap` tests, and others. The first run in this follow-up had 1 error (`engine-of.ts`), and it grew as that worker went on. |
| `node scripts/structure-audit.mjs` (Core root) | `structure-audit: 1 violation(s) across 1 rule(s).`, exit 1. The violation is `[directory-files] .../service/answer-first/flow-run/: 26 source files exceeds the 25-file limit`. It comes from an untracked `flow-run/run-session.ts` that another worker added; not my path. My files have no `web-vocabulary`, `web-domain-wording` or other failing finding, only standing advisory warnings: `conversations.ts` class methods, file counts in `commands/` and `instructions/`, and `inputs.ts` exports. Deleting `page.ts` lowered the `commands/` count. |

## Not verified

- **tsc clean across the package.** It cannot be clean while the other worker's change is in progress. Only "no errors in my files" is shown.
- **A live chat model reading the new wording.** No model was called. The recorded-request tests prove only the guidance text.
- **Run again / Carry on presses.** They are not moved to `flow` (see open point 1).

## Open questions or contradictions found

1. **The presses still register from the goal.**
   - `conversation-requests/run-task-again.ts` and `carry-on-task-attempt.ts` still start by name, with the words fallback from `automationStudioAnswerFirstGoalWords`.
   - The tests in `handlers/task/tests` (not mine) pin that request shape.
   - Moving them to `flow` would complete the "one resolution" goal, and those tests would need to move with them.
2. **The `goal` answer in `programs/automation-studio/api/handlers/task/known-flow.ts` is unread by the chat now.** Nothing under `runtime/conversations` reads it. It may still be read by the presses' path or by tests. I did not remove it (not my path).
3. **`DOMAIN_LEAD` in `prompt.ts` still says "told about working on the site. You see no page here and need not read one".**
   - Item 2's intent covers it.
   - It is pinned by `framework/automation-service/tests/service-bootstrap/tests/domain-instructions.test.ts`, which is not mine, so I left it.
   - The neutral form would be: "What follows is what the attempt you start is told about working where the person is. You see none of it here and need not read it: the attempt does that."
4. **`docs/fluxnodes/guides/chat-runs.md` (not mine) is stale on three points:**
   - the http-only reader;
   - the chat reading the Flow's goal to register it;
   - the prompt's "In their browser" wording.
5. **Privacy.** The prompt now shows the start exactly as the client sent it, query included. It used to show origin plus path. The on-screen reader limits length and refuses whitespace and control characters, but it does not strip a query. A client must not put a session or token in it. The web client may want to send origin plus path.
