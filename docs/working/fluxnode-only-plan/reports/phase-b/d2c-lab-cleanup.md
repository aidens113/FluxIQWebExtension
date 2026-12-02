# D2c Lab cleanup (t1114 phase B)

## Outcome
Partial. The part of the cleanup that has no live importer is done. The core of it (the six panel-golden-path and
demo-llm adaptation modules that cause the 11 new tsc errors) could not be deleted inside my owned paths: every one is
still re-exported by `packages/test-runner/src/index.ts` or launched by a script I do not own. Exact edits are listed below.

## What changed
- Deleted `apps/extension/e2e/content/tests/part-run/` (3 specs; in-process project builds from the deleted site-reset helpers; no importers).
- Deleted `scripts/run-demo-llm-creation.mjs`, `run-demo-llm-creation-readiness.mjs`, `run-demo-llm-creation-settings.mjs` (only referenced by root package.json).
- Root `package.json`: removed `demo:llm:create`, `demo:llm:create:focused`, `demo:llm:readiness`, `demo:llm:settings`. JSON still parses.
- `docs/architecture/testing-facility.md`: removed the "recovery acceptance matrix" section and the recovery-matrix paragraph and mention; replaced "Offline trials over recorded traces" (candidate/state-rule trials, P6 offline-first specs under site-reset) with "Offline reads over recorded traces", describing only the read-only `reads` tool and the build-time report. No `recovery-matrix`, `site-reset`, `part-run` mentions remain in that file.

## Not deleted: still imported by live files (lead decides)
All of these stay blocked by `packages/test-runner/src/index.ts` (lines 19, 37-38, 40-45), which I may not edit:
- `src/panel-golden-path/**` (6 tsc errors in `lane.ts:7-12`). Other importers: `index.ts:19`, `package.json` export `./panel-golden-path` (line 14), `scripts/run/panel-golden-path.mjs`, root `panel:golden` script, `src/tests/demo-llm-prepare.test.ts:130` (reads lane.ts as text).
- `src/demo-llm-exploration-adaptation.ts` (tsc error line 6), plus its dependents `demo-llm-exploration-adaptation-{readiness,revert,wait}.ts`, `demo-llm-exploration-apply.ts`, `demo-llm-adaptation.ts`, `demo-llm-adaptation-control.ts`, `demo-llm-adaptation-readiness.ts` and their `src/tests/*`. Importers outside my paths: `index.ts`, the `scripts/*demo-llm*adaptation*.mjs` launchers and matching root `demo:llm:adapt*` / `demo:llm:explore:adapt*` entries (the launchers are not in my owned list), `.structure-baseline.json`.
- `src/demo-llm-exploration-request.ts`: imported by `panel-golden-path/lane.ts`, `src/tests/demo-workspace.test.ts`, `scripts/run/panel-golden-path.mjs`, `scripts/run-demo-llm-exploration*.mjs`, `scripts/apply|inspect-demo-llm-exploration-request.mjs`. Decide with the golden path.
- `src/tests/demo-workspace.test.ts:6` (3 tsc errors): imports removed names; I own it but it needs a rewrite (drop the removed-lane cases), not a delete; left for the same decision.
- Keep (live): `demo-llm-attestation`, `demo-llm-blank-workspace` (used by `demo-workspace/blank-preparation.ts`), `demo-llm-live` (used by `demo-workspace/diagnosis-lanes.ts`), `demo-llm-create-ui`. `demo-llm-creation.ts` and `demo-llm-profile.ts` are now launcher-less but still exported by `index.ts:36`; `demo-llm-creation.ts` is a flow_bootstrap proposal lane (removed mode): delete with index line 36 and its test.
- `scripts/` launchers of the adaptation/exploration lanes (about 15 `.mjs` files, e.g. `run-demo-llm-adaptation.mjs`, `*-exploration-adaptation.mjs`) are outside my owned list; they and the matching `demo:llm:adapt*`, `demo:llm:explore*` root entries should go in the same follow-up.

## Lines the lead must change (t1109-held and index)
- `packages/test-runner/package.json` exports: line 8 `./demo-llm-adaptation-readiness`, line 10 `./demo-llm-exploration-request`, line 14 `./panel-golden-path` (remove when the modules go); line 9 `./demo-llm-attestation` stays.
- `packages/test-runner/src/index.ts`: remove lines 19, 36, 37, 38, 40, 41, 42, 43, 44, 45 with their modules.
- Also `cli.ts` / `commands.ts` items already listed in d2b-lab-experiments.md.

