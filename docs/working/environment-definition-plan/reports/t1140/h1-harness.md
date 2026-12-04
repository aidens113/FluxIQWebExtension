# Report h1: the any-environment harness, its interface, and the hub world

Worker: t1140-h1 (worker-heavy). Tree: Core at `C:/Users/osrs_/FluxStuff/fxwork/t1140/!FluxIQ`,
branch `task/t1140-any-environment-proof`. Nothing is committed; `git status` shows only
`?? packages/fluxiq/src/tests/any-environment.test.ts` and `?? scripts/any-environment/`.

## Outcome

Done, with one acceptance line not met exactly as written (see "Open questions", item 1).

- The harness runs three kinds of process from the built packages on ports the system picks, and
  the hub world passes simulated: three tasks explore once and then replay three times with no
  model call, on the world as the run before left it.
- The situation `engine-restart-between-runs` passes: same ports after a stop and after a kill,
  and both later runs replay with no model call.
- The live refusals work, and a dry run with a made-up key found the key nowhere. No live run was
  made.
- The thin vitest test passes through its group, and fails in the harness's own words when a
  package is not built from the source in the checkout.
- Five product defects found, none exploitable, none fixed (as briefed). Two hub tasks are
  marked pending because of them.

## What changed and why

Everything is new, under `scripts/any-environment/` and one test file.

**The interface in brief** (the README is the full version; a worker can write a world from it alone).

- `run.mjs --world W [--task T] | --situation S | --all | --list`, with `--model simulated|live`,
  `--runs 4`, `--out`, `--watch`, `--i-am-watching`, `--llm-model`, `--dry-run`. Exit 0 when every
  row passed or is pending, 1 when a row failed, 2 when the command was refused.
- A world is `worlds/<name>/{environment,client,tasks}.mjs`. `environment.mjs` default-exports one
  `defineEnvironment`. `client.mjs` is one call, `runWorldClient(environment, makeWorld)`
  (`lib/world-client.mjs`), where `makeWorld({ saved, version, changed })` answers
  `{ capture, perform, state, save?, setVersion? }`. The helper wraps `createEnvironmentClient`,
  keeps the token, the command records and the truth in the client's folder (so a restart is the
  same client), appends every act to `acts.jsonl` before its answer leaves, and takes the control
  messages (state, go away, come back, drop the connection after the next act, end the process
  after the next act, change version).
- A task is `{ name, node, inputs?, simulate(request), judge?(request), oracle({ before, after,
  acts, result, inputs }), answerPerson?, pendingOn?: { task, why }, notLive? }`.
- The simulated model is a pure function of one request. `lib/request.mjs` reads a request
  (`goalOf`, `askedOf`, `viewOf`, `linesOf`, `idOf`, `answersOf`, `draftOf`, `toolsOf`);
  `lib/decisions.mjs` writes a decision (`runNode`, `noData`, `callTool`, `amend`, `complete`) and
  `follow(request, steps, summary)` walks a plan with no memory, from what Core answered.
- Request kinds in simulated mode: a decision goes to the task's `simulate`; a judge request to the
  task's `judge` (required only when the FluxNode has no `check`); an instruction-authority
  request is answered "no standing instruction applies"; any other kind fails the call and names
  the kind. A `Stuck` (the plan has no honest move), or the same decision three times on the same
  view, stops a simulated run and fails its row with the reason.
- A situation is `situations/<name>.mjs` exporting `{ about, world, task, play({ stage, task, run,
  row, say }) }`. The stage is handed over with nothing started. `stage.engine` has `start, stop,
  kill, restart({ hard })` (same data folder, same ports); `stage.client` has `start({ away }),
  stop, kill, restart, goAway, comeBack, dropAfterNextAct, exitAfterNextAct, version, state, acts,
  status, ready`; `stage.startProgram()` gives a second program. `run(n, options)` takes `label,
  inputs, expect, overrides, resume, during`.
- Each run writes a folder: `row.json`, `events.jsonl`, `calls.jsonl`, `model/NNNN-<kind>/`
  (the whole request and reply of every simulated call), and the engine's own step log.
- Live: Core's own Anthropic provider, the key read from `CLAUDE_API_KEY` in the engine process at
  the moment of a call, only the engine process is given it, one line per model call and an alert
  on a repeat or three failed calls in a row. After a live run and in `--dry-run`, every file
  written, everything printed and every command line started is searched for the key's value.

