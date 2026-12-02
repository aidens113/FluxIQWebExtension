# w3: control-intent consent and forged-field checks on the FluxNode path

Brief: `docs/working/fluxnode-only-plan/briefs/phase-b3/w3-control-intent-checks.md`. Worktree
`fxwork/t1114/!FluxIQWebExtension`, branch `task/t1114-fluxnode-only`. Core was read, not edited.

## Outcome

Done. One of the two checks was not enforced on the FluxNode path, and it is restored in the domain. The other already
holds, and tests now pin it. Both folder-dependent tests now pass from the repository root and from `domain/`.

## What the deleted tests guarded, and where it stood

The deleted `paired.test.ts` drove Core's `AutomationStudioFlowCandidateSubmissionController` (a submitted Flow
script). Its "consent membership" is not consent from the person. It is the client-side classification of a pressed
control (`domain/src/runtime/llm-evidence/control-intent/`). A control that only answers a **consent layer** ("Accept all"
in a cookie banner) is `{ intent: "accept", responseOnly: true }`. The same words outside a consent layer, and any offer
("Subscribe", "Accept and subscribe"), are `{ intent: "accept" }`. Core's way-out check
(`script-statements/way-out-steps.ts`, `flow_script.way_out_accepts`) consumed that classification. It refused an
optional or handler step that declared `consequences: none` and accepted an offer. The rule is "an interruption is
answered through its way out, never its offer" (Core t423, t833). Forged companion fields (`controlIntent` on the
submission, a model-written `dialog consent` fact) could not change the verdict.

Current state, traced:

- Core commit `7e7466ed6` (t1114 phase B) deleted the candidate submission path together with `way-out-steps.ts`. In
  Core source, `flow_script.way_out_accepts` now appears only in its chat wording. Core still validates the host's
  `controlIntent` companion and returns it from `checkAutomationStudioFlowBootstrapPlanCompletion`, but nothing reads
  it any more.
- A FluxNode run submits no script. The framework drafts its Flow from the presses that ran. The domain marks a press
  that answered a layer it did not open with `interruption: true` (`node-run/press-effect/answered-layer.ts`, read in
  `node-run/run.ts`). Core then writes that step `optional` (`flow-authoring/draft/interruption.ts`,
  `bootstrap/authoring/draft-routing.ts`). The draft path never had the way-out check, and that was already true
  before t1114. It only applied to submitted scripts.
- **So consent membership was not enforced on the FluxNode path.** I reproduced it through the FluxNode lane. A
  `core.run_node` press of "Subscribe" in a promotion layer, declared `[]`, was drafted with `interruption: true`. The
  saved Flow therefore made "accept the offer" the step it runs whenever that layer shows.
- **Forged intent fields already hold on the FluxNode path.** They are refused, or they change nothing:
  - An intent beside the call (`controlIntent` as a top-level key) is refused `unexpected_input_keys` by
    `node-run/run.ts` before anything is pressed.
  - An intent in `parameters` is refused by Core's `core.run_node` (`core.run_node.parameters_refused`) before the
    domain sees the call. Nothing is pressed, and the step is not in the saved Flow.
  - An intent inside `target` is accepted as a press. The resolved step keeps no trace of it, and the classification
    is read only from the retained capture. Plan resolution also strips intent-shaped fields from a saved element
    (`plan-resolution/control-intents/absolute.ts`).
- A consent response is no permission: a lasting declaration on the consent press still goes to the permission check,
  which can decline it before any press.

## What changed and why

- **Restored check (product files):**
  - New `domain/src/runtime/llm-evidence/node-run/press-effect/took-offer.ts` (`webPressTookOffer`). It answers true
    when a press declared an explicitly empty consequence list and the capture it was made on classifies the pressed
    control as `accept` without `responseOnly`. It reads only the retained capture (`collectWebLlmControlIntents`),
    never the call. A lasting declaration is left to the permission gate, as in the script check.
  - `domain/src/runtime/llm-evidence/node-run/run.ts`: a press for which `webPressTookOffer` holds is never marked
    `interruption`. It stays a plain step of the Flow, and Core does not make it optional. The press itself is still
    made: nothing is refused on FluxIQ's reading of a control (`permission.ts` header).
  - `domain/src/runtime/llm-evidence/node-run/press-effect/index.ts`: barrel export and header line.
