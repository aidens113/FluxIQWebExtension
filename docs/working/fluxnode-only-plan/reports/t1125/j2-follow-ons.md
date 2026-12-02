# j2-follow-ons (t1125)

Brief: `docs/working/fluxnode-only-plan/briefs/t1125/j2-follow-ons.md`. All edits are in Core (`fxwork/t1125/!FluxIQ`). No mutating git was run.

## Outcome

Done for all four items. Pre-existing breakage outside my change is listed at the end.

## Item 1: Core's own look marked once at its home

Cause: the end-of-run look (`automationStudioEndViewLook`) and the look taken after a person presses Continue
(`person-needed-tool-calls.ts`) ran the domain's look tool unmarked, so the web runtime refused it as if the model
asked. Lane d had marked only the witnesses' read.
- `service/end-view/look.ts`: the look's tool call now runs inside `runAsAutomationStudioCoreMove`, for every caller.
- `runtime/automation-parking/person-needed-tool-calls.ts` (`freshLook`): same wrap. Imports `llm/harness-options/core-move.ts`
  directly: importing the `harness-options` barrel put this module into a 93-module import cycle (structure audit
  `import-cycles` on `automation-parking/*`), the direct file has no imports.
- `witnesses/witnesses.ts`: the wrap is removed (its only production read is the end-view look, `run-attempt.ts:271`, so the
  home covers it); header paragraph reworded. The now-wrong test `witnesses/tests/core-move.test.ts` is deleted; its
  claim moved to the home's test.
- New tests: `end-view/tests/look-core-move.test.ts` and `runtime/automation-parking/tests/continue-look-core-move.test.ts`.
  Before the fix both failed (`expected [ false ] to deeply equal [ true ]`; the Continue one `site.look` false vs true).
  After: both pass.

## Item 2: Binding type

- `harness-options/binding.ts`: removed `captureSanitizedFailureEvidence`, `validateTargetOverrideEvidence`, the
  `handleEvidence` field of the resolver input, and their now-unused imports. Declared
  `buildEnded?: AutomationStudioDomainBuildEndedPort["buildEnded"]` (type from `flow-authoring/domain-build-state`).
- `plan/parameter-resolution.ts`: removed the `handleEvidence` plan input, node input and the pass-through; header reworded.
- Grep of Core (`src`, `apps`, `packages`) and downstream `domain/src`/`apps/extension/src`: nothing read them
  (`handleEvidence` had no caller at all). Core `tsc` shows no error in these files.
- For downstream removal (not mine, domain/ is off limits): `domain/src/runtime/llm-evidence/tools.ts:428`
  `captureSanitizedFailureEvidence`, its type in `runtime-contract/runtime.ts:127`, its use in
  `llm-evidence/tests/tools.test.ts` (143, 192, 215, 250), and comments in `runtime/adapter.ts:19` and
  `tests/renamed-save-override.test.ts`. Core never calls it.

## Item 3: Offer wording

The brief named `runtime/llm/node-tools/dry-run.ts`; the sentence is in `runtime/flow-authoring/draft/dry-run.ts`
(`DRY_RUN_INSTRUCTION`), which I edited.
- `dry-run.ts`: new `OFFER_NEVER_OPTIONAL` sentence appended to the instruction in `automationStudioFlowDraftDryRunFeedback`.
  It is a separate literal on purpose: the structure baseline keys `web-domain-wording` entries by the hash of the
  whole `DRY_RUN_INSTRUCTION` text, so editing that text turned two baselined findings into new ones (seen in the
  audit); the baseline is off limits.
- `draft/interruption.ts`: a step with `tookOffer: true` is never an interruption (also covers imported steps).
- New test `draft/tests/offer-taken-never-optional.test.ts` (3 tests). Before: the instruction and the
  interruption tests failed (`expected ... to contain 'never made optional'`, `expected true to be false`); after: pass.

## Item 4: `standing` principal