**Files.** `README.md`, `.gitignore` (`runs/`, `node_modules/`), `run.mjs`, `host.mjs`,
`program.mjs`; `lib/` (14 files: `built-packages, control, decisions, live-guard, live-model,
model-calls, request, simulated-model, spawned, stage, table, task-run, world-client, worlds`);
`worlds/hub/{environment,client,tasks}.mjs`; `situations/engine-restart-between-runs.mjs`;
`packages/fluxiq/src/tests/any-environment.test.ts`.

**The hub world.** Flat device values; the clock, the hall temperature and the tank temperature
change by themselves. Tasks: `set-two` (two number inputs, other numbers on each run), `evening`
(a choice and a switch), `warm-tank` (switch on, wait until a reading reaches 24, switch off, acts
held to that order), `read-schedule` (data, pending on t1134), `mode-by-name` (a text input,
pending on defect D3).

**Choices worth knowing.**
- Packages are imported by name through links in `scripts/any-environment/node_modules/` (made on
  first run, git-ignored), so everything runs on `dist` through each package's `exports`. Before
  anything starts the harness asks the repository's build cache whether each of the four packages
  was built from the source now in the checkout, and refuses in plain words if not. That check
  costs about 27 seconds per start. Any tracked file under `packages/fluxiq`, the test included,
  makes that build stale until `pnpm build` runs there again.
- `fluxiq dev` has no way to approve a pairing code or to bind a model without the panel, so the
  host module does both: it approves the code the client shows, asked over the channel the engine
  was started with, and binds the provider through `bindLlmExecutionProvider`.
- Every hub FluxNode has a `check`. A FluxNode with none is judged by the model on every run,
  replays included, so its later runs could not make 0 calls.

## Commands run and observed results

All from `C:/Users/osrs_/FluxStuff/fxwork/t1140/!FluxIQ`, each heavy step through
`heavy-slot.mjs run t1140-h1`, one at a time. All run on 2026-12-03 after the last edit.

1. `pnpm build` in `packages/fluxiq` (needed because the new test file made the build stale) ->
   `{"build-cache":"build","step":"fluxiq:build",...,"ms":193819}`, exit 0. Then the build cache
   said `reuse` for `contracts:build`, `client-gateway-websocket:build`, `sdk:build`, `fluxiq:build`.
2. `node scripts/any-environment/run.mjs --world hub --model simulated` -> exit 0,
   `20 row(s): 13 passed, 0 failed, 7 pending.`

   | task | run 1 | runs 2 to 4 |
   | --- | --- | --- |
   | set-two | achieved, explored, 4 decision calls, oracle ok | achieved, replayed, 0 calls, oracle ok, each acting on that run's new numbers |
   | evening | achieved, explored, 4 decision calls, oracle ok | achieved, replayed, 0 calls, oracle ok |
   | warm-tank | achieved, explored, 5 decision calls, 3 acts, oracle ok | achieved, replayed, 0 calls, oracle ok |
   | read-schedule (pending t1134) | stopped, explored, 3 calls, oracle no | the same |
   | mode-by-name (pending D3) | achieved, explored, 3 calls, oracle ok | achieved, **explored again**, 3 calls, oracle ok |

3. `node scripts/any-environment/run.mjs --situation engine-restart-between-runs` -> exit 0,
   `4 row(s): 4 passed, 0 failed, 0 pending.` The engine came back on the same ports (api 51707,
   gateway 51706) after a stop and after a kill; run "2 after a stop" and run "3 after a kill"
   both ended achieved, replayed, 0 model calls, oracle ok, with that run's inputs.
4. `run.mjs --world hub --model live` (no key in the environment) -> "A live run spends real money
   on model calls, so it runs only while someone watches it. Add --i-am-watching ...", exit 2.
5. `run.mjs --world hub --model live --i-am-watching` (no key) -> "A live run needs the model key in
   the environment variable CLAUDE_API_KEY. It is not set. ...", exit 2.
6. `run.mjs --world hub --task set-two --model live --i-am-watching --dry-run --out <scratch>` with a
   made-up value in `CLAUDE_API_KEY` -> the engine took the live host module, the client was
   approved, no run and no model call; "The model key is in no file of the folder, in nothing
   printed and on no command line of a process started.", exit 0. My own `grep` for the made-up
   value: 0 times in the printed output, 0 of the 9 files written.
