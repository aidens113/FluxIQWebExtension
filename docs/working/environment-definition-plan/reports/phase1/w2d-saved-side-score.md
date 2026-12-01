# W2d saved-side score (lead decision D1): report

Worker: worker-heavy (Opus), task t1113, brief `briefs/phase1/w2d-saved-side-score.md`.
CORE = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`. Paths below are under `CORE/packages/fluxiq/src/runtime/environment-nodes/identity/` unless stated.

## Outcome

Done. The identity engine now scores by D1, and the indexed candidate search is still an exact superset under it.

- The 81 identity and target-matching tests all pass. That includes the property tests that hold the index and indexed continuity to the brute-force reference, and those tests now include sparse candidates.
- Each re-derived bound has a mutation that breaks it, and every one of those mutations made a test fail.
- Public exports and signatures are unchanged.
- At 3,000 nodes the timings did not change: the old and new code were run back to back on this machine (table below).

## The formula as built (`score/score-prepared.ts`)

- **S**: the weighted attributes (weight > 0 in `rules.attributes`) that the saved side has, each with a value that prepares.
- **W**: the sum of their weights, added in declared order.
- **Each a in S**:
  - If the candidate has a value of the same comparison kind, `sim_a` is the comparison's similarity, with each kind's negatives unchanged (exact -0.8, loose -0.35, text -0.55, path -0.3, set -0.1).
  - Otherwise (the candidate lacks the attribute, it is secret, or it holds a value of another inferred kind), the contribution is reported as `similarity: null, score: 0`, and its weight still counts in W. That is similarity 0. I kept `null` rather than a literal 0 so that a report can still tell "absent" from "scored 0".
- `totalScore = round(Σ round(w_a · sim_a))`.
- `possibleScore = round(W)`. It is the same for every candidate.
- `normalizedScore = clamp(round(total / possible), -1, 1)`, or 0 when `possible` is 0.
- An attribute only the candidate has is never read.
- `contradicted` is unchanged.

**In the running (unchanged rule, kept on purpose).** A candidate that shares no same-kind weighted attribute with the saved side is neither best nor rival. This is in `match/prepared.ts`, as a local `sharesEvidence` that replaces the old `possibleScore <= 0` test, and in the index, where groups with no shared column are never listed.

D1 does not require this rule: such a candidate would just score 0. It matters only when `sameNodeAt - ambiguousWithin <= 0`. I kept it because it is documented behaviour and the test "matches nothing ... sameNodeAt 0" pins it. See open question 1.

## Each re-derived bound, and why the search is still exact

Notation: `least = sameNodeAt - ambiguousWithin`. "Shared" means the group's columns that the query also has, which are the saved attributes the candidate holds in the same kind.

1. **Miss values** (`candidate-column.ts`, `missOf`). Unchanged. Each one is a per-comparison bound on the similarity of a candidate that a column's search does not find. It does not depend on the denominator.
2. **Per-column ceilings** (`column-ceiling.ts`). Unchanged. A missing attribute adds 0 to the ceiling and 0 to the score, so `#reach`'s total over the shared columns still bounds the real total.
3. **The denominator the search uses** (`candidate-index.ts`, `#queries`). It now also returns `savedWeight`: the sum of `rules` weights over every weighted attribute `saved` has, in the scorer's order.
   - That includes attributes for which no column of the saved kind exists, which every candidate lacks.
   - Mutation M4 counted only attributes that have a column. It failed "a bar below 0".
4. **Reach** (`match/indexed.ts`). `reach = total_ceiling / possible + 0.002`.
   - `possible` is `scorePreparedEnvironmentNode(rules, saved, new Map()).possibleScore`, so it is exactly the rounded denominator that every full score uses.
   - It was `total / sharedWeight`. That is wrong both ways under D1: too high for positive totals, too low for negative ones. Mutation M2 put it back and failed "a wide margin".
   - Why it bounds the score: the real total is at most the ceiling total, because each column's ceiling is at least its similarity and rounding is monotone. So `normalized` is at most `ceiling / possible + 0.0005`, which the 0.002 slack covers. When `possible` is 0, every score is exactly 0, and reach is set to 0 + slack.
