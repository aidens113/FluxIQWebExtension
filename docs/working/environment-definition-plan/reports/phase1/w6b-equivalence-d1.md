# W6b equivalence re-measure under D1: report

Worker: worker (Sonnet), task t1113, brief `briefs/phase1/w6b-equivalence-d1.md`.

## Outcome

Done. Under D1 the engine agrees with the web scorer on all 8 fixtures (W6: 5 of 8).

## What changed and why

Only `domain/src/element-fingerprint/tests/core-identity-equivalence.test.ts`.

- Expected table: the three former differences now agree, and their cause text is removed.
  - "exact among all four": was ambiguous, now matched:exact.
  - "absent vs nearby" and "absent vs unrelated": were matched:absent, now none, which is what the web scorer says.
- Tally asserts 8 agreements, 0 differences.
- The two opaque-target fixtures now take the saved fingerprint from the real `normalizeWebElementTarget` (domain `target-normalization`), fed that test's `DOMAIN_RESOLVED_TARGET` verbatim. Candidates (wanted, decoy) are still literal, as in the source test. The matcher.test fixtures remain literal fingerprints because they are the matcher's own test data.
- No weights were tuned.

## Agreements, before and now

| Fixture | Web | W6 engine | Now |
| --- | --- | --- | --- |
| exact among all four | exact | ambiguous (differs) | matched exact (agrees) |
| absent vs nearby | none | matched absent (differs) | none (agrees) |
| absent vs unrelated | none | matched absent (differs) | none (agrees) |
| nearby vs unrelated | none | none | none |
| exact alone | exact | matched exact | matched exact |
| selector only | saved | matched saved | matched saved |
| decoy vs wanted | wanted | matched wanted | matched wanted |
| renumbered DOM | wanted | matched wanted | matched wanted |

## Remaining differences

None on these fixtures. Signals with no exact counterpart (visibility never on the saved side; url compared as `path`, not origin then pathname) still changed no decision. No fixture exercises the url comparison.

## Can phase 2 rely on the engine?

On these fixtures, yes: the sparse-candidate gap W6 found is closed by D1. Limits: 8 small fixtures, no dense page, no real recordings, and the "share nothing is excluded" rule from W2d open question 1 is untested here.

## Commands run

1. `cd DS/domain && DOMAIN_TEST_BUILD_LABEL=t1113-w6 node scripts/test-domain.mjs element-fingerprint/tests` -> tests 34, pass 34, fail 0. (Before my edits, the same test failed on the three old pins, confirming the engine moved.)
2. `cd DS && node scripts/structure-audit.mjs` -> `structure-audit: passed (267 warning(s), 579 baselined)`, same counts as W6, no baseline change.
3. `cd DS/domain && npx tsc --noEmit -p tsconfig.json` -> no output (clean).

## Not verified

- Dense or real-page fixtures; url origin-vs-pathname comparison; the matcher.test fingerprints are not built by the domain's real builder.

## Open questions

None.

```text
Outcome: Done
Changed: domain/src/element-fingerprint/tests/core-identity-equivalence.test.ts
Validation: `DOMAIN_TEST_BUILD_LABEL=t1113-w6 node scripts/test-domain.mjs element-fingerprint/tests` -> 34 pass, 0 fail; structure-audit passed (267 warnings, 579 baselined); tsc clean
Not verified: dense/real-page fixtures; url compare; real builder for matcher.test fixtures
Report: DS/docs/working/environment-definition-plan/reports/phase1/w6b-equivalence-d1.md
Notes: 8 of 8 agree under D1 (was 5 of 8); opaque fixtures now use real normalizeWebElementTarget.
