# t1144 worker d-provenance: WD-3 and WD-4, binding by provenance

## Outcome

Done. WD-3 and WD-4 are fixed in FluxIQ Core at the root. Each step's binding now records where its value came from, as the model wrote it in the call. Core no longer infers a binding because two values happen to be equal. The previous worker's WD-1 and WE-4 fixes are kept. WD-1 now holds by construction, because nothing rewrites a fixed value any more. The WE-4 edits in `engine/automation/node-execution` were not touched.

## Design and why

- **The model states the source in the call, including a call that runs now.** Before this change, a run-now call (`core.run_node` without `write: true`) holding a binding form was refused with `run_node.binding_needs_write`. Only written steps could bind. A step that ran at once therefore kept the first run's constants. The only way left to recover a value's source was the equality pass in `answer-first/flow-run/input-bound-steps.ts`: any fixed value equal to an input value was bound to that input.
  - That caused WD-3: a stage's 45, read off the target, was bound to the person's `volume` of 45.
  - It also caused WD-4: a code copied from a lookup's answer equals no input, so it stayed constant for ever.
- **Same forms as before, no parallel syntax.**
  - `{"$input": name}` binds to a run input.
  - `{"$step": n, "output": o, "path": p}` binds to an earlier step's output.
  - `{"$row": f}` binds to a row field.
  - The brief's "extend the existing forms" was taken literally. There is no new form.
- **Resolve before sending, keep the binding on the step.** `runtime/flow-authoring/draft/run-now-bindings.ts` translates the forms exactly as for a written step (`binding-forms.ts`), then resolves them against this run:
  - an input resolves to the run's caller input, or to a run secret;
  - a `$step` resolves to the outputs that step really answered in this loop (`outputsOf`, read from the loop's `executions` map, so a read's private rows count).
  - The host is sent plain values.
  - `runtime/llm/evidence-loop/bound-record.ts` writes the `$state` bindings back into the step's `input.parameters` and `ranWith.parameters`, at the same paths. The Flow is written from `ranWith`, so the saved Flow holds the bindings.
  - The equality pass is gone.
- **Refused rather than guessed.**
  - A `$row` in a run-now call is refused as `row_needs_write`, because a row exists only in a repeat's pass.
  - A binding that resolves to nothing is refused as `unresolved`, at its parameter path, and nothing is sent. Examples: an earlier step that answered no such row, or an input this run was not given.
  - An `$input` whose name the run does not have and that has no `test` value is refused as `input_unknown`.
- **`$input` needs no test value when the run has the input.** The run's value becomes the binding's fallback, so it is the test value and the default at once. A secret is bound by name with no fallback, and it renders back to the model as `{"$input": name}`.
- **`$step` paths may index a list.** `"0.code"` reads field `code` of row 0. This needed:
  - `isPart` in `binding-forms.ts` to accept row numbers;
  - the executor's `readSegments` (`components/automation/parameter-bindings.ts`) to walk arrays by a canonical row number. `00`, `-1`, `length`, other names and out-of-range rows are all "not found". This matches how a data output's `resultPath` is walked.
- **The model sees the input names.** A `core.inputs` window entry (`answer-first/attempt/inputs-entry.ts`) leads each round's window. It is constant for the attempt, so the prefix cache is unaffected. It holds:
  - the caller inputs by name and value (the model already saw the values in the filled goal);
  - the secret names only, never the values;
  - one generic sentence on how to bind.
  - The secret goal wording (`fluxnode/secrets/goal-inputs.ts`) now names the `{"$input": name}` form.
- **Decision on the equality pass: it does not survive.** "Only for a value with no other possible source" cannot be decided either. A value read off the target is exactly such a value, and nothing marks it. Any heuristic left would reproduce WD-3 on some environment, for numbers and for text.
  - What remains is `flow-run/without-secret-defaults.ts`. It strips a secret's stand-in default from a binding: by the secret's name, or by a fallback equal to the secret's value. That keeps the saved Flow free of secrets, which was the other job of the old file.
