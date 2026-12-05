# t1145 / recording-steps: a person's recording reaches the model as its steps

## Outcome

Done. A defined environment that records now gives Core a reader for its recorded steps. A FluxNode run that names a recording as evidence (`context.evidence.recordingIds`) therefore shows the model the recording's steps as well as its description.

Before the fix, run 1 of the harness situation `recording` showed `steps: [], withheldSteps: 3` (run folder `t1145-rec-2`). After it, the same request shows all three steps, with 0 withheld:

```json
"steps": [
  {"kind": "opened",  "label": "kind=\"chat\" \"Мария Соколова\" newest=\"Добрый день!\""},
  {"kind": "entered", "label": "\"Сообщение\"", "valueEntered": true},
  {"kind": "sent",    "label": "kind=\"button\" \"Отправить\""}
], "withheldSteps": 0
```

Each step is described only by the node's model-visible attributes, written the way a view line writes them. The model never sees a ref, the typed text, the unshown `seat`, or a secret.

## What changed and why

### Root cause

`service/instruction-led/recording-steps.ts` fails closed when a domain has no `recordedStepReader` target hook. `environmentNodeRuntime` built a defined environment's bundle with its recording mapper but never added that hook.

The hook is now supplied in the bundle, which `mergedTargetHooks` turns into the domain's target hook. `service.ts` already reads it through `getTargetHooks(domain).recordedStepReader`. So `service.ts`, `register-environment.ts` (WF-8's file) and `importer-sdk.ts` were not touched.

### Files (Core, `packages/fluxiq/src/framework/environments/`)

- **`recording/recorded/step-reader.ts`** (new): `environmentRecordedStepReader(environment)`, which is generic over any environment.
  - It reads the entry through the environment's own mapper. Anything the mapper reads as no act is returned as `null`, meaning left out and uncounted.
  - **label**: each node of the act, written by `writtenEnvironmentAttributes`. That function shows only `showToModel` attributes, skips the node's secret ones, screens every value, and writes no ref, since `idOfRef` gives nothing. `state` attributes are left out.
  - When the act puts a value in (a parameter outside its nodes holds text or a number), the label uses only the node's naming words (the `quoted` and `value` formats). So the value it took never appears.
  - An act on several nodes is written as `path: …; path: …`.
  - **role**: the node's first shown attribute in the `value` format.
  - **secret**: true when any node marks a secret attribute. Core then withholds the whole step and only counts it.
  - **identity**: the words of the weighted attributes, plus those the label or role says. These feed Core's screen for secret and payment words.
  - **undoes**: false. Core's own undo rules still apply.
  - **No node ids.** `record-for-model.ts` already states that a node record names no id, because an id holds for one run's views and the recording comes before the run. The brief's phrase "node ids" is therefore met as "no ref, only what the model is shown". See the open questions.
- **`recording/recorded/mapped-act.ts`** (new): `environmentMappedAct`, which applies the mapper, the declared-action check and the node-site check. It was moved out of `recorded-act.ts` so that the reader and the recorded act share one reading.
- **`recording/recorded/event.ts`** (new): `environmentRecordedEvent`, which turns a timeline entry (or a mapper observation of one) back into the event the client sent. It is shared with `recording-mapper.ts`.
- **`recording/recorded/act.ts`**: was `recording/recorded-act.ts`. It was moved to satisfy the audit's prefix rule and now uses `environmentMappedAct`, with no change in behaviour.
- **`recording/recorded/index.ts`** (new), plus the `recording/index.ts` and `recording-mapper.ts` imports.
- **`nodes/runtime.ts`**: an environment that records now gets `recordedStepReader: environmentRecordedStepReader(environment)` in its bundle.
- **Tests:**
  - `recording/recorded/tests/step-reader.test.ts` (6 tests). It covers the label, role and identity; that no value is shown for a typed step; secret handling; no-act entries; several nodes plus a state; and the steps going through Core's real `supportingRecordingSteps`, including that the JSON holds no ref, path, handle, value or secret.
  - `nodes/tests/recorded-step-hook.test.ts` (2 tests). It checks that the hook is on the domain's target hooks, and is absent for an environment that records nothing.

### Harness and docs

- **Harness:** `scripts/any-environment/situations/recording.mjs`. The row is now "run 1 takes the person's recording as evidence, and the model is shown its steps, not only its description". It passes only when:
  - a request's `context.supplementaryRecordings` entry for the recording id has the description;
  - `withheldSteps` is 0;
  - there are three steps, `opened`, `entered` and `sent`;
  - the first step's label holds the chat's shown name, and only the `entered` step is marked `valueEntered`;
  - the steps hold none of the typed text, the refs `chat-N`, `msg-field` or `msg-send`, or a `seat` value.

  On failure it prints what the model was shown.
- **Docs:**
  - `docs/fluxnodes/guides/defining-an-environment.md`, section 6: a new bullet on what the model reads of a recording.
  - `docs/architecture/environments.md`, "Recording a person's acts": a new paragraph, "What a build model reads of a recording".

## Commands run and observed results