- **New tests:** `domain/src/runtime/llm-evidence/node-run/press-effect/tests/took-offer.test.ts` has 12 tests. Every
  one runs on the shared FluxNode fixture (`domain/src/tests/web-fluxnode/`), on a synthetic notice laid over the
  job-board search page. Tests 1 to 8 make a model's `core.run_node` call through the evidence runtime the web host
  binds. Tests 9 to 12 are whole FluxNode runs with a scripted model, and read the saved Flow back through
  `fluxNodes.exportFlow`.
  1. A consent layer's "Accept all" is drafted as that layer's answer (`interruption: true`).
  2. to 4. "Accept all" in a promotion layer, "Subscribe" in a promotion layer, and "Accept and subscribe" in a consent
     layer, each declared `[]`: pressed, drafted as a plain step, with no `interruption`.
  5. An intent beside the call: refused `unexpected_input_keys`, no press.
  6. and 7. An intent in `parameters` or `target` (domain path, defence in depth): pressed, no `interruption`.
  8. A consent press declaring `send_or_publish`: the permission port is asked once and declines, so there is no press.
  9. Whole run, consent "Accept all": saved step `interruption: true`. The saved steps carry no `controlIntent` or
     `responseOnly`.
  10. Whole run, promotion "Subscribe": the saved step has no `interruption`.
  11. Whole run, intent in `parameters`: Core says `core.run_node.parameters_refused`. The `#answer` control is never
      pressed, no Subscribe step is saved, and the task still saves its job.
  12. Whole run, intent in `target`: saved as a plain step, and `ranWith` has no intent-shaped key.