- **Model-facing wording is generic.**
  - The run-node tool description (`node-tools/run/node.ts`), the instruction clause in `evidence-loop-decision.ts`, the `binding_refused` text in `unusable-decision.ts` and the inputs entry contain no environment words and nothing shaped like a harness task.
  - Examples use `"0.code"` and `"query"`.

## Per defect

### WD-3: a value read off the target was bound to an equal input

- **Root cause.** `automationStudioAnswerFirstInputBoundSteps` bound every fixed value equal to an input value. A replay with another input then moved the value that had been read off the target.
- **Fix.**
  - Deleted `flow-run/input-bound-steps.ts` and its test.
  - `draft-assembly/assembled.ts` now calls only `automationStudioAnswerFirstWithoutSecretDefaults`.
  - Bindings come only from the model's forms.
- **Proving tests.**
  - `answer-first/attempt/tests/caller-replay.test.ts`, "a value the model wrote as it is stays the step's own, even when an input holds the same value (WD-3)". It runs through the real service: the input `shape: "plain"` and a literal `"plain"` in the read, and the saved step keeps `"plain"`.
  - `flow-run/tests/without-secret-defaults.test.ts` pins the same rule for secret values.
  - Mutation M5 restored the old equality pass from HEAD and wired it back into `assembled.ts`. The caller-replay WD-3 test failed: `expected { '$state': { path: 'shape', ... } } to be 'plain'`.

### WD-4: a value carried from an earlier step's answer stayed constant

- **Root cause.** Three gaps together:
  - a run-now call could not hold a binding at all (`binding_needs_write`);
  - the model was never told the input names;
  - `$step` paths and the executor could not index a list row, so `rows.0.code` was unreadable.
- **Fix.** The run-now resolve-and-keep path described above, plus the list walk and the inputs entry.
- **Proving tests.**
  - `runtime/llm/tests/run-now-bindings-loop.test.ts` (new). It runs the real evidence loop with `run_node`: a find bound to `$input name`, then a take bound to `$step 1 rows 0.code` and `$input units`. It shows:
    - the host receives `{ name: "pine shim" }` and `{ code: "S-4406", count: 7 }`;
    - both steps keep the `$state` bindings in `input` and `ranWith`;
    - `automationStudioFlowBootstrapDraftNodeStep` writes them into the Flow;
    - an empty find answer makes the take refused as `unresolved:parameters.code`, with nothing sent.
  - `runtime/llm/evidence-loop/tests/authored-draft.test.ts`: decision-parse resolve test and refusal test.
  - `runtime/flow-authoring/draft/tests/run-now-bindings.test.ts` (new).
  - `runtime/flow-authoring/draft/tests/binding-forms.test.ts`: row-number paths and run inputs.
  - `components/automation/tests/parameter-bindings.test.ts`: the list walk.
  - `runtime/llm/evidence-loop/tests/bound-record.test.ts` (new).
  - `answer-first/attempt/tests/inputs-entry.test.ts` (new).
  - `runtime/llm/evidence-loop/tests/request-prefix.test.ts`: the window opens with `core.inputs`, and the prefix still holds.
- **Mutation proofs.** Each mutation was applied, run, then restored byte for byte. The restore was checked with grep afterwards.

| Mutation | What it did | Tests that failed |
| --- | --- | --- |
| M1 | Restored HEAD's `Array.isArray` refusal in `readSegments` | parameter-bindings list walk; run-now-bindings-loop (only the find was sent); run-now-bindings (refused `code`). 3 failed, 18 passed. |
| M2 | Run-now call sent `ran.bound` instead of `ran.sent` | run-now-bindings-loop; authored-draft resolve test. 2 failed, 72 passed. |
| M3 | Dropped the bound-record restoration in `evidence-loop.ts` | run-now-bindings-loop (`expected { name: 'pine shim' } to deeply equal { name: { '$state': ... } }`). 1 failed, 73 passed. |
| M4 | Removed the `core.inputs` entry from the window in `decide.ts` | request-prefix (`expected {...} to match object { toolId: 'core.inputs', ... }`). 1 failed. |
| M5 | Brought the equality pass back | caller-replay WD-3 test. 1 failed, 8 passed. |