All heavy steps ran through `heavy-slot.mjs run t1145-recsteps --need-gb 3`.

- **Vitest**, in `packages/fluxiq`: `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/framework/environments/recording src/framework/environments/nodes src/framework/automation-service/service/instruction-led`
  - First run: 1 failure. The identity words held the field's `value` "12.50", which is not identity. I restricted identity to weighted or written attributes.
  - Then: parallel group "Test Files 10 passed (10), Tests 71 passed (71)"; real-sql group "No test files found"; "all groups passed".
  - The final run, after moving the files into `recorded/`, gave the same result.
- **Fails without the change:** with the `recordedStepReader` line removed from `nodes/runtime.ts`, `recorded-step-hook.test.ts` failed with "expected undefined to be type of 'function'" (1 failed, 1 passed). I then restored the line.
  - The reader tests fail without the reader because their import does not exist.
  - The harness row fails on the code before the fix: run `t1145-rec-2`, request `0001-decision`, holds `steps: [], withheldSteps: 3`, and the row requires `withheldSteps === 0` and three steps.
- **Typecheck:** `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`
  - First run: 1 error in my file (TS2345 in `carriesValue`'s parameter type), which I fixed.
  - Then exit 0 with no output, twice; the second run was after the move.
- **Build:** from CORE, `node scripts/build-cache/cli.mjs contracts:build sdk:build fluxiq:build client-gateway-websocket:build` exited 0. Every step reported reuse, because a concurrent worker's build had already included my source (the reader was already in `dist`).
- **Harness:** `node scripts/any-environment/run.mjs --situation recording --out scripts/any-environment/runs/t1145-recsteps-1` refused to start. A concurrent worker had changed fluxiq source after my build ("fluxiq was built from other source than is here now"). I re-ran the build and the harness inside one slot:
  - `t1145-recsteps-2`: "10 row(s): 10 passed, 0 failed, 0 pending."
  - Run 1: achieved, explored, 8 calls.
  - Runs 2 to 4: achieved, replayed, 0 model calls, each with different text (Arabic, Japanese, Hebrew).
  - In every request of run 1 (`0001` to `0003` were inspected), `supplementaryRecordings[0]` holds the three steps shown above.
  - "Hasta luego…" appears in requests 5 to 8 only in `evidenceLoop` "more" view text: the chat's live `newest` attribute, because the person really sent that message. It never appears in the recording.
- **Structure audit:** `node scripts/structure-audit.mjs`
  - First run: two of its violations were mine. The test imported `instruction-led/recording-steps.ts` past its barrel, and three files shared the `recorded-` prefix. I fixed both, using the barrel import and the `recording/recorded/` folder.
  - Final run: "structure-audit: 2 violation(s)", both in `runtime/answer-first/act-record/record.ts` (41 methods, 807 lines). That file is another worker's in flight and on my must-not-touch list.
- **Rerun on the final layout:** `t1145-recsteps-3`, build and harness in one slot. This time `fluxiq:build` really rebuilt ("inputs changed: packages/fluxiq", 288 s).
  - Result: "10 row(s): 10 passed, 0 failed, 0 pending."
  - Run 1: achieved, explored, 8 calls; the strengthened row passed.
  - Runs 2 to 4: achieved, replayed, 0 model calls each.

## Not verified

- No live model and no browser. The web extension's recording is unaffected, because it has its own reader in `domain/src/recording/recorded-step-reader.ts`. I did not run it.
- I did not check whether the simulated model in run 1 uses the steps. It follows its script; the row proves only that the steps reached the request.
- I did not run the sdk, contracts or websocket typechecks, because none of those packages changed.

## Open questions or contradictions found

1. **Node ids.** The brief asks for "node ids and model-visible attributes only". Core's own rule (`evidence/model-text/record-for-model.ts`) is that a node record names no id, because ids belong to one run's views and a recording comes before the run. So the steps carry no id. Giving recorded nodes ids would need the run's `EnvironmentRunIds`, which the build request assembly cannot reach. The supervisor should confirm that this reading is right.
2. **A step's `kind` is the event type's last word** (`opened`, `entered`, `sent`), not the environment's action name (`tap`, `type`, `send`). Core's `recording-steps.ts` computes `kind` from the entry before it calls the reader, and the reading type (`nodes/importer-sdk.ts`, which I do not own) has no field for the act's name. Adding an optional `act?: string` to `AutomationStudioRecordedStepReading`, and using it in `recording-steps.ts`, would let the model see the step in the environment's own action words. That is a one-field change in a file outside my paths.
3. **`method: []` and `actionCount: 0` stay empty for a defined environment.** In `service.ts:1402-1410`, the `operation` callback maps a domain event via `io.getInput(domain, entry.eventType)`. An environment's recorded inputs are named `names.recorded(action)`, not by event type, so nothing maps. This is in `service.ts`, which I do not own and which was not needed for the steps. It is a separate defect.
4. **The documentation changes are in files the previous worker also edited**: the guide's section 6 and the situation file. My edits are additions on top of theirs.