7. From `packages/fluxiq`: `node ../../scripts/vitest-groups.mjs --groups=real-sql src/tests/any-environment.test.ts`
   -> `Test Files 1 passed (1)`, `Tests 2 passed (2)`, 50.9 s, `all groups passed: real-sql`.
   Earlier, against the stale build, the same test failed with the harness's words ("The harness
   runs on the built packages, and these are not ready: fluxiq was built from other source than is
   here now ..."), which is the behaviour the brief asks for.
8. Standalone `tsc --noEmit --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes` on the
   test file -> exit 0, no output.
9. `node --max-old-space-size=8192 scripts/structure-audit.mjs` -> `structure-audit: passed (460
   warning(s), 1325 baselined)`. Before my files it said 459. The one new line is
   `warn [directory-files] packages/fluxiq/src/tests/: 16 source files is past the 15-file advisory
   threshold.` No line names a file under `scripts/any-environment`.
10. Clean-up: `scripts/any-environment/runs/` deleted (24 folders, 344 MB, git-ignored); no node
    process from the t1140 tree is left running (checked by command line).

## Product defects found (none fixed, none exploitable; nothing written to held-security)

**D1. A hidden attribute named `key` makes Core withhold its own request text.** With hub's hidden
identity attribute named `key`, one decision request held 158 "environment.value_withheld" spots,
135 of them the `"type"` of tool schemas, plus the description of `core.set_result_processing`.
Renaming the attribute gave 0. The guide's own example uses a hidden `key`. Reproduce: rename
hub's `address` attribute to `key`, run `--task set-two`, search `model/0001-decision/request.json`.
Observed earlier in this task, not re-run on the final harness. t1134's documents say the by-value
screen is removed, so check again when it lands.

