# e-offer-replay (t1125 item 6): an offer taken is never made optional on replay

Brief: `docs/working/fluxnode-only-plan/briefs/t1125/e-offer-replay.md`. Trees: `fxwork/t1125/!FluxIQ` and
`fxwork/t1125/!FluxIQWebExtension`, branch `task/t1125-fluxnode-followups`. No git command that changes anything was run.

## Outcome

Done. One caveat on scope: to carry the new fact from the domain to Core, I had to edit five files outside the
owned list. They are listed under "Files outside the owned list" below. No other lane owns any of them except two
lane f files, and each lane f edit is one line forced by the type change.

## The cause, as confirmed

- `automationStudioFlowDraftSometimesPresentStepIds` (`sometimes-present.ts`) made a step optional when the replay
  found it `unreproducible`, it claimed no act, it had no routing, and every later step replayed. Nothing there
  checked whether the press took an offer. The domain's t1114 fix only kept `interruption` off such a press. Core
  had no fact from which it could tell an accepted offer from a dismissed banner. Before the change, the new Core
  test showed the step made optional: `expected [ 'd3' ] to deeply equal []`.
- Where it applies: the dry-run gate (`dry-run-gate.ts`, `madeOptional`) and a rerun's put-back (`step-place.ts`,
  `firstBlocking`). Both read the same predicate. A FluxNode run does not reach the gate today, because answer-first
  passes `dryRun: false` (`answer-first/attempt/round.ts:105`). The route is still live for other evidence-loop
  callers and for put-back.
- The web domain rarely produces `unreproducible` for a missing target. When the target is gone from the page it
  acted on, the domain answers `core.replay.remembered`, which passes and never makes a step optional
  (`node-run/missing-target.ts`). It answers `unreproducible` only when the page is somewhere else, even after Core
  re-anchors. On the job-board fixture, the vanished Subscribe offer comes back `remembered` (domain test 11 below).

## Decision: how Core learns a press took an offer

I added a drafted-step fact, `tookOffer?: true`. The domain sets it from `webPressTookOffer`. It goes in the step
contract `runtime/flow-authoring/draft/step.ts`, beside `interruption`. Why I chose this:
- It is the smallest generic contract. It is one boolean the environment states about its own press, and it uses
  Core's existing "way out versus offer" vocabulary. It has no control words or intent classes, and nothing about
  the web. It is read exactly like `interruption`: only `true` is carried, and any other value is ignored and never
  refuses the call.
- The other option, the host's `controlIntent`, was not usable. It arrives only during plan resolution at
  completion. It is keyed by plan node `(subflow, node)` rather than draft step, it comes before the dry run, and
  it never reaches the gate. In a FluxNode run that path does not run at all. Wiring it would have meant plumbing a
  map through the evidence loop to recover something the press already knows.
- A press that took an offer answered no interruption. The parse path drops `interruption` beside `tookOffer`, and
  the call record does too, so Core never sees both.

## What changed and why

Core (`packages/fluxiq/src/`):
- `runtime/flow-authoring/draft/step.ts`: new field `tookOffer?: true`, with its doc. This is the field the brief
  allows.
- `runtime/flow-authoring/draft/sometimes-present.ts` (owned): a fifth exclusion, `step.tookOffer !== true`, and its
  header.
- `runtime/llm/node-tools/dry-run-gate.ts` (owned): `offersSaid` adds an `offers` line to a refusal when a
  `tookOffer` step stood in the way as unreproducible. It does this on a fresh replay and on the repeated refusal of
  an unchanged Flow. The line says, in plain words, that the press was not there, that a step that takes an offer is
  never skipped, and what to do. The `madeOptional` doc was updated too.
- `runtime/llm/evidence-loop-decision.ts`: `tookOffer` is added to the draft statement's exact keys, read as
  `=== true`, and `interruption` is dropped beside it.
- `runtime/llm/evidence-loop/tool-execution.ts`: the field on the execution result's `draft` type.
- `runtime/llm/evidence-loop/call-record.ts`: carries `tookOffer` onto the appended step, and never carries
  `interruption` beside it.
