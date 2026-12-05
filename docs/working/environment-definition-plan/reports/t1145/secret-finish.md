# t1145 / secret-finish (worker-heavy): WD-6, finishing a Flow with a secret input

## Outcome

Partial.

- **Blocker 1 is fixed.** The client library no longer refuses a node that marks secret an attribute the environment shows.
- **The replay rows now pass:**
  - situation row "4 replay with the other keyholder's": achieved, 0 model calls, oracle ok.
  - sign-off run 2: the same.
  - The saved Flow types the secret (Core supplies it) and signs off.
- **Blocker 2 is not fixed, by the ownership rule.** Its root is in a file I do not own: `framework/environments/evidence/run-node/statement.ts`.
  - Row 3 "resumed with the secret" and sign-off run 1 still fail with `answer_first.nothing_to_judge`.
  - Those two also need a change to the simulated model's script, which I do not own either.
- I kept `act-effect.ts`. Row 4 shows it working: a typed secret is settled `changed` when the client says succeeded, never `unknown`.

## Blocker 2: root cause, with evidence

**Why `core.run_flow` refuses a draft made only of written steps.**
- `run/flow.ts` `replayable()` requires a proposed step with both `ranWith` and `replay`.
- That follows Core's draft contract:
  - `runtime/flow-authoring/draft/step.ts:455-462`: a written step "carries `ranWith` and `replay`, so the test runs it like any step".
  - `docs/architecture/automation-studio/flow-authoring.md:179-187`: a written step's statement has "`ranWith`, `replay` and `written: true`".
  - The existing test `runtime/llm/node-tools/tests/run-flow.test.ts:90-93` checks that a step without `replay` is refused.
- The web domain's written step carries `replay` (`domain/src/runtime/llm-evidence/node-run/written-step.ts:125`).
- Core's environment written step does not:
  - `environmentNodeStatement` (`framework/environments/evidence/run-node/statement.ts:45`) adds `replay: {}` only when it is given views, that is, only for a call that ran.
  - Its header (line 25) says "a written step did nothing and gives neither". That mixes up two things. The draft facts belong only to a call that ran. `replay` only says the step can be run again.
  - `writeEnvironmentStep` (`written-step.ts:107`) passes the statement on unchanged.
- **So the environment breaks the draft contract, and the gate reads its written step as one that cannot run.**
- Changing the gate in `flow.ts` (which I own) would hide this, not fix it:
  - the dry run also skips any draft where a proposed step lacks `replay` (`step.ts:361-369`);
  - the existing test expects the gate to refuse a step without `replay`.

**Probe** (a temporary vitest in `run/tests/`, deleted after use). It used the real `environmentNodeStatement` called as `written-step.ts` calls it, made a draft step from it, and called the binding:
- `statement keys: actionId,input,ranWith,effect` (no `replay`).
- `as written: {... "code":"run_flow.nothing_to_run" ...}`.
- `with replay {}: {"ok":true,"passed":true,"from":1,"to":1,"steps":[{"step":1,"actionId":"orders.enter","ran":"replayed",...}]}`. The call sent was `{"node":"orders.enter","parameters":{"text":{"$input":"passphrase"}},"consequences":[],"replay":"step"}`, so the secret is still a binding that Core resolves.

**The fix (not mine to make).**
- In `statement.ts`, give every statement `replay: {}`. Keep the draft facts for a call that ran.
- Or, in `written-step.ts:107`, set `draft: { ...statement, replay: {}, proposes: true, written: true }`.
- Add a test there that an environment written step carries `replay`.

**Why `answer_first.nothing_to_judge` is correct, not a root cause.**
- In answer-first the dry run is off (`answer-first/attempt/round.ts:108`). A written step runs only through a forward run, `core.run_flow`.
- Answer-first's guidance says so (`runtime/answer-first/guidance/guidance.ts:25,30`: "run forward with core.run_flow").
- `attempt/path.ts:15-17` counts a step that was written and never run as not done.
- Completion with no act, no row and no answer is refused because nothing was done (`completion/check.ts:285`).
- Taking that completion, or having the completion check run steps itself, would accept a result nobody got. I left `completion/**` unchanged.

**The harness model's plan is wrong (not my file).**
- In `worlds/orders/tasks.mjs`, sign-off `simulate` writes both steps and completes. Its comment says Core runs the whole Flow at completion, which answer-first does not do.
- Once the statement fix lands, add `act("run-forward", (callId) => callTool(callId, "core.run_flow", { from: draftStep(request, "write-passphrase") }))` before completing, the same way `receipt-each` does (`tasks.mjs:377`).
- That step's id must be one `draftStep` can resolve. The plan as written has no live step, so check the helper.
- Evidence it is the only path: run 1's steps (`runs/t1145-signoff-f2/orders.sign-off/run-1/steps/index.md`) are look, processing, written, written, then a completion refused `nothing_to_judge`. `core.run_flow` is never called.

**Something a real model would also hit (not owned).**
- `run/node.ts` `WRITE_DESCRIPTION` tells the model "the test runs it". In answer-first there is no test, so a real model may write and complete just as the simulated one did.
- The tool is built in `llm/harness-options/binding.ts:629`, shared with the build loop, which knows nothing of the forward run.
- Making the words depend on the forward run needs that file. I did not change it.

## What changed and why