## Commands run
- `pnpm --filter @fluxiq-web-extension/test-runner exec tsc -p tsconfig.json --noEmit`: before 81 `error TS`; after 81; identical sorted error lists. Remaining: environmental (`@fluxiq-web-extension/domain/node`, `browser-host`, `fluxiq` dist not built, implicit-any knock-ons) plus the 11 d2b-recorded new errors (`panel-golden-path/lane.ts` x6, `demo-llm-exploration-adaptation.ts` x2, `tests/demo-workspace.test.ts` x3), which are in my paths but blocked as above; `flow-lane/creation/candidate-outcome.ts:39` and `build-from-chat.test.ts:4` (Core export missing, another lane); `fluxnode-host-proof/engine.ts:65` (another lane).
- `node scripts/structure-audit.mjs`: 5 violations, none from my changes: `commands.ts` import of `./recovery-matrix/command.js` (t1109-held); `apps/extension/src/background/connection.ts` class-methods (another lane); 3 broken docs links in `reports/phase-b/b12-keys-iam-cli.md` (another lane). Reports "3 baseline entries can be lowered": run `pnpm structure:baseline` after the follow-up.

## Not verified
No node tests were run (workspace dists absent). No live usage check of the `demo:llm:*` entries I removed beyond grep (only package.json and docs referenced them; docs/architecture has no remaining mentions).

## Follow-up (lead's extended ownership): Outcome Done

Deleted (each grepped for importers first; remaining importers were deleted, edited, or are the lines listed for the lead):
- `src/panel-golden-path/**`; `scripts/run/panel-golden-path.mjs`; root `panel:golden`.
- `src/demo-llm-{adaptation,adaptation-control,adaptation-readiness,exploration-adaptation,exploration-adaptation-readiness,exploration-adaptation-revert,exploration-adaptation-wait,exploration-apply,exploration-request,creation,profile}.ts` and their 11 `src/tests/*.test.ts`.
- 20 launchers under `scripts/` for the adaptation, exploration, applied-creation and pending-creation lanes; root entries `demo:llm:explore*`, `demo:llm:adapt*`, `demo:llm:pending|state|revert|replay` removed. Left: `demo:record|run|setup-local`, `demo:llm:setup|prepare|diagnose`.
- `src/index.ts`: dropped the re-exports of the deleted modules (and panel-golden-path).
- New `src/demo-workspace/live-profile.ts` holds `FIRST_LIVE_ADAPTATION_PROFILE`, moved verbatim from the deleted `demo-llm-adaptation.ts` because `demo-workspace/diagnosis-ui.ts` (live diagnose lane) used its token limits; `diagnosis-ui.ts` import repointed.
- `src/tests/demo-workspace.test.ts`: removed the two tests of the deleted exploration naming/launcher and their three imports. `src/tests/demo-llm-prepare.test.ts`: removed the assertions that read `panel-golden-path/lane.ts`.
- `docs/architecture/testing-facility.md`: removed the exploration-launcher section, the `panel:golden` table row, the `demo:llm:adapt` mention and the panel-driven-adaptation paragraph.
Kept: `demo-llm-attestation`, `-blank-workspace`, `-live`, `-create-ui`.

Lines the lead must drop from `packages/test-runner/package.json` (t1109-held) once it is free: line 8 `"./demo-llm-adaptation-readiness": "./dist/demo-llm-adaptation-readiness.js",`, line 10 `"./demo-llm-exploration-request": "./dist/demo-llm-exploration-request.js",`, line 14 `"./panel-golden-path": "./dist/panel-golden-path/index.js",`. Keep line 9 (`./demo-llm-attestation`). Also `.structure-baseline.json` entries for the deleted tests (audit says 5 baseline entries can be lowered): run `pnpm structure:baseline`.

Validation: test-runner `tsc --noEmit`: 81 before the follow-up, 70 after; the 11 d2b-recorded errors are gone (diff against the first run shows only those 11 removed, nothing added). Remaining 70: unresolved `@fluxiq-web-extension/domain/node`, `browser-host`, `fluxiq` dist (environmental, dists unbuilt) and their implicit-any knock-ons; `flow-lane/creation/candidate-outcome.ts:39` and `build-from-chat.test.ts:4` (Core export missing, another lane); `fluxnode-host-proof/engine.ts:65` (another lane). `node scripts/structure-audit.mjs`: 4 violations, none mine: `commands.ts` -> `./recovery-matrix/command.js` (t1109) and 3 broken links in `reports/phase-b/b12-keys-iam-cli.md` (another lane). Not verified: node tests (dists absent); the pre-built `dist` exports for deleted modules are not regenerated.