5. **Group rule** (`search-plan.ts`, `candidateSearchPlan(groups, columns, savedWeight, least)`).
   - A candidate reaches `least` if and only if `Σ_shared w·sim − least·W ≥ 0`. Each missing attribute enters as the constant `−least·w`.
   - `base = Σ_shared w·miss − least·W + allowance`. This replaces `Σ_shared w·(miss − least)`, which charged missing attributes nothing.
   - The rest of the rule is unchanged:
     - `base ≥ 0`: the whole group is visited.
     - A found column adds at most `gain = w·(1 − miss)`.
     - `base + Σ gains < 0`: the group is skipped.
     - Otherwise columns are set aside, costliest first, while `base + gains set aside < 0`.
   - A candidate that no remaining column finds has a difference of at most `base + gains set aside`, which is below 0. So it cannot reach `least`.
   - Mutation M1 put back the old base. It failed "a bar below 0" in `candidate-index.test.ts` and "a wide margin" in `indexed.test.ts`.
   - When `least > 0` the new base is lower than the old one, so the search prunes more: sparse groups are skipped. When `least < 0` the new base is higher, and missing attributes are treated as free.
6. **Rounding allowance**. Still `0.002·W + 0.002·(k+2)`, where k is the number of shared columns. W is now the saved weight, which is at least the old shared weight, so the allowance can only widen.
   - The derivation for an unfound candidate:
     - The plan guarantees `t − least·W + 0.002W + 0.002(k+2) < 0`, where t is the unrounded total.
     - The rounded total is at most `t + 0.0005(k+1)`: k rounded contributions plus the total. Missing contributions are exactly 0.
     - `possible` is within 0.0005 of W.
     - So `total' < (least − 0.002)·possible + 0.0005·|least − 0.002| − 0.0015(k+1) − 0.002`, which is below `(least − 0.002)·possible` for `|least − 0.002| < 7`.
     - Therefore `normalized ≤ least − 0.0015 < least − 0.0005`. That is what W2c's search must guarantee.
   - The out-of-range cases:
     - `least ≤ −0.8`: every miss is at least −0.8, so `base ≥ 0` and every group is visited whole.
     - `least > 1.003`: nothing can reach it, so skipping is correct.
   - Mutation M3 removed the `0.002·W` term. It failed the kiosk case of `candidate-index.test.ts`.
7. **Twins** (`identity-key.ts`). Unchanged. Equal prepared identities still score equally against any saved side under D1, because the score reads only the candidate's values for the saved side's attributes.
8. **Brute-force reference** (`ids/tests/brute-force-continuity.ts`). It is built on `matchPreparedEnvironmentNode`, so it uses the new formula by construction. Only its doc comment changed.

Mutation M5 re-ran W2c's "bounds miss set to 0" fault under D1. It was still caught, by "a bar below 0". Every mutation was restored, and `diff -r` against my post-change copy printed nothing.

## Test changes

- `rules/tests/rules.test.ts`: `runtimes: ["ledger"]` is now `runtime: "ledger"` (D3). No other fixture in `identity/` said `runtimes` (grep).
- `score/tests/score.test.ts`:
  - Replaced W2b's "divides by the weight both sides have" (70/70 = 1) with: a candidate lacking the saved handle scores 70/96 = 0.729, and its handle contribution is null with score 0.
  - Replaced "one low-weight attribute gets full marks" (10/10) with 10/96 = 0.104.
  - Added "adds nothing for an attribute only the candidate has" (55/55 = 1).
  - The shares-nothing case is now 0 over 96. Added the saved-side-has-nothing case (0 over 0).
  - The differing inferred kind is now 92/96 = 0.958.
  - The secret test is now 55/61 = 0.902.
- `match/tests/match.test.ts`:
  - Replaced "cannot tell the handle candidate from one without it" (was ambiguous). The candidate with the handle is now `matched` at 1, and the one without, alone, scores 55/81 = 0.679.
  - Replaced "a role-only candidate rivals the real node" (was ambiguous). The real node moved four rows is now `matched` at 0.877 beside the role-only candidate. Alone, the role-only candidate is `none` at 10/81 = 0.123. With a real node that has fallen below `sameNodeAt`, the answer is `none`; under W2b's formula it would have been the role-only candidate.
  - The margin test's close runner-up now carries the handle (0.947 against 1), so it still pins ambiguity within 0.2 and a match at 0.05. Without the handle it now loses by 0.374.