## World plans changed (`scripts/any-environment/worlds/*/tasks.mjs`)

Every value that comes from a task's input is now written `{ $input: "<name>" }` in the plan, in run-now calls as well as written ones. Values read off the view stay literal.

| World | Changes |
| --- | --- |
| commands | take-asked; find-take-asked (find `name`, take `count`). |
| field | park-stage x/y; dispenseInto `volume` (place stays literal, it is read off the view); correct-oldest offset. |
| hub | set-two; mode-by-name; lock-door (`on: { $input: "locked" }`, the separate bind edit removed). |
| odd | hidden-key amount; set-dial value. |
| orders | refund amount; receipt-each status. |
| phone | send-note text, in two places. |
| records | town, amount, account, limit. |

- Unused `asked` constants were removed in phone and records.
- **New task `commands.find-take-copied`** (WD-4's reproduction). It has the same goal shape, inputs and oracle as find-take-asked. Its plan runs the find with `{ name: { $input: "name" } }`, asserts one row (`codeFound`), then runs the take with `code: { $step: draftStep(request, "find"), output: "rows", path: "0.code" }, count: { $input: "units" }`. So the take copies the lookup's code, as the earlier run did.
- `situations/` and the `pendingOn` markers were not touched.
- `scripts/any-environment/README.md`: the equality-binding paragraph was replaced by the rule to bind by name or by `$step`.
- All `worlds/*/tasks.mjs` pass `node --check`.

## Files (Core, under `C:/Users/osrs_/FluxStuff/fxwork/t1144/!FluxIQ/`)

### Owned paths

- `packages/fluxiq/src/runtime/flow-authoring/draft/`:
  - `binding-forms.ts`
  - `binding-render.ts`
  - `run-now-bindings.ts` (new)
  - `index.ts`
  - `tests/binding-forms.test.ts`
  - `tests/binding-render.test.ts`
  - `tests/run-now-bindings.test.ts` (new)
- `packages/fluxiq/src/runtime/llm/`:
  - `evidence-loop-decision.ts` (gated; edited after `c2-done` existed)
  - `evidence-loop.ts`
  - `evidence-loop/decision.ts`
  - `evidence-loop/bound-record.ts` (new)
  - `evidence-loop/index.ts`
  - `node-tools/run/node.ts`
  - `unusable-decision.ts`
  - `evidence-loop/tests/authored-draft.test.ts`
  - `evidence-loop/tests/bound-record.test.ts` (new)
  - `evidence-loop/tests/request-prefix.test.ts`
  - `node-tools/tests/run-node.test.ts`
  - `tests/run-now-bindings-loop.test.ts` (new)
- `packages/fluxiq/src/framework/automation-service/service/answer-first/flow-run/`:
  - `without-secret-defaults.ts` (new)
  - `index.ts`
  - `flow-run.ts`, `ports.ts`, `input-valued-steps.ts` (comments only)
  - `tests/without-secret-defaults.test.ts` (new)
  - `input-bound-steps.ts` and `tests/input-bound-steps.test.ts` (deleted)
- `packages/fluxiq/src/framework/automation-service/service/fluxnode/secrets/goal-inputs.ts`
- `packages/fluxiq/src/framework/automation-service/service/fluxnode/secrets/secret-defaults.ts` (comment)
- `scripts/any-environment/worlds/{commands,field,hub,odd,orders,phone,records}/tasks.mjs`
- `scripts/any-environment/README.md`

### Not owned, edited because needed

- `packages/fluxiq/src/components/automation/parameter-bindings.ts` and `tests/parameter-bindings.test.ts`: the executor's list walk.
- `packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/`:
  - `inputs-entry.ts` (new)
  - `decide.ts`
  - `index.ts`
  - `tests/inputs-entry.test.ts` (new)
  - `tests/caller-replay.test.ts`: the bound read now writes `{ $input: "shape" }`, and the WD-3 test was added.
- `packages/fluxiq/src/framework/automation-service/service/answer-first/draft-assembly/assembled.ts`: calls the secret-default pass only.
- `packages/fluxiq/src/framework/automation-service/service/answer-first/caller/replay-scope.ts` (comment only).
- `packages/fluxiq/src/framework/automation-service/service/flow-bootstrap-commands/contracts.ts` (doc comment only).

## Commands run and observed results

All heavy steps went through `heavy-slot.mjs`, from `packages/fluxiq`.

1. **`t1144-d-vt1`**, vitest groups parallel and real-sql on the ungated directories, before the gate opened: exit 0, parallel 64 files, 573 tests passed.
2. **`t1144-d-vt2`**, vitest groups parallel and real-sql on every changed directory: exit 1.
   - parallel: 2 failed, 1427 passed. The failures were the new loop test (an escaped-JSON assertion in the test itself, fixed) and `evidence-loop/tests/repeat-guard.test.ts` "through the loop: the refused completion is caught as a repeat..." (see Open questions).
   - real-sql: 2 failed, 149 passed. The failures were `request-prefix` (the new `core.inputs` entry was not counted as a settled entry; the test was updated) and `caller-replay` (the test relied on equality binding; the model now writes `{ $input: "shape" }`).
3. **`t1144-d-vt3`**, the three affected tests: exit 0. parallel 1 file, 2 passed; real-sql 2 files, 9 passed.
4. **Mutations M1 to M5**: results in the table above. Every file was restored and the restore was checked by grep: `input-bound-steps.ts` is absent, and the expected lines are back in each source.
5. **`t1144-d-tsc`**, `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`: 1 error, TS18048 in the new loop test. Fixed.
6. **`t1144-d-tsc2`**, the same command: exit 0, 0 errors.
7. **`t1144-d-vt4`**, the full changed-directory set again: exit 1. parallel: 1 failed, 1428 passed (144 files); the one failure is `repeat-guard` (see Open questions). real-sql: 30 files, 152 passed.
8. **`node --check`** on every `worlds/*/tasks.mjs`: no errors.

## Not verified

- The any-environment harness: not run, as the brief requires. This includes the new find-take-copied task and the changed world plans.
- The structure audit and `pnpm check`.
- Any live or paid run.
- Whether a real model writes the forms from the new wording.

## Open questions or contradictions found

- **`evidence-loop/tests/repeat-guard.test.ts` fails, and the evidence says it is not from this change.** The failing case is "through the loop: the refused completion is caught as a repeat, and the round ends on loop detection's signal, not a bare stall" (line 574: no `core.loop_check` with `toolIds ["core.completion_check"]`). It uses no `run_node` call and no binding, so `decision.bound` is never set and the run-now path is never reached. The working tree also holds another worker's uncommitted edits to `completion-check.ts`, `completion-attempt.ts`, the deleted `answerability.ts`, and `evidence-progress/*`, which is where this behaviour lives. I did not prove the attribution by mutation.
- **The docs still name the removed code.** `docs/architecture/automation-studio/flow-authoring.md` line 196 still describes `run_node.binding_needs_write`, which no longer exists. The file is not owned, so it was not edited. It needs the run-now binding rule from this report.
- **`$step` reaches only steps run in this round.** In a run-now call, `$step` resolves only against steps executed in the same loop. A step carried from an earlier round, or a saved Flow's step, has no outputs there, so the call is refused as `unresolved`. The model can still write the step (`write: true`), and it is then resolved when the Flow runs. Whether the forward or replay span should feed earlier outputs into `outputsOf` is a follow-up decision.
- **WD-6 interplay.** A run-now call may now carry a secret's `{"$input": name}`. Core puts the secret's value into the call it sends to the host. The step keeps only the name, and `without-secret-defaults` strips any stand-in default. Whoever owns WD-6 should confirm that the host or trace side screens the sent value as it does for replayed secrets. The never-edit trace paths were not touched.