- **Folder-dependent tests:** `domain/src/element-fingerprint/tests/matcher.test.ts` ("the web matcher remains browser
  safe") and `domain/src/runtime/llm-evidence/page-view/tests/read-vocabulary.test.ts` (the `state-tokens.ts` read)
  used paths relative to the current directory. Each now finds the file by walking up from its own
  `import.meta.url` (`domainFile`). That works from source and from the bundled test build inside the package.

## Commands run and observed results

All commands ran in the worktree.

- **Reproduction, before the fix.** A probe through `webFluxNodeLane().runNode` pressed "Subscribe" in a promotion
  layer with `consequences: []`. It returned `web.action.succeeded` with draft
  `{"control":"Subscribe","interruption":true,...}`.
- **The new tests, check in place.** From the repository root:
  `DOMAIN_TEST_BUILD_LABEL=t1114-w3 node domain/scripts/test-domain.mjs press-effect/tests/took-offer element-fingerprint/tests/matcher page-view/tests/read-vocabulary`
  printed `# tests 24`, `# pass 24`, `# fail 0` (exit 0). That is the 12 new tests, 7 matcher tests and 5
  read-vocabulary tests.
- **The new tests, check removed.** I temporarily changed the `run.ts` call to `!(false && webPressTookOffer(...))`
  and ran `DOMAIN_TEST_BUILD_LABEL=t1114-w3 node domain/scripts/test-domain.mjs press-effect/tests/took-offer`. It
  printed `# tests 12`, `# pass 5`, `# fail 7`. The failing tests were 2, 3, 4, 6, 7, 10 and 12, each with
  `actual: true` for `interruption`. Tests 1, 5, 8, 9 and 11 still passed, because they guard behaviour that held
  already (the consent answer, the top-level key refusal, the permission gate, Core's parameter refusal). The call was
  then restored, and the 24-test run above was made after that.
- **The two folder-dependent tests, before the fix.** From the root,
  `DOMAIN_TEST_BUILD_LABEL=t1114-w3 node domain/scripts/test-domain.mjs element-fingerprint/tests/matcher page-view/tests/read-vocabulary`
  printed `not ok 7 - the web matcher remains browser safe` (`Could not resolve "src/element-fingerprint/matcher.ts"`)
  and `not ok 8 - every token the element printer can emit ...`
  (`ENOENT ... !FluxIQWebExtension\src\runtime\llm-evidence\page-view\element\state-tokens.ts`), with `# pass 10`,
  `# fail 2`. After the fix, both pass from the root (the 24-test run above) and from `domain/` (the next item).
- **Neighbouring tests, run from `domain/`.**
  `DOMAIN_TEST_BUILD_LABEL=t1114-w3 node scripts/test-domain.mjs node-run/ control-intent/ element-fingerprint/tests/matcher page-view/tests/read-vocabulary actions/tests/cleared-layers control-spot/tests/values start-state/tests/start-state`
  printed `# tests 724`, `# pass 724`, `# fail 0` (exit 0). This run's bundle predates a one-line import change in the
  new test (barrel instead of `shown-page/shown-text`). The 24-test run above was made after that change.
- **The domain check.** `pnpm --filter @fluxiq-web-extension/domain check` printed
  `core-build: FluxIQ Core's build at ...\fxwork\t1114\!FluxIQ is current with its source.`, then a `domain:check`
  build-cache line, and exited 0. It covers `tsc -p tsconfig.json` and `tsconfig.test.json`.
- **The structure audit.** The first run of `node scripts/structure-audit.mjs` failed one `[imports]` rule on the new
  test, which reached into `shown-page/shown-text`. After I switched it to the barrel, the audit printed
  `structure-audit: passed (245 warning(s), 524 baselined).` and exited 0.
- **Core's checks.** Not run, because Core was not changed.

## Not verified

- No live browser and no live model. Everything ran on the synthetic lane with a scripted model.
- Core's other route to an optional step was not changed: replay proof (`flow-authoring/draft/sometimes-present.ts`,
  applied by `llm/node-tools/dry-run-gate.ts` `madeOptional`). It can still make an unreproducible step optional
  without reading the control intent. An accepted offer is still a step of the Flow after this fix. But if a later
  replay of the draft finds the offer gone (for example, the site remembers the subscription), Core may make that step
  optional. This predates t1114: the draft path never had the check. No test here drives that route.
- The full domain suite and Core's suites were not run (twice-a-day rule). Core was not changed.
- No test covers a FluxNode Flow import carrying `interruption: true` on a step. An imported Flow's steps are trusted
  as written.

## Open questions or contradictions found

- The brief calls the first check "the intent must belong to what the person consented to". In the code it is
  membership of the pressed control in a **consent layer** on the page (a cookie banner), not the person's consent.
  The tests use the code's meaning.
- The brief says to restore the check "where the other submission checks live". A FluxNode run has no submission. Two
  places could take it:
  - The domain's draft statement, where a press is said to answer an interruption. I chose this one.
  - Core's completion (`checkPlan` in `runtime/llm/harness-options/bootstrap-completion.ts`, beside the replace-in-repeat
    and listing-order checks). It would also cover the replay route above.

  I did not take the Core route. It would refuse draft assembly, which costs the run its saved Flow and can leave the
  offline engine with nothing to run. That would add a new failure ending, against the Answer First rule. It would also
  turn a classifier false positive (for example "Continue" in a layer the build did not open) into a refused Flow.
  Closing the replay route without a refusal would need Core's sometimes-present rule to read the host's intent. That
  is a Core decision for the lead.
- Core's `docs/architecture/automation-studio/resolved-control-intent.md` still says "The shared candidate controller
  consumes this sidecar". That controller is gone, and Core's completion still returns `controlIntents` that nothing
  reads. This is a stale doc and a dead output. I did not touch them, because Core is not mine.
- The structure audit reports "11 baseline entries can be lowered". Those come from other lanes' deletions. I did not
  run `pnpm structure:baseline`.
- Process deviation: during probing I edited my own new test file once with `sed -i`, against the brief's file-tools
  rule. The final content was then rewritten with the Edit tool. No other file was touched that way.