- `controlIntents` removed (owned `runtime/llm/harness-options/**`). Completion and plan resolution no longer return
  the sidecar (`bootstrap-completion.ts`, `plan/parameter-resolution.ts`). The host's `controlIntent` companion is
  still validated: a malformed one still refuses the node `bootstrap.parameter_resolution_invalid`. Nothing of an
  accepted one is kept. I left the companion contract in place because the domain still sends it
  (`plan-resolution/control-intents/`, lane f's files). `binding.ts` doc updated.
- `runtime/llm/resolved-control-intent/sidecar.ts` and `node-key.ts` deleted; they had no reader once the output
  went. The barrel `index.ts` now exports only the contract type and the reader. I deleted them rather than leaving
  dead code beside the change.
- Doc `docs/architecture/automation-studio/resolved-control-intent.md` rewritten for today's code. It covers
  `tookOffer` and what it changes, the companion's validation and that nothing of it is kept, and that the
  candidate controller and its `flow_script.way_out_accepts` check are gone (t1114).

Downstream (`domain/src/runtime/llm-evidence/`):
- `node-run/run.ts` (owned): `tookOffer = pressedOnPage && webPressTookOffer(...)`. `interruption` now requires
  `!tookOffer`, the same rule as before. The success statement says `tookOffer: true`, and every other
  `present<WebNodeDraftStatement>` call writes `tookOffer: undefined`.
- `node-run/press-effect/took-offer.ts` (owned): header paragraph saying Core is told and why.
- `capture.ts` (lane f's): `tookOffer?: true` on `WebLlmEvidenceToolExecution["draft"]`. The domain declares its own
  copy of the draft statement type, so the domain check failed without this field (TS2353 at `run.ts` 682, 729 and
  740, and `written-step.ts` 128).
- `node-run/written-step.ts` (lane f's): one line, `tookOffer: undefined`. `present` requires every optional key.

Tests:
- Core `draft/tests/sometimes-present.test.ts`: two new tests. A step that took an offer is not made optional. In
  the same replay, an ordinary missing step after it still is.
- Core `node-tools/tests/dry-run-gate.test.ts`: two new tests. In the first, a `tookOffer` step that is unreproducible
  is refused, gets no routing and no `madeOptional`, and its refusal carries the exact `offers` text, again on the
  unchanged repeat. In the second, an ordinary missing step beside a replayed `tookOffer` step is still made optional.
- Core `evidence-loop/tests/took-offer-statement.test.ts` (new; kept out of `authored-draft.test.ts`, which would
  have passed the 800-line limit): the parse path carries `true`, withholds anything else without refusing, drops
  `interruption` beside it, and the call record and the loop's appended step carry it.
- Core `harness-options/tests/plan-parameter-resolution/tests/intent.test.ts`: rewritten. Closed companions are
  accepted and change nothing returned. Malformed ones are still refused without running getters. The companion is
  accepted only on a resolved answer. Each node is asked once. The sidecar-identity, tuple-key and isolation tests
  went with the sidecar.
- Core `bootstrap-completion.test.ts`: its first test now asserts that a completion is the same, with no
  `controlIntents`, whether or not the host named an intent.
- Domain `press-effect/tests/took-offer.test.ts` (on the shared web FluxNode fixture):
  - Test 1 asserts `tookOffer` absent on a consent layer's own answer.
  - Tests 2 to 4 assert `tookOffer: true` on each press that took an offer.
  - New test 11 is a whole FluxNode run with "Subscribe". The saved Flow's step has `tookOffer: true`, no
    `interruption` and no routing. Core's test from the start then runs the saved Flow through this domain's replay
    on the same lane, with the notice gone. The step replays as `core.replay.remembered`, keeps `tookOffer`, gets no
    routing and no `madeOptional`, and no step is made optional.

## Commands run and observed results

- Tests first, Core, before the fix:
  `npx vitest run src/runtime/flow-authoring/draft/tests/sometimes-present.test.ts src/runtime/llm/node-tools/tests/dry-run-gate.test.ts src/runtime/llm/evidence-loop/tests/authored-draft.test.ts`
  printed `Tests 7 failed | 126 passed (133)`. The failures included `expected [ 'd3' ] to deeply equal []`, the gate
  test's `expected undefined to deeply equal { issueCodes: [ …(2) ] }` (the step was made optional and the Flow
  passed), and the four parse tests (`expected undefined to be true`).
- Removal tests before the change:
  `npx vitest run src/runtime/llm/harness-options/tests/plan-parameter-resolution src/runtime/llm/harness-options/tests/bootstrap-completion/tests/bootstrap-completion.test.ts`
  printed `Tests 3 failed | 83 passed (86)`, including `to not have property "controlIntents"`.
- Domain, before the Core and domain change:
  `DOMAIN_TEST_BUILD_LABEL=t1125-e node domain/scripts/test-domain.mjs press-effect/tests/took-offer` printed
  `not ok 11 - a FluxNode run whose Subscribe offer is gone ...` with `expected: true` (no `tookOffer` on the saved
  step), and `# pass 12 # fail 1`.
- After the fix, Core:
  `npx vitest run src/runtime/flow-authoring/draft src/runtime/llm/node-tools src/runtime/llm/harness-options src/runtime/llm/evidence-loop`
  printed `Test Files 129 passed (129)`, `Tests 1317 passed (1317)`. That ran before the parse tests moved to their
  own file. After the move, `took-offer-statement.test.ts` plus `authored-draft.test.ts` printed `Tests 75 passed (75)`.
- Core typecheck, `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .`: the run made after
  the `controlIntents` removal printed no errors. The final run on the finished tree exited 0 with 0 `error TS` lines.
- Core structure audit, `node scripts/structure-audit.mjs`: the first run failed one rule, `authored-draft.test.ts:
  843 lines exceeds the 800-line limit`. After the move it printed `structure-audit: passed (446 warning(s), 1325
  baselined)`, plus `1 baseline entries can be lowered`; I did not touch baselines.
- Rebuilding Core libraries (the brief's command) printed `EXIT=0` both times. Twice in between, another worker's
  rebuild emptied `dist`, and a domain run failed `ERR_MODULE_NOT_FOUND`; I waited for it and retried. The first
  domain check refused with `FluxIQ Core's build ... is not current ... no stamp`, because other lanes kept editing
  Core; it passed after a second rebuild.
- `DOMAIN_TEST_BUILD_LABEL=t1125-e node domain/scripts/test-domain.mjs node-run/ control-intent/` printed
  `# tests 691`, `# pass 691`, `# fail 0` (exit 0). That run preceded the `capture.ts` type-only line. The final
  `press-effect/tests/took-offer` run printed `# tests 13`, `# pass 13`, `# fail 0`.
- `pnpm --filter @fluxiq-web-extension/domain check`: it first exited 2 with the four TS2353 errors above. After the
  `capture.ts` field it exited 0 and printed `core-build: FluxIQ Core's build ... is current with its source.`
- Downstream `node scripts/structure-audit.mjs`: `structure-audit: passed (243 warning(s), 524 baselined).`

## Not verified

- No browser and no live model. Everything ran on Core unit tests and the synthetic web FluxNode lane.
- The `unreproducible` route through the real web domain. On this fixture the domain answers `remembered`, so the
  domain test proves the step stays required end to end but does not drive `madeOptional`. Core's gate tests drive
  that route with a stubbed executor.
- An imported FluxNode Flow, or a carried step written before this change, has no `tookOffer`. Such a step can still
  be made optional by a replay. Core does not re-derive the fact.
- The extension check was not run. No extension file names the draft statement.
- Full suites were not run, as the rules require.

## Open questions or contradictions found

- **Files outside the owned list.** Core `runtime/llm/evidence-loop-decision.ts`, `evidence-loop/tool-execution.ts`,
  `evidence-loop/call-record.ts`, `evidence-loop/tests/took-offer-statement.test.ts` (new), and
  `runtime/llm/resolved-control-intent/{index.ts, sidecar.ts (deleted), node-key.ts (deleted)}`. Every lane brief
  excludes `runtime/llm/**`, so no one else owns these. Downstream `capture.ts` and `node-run/written-step.ts` are
  lane f's, one line each, forced by the type. Please check those two against lane f's edits when merging.
- **Lane b (`runtime/flow-authoring/draft/**`), needed changes I did not make:**
  - `dry-run.ts:341`, the instruction "An unreproducible step that does none of the acts, and without which every
    later step replayed, is made optional by the test itself ..." should add "and that did not take an offer". The
    gate's `offers` line covers the gap for now.
  - Optional defence: `interruption.ts` `automationStudioFlowDraftStepAnsweredInterruption` could also return false
    when `step.tookOffer === true`, for imported or hand-built steps. The parse path already prevents both on a
    live call.
- The `controlIntent` companion is now validated and discarded. If no future consumer is planned, the next step is
  for lane f to stop sending it (`domain/src/runtime/llm-evidence/plan-resolution/control-intents/`). After that,
  Core can drop the companion, `read.ts` and the `binding.ts` field.
- Process: one `python` write attempt on `evidence-loop-decision.ts` failed its own assert before writing, so
  nothing was changed by it. Every edit was made with the file tools. Two files were deleted with `rm`.
