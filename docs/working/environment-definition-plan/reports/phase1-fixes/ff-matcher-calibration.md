# ff-matcher-calibration report

## Outcome
Done, with one dist caveat (downstream run used a stale fluxiq dist).

## What changed and why
- Matcher equivalence: `createElementMatcher` scores as at fd9386baf. Bounds now judged by truthiness as before (malformed boxes score as before). New test-only `target-matching/tests/legacy-matcher.ts` (copy of old matcher) and `matcher-equivalence.test.ts`: 4000 random (fingerprint, candidate, weights/metadata options) pairs compared with toEqual on the whole score, plus 500 random candidate lists (ranking, minimumNormalizedScore floor, bestCandidate). Input space: seeded PRNG, texts built from words and glue including `> [ ] ( ) = :`, tabs, newlines, blanks/non-strings, missing/malformed/NaN/Infinity/negative bounds, string/object statePath, visibility flag. Failing run on old code recorded (3 failed, queryPath 8.667 vs 9.286, normalized 0.667 vs 0.714).
- Calibration: default `path` separators are now the string "/." (plus whitespace always); new `path-segments.ts` builds the splitter (characters taken literally); `prepareEnvironmentNodeAttribute` and `compareEnvironmentNodeAttribute` take an optional `separators`. Contracts: `separators?: string` on the attribute declaration and schema (+ `attributes/tests/separators.test.ts`). `identity/score/prepared-identity.ts` passes `declaration.separators` (both sides use the same rules, so score and indexed match agree; search bounds untouched). Tests: `attribute-comparison/tests/compare.test.ts` (updated row[2] case to 3/5, new separator cases), `identity/score/tests/path-separators.test.ts`. `match.test.ts` pinned 0.877 became 0.867 (kiosk paths `row[N]` no longer split at brackets by default).
- N2: `formatEnvironmentAttributeValue` collapses U+2028/2029/0085 in `value`; JSON forms (named, quoted, list/map/box) escape them. New `view/tests/format-attribute-value.test.ts` (failed 3/3 before).
- N1: calibration.ts, identity/defaults.ts, view/default-token-allowance.ts, view/min-run-length.ts: web provenance and web line citations removed, described as calibrated defaults. grep for web words in my paths is empty.
- Downstream test: web path attributes declare `separators: "/.>[]()=:"`; added a test that only path attributes carry it.

## Commands run and observed results
- Core vitest (target-matching, environment-nodes, output-dispatch, native-nodes, native-node-runtime, io-bridge, io-policy): 26 files, 215 tests passed.
- Contracts `vitest run src/environment-nodes`: 7 files, 26 passed. `pnpm.cmd --filter @fluxiq/contracts build` ran (needed); `--filter @fluxiq/contracts check` clean.
- `pnpm --filter fluxiq check`: errors only in others' paths (evidence/tests/run-views.test.ts, permission/tests/fail-closed.test.ts, framework/tests/environment-model-text-guard.test.ts) plus two of mine in matcher-equivalence.test.ts, which I fixed; `tsc --noEmit -p .` then showed no error in target-matching, environment-nodes or attribute paths.
- Downstream `DOMAIN_TEST_BUILD_LABEL=t1113-ff node scripts/test-domain.mjs element-fingerprint/tests`: 35 pass, 0 fail, equivalence 8 of 8. Core fluxiq dist is stale (no `separators` in prepared-identity.js), so the engine ran the old separators; supervisor must rebuild fluxiq and rerun to confirm with the new declaration.
- Structure audit: web passed. Core: 5 violations, none mine (framework/environments as-never x3, framework/tests kiosk- naming, environment-model-text-guard statement packing). An earlier flag on my format-attribute-value.ts is gone after rewrite. No baseline change.
- `git diff --stat fd9386baf` on target-matching/tests and fingerprinting/tests shows element-fingerprint.test.ts and fingerprinting/tests/index.test.ts (pre-existing task changes, not mine); my new files there are untracked.

## Not verified
Downstream agreement against rebuilt fluxiq dist. `definition/validate/attributes.ts` (not owned) does not validate `separators` type; the zod schema does.

## Open questions
None blocking. Note the Write/Edit tools and bash mangle backslash/unicode escapes; I avoided literal escapes in format-attribute-value.ts via char codes.