- `match/candidates/tests/candidate-index.test.ts`:
  - The in-the-running check is now an independent `sharesEvidence`, and it asserts that a non-sharing candidate is never listed.
  - Every third round is sparse: each attribute is present with probability ×0.35. A minimum count of sparse candidates must reach the bar.
  - Added a case with the bar at 0.
  - The high bar moved to 0.7/0.1 over 600 rounds. D1 makes reaching 0.7 rarer: 55 hits in 300 rounds before the change.
- `match/tests/indexed.test.ts`: every third round now uses sparse pools.
- Unchanged and passing: every acceptance-1 test.
  - Comparison kinds and secrets: `score.test`.
  - Stable ids, collision, changed label with enough evidence, the pinned short-label case, retired id, reordering, occurrence twins, and secret hashing: `ids.test`.
  - Ambiguity and undeclared or weight-0 attributes: `match.test` and `ids.test`.
  - The continuity property tests under seven rule sets, and `pairEnvironmentNodes` against the reference.

## Timings (temporary probe `ids/tests/w2d-probe.test.ts`, deleted)

The probe is W2c's workload: kiosk rules, `kioskNode(r_i, "button", "<salt> entry i word(i%10)", row i+1, handle)`. The figure is one `assign` of the second view, run under vitest, in milliseconds, with two runs each.

I ran the pre-D1 scoring files (`score-prepared`, `prepared`, `indexed`, `candidate-index`, `search-plan`, from a copy taken before my edits) back to back with the new ones. This machine was busier than in W2c's run: parallel workers were running checks.

| Workload | W2c reported, 3,000 | Pre-D1 code now, 500 / 1,500 / 3,000 | D1 code now, 500 / 1,500 / 3,000 |
| --- | --- | --- | --- |
| Total change (0 ids kept) | 267 / 272 | 171,126 / 257,255 / 500,515 | 177,123 / 262,278 / 451,471 |
| Relabel (all ids kept) | 363 / 373 | 134,96 / 299,286 / 570,642 | 218,90 / 303,277 / 592,541 |

D1 changed nothing measurable here, and the expected result was no change. Every node in this workload carries the same weighted attributes, so W equals W2b's shared weight. The gap from W2c's figures is machine load, not the code. I did not measure a sparse workload, where D1 should prune more for `least > 0`.

## Checks run and their results

1. `cd CORE/packages/fluxiq && pnpm.cmd exec vitest run src/runtime/environment-nodes/identity src/runtime/target-matching`
   - Final run, after the probe was deleted: `Test Files 16 passed (16)`, `Tests 81 passed (81)`.
   - The baseline before my edits was 77 of 78: only `rules.test.ts` failed, with `environment.invalid_runtime`.
   - `git -C CORE diff --stat -- packages/fluxiq/src/runtime/target-matching/tests packages/fluxiq/src/runtime/target-matching/fingerprinting/tests` printed nothing (exit 0).
2. `cd CORE && pnpm.cmd --filter fluxiq check`: exit 2. Four errors, all in W4b's `framework/environments/**`, none in my paths:
   ```
   src/framework/environments/evidence/evidence-runtime.ts(5,40): error TS2307: Cannot find module './action-tools.ts' or its corresponding type declarations.
   src/framework/environments/evidence/evidence-runtime.ts(9,40): error TS2307: Cannot find module './show-more-call.ts' or its corresponding type declarations.
   src/framework/environments/evidence/index.ts(2,15): error TS2307: Cannot find module './action-tools.ts' or its corresponding type declarations.
   src/framework/environments/evidence/index.ts(8,15): error TS2307: Cannot find module './show-more-call.ts' or its corresponding type declarations.
   ```