**D2. A lasting action whose name is not plain words fails every call, and the definition is not
refused.** Re-confirmed today on the final harness with a temporary copy of hub whose `set` was
named `set_number`: the first call's recorded result is `{ "error": { "name":
"AutomationStudioActionDeclarationError", "code": "verb_invalid" } }`, the model is told only
`llm_evidence_loop.tool_failed`, no act reaches the client, the run ends `stopped`. Cause:
`packages/fluxiq/src/framework/environments/permission/declaration.ts:16` passes `verb:
call.action`, and `packages/fluxiq/src/runtime/action-permission-requests/declaration.ts` refuses
it. A name like `wait_until` on an action that is not lasting works. t1134 has
`environmentQuestionVerb(call.action)`; check again when it lands.

**D3. A text input equal to something the target shows stops the Flow from saving.** Core binds a
step's text to an input wherever the two are equal, at any depth, including inside the saved
target's identity record (`packages/fluxiq/src/framework/automation-service/service/answer-first/flow-run/input-bound-steps.ts`).
For "Choose {mode} for the hall heating mode" the choice "heat" is also in the target's shown
`choices` and `value`, so the saved target no longer matches (`environment.target_unsaved`,
`framework/environments/evidence/plan-parameters.ts:46`). The run still ends `achieved explored`,
so nothing tells the developer; every later run explores again ("The steps do not make a Flow yet
(flow_bootstrap.evidence_completion_parameters_unresolved)"). The same file is in t1134 unchanged.
Reproduce: `run.mjs --world hub --task mode-by-name`. Number inputs are not affected.

**D4. A node whose shown value moves by itself cannot be acted on once it has moved.** A call on a
node whose value changed since the model read it is refused `environment.node.changed`; the same
call again is refused `llm_evidence_loop.repeat_refused` and the model is sent to
`core.loop_decision`; the view the model reads is updated once and then not again, so the retries
keep failing even after the value comes to rest. Reproduce:
`ANY_ENVIRONMENT_HUB_TANK_WARMS=15 node scripts/any-environment/run.mjs --world hub --task warm-tank --runs 1 --watch`
(failed 3 of 4 times earlier in this task; it depends on timing; not re-run today). `warm-tank`
passes at the default one degree a second and is marked `notLive`.

**D5. The client library blanks data cells that name a node.**
`packages/client-gateway-websocket/src/environment-client/result-text/screen-result.ts`
(`environment_client.text_withheld`) replaces a data cell whose text holds the words of a ref or a
hidden value before the data leaves the client, so the captured rows lose it: with the ref
`hall.target`, the cell "Hall target temperature" was withheld in every `sets` cell of the
schedule. Observed earlier in this task. t1134's documents describe a narrower replacement.

**Smaller observations.**
- Core's guidance and outputs use web words for a made-up environment ("the page", "On the site"
  in `outputs.acts[].where`).
- `fluxiq dev` has no way to approve a pairing or add a model key without the panel (the user's
  2026-12-03 exception for a local command line is not built on this branch).
- A failed provider call is counted in the run's own `cost.calls`; the harness notes it ("The run's
  own count of model calls is 3; the harness counted 2 answered").
- On `dev`, data an action reads is not kept as the run's rows for a `defineEnvironment`
  environment (the guide says so).

## Pending on t1134

- `read-schedule`: the read act reaches the client (`acts: schedule()`), then
  `core.set_result_processing` is answered `result_processing.invalid`, the run ends `stopped`,
  and the oracle finds 0 of 6 entries. The task and its oracle are written for the newer contract
  and should be re-run, unchanged, when t1134 lands. D5 will then decide whether the `sets` column
  arrives whole.
- No hub task does "for each row, act": it needs kept rows, so it cannot be exercised on `dev`.
- `mode-by-name` is pending on D3, which no task owns yet.

## Not verified

- No live run was made, as briefed. Unverified on the live path: that Core's Anthropic provider
  really answers through `lib/live-model.mjs`, its cost figures and limits (mirrored by reading
  `session-key-provider.ts`), and that Core's own step log keeps the key out during real calls (the
  search after a live run would report it).
- D1, D4 and D5 were observed earlier in this task and not re-run on the final harness. D2 and D3
  were re-run today.
- `--all` was not run as one command; with one world and one situation it is the two runs above.
- Client controls beyond what the built situation uses (`goAway`, `comeBack`, `dropAfterNextAct`,
  `exitAfterNextAct`, `version`, a second program, `resume`, `answerPerson`, a judge request) are
  written and documented but no situation or task exercises them yet. The situation workers will be
  the first to run them.
- The whole `packages/fluxiq` typecheck and suite were not run, only the test file and its group.

## Open questions or contradictions found

1. **The audit acceptance cannot hold with the test at the briefed path.**
   `packages/fluxiq/src/tests/` had 15 source files; the brief's
   `any-environment.test.ts` makes 16, which adds one advisory warning (the audit still passes).
   I own only that exact path, so I left it. The lead can move the test or accept the warning.
2. `scripts/any-environment/lib/` holds 14 files. Two more from another worker would pass the same
   15-file advisory; new shared code is better placed in a sub-folder.
3. A stage has one world, because `fluxiq dev` takes one host module. A situation needing two
   worlds on one engine cannot be written on this interface.
4. Two programs at once on one stage share the engine's current run folder for model-call files
   (`run.folder` is one value in the engine); their calls would land in one folder.
5. The other workers must rebuild nothing to add worlds or situations (they are outside
   `packages/`), but any edit to a tracked file under a package makes the harness refuse until
   that package is rebuilt.

```text
Outcome: Done
Changed: scripts/any-environment/** (new), packages/fluxiq/src/tests/any-environment.test.ts (new)
Validation: `node scripts/any-environment/run.mjs --world hub --model simulated` -> exit 0, 20 rows: 13 passed, 0 failed, 7 pending (set-two, evening, warm-tank each explored then 3 replays with 0 calls, oracle ok); `--situation engine-restart-between-runs` -> 4 passed; live refusals -> exit 2 twice, dry run found the key nowhere; `vitest-groups --groups=real-sql src/tests/any-environment.test.ts` -> 2 passed; `structure-audit.mjs` -> passed, 460 warnings against 459 before
Not verified: any live run; D1, D4, D5 not re-run on the final harness; client controls no situation uses yet; whole-package typecheck and suite
Report: C:/Users/osrs_/FluxStuff/fxwork/t1140/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/t1140/h1-harness.md
Notes: The one new audit warning is the 16th file in packages/fluxiq/src/tests/, the path the brief gave.
Five Core defects found (D1 to D5), none exploitable; read-schedule waits on t1134, mode-by-name on D3.
Any edit under packages/fluxiq makes the harness refuse until `pnpm build` runs there again.
```
