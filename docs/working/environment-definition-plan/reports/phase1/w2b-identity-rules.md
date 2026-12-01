# W2b identity engine on the new shapes: report

Worker: worker-heavy (Opus), task t1113, brief `briefs/phase1/w2b-identity-rules.md`.
CORE = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`, FLUX = `CORE/packages/fluxiq`, paths below are under `FLUX/src/runtime/`.

## Outcome

Done. The identity engine now runs on the new contracts:

- All node data is read from `attributes`.
- Weight and compare come from the definition's `attributes` table.
- `identity` supplies only `idFrom`, `sameNodeAt` and `ambiguousWithin`.
- Secrets are the per-node `secret` attribute names.

Results:

- Identity and target-matching tests: 55 of 55 pass.
- Target-matching test folders: unchanged.
- `tsc` across the whole package: clean, `view/**` included.
- Structure audit: passes, with no baseline growth.

I did not edit `matcher.ts` or `attribute-comparison/**`; they needed no change. Their working-tree diff is W2's.

## Signatures (all exported from `environment-nodes/identity/index.ts`, so also from `fluxiq/automation`)

```ts
type EnvironmentNodeRules = { environmentId: string; attributes: EnvironmentNodeAttributes; identity: EnvironmentNodeIdentity };
function environmentNodeRules<A extends EnvironmentActions>(environment: Environment<A>): EnvironmentNodeRules;
function environmentNodeWeightedAttributes(attributes: EnvironmentNodeAttributes): ReadonlyArray<{ name; weight; declaration }>; // weight > 0 only, declared order, cached per attributes object

type EnvironmentNodeIdentityRecord = { attributes: EnvironmentNodeAttributeMap };   // was { role?, text?, value?, attributes }
type EnvironmentNodeIdentitySource = EnvironmentNode | EnvironmentNodeIdentityRecord;
function environmentNodeIdentityRecord(rules, node): EnvironmentNodeIdentityRecord;
function environmentNodeIdentityValue(source, name): EnvironmentNodeAttributeValue | undefined; // a name in node.secret reads as absent

function scoreEnvironmentNode(rules, saved, candidate): EnvironmentNodeScore;     // same EnvironmentNodeScore shape; possibleScore's meaning changed (below)
function matchEnvironmentNode<N>(rules, saved, candidates: readonly N[]): EnvironmentNodeMatch<N>;
new EnvironmentNodeIds(rules)  // .rules, .assign(view), .lookup(id) unchanged
function environmentNodeKeyParts(rules, node): string[];                          // [environmentId, ...idFrom canonical]
function pairEnvironmentNodes(rules, current, previous);
prepareEnvironmentNodeIdentity(rules, source); scorePreparedEnvironmentNode(rules, saved, candidate, detail?);
matchPreparedEnvironmentNode(rules, saved, candidates); new EnvironmentNodeCandidateIndex(rules, candidates);
matchIndexedEnvironmentNode(rules, saved, index, eligible, options?);
// unchanged: ENVIRONMENT_NODE_IDENTITY_DEFAULTS, compareEnvironmentNodeAttribute, ENVIRONMENT_NODE_COMPARISON_CALIBRATION, mintEnvironmentNodeId, environmentViewNodes, environmentNodeScoreLeads
```

`EnvironmentNodeCandidateIndex.ceilings(saved)` now returns `{ totals, weights }` instead of one `Float64Array`. `weights` is each candidate's shared weight, which is exactly its `possibleScore`.

## What changed and why (file map)

All paths are under `environment-nodes/identity/`.

**New: `rules/`**
- `rules.ts`: the type.
- `environment-rules.ts`: `environmentNodeRules`.
- `weighted-attributes.ts`: the attributes with a weight above 0, in declared order. A missing weight, a weight of 0 and a non-finite weight all count as not used.
- `index.ts`
- `tests/rules.test.ts`: reads `environmentNodeRules` off a real `defineEnvironment`.

**`record/`**
- `record.ts`: the record keeps every attribute the node sent, declared or not. It never keeps `ref`, a name listed in `secret`, or a null or undefined value. List and map values are copied.
- `identity-value.ts`: a secret name reads as absent. The old `role`/`text`/`value` special cases are gone.

**`score/`**
- `prepared-identity.ts`: prepares only weighted attributes. Each one uses `environmentNodeAttributeCompare(declaration, value)` from contracts, which is the declared compare or the one inferred from that node's own value.
- `score-prepared.ts`: the new formula (next section).
- `score.ts`: takes `rules`.

**`match/`**
- `prepared.ts` and `match.ts`: take `rules`. A candidate that shares no weighted attribute is excluded entirely; it is neither the best nor a rival. Without this, a candidate with no evidence would score 0 and could "match" when `sameNodeAt` is 0, or act as a rival.
- `candidate-index.ts`:
  - Columns are now per (attribute, comparison kind). Inferred compares let one attribute hold several kinds, for example a number on one node and a string on another.
  - It also measures each candidate's shared weight exactly.
- `indexed.ts`:
  - Reach is the ceiling total divided by that candidate's own shared weight.
  - Reach is negative infinity when the shared weight is 0.
  - A saved side with nothing weighted returns `none` at once.

**`ids/`**
- `key-parts.ts`: the key is `[environmentId, ...idFrom]`. There is no role part. An absent or secret `idFrom` value is `""`.
- `continuity.ts`: within one shared key, the rules drop only the `idFrom` attributes, since role is no longer special. Collision, occurrence and retirement rules are as W2 built them.
- `ids.ts`: the constructor takes `rules`, exposed as `.rules`.
- `index.ts` barrel: adds `rules/`.

**Tests**
- `tests/kiosk-identity.ts` is replaced by `tests/kiosk-rules.ts`. That fixture covers:
  - all seven compares, four of them inferred: text and value from a string, area from a box, tags from a list, traits from a map, count from a number;
  - `note`, which has no weight;
  - `hint`, which has weight 0.
- Rewritten: `record.test.ts`, `score.test.ts`, `match.test.ts`, `indexed.test.ts` and `ids.test.ts`.
- The property test now mixes numbers and strings in `count` and adds undeclared and weightless attributes.

## What the formula change did

The score is now the sum of weight × similarity over the weighted attributes both sides have, divided by the sum of those weights. "Have" means comparable. An attribute that is absent, secret, or holds a value of a different inferred kind on either side changes neither the total nor the possible score.

These are the concrete differences from W2's choice, which divided by every weighted attribute the saved side carries. Each one is pinned by a test.

1. **A candidate that lacks the saved handle but agrees on the rest scores 1.0.** W2 scored this 66/92 = 0.72. So the candidate with the handle and the one without it tie, and the match is refused as `ambiguous`. Missing evidence no longer separates candidates. The total score still ranks the evidence-rich one first in `nodes`.
2. **A candidate sharing one low-weight attribute scores 1.0.** For example, `{ role: "button" }` against the full saved "Pay now" button scores 10/10 = 1. W2 scored it about 0.10, which was `none`.
   - Under the default `ambiguousWithin` of 0.2, such a candidate makes any true match scoring below about 0.8 ambiguous. Measured: the real button moved four rows scores 0.877 (71.067/81), and next to the role-only candidate the result is `ambiguous`. Alone, it is `matched`.
   - Such a candidate can never win outright over a true node scoring 1.0; at best it ties.
   - If the true node is below `sameNodeAt`, a sparse candidate that agrees on its one attribute can be the `matched` result. That is the false-match hazard of this formula.
3. **`sameNodeAt` and `ambiguousWithin` now apply to agreement on shared evidence, not to the amount of evidence.** No threshold value distinguishes "agrees on little" from "agrees on everything".
   - Ties rank by `totalScore`, which favours more evidence, but ambiguity is decided on the normalized lead alone.
   - When every node carries the same attributes, as in the kiosk fixture and the ids tests, the new denominator equals W2's, so those decisions are unchanged.
4. **Inferred kinds that differ count for nothing.** A `count` of 3 on one side and "3" on the other adds to neither total nor possible. An environment that wants these compared should declare `compare`.

## Commands run and observed results

1. `cd FLUX && pnpm.cmd exec vitest run src/runtime/environment-nodes/identity src/runtime/target-matching`
   - Final run: "Test Files 11 passed (11), Tests 55 passed (55)".
   - The first run had one failed suite. `rules.test.ts` imported `zod`, which `fluxiq` does not depend on. I switched it to `actions: {}`.
   - `git -C CORE diff --stat -- packages/fluxiq/src/runtime/target-matching/tests packages/fluxiq/src/runtime/target-matching/fingerprinting/tests` printed nothing.
2. `cd CORE && pnpm.cmd --filter fluxiq check`
   - Exit 0. It printed only the build-cache line: `{"build-cache":"build","step":"fluxiq:check","reason":"no stamp; ..."}`.
   - There were no type errors, in my paths or in `view/**`.
3. `cd CORE && node scripts/structure-audit.mjs`
   - Output: `structure-audit: passed (591 warning(s), 1747 baselined)`. That matches W2's counts.
   - No warning names `environment-nodes/identity` or `attribute-comparison`. The only `environment-nodes` warning is `view/: 18 source files`, which is W3b's.
   - `.structure-baseline.json` is untouched.
4. Web-term grep over `environment-nodes/identity` and `target-matching/attribute-comparison`: `grep -rniwE "pages?|sites?|urls?|dom|selectors?|click…|browsers?|tabs?|scroll…|elements?|xpath"` found nothing (exit 1).
5. Temporary scale probe, written under `ids/tests/` and then deleted. Each figure is one `assign` of a second view, run under vitest. Every node has a handle; texts are `"<salt> entry N wordM"`.

| Scenario | 500 nodes | 1,500 nodes | 3,000 nodes |
| --- | --- | --- | --- |
| Total change: handle and text both new | 0.6 s | 5.4 s | 16.8 s |
| Relabel: same handles, new text, so every key changes | 1.1 s | 8.6 s | 35.4 s |

In the relabel scenario every node kept its id (3,000 of 3,000).

## Not verified

- No baseline on the same workload. W2's files are untracked and were overwritten, so I could not run W2's code against my probe. My numbers are far above W2's 2 to 4 s at 3,000, but the workloads differ: my texts share words and have similar character sets, so the containment ceiling (0.82) lets almost every pair through to full scoring.
- Whether the formula change itself slowed continuity. Reasoning only: when every node carries the same weighted attributes, the new denominator equals W2's, so pruning is unchanged. When nodes are sparse, the new reach is higher and pruning is weaker.
- `vitest related` was not run, per the brief.
- W6 web-fixture equivalence was not run.

## Open items for the lead

1. **The formula's false-match exposure** (items 2 and 3 above): a candidate that agrees on one cheap attribute ties a perfect match and can win when the true node scores below `sameNodeAt`. I invented no alternative. Environments can reduce the exposure by giving their cheap attributes low weight relative to the margin, but cannot remove it.
2. **Continuity cost (W2's open item, restated).** Continuity is still quadratic whenever text containment cannot be ruled out. On a dense, similar 3,000-node view it now measures 17 s for a total change and 35 s for a full relabel. The fix W2 named still stands: a substring index for containment, or a decision that continuity may ignore containment. Real node counts from phase 2 are needed. I did not cap or prune anything to hide this.
3. **Changed label (W2's finding, restated).** Pinned in the test "keeps a short changed label's id only when its path and position outweigh the label".
   - Under the kiosk weights (text 24), "Total 12.50" changing to "Total 14.00" with no handle scores 0.324. That is below 0.35, so the node gets a new id and the old one is retired. The number is unchanged from W2, because neither side has the handle.
   - With text weighted 8, the same change keeps its id.
   - "Total due 12.50" changing to "Total due 14.00" keeps its id under the kiosk weights.
   - So "a changed label keeps its id" depends on the declaration giving path and bounds enough weight relative to the label.
4. **Inferred compares are per value** (item 4 above). Mixed-type values of an undeclared-compare attribute are ignored for matching. That follows the brief's per-value rule; the lead may prefer inferring from the saved side.
5. **The record ignores `rules`.** `environmentNodeIdentityRecord` takes `rules` (as `_rules`) for a uniform entry, but the record does not depend on the declarations, by design.

## Return contract

```text
Outcome: Done
Changed: FLUX/src/runtime/environment-nodes/identity/** (new rules/, record/, score/, match/, ids/ rewritten; tests/kiosk-identity.ts replaced by tests/kiosk-rules.ts; tests rewritten)
Validation: `pnpm.cmd exec vitest run src/runtime/environment-nodes/identity src/runtime/target-matching` -> 11 files, 55 tests passed; target-matching tests diff empty; `pnpm.cmd --filter fluxiq check` -> exit 0, no errors; `node scripts/structure-audit.mjs` -> passed (591 warning(s), 1747 baselined)
Not verified: vitest related (per brief); W6 web equivalence; continuity cost against W2's code on the same workload (W2's untracked files were overwritten)
Report: DS/docs/working/environment-definition-plan/reports/phase1/w2b-identity-rules.md
Notes: The new formula scores a candidate sharing only one cheap attribute at 1.0, so it ties or rivals the true node; pinned in tests.
Continuity measured 17 s (total change) and 35 s (relabel) at 3,000 similar nodes; still quadratic through text containment.
matcher.ts and attribute-comparison/** needed no change.
```