3. `cd CORE && node scripts/structure-audit.mjs`: exit 1, `structure-audit: 2 violation(s) across 2 rule(s).` 591 warnings, the same count W2b saw.
   - Both violations are in W7's `packages/client-gateway-websocket/src/environment-client/`:
     - `[as-never]` in `tests/create-environment-client.test.ts:53`;
     - `[failure-as-empty]` in `create-environment-client.ts:132`.
   - No finding or warning names `environment-nodes/identity`. The only `environment-nodes` line is the existing `view/: 18 source files` warning.
   - `git status --short .structure-baseline.json` printed nothing.
4. `grep -rniwE "pages?|sites?|urls?|dom|selectors?|click(s|ed|ing)?|browsers?|tabs?|scroll(s|ed|ing)?|elements?|xpath"` over `identity/`: no match (exit 1).
5. An extra check of a consumer outside my paths: `pnpm.cmd exec vitest run src/framework/environments/nodes src/framework/environments/targets` gave `Test Files 1 passed`, `Tests 3 passed`. W4b's `environmentNodeMatcher` and `resolve-saved` call `scoreEnvironmentNode` and `matchEnvironmentNode`.

## Not verified

- **W6's downstream equivalence test**, `domain/src/element-fingerprint/tests/core-identity-equivalence.test.ts`, was not re-run, because downstream is outside this brief. It pins three "differs" verdicts that come from the old formula. Under D1 they very likely change: `absent` now scores its share of the saved weight. That test needs re-running, and its pins may need updating.
- **A sparse 3,000-node workload** was not timed.
- **The rounding allowance** rests on a written derivation (above), the fractional-weight cases and the mutation run. There is no machine-checked proof.
- **`vitest related`** was not run.

## Open questions or contradictions found

1. **Candidates that share nothing are still excluded.** D1 does not speak to this. I kept W2b's rule: no same-kind shared attribute means not in the running. The lead may prefer to let such a candidate score 0. That would only change answers when `sameNodeAt − ambiguousWithin ≤ 0`. The index would then also have to visit groups that share no column.
2. **A missing attribute is reported as `similarity: null` (score 0, weight counted), not as a literal 0.** The arithmetic is D1's. W4b's matcher skips null contributions when it lists signals, which still reads correctly.
3. **A stale comment outside my paths.** The comment in `target-matching/attribute-comparison/calibration.ts` says the identity engine "charges nothing" for a missing attribute. That is still true of the total, but the missing weight now counts in the denominator. I could not edit that file; its owner may want to reword it.
4. **Fixtures with a wide margin.** With D1, a fixture's near-rival must share the saved side's attributes to stay within a 0.2 margin. The margin test was adjusted for this, as described under Test changes.

## Return contract

```text
Outcome: Done
Changed: identity/score/score-prepared.ts, identity/match/prepared.ts, identity/match/indexed.ts, identity/match/match.ts (doc), identity/match/candidates/candidate-index.ts, identity/match/candidates/search-plan.ts, identity/ids/tests/brute-force-continuity.ts (doc), identity/rules/tests/rules.test.ts, identity/score/tests/score.test.ts, identity/match/tests/match.test.ts, identity/match/tests/indexed.test.ts, identity/match/candidates/tests/candidate-index.test.ts
Validation: `pnpm.cmd exec vitest run src/runtime/environment-nodes/identity src/runtime/target-matching` -> 16 files, 81 tests passed; target-matching tests diff empty; `pnpm.cmd --filter fluxiq check` -> exit 2, 4 TS2307 errors all in W4b's framework/environments/evidence, none in identity; `node scripts/structure-audit.mjs` -> 2 violations, both in W7's client-gateway-websocket, baseline untouched; web-term grep -> no match
Not verified: W6 downstream equivalence test (likely changes under D1); sparse-workload timing; vitest related
Report: docs/working/environment-definition-plan/reports/phase1/w2d-saved-side-score.md
Notes: Score now divides by the saved side's weight; a missing attribute counts as 0, and sparse candidates no longer tie the true node.
Search bounds re-derived: base = Σ_shared w·miss − least·W_saved, reach = ceiling / possibleScore; mutations M1–M5 all caught.
3,000 nodes: 451–471 ms total change, 541–592 ms relabel; pre-D1 code on the same machine: 500–515 / 570–642 ms.
```
