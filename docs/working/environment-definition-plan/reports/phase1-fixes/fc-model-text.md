# FC: what a model reads of an environment (B3) and the structural guard

Worker: worker-heavy (Opus), task t1113 fix round, brief `briefs/phase1-fixes/fc-model-text.md`.
CORE = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`, FLUX = `CORE/packages/fluxiq/src`, E = `FLUX/framework/environments`.

## Outcome

**Done**, with two items for the supervisor at integration (listed under "Open questions"):

- the id half of the projection ("the node's current id when it is in the current view") is not built, because it needs an accessor on `E/evidence/run-views.ts`, which is a must-not-touch path; every record is projected to its shown attributes instead;
- the guard's recording test passes in this tree with FB's ingress changes present as they stood at the time of the run.

## Model-text paths found, and how each is projected

Every model request reaches a provider resolved through the service's two resolvers, and both are wrapped by `runtime/llm/domain-instructions/resolver.ts` (`service.ts:425,427,484`). That wrapper is now the one place the projection is applied. So each path below is projected on its way to the provider, together with any path added later. I did not edit each producer separately.

| Path | Producer | Carries saved identity records? | Evidence |
|---|---|---|---|
| Draft or repair seed from a saved Flow (`core.flow_draft`) | `runtime/llm/node-tools/draft-from-flow.ts:198-207` sets `input.parameters` to `node.parameterValues`; `runtime/flow-authoring/draft/entry.ts:184` renders `input` | Yes: the B3 chain | Unit test `E/evidence/tests/model-projection.test.ts` test 1 shows that the unprojected entry holds both hidden markers and the projected entry holds none |
| Answer First repair seed (`run.startedWith`, saved draft steps) | `answer-first/attempt/round.ts` draft seed | No. Its `input` holds the old run's shown ids, and `ranWith` is not rendered | Guard: the repair run's decisions carried no marker even before the fix |
| Judge trail of a Flow run | `runtime/result-verification/run-trail/of/attempts.ts:72-73` uses `asked` = `node.parameterValues` | **Yes** | Guard before the fix: requests 6 (the replay's judge) and 10 (the repair's judge), both `loop_verification`, carried the declared and undeclared markers |
| Flow-less judge question and summary | `runtime/result-verification/flow-less/**` | Not seen to | Covered by the wrapper anyway |
| Offline feedback | `framework/automation-service/service/offline-first/answer.ts` (notes carry codes, steps and field names only); kept results go back through the trial gate | Not reached on the FluxNode path (W5a: the offline engine is not reached) | Covered by the wrapper. Not exercised end to end |

## The port

- `AutomationStudioLlmEvidenceRuntimeBinding.projectForModel?: AutomationStudioLlmModelProjection` (`FLUX/runtime/llm/harness-options/binding.ts`). It is optional and absent for the web, so the web's model input is unchanged.
- New `FLUX/runtime/llm/model-projection/` contains:
  - `projection.ts`: the type `(context: JsonObject) => JsonObject`;
  - `provider.ts`: `automationStudioLlmProviderWithModelProjection`, which projects `request.context` on `runTask`, `whenReady`, `measureInput` and the `servedBy` provider. It fails closed: a projection that throws, or that answers anything other than an object, stops the request, so nothing is sent;
  - `index.ts`: the barrel, re-exported from `runtime/llm/index.ts`.
- `runtime/llm/domain-instructions/resolver.ts` composes the instructions decorator around the projection decorator. A binding with neither instructions nor a projection returns the resolution untouched.
- The environment's side is `E/evidence/evidence-runtime.ts`, which binds `projectForModel`, implemented with private helpers in the same file. Core stays domain-neutral: it only calls the port. The projection works like this:
  - It walks the context. Any object that has `attributes` and only node keys (`ref`, `attributes`, `actions`, `secret`, `children`) is either an identity record or a node. Its `attributes` keeps only the declared `showToModel` attributes, in declared order, minus any the node marks secret.
  - Inside strings, every JSON `"attributes": { ... }` table (for example a step written as a Flow-script line) is cut the same way. A table that cannot be parsed whole is replaced with `{}`.
  - A value with `toJSON` is projected as it would be serialised.
- The comment wording "the web's actions" was replaced with "the one path every client's actions take".
- The draft data itself is unchanged. The seed's `input` still holds the whole record, and the Flow is assembled from it again. Only the text sent to a model is projected.

## The guard

- `FLUX/framework/tests/environment-model-text-guard.test.ts` (real-sql). It uses the real engine through `kiosk-fluxnode-lane.ts`, unchanged.
- `FLUX/framework/tests/sentinel-world.ts`: the kiosk with markers.
  - A secret `pin` on Pay and on a PIN field, marked `secret`.
  - A declared, non-shown, weighted `handle` on every acting control.
  - An undeclared `accountNo`.
  - Three layouts: first, moved, and a third whose Pay is renamed "Confirm payment".
- The fixture is not named `kiosk-*`, because the audit's naming rule fails at three `kiosk-` files in one directory.

Test 1 runs these steps:
1. Explore (the FluxNode spec, 5 scripted decisions and a judge).
2. Replay the saved Flow judged, on moved controls.
3. Run again. The saved Flow breaks at the renamed control, and the repair round pays with "Confirm payment" and presses Done, then the judge runs.

It asserts:
- the paths taken: `explored`, `replayed`, a repair whose decisions carry `core.flow_draft`, and `r-confirm-third` dispatched;
- that the markers really are in play: the exported saved Flow holds the declared and undeclared markers;
- **that no model request contains any marker** (case-insensitive, whole request);
- that no event and no result of any run contains any marker.

Test 2 (recording) runs these steps:
1. Start a recording over the gateway.
2. Send a checkout view holding the secret as `client.state_update`.
3. Send a `pressed` recording event whose node carries the secret.
4. Stop the recording.

It asserts:
- the recording's timeline is not empty;
- the stored recording does not contain the secret;
- **no file under the instance root contains the secret's bytes.**

The recording assertions depend on FB's paths (`runtime/recording/**`, the client helper and the contract). They were kept as written.

Deviation: for stored recordings and files I assert only the secret, not the hidden non-secret values. Identity records keep every non-secret attribute by design (`record.ts`), and the saved Flow must hold them for re-identification. The guard therefore asserts that they are present in the saved Flow and absent from model text and events.

Results:
- **Before the fix** (the projection line commented out, everything else the same):
  - Command: `vitest run src/framework/tests/environment-model-text-guard.test.ts -t "sends no secret"`.
  - Output: "Tests 1 failed | 1 skipped".
  - `leaks` was `[{index: 6, kind: "loop_verification", found: [DECLARED, UNDECLARED]}, {index: 10, kind: "loop_verification", found: [DECLARED, UNDECLARED]}]`.
  - The probe line was restored afterwards. The grep for `FC-PROBE` returned 0.
- **After the fix**: both tests passed, in the acceptance run below (`✓ environment-model-text-guard.test.ts (2 tests) 298014ms`). Test 2 failed in an earlier run only because I read the wrong field (`entries` instead of `timeline`); that is fixed.

## Commands run and observed results

1. Acceptance 1, run in `CORE/packages/fluxiq`:
   ```
   pnpm.cmd exec vitest run src/runtime/llm/model-projection src/runtime/llm/domain-instructions src/framework/environments src/framework/tests src/runtime/flow-authoring/draft src/runtime/llm/node-tools
   ```
   It exited 1. Every file of mine passed:
   - `model-projection/tests/provider.test.ts`: 6 tests;
   - `E/evidence/tests/model-projection.test.ts`: 4 tests;
   - `environment-model-text-guard.test.ts`: 2 tests;
   - `domain-instructions/tests/*`: all files passed;
   - `environment-fluxnode-parity.test.ts`: 4 tests;
   - `register-environment.test.ts`: 4 tests.

   The failures are all outside my paths. Verbatim:
   - `E/evidence/tests/evidence-runtime.test.ts`, 11 of 13 failed, for example `expected 'undefined' to match /\[n[a-z0-9]{4,}\] button "Pay" · tap, pay/u`. The same cause shows in `run-node/tests/fail-closed.test.ts` (3 of 3): `{"ok":false,"code":"environment.no_client","message":"No Ticket kiosk client has sent a screen."}`. The view store no longer accepts `paymentScreen()`, which carries `pin: "4321"` with `secret: ["pin"]`. That matches FB's in-flight secret-value contract change (`check-environment-view.ts`, `without-secrets.ts`, `domain-io.ts` are modified in the tree). My change in `evidence-runtime.ts` adds only `projectForModel` and does not touch `executeTool` or the store.
   - `E/evidence/run-node/tests/targets.test.ts` (5 of 6), `E/dispatch/tests/dispatcher.test.ts` (4 of 5, for example `expected 'failed' to be 'succeeded'`) and `E/evidence/tests/plan-parameters.test.ts` (1 of 1) look like the same cause. These belong to other workers.
   - `E/domain/tests/fb-probe-tmp.test.ts`: `ENOENT`. FB's scratch file was deleted during the run.
   - `runtime/llm/node-tools/tests/draft-from-flow.test.ts`, 1 of 39: `reads a For Each whose stop after is no whole number of rows ... as a plain step`, `expected { each: false, repeats: true } to deeply equal { each: true, repeats: false }`. It also fails when run alone, so it is deterministic. Neither `draft-from-flow.ts`, `seeded-loops.ts` nor any node definition is modified in the tree, so I read it as pre-existing at HEAD `a986d9f26`. It is not mine.
2. Unit tests before the full run: `vitest run src/runtime/llm/model-projection src/framework/environments/evidence/tests/model-projection.test.ts` gave "2 passed, 10 tests passed".
3. The first guard attempt, before any change, could not run. Verbatim: `Transform failed ... format-attribute-value.ts:5:26: ERROR: Unterminated regular expression`. That was another worker's file in mid-edit, and it was fixed in the tree before my later runs.
4. `node scripts/structure-audit.mjs`:
   - **First run:** 6 violations. Three were mine and are fixed:
     - `naming`: three `kiosk-` files in `framework/tests/`, so I renamed my fixture to `sentinel-world.ts`;
     - `statement-packing` in my two test files.

     The others are verbatim and outside my paths: `[as-never]` in `E/evidence/run-node/tests/fail-closed.test.ts` (lines 33, 52), `E/permission/tests/fail-closed.test.ts` (11, 15, 16) and `E/register/tests/register-environment.test.ts` (54, 55).
   - **Second run:** killed by my 600 s timeout while the machine was loaded (exit 124). See the final status below.
5. `pnpm.cmd --filter fluxiq check`: see the final status below.
6. The web-term grep (`pages?|sites?|urls?|dom|selectors?|click...|browsers?|tabs?|scroll...|elements?|xpath`, whole words) over every file I created or changed printed nothing (exit 1).

## Not verified

- The current-id half of the projection (see Open questions).
- Model requests from providers that are not resolved through the service's wrapped resolvers. Examples are a provider passed straight into a call by a host or a test, and the chat's interpreter if it resolves its own. The FluxNode path, the judge and the repair are covered and guarded.
- The offline engine's feedback end to end, because it is not reached on the FluxNode path.
- Step logs and traces that record the request before the provider wrapper. They are not model text, but they may hold identity records.
- Whether `measureInput` or the token estimate shift slightly. The projection only shrinks the context, so the estimate errs high.

## Open questions or contradictions found

1. **The current id.** Mapping a record to "the node's current id when it is in the current view" needs `EnvironmentRunViews` (`E/evidence/run-views.ts`, must-not-touch) to expose, for a scope, the id the model was shown for a node found by identity in the newest view. Its id map and session are private. I project every record to its shown attributes, which the brief allows as the other branch. If the lead wants ids, the owner of `run-views.ts` adds a read-only accessor, and `projectForModel` then needs the request's scope (project and Flow). The request does not carry the scope today.
2. A model that echoes a projected record back as a written step's "kept" parameter saves a weaker identity, one with shown attributes only. That is N4's territory (`written-step.ts`, `plan-parameters.ts`): accept records only from Core-written parameters.
3. The draft-from-flow For Each failure above appears to be pre-existing and needs an owner.

## Final status of checks 2 and 3

- `cd CORE && pnpm.cmd --filter fluxiq check` exited 0. The build cache line was `{"build-cache":"build","step":"fluxiq:check","reason":"waited 1758.4s for pid 10820's run of this step, then no stamp; not stamped, because inputs changed while it ran (packages/fluxiq)"}`. So tsc really ran; this was not a cache reuse. The output had no `error TS` line.
- `cd CORE && node scripts/structure-audit.mjs` exited 0 with `structure-audit: passed (591 warning(s), 1747 baselined).` `git diff --stat -- .structure-baseline.json` printed nothing, so the baseline did not grow. The earlier `as-never` failures in other workers' tests were gone by then.