Removed the kind and its branches: `programs/secret-keys/runtime/access/types.ts`, `.../access/access.ts`
(`exactHeld`, `validatePrincipal`; purpose check now applies to every principal), `programs/_shared/key-access/authority.ts`,
`apps/web/src/server/connect/key-principal-authority.ts`. Tests: removed the `standing` describe in
`_shared/key-access/tests/authority.test.ts` and the standing refusal and `actor.kind !== "standing"` clause in
`secret-keys/runtime/tests/authenticated-access.test.ts`. A removal has no failing-first test; the existing authority and access
tests pass and `tsc` flags any leftover use.

## Commands and observed results

- Core, `packages/fluxiq`: `npx vitest run` on `runtime/automation-parking`, `end-view`, `answer-first/witnesses`,
  `runtime/flow-authoring/draft`, `runtime/llm/harness-options`, `runtime/llm/node-tools`, `secret-keys/.../authenticated-access.test.ts`,
  `_shared/key-access` -> `Test Files 21 failed | 232 passed (253)`, but every failure is pre-existing or a stray copy
  (see below). Files for my work pass. Rerun after the final edits on parking, draft dry-run/offer, end-view
  look-core-move, witnesses -> `Test Files 12 passed (12), Tests 73 passed (73)`.
- Core typecheck (`tsc --noEmit -p .`): 1335 lines of errors, all in test files or other lanes' areas; grep for my files
  (`end-view`, `witnesses`, `automation-parking`, `harness-options`, `draft/dry-run|interruption`, `secret-keys`,
  `key-access`) found only `end-view/tests/look.test.ts`, `end-view/tests/passive-result.test.ts` and
  `_shared/key-access/tests/standing-result-check.test.ts` (pre-existing, below). No error in any non-test file of mine.
- Core libraries rebuilt (the five-package filter): all `Done`.
- apps/web: `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/server/connect` ->
  `Test Files 7 passed (7), Tests 51 passed (51)`; `[vitest-groups] all groups passed`. `npx tsc --noEmit -p .` in
  `apps/web`: no error mentioning `server/connect`, `secret-keys` or `key-access`.
- `node scripts/structure-audit.mjs` (Core root), final run: no `FAIL` in `automation-parking`, `end-view`, `witnesses`,
  `draft/dry-run|interruption`, `harness-options`, `secret-keys`, `key-access`, `import-cycles` or `web-domain-wording`
  that mine produced. The two earlier ones (import cycle, wording hash) were caused by my first versions and fixed as
  described. The audit still prints about 99 other FAILs from other lanes' files (`as-never`, `statement-packing`, ...).

## Not verified

- The full Core vitest run of the changed directories is not clean because of the pre-existing breakage below; I did
  not run suites outside the brief.
- No live browser or Lab run: the web domain's `web.look.retired` refusal was not exercised end to end, only the
  marker at the look's home and on the Continue path.
- The `domain/` side of item 2 was not touched or run.

## Open questions or contradictions found (not mine, not fixed)

- Broken tests importing deleted modules (phase B removals): `end-view/tests/look.test.ts` and `passive-result.test.ts`
  (missing `runtime/result-verification/tests/run-outcome-harness.ts` and `automationStudioRunEndViewReader`),
  `_shared/key-access/tests/standing-result-check.test.ts` and `_shared/tests/runtime-result-check-authority.test.ts`
  (missing `runtime/result-verification/check-authorization`; the latter still builds `kind: "standing"` principals at
  lines 181 and 207). They belong to the standing result-check grant and should be deleted with it.
- A stray `packages/fluxiq/ta-b-tmp/` copy of `src` is in the Core tree (untracked or another lane's); its tests
  fail and it crashed the structure audit once with `ENOENT` while it was being changed. It is picked up by vitest
  path filters.
- Structure audit: `test-placement` for `runtime/result-verification/tests/judge-sees-returned/tests/` (not mine).