- `CORE/packages/client-gateway-websocket/src/environment-client/view-check.ts`
  - Removed the `environment_client.secret_shown` refusal and its walk over the tree.
  - It is now the definition's own check over the view with secret values already dropped.
  - `environment.secret_value_sent` and dropping the value before sending are unchanged; both are contracts code.
  - Header rewritten: a node may mark secret any attribute, a shown one included.
- `.../environment-client/tests/view-check.test.ts`
  - The refusal test now expects a node with a shown attribute marked secret (value "tidewater") to pass.
  - The child-node path test now uses an undeclared action (`nodes[0].children[0].actions`).
- `CORE/packages/client-gateway-websocket/src/tests/deep-screens.test.ts`
  - A deep innermost node marking `text` and `pin` secret now passes.
  - The deep-path check now uses an undeclared action, and still checks that the issue is named by its place.
- `CORE/docs/architecture/environments.md`: unchanged.
  - Line 91 already lists only declared actions, a secret name without a value, and distinct refs.
  - Lines 286-287 already say a node may mark a shown attribute secret.
  - No doc mentions `secret_shown` (searched `docs/`).
- Harness `pendingOn` marks:
  - `situations/secret-input-on-resume.mjs`: `WD6` rewritten to the traced causes. Row 4's `pendingOn` removed, since it passes.
  - `worlds/orders/tasks.mjs` sign-off: `why` rewritten to the same causes. It stays pending, because run 1 fails.

## Commands run and observed results

All heavy steps ran through `heavy-slot.mjs run t1145-secret --need-gb 3`.

- **Websocket tests:** `npx vitest run src/environment-client src/tests` gave 15 files and 134 tests passed.
- **Mutation:** with HEAD's `view-check.ts` put back (inside one slot, then restored; the diff against my copy is empty), 3 tests failed, each `expected [ { …(3) } ] to deeply equal []`:
  - the view-check "passes a node that marks secret..." test;
  - deep-screens "is checked down to its innermost control" at 1,000 levels;
  - the same at 10,000 levels.
- **Websocket tsc:** `npx tsc --noEmit -p tsconfig.json` printed `TSC-EXIT 0`.
- **Build:** `node scripts/build-cache/cli.mjs contracts:build sdk:build fluxiq:build client-gateway-websocket:build`.
  - The first try failed in another worker's file: `src/framework/environments/recording/recorded-step-reader.ts(47,38): error TS2345`. I left it alone.
  - A later try passed: fluxiq built and stored, the websocket build reused with my change in it.
- **Secret situation:** `run.mjs --situation secret-input-on-resume --out scripts/any-environment/runs/t1145-secret-f2` gave 7 rows: 6 passed, 0 failed, 1 pending.
  - Row 3 stopped with `answer_first.nothing_to_judge`, 0 acts.
  - Row 4 achieved by replay, 0 calls, acts `enter(fzk1, [typed text withheld])` then `press(bzk1)`, oracle ok.
  - Rows 6 (each passphrase is in no file) passed.
- **Sign-off:** `run.mjs --world orders --task sign-off --runs 2 --out scripts/any-environment/runs/t1145-signoff-f2` gave 2 rows: 1 passed, 1 pending.
  - Run 1 ended the same way as row 3.
  - Run 2 achieved by replay, 0 calls, oracle ok.
- **Probe:** the `zz-t1145-secret-probe.test.ts` vitest printed the lines quoted above, then was deleted (`ls run/tests` confirms).
- **Structure audit:** `node scripts/structure-audit.mjs` exited 1 with 4 violations, none in my files:
  - `act-record/record.ts`: 41 methods and 807 lines;
  - `environments/recording/tests/recorded-step-reader.test.ts`: an import that bypasses the barrel;
  - `environments/recording/`: the `recorded-` prefix naming rule.
- **Harness files:** `node --check` passes on both edited `.mjs` files.
- **Not run:** the fluxiq vitest groups and tsc. I changed no fluxiq source; the probe was the only file added there, and it was removed.

## Not verified

- That the statement fix plus a `core.run_flow` step in the simulated plan makes row 3 and sign-off run 1 pass end to end. The probe shows the gate opens and the step is sent with its `$input` binding. Resolving the secret on that path (the forward run) was not run here.
- That act-record and lasting-act handling on the forward run then let completion judge. Row 4 shows the replay path does.
- Behaviour with a live model or in a browser (neither was used).
- Other packages' tests. Only the websocket package's files changed.

## Open questions or contradictions found

1. **The blocker 2 root is in `framework/environments/evidence/run-node/statement.ts`** (or the `draft` line of `written-step.ts`), which the "recording-steps" worker's area covers. Its owner should add `replay: {}` for a written step, with a test.
2. The sign-off `simulate` in `worlds/orders/tasks.mjs` needs a `core.run_flow` step before it completes. Today it expects Core to run written steps at completion, which answer-first does not do and should not.
3. `run/node.ts` `WRITE_DESCRIPTION` ("the test runs it") is not true in answer-first. Fixing it needs `harness-options/binding.ts` to pass the forward-run flag to `automationStudioLlmRunNodeTool`.
4. My mutation check swapped `view-check.ts` in the shared tree for about a minute. Any websocket build another worker ran in that minute could have picked up the old refusal. Nothing in the logs shows that it happened.
