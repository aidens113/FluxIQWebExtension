# W2c continuity cost: report

Worker: worker-heavy (Opus), task t1113, brief `briefs/phase1/w2c-continuity-cost.md`.
CORE = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`. Every path below is under `CORE/packages/fluxiq/src/runtime/environment-nodes/identity/`.

## Outcome

Done. Id continuity is no longer quadratic on the W2b workloads, and it makes the same decisions.

- **Speed.** At 3,000 nodes, a total change went from 8.3 s to 0.27 s, and a relabel from 18.5 s to 0.37 s. Growth is now close to linear (table below).
- **Same decisions.** A property test compares the new path with a brute-force reference and shows identical id maps, lookups and pairings. Mutation runs show the tests catch faults in every part of the search.
- **No cap.** Nothing limits the candidates visited, samples them, sets a time budget or skips the containment rule.

Not changed:
- `attribute-comparison/**`, `continuity.ts`, `ids.ts`, `score/**` and `record/**`.
- The public exports. `match/index.ts` still exports `EnvironmentNodeCandidateIndex` under the same name, with the same constructor and `ceilings(saved)`; it gains a `reachable` method. `matchIndexedEnvironmentNode` keeps its signature.

## Why it was quadratic

The cause was not only containment. Every query did a full pass over every candidate to compute ceilings, then fully scored every candidate whose ceiling cleared `sameNodeAt - ambiguousWithin`.

- **Total change.** The true pair scores 0.30, below 0.35, so no leader ever stopped the scan. Every candidate was scored in full on every query.
- **Relabel.** The character-mask containment ceiling let most texts through.
- **Identical nodes** (found while testing; not in the brief). Every twin was enumerated and scored on every query. This cost 5.2 s at 1,500 nodes before the twin change below.

## The index, and why it is an exact superset

`match/candidates/` replaces `match/candidate-index.ts`. For each query, `reachable(saved, least)` finds every candidate that could score `least = sameNodeAt - ambiguousWithin` or more, without reading the others. The existing bucketed scan in `indexed.ts` then runs unchanged on that set.

### 1. Per-attribute search (`candidate-column.ts`)

For each column (one attribute and one comparison kind), a search returns a superset of the candidates that can score above a known "miss" value. Every candidate the search misses scores at most `miss`, which follows from the comparison definitions in `attribute-comparison/**`:

| Kind | Search | Miss value |
| --- | --- | --- |
| `exact` | equal-value list | `contradicted` (-0.8) |
| `loose` | equal-value list | `against` (-0.35) |
| `text` | containment in both directions, plus word overlap of at least `text.floor` (0.35) | `text.against` (-0.55) |
| `path` | equal trimmed path, plus segment overlap of at least `path.floor` (0.5) | `path.against` (-0.3) |
| `set` | item overlap of at least `set.floor` (0.2) | `set.against` (-0.1) |
| `pairs` | candidates holding any asked pair | 0 |
| `bounds` | centres within the saved box's diagonal on both axes | `sizeShare` (0.3), because past the diagonal only the size share is left |

A found candidate scores at most 1.

How each search finds its candidates:

- **Containment is exact** (`text-containment.ts`, `text-automaton.ts`).
  - Texts inside the saved text come from an Aho-Corasick automaton over every distinct candidate text. It works on UTF-16 code units, the same units `String.includes` compares.
  - Texts that hold the saved text must hold every three-character run of it. So only the texts listed under its rarest run are checked with `includes`. A saved text of three characters or fewer is itself a run, and its list is exact.
  - Unit test: equal to brute force over 300 random pools on a tiny alphabet that includes astral characters.
- **Overlap** (`token-postings.ts`) uses size-aware prefix filtering.
  - For a candidate of `c` tokens against `s` saved tokens, an overlap of at least `t` needs at least `o = ceil(t(s+c)/(1+t))` shared tokens. Such a candidate shares at least one of any `s - o + 1` saved tokens.
  - The rarest tokens are probed, and only in postings for candidates of size `c`.
  - A `1e-9` epsilon can only lower `o`, so it can only widen the search.
  - Unit test: a superset of brute force at thresholds 0.2, 0.35, 0.5, 0.7 and 1.
- **Bounds** (`centre-bands.ts`) reads the narrower of the x and y bands around the saved centre. Centres are computed exactly as `bounds-closeness.ts` computes them.

### 2. Combining attributes (`search-plan.ts`)

This works like MaxScore retrieval.

1. Candidates are grouped by which columns they hold. Within a group, the shared attributes and the denominator `W` are fixed.
2. A candidate reaches `least` only if `sum(weight * (similarity - least)) >= 0` over the shared columns.
3. With every column missed, that sum is at most `base = sum(weight * (miss - least))`. Being found in a column adds at most `gain = weight * (1 - miss)`.
4. Decide per group:
   - If `base >= 0`, the whole group is visited.
   - If `base + sum(gain) < 0`, the group is skipped.
   - Otherwise, columns are set aside, costliest search first, while `base + sum(gains set aside) < 0`. Only the remaining columns are searched. A candidate none of them finds cannot reach `least`. Search cost only decides which columns run; it never affects correctness.
5. **Rounding.** Scores are rounded to thousandths at each contribution, at the total, at the possible score and at their ratio. So `base` also gets `0.002·W + 0.002·(k+2)`, where `k` is the number of shared columns. This covers rounding at any weight scale, and it only widens the search.
6. The search must find every candidate whose real normalized score is above `least - 0.0005`, since anything lower can neither win nor be a rival. It does, with room to spare.

### 3. Identical candidates (`identity-key.ts`, `indexed.ts`)

- Candidates whose prepared identities are equal are laid out once. The key is each weighted attribute's name, kind and compared value.
- Twins score identically against anything, so each distinct identity is scored once, by its first eligible position.
- A second eligible twin is an exact tie, which makes the answer ambiguous, as in the reference.
- With `allRivals: false`, an `ambiguous` answer lists at most the two twins found. This is already documented as "the rivals found so far", and continuity reads only the status. With the default `allRivals`, every eligible twin is listed, as before.

### 4. Ceilings

Each found candidate's ceiling uses the old formula (`column-ceiling.ts`), with shared-token counts computed exactly for that candidate. A test checks that `reachable`'s ceilings equal `ceilings()` for every listed candidate.

## Timing (temporary probe, deleted)

Setup:
- One `assign` of a second view, run under vitest on this machine.
- Kiosk rules. Each node is `kioskNode(r_i, "button", "<salt> entry i word(i%10)", row i+1, handle "<h>-i")`.
- "Total change": both the handle and the text are new. "Relabel": same handle, new text, so every key changes.
- My probe is not W2b's (W2b deleted it). On the old code it gave 8.3 s and 18.5 s at 3,000 nodes, where W2b reported 17 s and 35 s. The quadratic shape is the same.

| Workload | Old 500 | Old 1,500 | Old 3,000 | New 500 | New 1,500 | New 3,000 |
| --- | --- | --- | --- | --- | --- | --- |
| Total change (0 ids kept, both runs) | 275 ms | 1,683 ms | 8,336 ms | 113 / 153 ms | 191 / 253 ms | 267 / 272 ms |
| Relabel (all ids kept, both runs) | 459 ms | 3,582 ms | 18,451 ms | 111 / 168 ms | 160 / 170 ms | 363 / 373 ms |
| Identical nodes, same key | not measured | not measured | not measured | 29 / 50 ms | 47 / 53 ms | 93 / 100 ms |
| Identical nodes, key changed | not measured | not measured | not measured | 25 / 33 ms | 57 / 66 ms | 109 / 113 ms |

"New" gives two runs. The 500-node column includes JIT warm-up.

The identical-node rows were measured on the first version of the new index, before the twin change, but never on the original code: 605 ms at 500 and 5,200 ms at 1,500 (same key).

## Files (all under `identity/`)

- **Removed:** `match/candidate-index.ts`.
- **New source in `match/candidates/`:** `candidate-index.ts`, `candidate-column.ts`, `column-ceiling.ts`, `column-values.ts`, `search-plan.ts`, `identity-key.ts`, `text-containment.ts`, `text-automaton.ts`, `token-postings.ts`, `centre-bands.ts`, `hits.ts`, `index.ts`.
- **Modified:**
  - `match/index.ts`: exports `EnvironmentNodeCandidateIndex` from `./candidates/index.ts`.
  - `match/indexed.ts`: uses `reachable` and groups twins.
  - `match/tests/indexed.test.ts`: pools now include exact copies.
- **New tests:**
  - `match/candidates/tests/`: `candidate-index.test.ts`, `text-containment.test.ts`, `token-postings.test.ts`, `centre-bands.test.ts`.
  - `ids/tests/continuity.test.ts`: the property test.
  - `ids/tests/brute-force-continuity.ts`: support, the reference `pairEnvironmentNodes` built on `matchPreparedEnvironmentNode`.

## The property test (`ids/tests/continuity.test.ts`)

- **First test.** `vi.mock("../continuity.ts")` switches `ids.ts` between the real pairing and the brute-force reference. Each view is assigned on two `EnvironmentNodeIds`, and the test asserts that `[...ids]` is equal and that `lookup` is equal for every id given out, plus an unknown one.
  - Size: 12 runs × 5 views of 20 to 80 nodes, under 7 rule sets:
    - the kiosk rules;
    - a wide margin with a low threshold;
    - no margin;
    - a threshold below 0;
    - fractional weights;
    - position outweighing the rest;
    - ids from role and text alone.
  - Views include:
    - text changes: shared words, slices where one text holds the other, a word added, dropped or replaced, and case and spacing changes;
    - handles changed or lost;
    - moved boxes;
    - exact duplicates;
    - secret values that change;
    - removed and added nodes;
    - shuffles;
    - nested children.
- **Second test.** `pairEnvironmentNodes` against the reference directly over 40 view pairs. It asserts identical pairs, and that more than 50 of them were paired by score with a changed key.

**Mutation runs.** Each fault was applied alone and then restored; `cmp` confirmed the restore.

| Fault | Result |
| --- | --- |
| Text miss bound set too low | caught |
| Prefix filter one token short | caught |
| Containment search dropped | caught |
| Bounds miss set to 0 | caught |
| Centre band shrunk to a third | caught by `candidate-index.test.ts` and `centre-bands.test.ts`, not by the continuity test alone |
| Rounding allowance removed | caught by `candidate-index.test.ts` |
| Twins limited to one eligible | caught |
| Ambiguous expansion limited to the first twin | caught |
| `identity-key` ignoring path | caught by its unit test |
| `hasRival`'s twin shortcut removed | no failure: that shortcut only stops the scan early, so removing it changes no result |

## Commands run and observed results

1. `cd CORE/packages/fluxiq && pnpm.cmd exec vitest run src/runtime/environment-nodes/identity src/runtime/target-matching`: `Test Files 16 passed (16)`, `Tests 78 passed (78)`. This was the final run, after the probes were deleted.
2. `cd CORE && pnpm.cmd --filter fluxiq check`: exit 0. It printed only the build-cache line: `{"build-cache":"build","step":"fluxiq:check","reason":"no stamp; not stamped, because inputs changed while it ran (packages/fluxiq)",...}`. There were no type errors anywhere. "Inputs changed while it ran" is W4 editing at the same time.
3. `cd CORE && node scripts/structure-audit.mjs`: exit 1, `structure-audit: 6 violation(s) across 3 rule(s)`.
   - None is in my paths; every one is in W4's `framework/environments/**`:
     - `[as-never]` in `dispatch/dispatcher.ts:55`, `evidence/action-call.ts:65`, `recording/tests/recording-mapper.test.ts:24,37` and `tests/fake-client.ts:34,38`;
     - `[failure-as-empty]` in `recording/recorded-act.ts:22`;
     - `[statement-packing]` in `tests/fake-client.ts:27`.
   - No finding or warning names `environment-nodes/identity`. The only `environment-nodes` warning is the existing `view/: 18 source files`.
   - `git status --short .structure-baseline.json` printed nothing, so the baseline is untouched.
4. Web terms: `grep -rniwE "pages?|sites?|urls?|dom|selectors?|click(s|ed|ing)?|browsers?|tabs?|scroll(s|ed|ing)?|elements?|xpath"` over all of `identity/` found nothing (exit 1).

## Not verified

- The identical-node workload on the original code (see the timing note above). I did not put the old code back beside the new to measure it.
- `vitest related` was not run, and W6's web equivalence was not run.
- **Cases that are still linear per query, and so quadratic over a whole view.** In each one, those candidates can really match:
  1. **A whole group passes on misses alone** (`base >= 0`). Examples: a definition whose only weighted attributes are `bounds` or `pairs`, or a bar of `sameNodeAt - ambiguousWithin` far below 0.
  2. **A very short or very common saved text** (for example "a"). If text has to be searched, every text containing it is a real containment candidate.
  3. **Many distinct nodes that all score close to one another.** They are real rivals.
  4. **Many identical twins.** `eligibleOf` walks a twin class past taken members. These are cheap reads, measured at 100 ms for 3,000 twins.
- **Memory.** The text index keeps every one- to three-character run of each distinct text, about three times the total text length, plus the automaton. It was not measured on long texts.
- **The rounding allowance** comes from a written derivation, and two tests support it: the fractional-weight cases and the mutation run. There is no formal proof.

## Open questions or contradictions found

1. **The fix goes beyond the containment rule W2 and W2b blamed.** The full ceiling pass and full scoring with no leader cost as much, and so did identical twins. All three are fixed, and containment is kept exactly.
2. **`ambiguous` with `allRivals: false` now lists at most two of a set of identical twins.** That is within its documented meaning, and continuity reads only the status. With the default, the lists are unchanged.
3. **A new public method.** `EnvironmentNodeCandidateIndex.reachable` exists, and its return type `EnvironmentNodeCandidateReach` is not exported from the public barrel. W4 does not use the index, as far as my grep shows: its only users are `continuity.ts`, `indexed.ts` and tests.
4. **W4's audit failures** (listed under check 3) will block the structure audit until W4 resolves them.

## Return contract

```text
Outcome: Done
Changed: identity/match/candidates/** (new), identity/match/candidate-index.ts (removed), identity/match/index.ts, identity/match/indexed.ts, identity/match/tests/indexed.test.ts, identity/ids/tests/continuity.test.ts (new), identity/ids/tests/brute-force-continuity.ts (new)
Validation: `pnpm.cmd exec vitest run src/runtime/environment-nodes/identity src/runtime/target-matching` -> 16 files, 78 tests passed; `pnpm.cmd --filter fluxiq check` -> exit 0, no type errors; `node scripts/structure-audit.mjs` -> 6 violations, all in W4's framework/environments/**, none in identity, baseline untouched; web-term grep -> no match
Not verified: old-code timing on the identical-node workload; vitest related; W6 web equivalence; memory of the text index on long texts
Report: CORE-paired DS/docs/working/environment-definition-plan/reports/phase1/w2c-continuity-cost.md
Notes: 3,000 nodes: total change 8.3 s -> 0.27 s, relabel 18.5 s -> 0.37 s, identical twins about 0.1 s.
The search is exact (containment automaton, run index, size-aware prefix filter, centre bands, MaxScore-style plan); a property test matches brute force.
Remaining linear-per-query cases are ones where every candidate could really match (listed under Not verified).
```
