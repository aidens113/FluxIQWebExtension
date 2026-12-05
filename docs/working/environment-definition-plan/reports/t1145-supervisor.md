# t1145 sub-supervisor report: environment edges, recording in the SDK

Tree: `C:/Users/osrs_/FluxStuff/fxwork/t1145` (`!FluxIQ` and `!FluxIQWebExtension`), branch
`task/t1145-defects-environment-edges`. Nothing committed or pushed. No live model, no browser.

## Outcome

Done. Every defect in the brief is fixed and its harness rows pass. pause-twins run 2 still stops,
but from WE-4, which another team owns. The full simulated harness has 0 failed rows, and both structure audits pass.

| Defect | State | Proof (after the fix) |
| --- | --- | --- |
| WF-6 definition part missing | fixed | `--situation wrong-definition-refused`: 78 passed, 0 pending (before: 63 passed, 15 pending) |
| WF-7 runtime id rule | fixed | same run, rows `runtime-no-flux-node-can-name` pass |
| WF-8 plain object to the client | fixed | same run, rows `no-title-in-a-plain-object` and `plain-object-for-the-client` pass |
| WE-1 client library cannot start, stop or hear a recording | fixed | `--situation recording`: 10 passed, 0 pending (before: the situation failed at its probe) |
| WE-2 no public way to finish, describe or pass a recording | fixed | same run: run 1 takes the recording as evidence and the model is shown its steps; runs 2 to 4 replayed, 0 model calls, other inputs |
| WE-3 twin rows skipped as already done | fixed | `--world records --task pause-twins --runs 2`: run 1 achieved, oracle ok, all 7 lines paused, 133 included (before: refused, 133 never paused). Run 2 pending on WE-4 (not ours) |
| WD-6 an act on a secret field always `unknown` | fixed | `--situation secret-input-on-resume`: rows 3 and 4 pass (before: both pending). `--world orders --task sign-off --runs 2`: both pass, run 2 replayed with 0 calls |

## Workers

| Worker | Tier | Brief | Outcome | What I verified |
| --- | --- | --- | --- | --- |
| definitions | worker (Sonnet) | WF-6, WF-7, WF-8 in contracts and registration, `requireEnvironment` for the client | Done | Harness 78/78; contracts vitest and tsc; wired `requireEnvironment` myself |
| recording-sdk | worker-heavy (Opus) | WE-1, WE-2 | Done | Harness recording 10/10 twice; ws vitest 96/96 and tsc; reviewed the out-of-folder edit to `programs/_shared/runtime.ts` (it installs the local recording context provider, accepted) |
| twins-secret | worker-heavy (Opus) | WE-3, WD-6 | Partial | Found WE-3's root was not in `act-identity.ts`; removed the secret shortcut in `act-effect.ts`; named two blockers outside its files |
| secret-finish | worker-heavy (Opus) | WD-6: client `secret_shown` refusal, written steps | Partial | Removed `secret_shown`; replay rows passed; traced the last blocker to `statement.ts` |
| twins | worker-heavy (Opus) | WE-3, after the first trace | Done | Harness pause-twins run 1 ok; records world: no row that passed before now fails |
| recording-steps | worker-heavy (Opus) | A defined environment's recording reaches the model as steps | Done | Harness recording row now checks steps, 10/10 |
| written-steps | worker-heavy (Opus) | WD-6: written steps run with `core.run_flow` | Done | Harness secret 6 passed, 1 held; sign-off 2/2 |

No escalation by capability failure. twins-secret had the wrong file in its brief (the trace showed it),
so I briefed a new Opus worker on the right file rather than retrying.

## Root causes and changes

- **WF-6.** The validators read a member before checking it was there. `defineEnvironment` checks each part first
  (`validate/require-part.ts`), giving `environment.missing_attributes|identity|actions`.
- **WF-7.** The runtime rule was checked only at registration, and its message lost the rule. `defineEnvironment`
  checks it with `fluxNodeRuntimeSchema`. The rule's wording is exported once as `FLUXNODE_RUNTIME_RULE`, and
  registration keeps it.
- **WF-8.** `createEnvironmentClient` checked nothing. The new `requireEnvironment(value, caller)` (contracts)
  names every missing or wrong part, and the client calls it first. I made that integration edit, with a test.
- **WE-1, WE-2.** Recording had been built only for the panel and the old browser client.
  - The client library now has `startRecording(description)`, `stopRecording()`, `recording()`,
    `onRecording` and the type `EnvironmentRecording`.
  - A person's act is refused in plain words when no recording is going.
  - Core confirms a client's stop with `server.stop_recording`.
  - A client may stop only a recording it made.
  - The id goes to a run through `context.evidence.recordingIds`, which the SDK already carried.
  - A defined environment now gives Core a `recordedStepReader` (`framework/environments/recording/recorded/step-reader.ts`),
    so the model sees the steps. It sees model-visible attributes only: no ref, no secret, no typed value.
  - Docs: `docs/fluxnodes/guides/defining-an-environment.md`, `runs-and-people.md`,
    `docs/architecture/automation-studio/client-gateway.md` and `environments.md`.
