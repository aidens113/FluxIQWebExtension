# W6 Core identity engine vs web scorer: report

Worker: worker (Sonnet), task t1113, brief `briefs/phase1/w6-equivalence.md`.

## Outcome

Done. New test `domain/src/element-fingerprint/tests/core-identity-equivalence.test.ts` (11 tests, all pass). No matching code, weight, baseline or Core file was touched.

## Declaration used

One `attributes` entry per web signal, weight = `WEB_ELEMENT_FINGERPRINT_WEIGHTS`, compare chosen to match the web scorer:

- text: visibleText, accessibleName, label
- exact: id, testId, automationId, entityId, statePath (as `ns.path` string)
- loose: role, tagName, entityKind
- path: selector, queryPath, xpath, and url (the web scorer compares origin then pathname; no kind does that, `path` is nearest)
- set: classNames; pairs: attributes; bounds: bounds
- visibility: weight 4, no compare. The saved side never carries it, so the engine never scores it.

`idFrom`: testId, automationId, id, entityId, statePath. Thresholds are the engine defaults (0.35 / 0.2, which are the web resolver's own).

## Fixtures

The web tests contain no ranking fixture beyond these, so 8 were built:

- 1 from `matcher.test.ts`: saved fingerprint vs candidates exact, absent, nearby, unrelated.
- 4 derived from the same candidates: exact alone; absent vs nearby; absent vs unrelated; nearby vs unrelated.
- 1 from `native-runtime.test.ts` (selector only, wrong vs saved).
- 2 from `opaque-target-execution.test.ts` (decoy vs wanted; renumbered DOM). Their fingerprint is rebuilt from the fields that test asserts (tagName, accessibleName, visibleText, selector), not read from `normalizeWebElementTarget`.

## Result: 5 agree, 3 differ

Web "none" means the web scorer ranks nothing at or above its default floor of 0.

| Fixture | Web | Engine | Verdict |
| --- | --- | --- | --- |
| exact among all four | exact | ambiguous | differs |
| absent vs nearby | none | matched absent | differs |
| absent vs unrelated | none | matched absent | differs |
| nearby vs unrelated | none | none | agrees |
| exact alone | exact | matched exact | agrees |
| selector only | saved | matched saved | agrees |
| decoy vs wanted | wanted | matched wanted | agrees |
| renumbered DOM | wanted | matched wanted | agrees |

Cause of all three differences (one cause): the formula runs over shared attributes only. Candidate `absent` carries visibleText, role and tagName, all agreeing, so it scores 1.0 on what it shares. The engine charges nothing for the signals it lacks. The web scorer charges each a penalty (matcher.ts:197-261) and ranks it below zero. Consequences:

- Next to `exact` (also 1.0) it ties inside `ambiguousWithin`, so the engine refuses where the web scorer picks `exact`.
- Alone with a worse rival it is `matched`, where the web scorer finds nothing.

This is W2b's open item 1 (sparse candidate that agrees on little), confirmed on the web scorer's own data. The engine's `top` (highest totalScore) was the web scorer's pick in every fixture where the web scorer picked one, so ranking order agrees; the decision rule does not.

Signals with no exact counterpart (visibility, url as origin+pathname) changed no decision on these fixtures.

## Can phase 2 rely on the engine as is?

Not for sparse candidates. Where candidates carry the same attributes as the saved node (selector-only, decoy/wanted, renumbered DOM) it agrees. Where a candidate carries only a few attributes, the engine accepts or ties it where the web scorer penalises the missing evidence. Phase 2 needs a decision from the lead: charge absence (an `absent` penalty per compare kind, the values already sit in `ENVIRONMENT_NODE_COMPARISON_CALIBRATION.absent`), or require a minimum share of the saved weight. I invented neither.

## Commands run and observed results

1. `cd DS/domain && DOMAIN_TEST_BUILD_LABEL=t1113-w6 node scripts/test-domain.mjs element-fingerprint/tests/core-identity-equivalence` -> tests 11, pass 11, fail 0.
2. `... node scripts/test-domain.mjs element-fingerprint/tests` -> tests 34, pass 34, fail 0 (existing web tests unchanged).
3. `cd DS && node scripts/structure-audit.mjs` -> `structure-audit: passed (267 warning(s), 579 baselined)`. My first draft failed the `as-never` rule; I replaced the casts with the real `Source` type and re-ran.
4. `cd DS/domain && npx tsc --noEmit -p tsconfig.json` -> no output (clean).

## Not verified

- `normalizeWebElementTarget`'s real output for the opaque-target fixtures (rebuilt by hand).
- Only 8 small fixtures; no dense page, no real recordings, no scale.
- The web url comparison (origin vs pathname) against `path`: no fixture exercises it.

## Open questions

- Absence handling (above) is the one decision phase 2 needs.

```text
Outcome: Done
Changed: domain/src/element-fingerprint/tests/core-identity-equivalence.test.ts
Validation: `DOMAIN_TEST_BUILD_LABEL=t1113-w6 node scripts/test-domain.mjs element-fingerprint/tests` -> 34 pass, 0 fail; structure-audit passed (267 warnings, 579 baselined)
Not verified: real normalizeWebElementTarget fingerprint; url compare; dense or real-page fixtures
Report: DS/docs/working/environment-definition-plan/reports/phase1/w6-equivalence.md
```