- **WE-3.** The act record (`runtime/answer-first/act-record/record.ts`) tied an act it made to the row of its
  target node, but tied an incoming call to a row by the call's words. Twin lines share those words.
  - The row of the call's target node now decides (`identityOf`, `foreseenOf`, `targets/known-targets.ts`
    `rowsOfCall`), ahead of the words.
  - `act-identity.ts` already kept the node.
- **WD-6.** Three causes.
  1. `act-effect.ts` returned `unknown` for any act on a secret node. Now it compares the views as for any act,
     and gives `unknown` only when they read the same.
  2. The client library refused a node that marks secret an attribute the environment shows. That contradicts
     `environments.md`, so the refusal is removed. The secret value is still dropped.
  3. An environment's written step had no `replay`, so `core.run_flow` could not run it. Every statement now
     carries `replay: {}` (`statement.ts`, `replay-call.ts`).

  Also: the model's description of a written step now says the Flow runs it (`run/node.ts`), where it used to
  say "the test". The simulated sign-off model now runs its written steps with `core.run_flow` before it
  completes, as the product asks of any model.

## Integration changes I made

- `packages/client-gateway-websocket/src/environment-client/create-environment-client.ts`: the first line calls
  `requireEnvironment(given, "createEnvironmentClient")`. Test added to `tests/create-environment-client.test.ts`.
- `scripts/any-environment/situations/wrong-definition-refused.mjs`: removed WF-8's two pending marks.
- `packages/fluxiq/src/platform/iam/catalog/generated/assistant-tools.generated.json`: regenerated with
  `FLUXIQ_REGENERATE_ASSISTANT_TOOLS=1`. It had drifted before this task (`onePerFlow` on listing runs, which
  no change here touches), and its test failed in the vitest sweep. The lead should decide whether to commit it
  here or on its own.

## Commands run (all through the heavy-slot gate)

- Before (the build that came back unchanged): `run.mjs --situation wrong-definition-refused` gave 63 passed,
  15 pending. `--world records --task pause-twins --runs 2` gave 2 pending (run 1 refused, line 133 never
  paused). `--situation secret-input-on-resume` gave 4 passed, 3 pending. `--situation recording` gave 1 passed,
  1 failed (its probe broke on the required `clientId`).
- After, the last build:
  - Builds: `build-cache contracts sdk fluxiq client-gateway-websocket` exited 0.
  - Contracts: `npx vitest run src/environment-nodes src/fluxnode` exited 0; `tsc --noEmit` exited 0.
  - ws: `npx vitest run` exited 0; `tsc --noEmit` exited 0.
  - sdk: `tsc --noEmit` exited 0.
  - fluxiq: `vitest-groups --groups=parallel,real-sql` over every changed directory:
    - parallel: 2164 of 2165 passed. The one failure was the drifted generated file; after regeneration that
      file's tests pass, 39 of 39.
    - real-sql: 400 of 400 passed.
  - fluxiq: `tsc --noEmit` with 8192 MB exited 0.
- Harness, after:
  - `wrong-definition-refused`: 78 passed.
  - `recording`: 10 passed.
  - `pause-twins --runs 2`: run 1 passed, run 2 pending on WE-4.
  - `secret-input-on-resume`: 6 passed, 1 pending on held finding WD-H1.
  - `sign-off --runs 2`: 2 passed.
- `node scripts/any-environment/run.mjs --all --model simulated --out .../t1145-fin-all`: exit 0. 338 rows: 308
  passed, 0 failed, 30 pending. The pending rows wait on WD-1, WD-2, WD-3, WD-5, WD-7, WE-4, WF-3, WF-9, WF-10,
  WF-11, WF-12, WF-14 and the held finding WD-H1. None waits on a defect in this brief.
- Structure audits, run last. Core `node scripts/structure-audit.mjs`: passed (474 warnings, 1279 baselined),
  exit 0. Downstream `node scripts/structure-audit.mjs`: passed (243 warnings, 524 baselined), exit 0.

## Not verified

- No live model and no browser. The simulated model follows its script, so the recording rows prove the steps
  reach the model's request, not that a real model uses them.
- The web extension's own recording path was not run, nor its domain tests.
- A stop of a recording after an engine restart, and a forced `recording.stop_failed`, were not exercised.
- Full suites were not run.

## Open questions and new findings for the lead

1. **WE-4** still blocks pause-twins replay; it belongs to another team.
2. **New defect.** After `core.run_flow` in an environment, the forward run's closing look is refused with
   `core.show_more.invalid` (`framework/environments/.../show-more/call.ts:21` answers only under Core's opening
   call id). The model gets no view after a forward run. Rows still pass.
3. **New defect.** For a defined environment's recording, `method` stays `[]` and `actionCount` 0. The cause is
   in `service.ts:1402-1410`, which looks inputs up by event type, while an environment names them
   `names.recorded(action)`.
4. A recorded step's `kind` is the event type's last word, not the action name. Naming it by the action needs an
   optional `act` field on `AutomationStudioRecordedStepReading` (`nodes/importer-sdk.ts`).
5. Recorded steps carry no node ids. This is the worker's reading of Core's rule that an id belongs to one
   run's views. I accepted it.
6. A lasting step in a loop whose target is not a row node (a shared "Save") meets the act record with no row,
   and could be refused on the second pass as the first pass's act. This is outside WE-3 and needs a decision.
7. `run/node.ts` and `run/flow.ts` tool descriptions still say "page". That belongs to the phase 0 audit.
