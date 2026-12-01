# W2 identity engine: report

Worker: worker-heavy (Opus), task t1113, brief `briefs/phase1/w2-identity.md`.

## Outcome

Done, with one deviation from the brief's file placement that the brief's own tests force (below), and one open performance item with measurements.

- Core now has a weight-declared identity engine for environment nodes under `packages/fluxiq/src/runtime/environment-nodes/identity/`, exported from `fluxiq/automation`.
- `createElementMatcher` is rebuilt on the same comparisons. All existing target-matching tests pass unchanged (`git diff --stat` on both `tests/` folders is empty).
- **Deviation: where the comparisons live.** The seven comparison kinds and their constants live in `runtime/target-matching/attribute-comparison/`, not in `identity/`. `identity/` re-exports `compareEnvironmentNodeAttribute` and the constants. The reason is `target-matching/fingerprinting/tests/index.test.ts` ("reaches only the neutral matching owner outside its compatibility directory"). It fails if any module reachable from the fingerprinting subpath sits outside `src/runtime/target-matching/`. `createElementMatcher` is reachable from that subpath, so it cannot import from `runtime/environment-nodes/`. The brief requires both the rebuild and unchanged tests, and this placement is the only way to meet both. There is still one implementation of every comparison: identity scoring, the ids, continuity and `createElementMatcher` all call it. When phase 3 renames target-matching, the kernel can move into `identity/` and the boundary test's owner can widen.

## Exports (from `runtime/environment-nodes/index.ts` -> `identity/index.ts`; also `fluxiq/automation`)

Required:
- `ENVIRONMENT_NODE_IDENTITY_DEFAULTS: { sameNodeAt: 0.35, ambiguousWithin: 0.2 }`
- `compareEnvironmentNodeAttribute(compare: EnvironmentNodeCompare, saved: unknown, candidate: unknown): number | null`
- `type EnvironmentNodeIdentityRecord = { role?: string; text?: string; value?: string; attributes: Record<string, EnvironmentNodeAttributeValue> }`
- `environmentNodeIdentityRecord(identity: EnvironmentNodeIdentity, node: EnvironmentNode): EnvironmentNodeIdentityRecord`
- `scoreEnvironmentNode(identity, saved: EnvironmentNodeIdentitySource, candidate: EnvironmentNodeIdentitySource): EnvironmentNodeScore`, where `EnvironmentNodeScore = { normalizedScore; totalScore; possibleScore; contradicted: boolean; contributions: EnvironmentNodeAttributeContribution[] }` and a contribution is `{ attribute; compare; weight; similarity: number | null; score }`.
- `matchEnvironmentNode<N extends EnvironmentNodeIdentitySource>(identity, saved, candidates: readonly N[]): EnvironmentNodeMatch<N>`, which returns `{ status: "matched"; node; score } | { status: "ambiguous"; nodes; scores } | { status: "none"; best?: { node; score } }`.
- `class EnvironmentNodeIds` with `new EnvironmentNodeIds({ environmentId, identity })`, `assign(view: EnvironmentView): ReadonlyMap<EnvironmentNode, string>` and `lookup(id): { status: "current"; node } | { status: "retired" } | { status: "unknown" }`.

Extra (allowed):
- `EnvironmentNodeIdentitySource = EnvironmentNode | EnvironmentNodeIdentityRecord`
- `environmentNodeIdentityValue(source, name)`: reads role, text, value or an attribute; a secret value reads as absent.
- `ENVIRONMENT_NODE_COMPARISON_CALIBRATION`
- `prepareEnvironmentNodeIdentity`, `scorePreparedEnvironmentNode`, `matchPreparedEnvironmentNode`
- `EnvironmentNodeCandidateIndex`, `matchIndexedEnvironmentNode`, `environmentNodeScoreLeads`
- `environmentNodeKeyParts`, `mintEnvironmentNodeId`, `environmentViewNodes`, `pairEnvironmentNodes`

## Semantics decided here

- **Missing attributes.** An attribute missing on either side adds 0 to the total, as the plan says. `possibleScore` is the weight of every declared attribute the saved side carries. So a candidate that lacks one still has a lower `normalizedScore`. Without this, a candidate matching only a low-weight role would score 1.0. An attribute only the candidate carries counts for nothing.
- **This differs from the web scorer.** The web scorer charges a negative score when the candidate lacks an attribute; those values are kept in `CALIBRATION.absent`. W6 should expect differences from this.
- **`contradicted`** is information only. It does not veto a match. A veto would refuse every target whose `exact` id is generated afresh on each load, and the web scorer does not veto either.
- **`matchEnvironmentNode` refuses rather than guesses:**
  - It returns `none` when the best is below `sameNodeAt`, or when the saved side carries nothing declared.
  - It returns `ambiguous` when any other candidate is within `ambiguousWithin` of the best. An exact tie is always ambiguous, even with a margin of 0.
  - The lead is compared at 3-decimal precision, so `1.0 - 0.8` counts as a lead of 0.2. The web resolver's raw float subtraction would call that case ambiguous.
  - Ranking is by normalized score, then total score, then input order.
- **Ids:**
  - An id is `n` plus the first 4 or more base32 characters of `environmentNodeKeyDigest([environmentId, role, ...idFrom])`. Each part is a type-tagged canonical string (`s:`, `n:`, `b:`, `l:`, `o:` with sorted keys). An absent value and a secret value are both `""`.
  - The k-th repeat of a key in one view appends `#k`.
  - Minting lengthens the id one character at a time while it collides with any id already given out this run, retired ids included. Past the 52-character digest it salts the key and hashes again.
  - A node that disappears and then returns gets a new, longer id, so a retired id never comes back.
- **Continuity** (`pairEnvironmentNodes`):
  1. A key held by exactly one node in each view keeps its id.
  2. Several nodes sharing a key are paired by score, using only the declared attributes the key does not already fix. Their role and `idFrom` values are equal by construction, so they carry no information. What scoring cannot tell apart is paired in occurrence order.
  3. Remaining nodes are scored against the previous view's unpaired nodes. A pair inherits the id only if the match is unambiguous in both directions (new to old and old to new) and at or above `sameNodeAt`.
  4. Unpaired previous ids are retired for the rest of the run.

## File map (all new unless marked)

`packages/fluxiq/src/runtime/`:

- `environment-nodes/index.ts`: `export * from "./identity/index.ts";` only.
- `environment-nodes/identity/`:
  - `index.ts`
  - `defaults.ts`
  - `record/`: `record.ts`, `identity-value.ts`, `index.ts`
  - `score/`: `prepared-identity.ts`, `score-prepared.ts`, `score.ts`, `index.ts`
  - `match/`:
    - `prepared.ts`: the reference rule over every candidate.
    - `match.ts`: the public API on top of `prepared.ts`.
    - `candidate-index.ts` and `indexed.ts`: the same rule, scoring only candidates whose ceiling could matter.
    - `score-lead.ts`, `index.ts`
  - `ids/`: `ids.ts` (the class), `continuity.ts`, `key-parts.ts`, `mint.ts`, `view-nodes.ts`, `index.ts`
  - Tests:
    - `tests/defaults.test.ts`
    - `tests/kiosk-identity.ts`: fixture for a made-up kiosk environment.
    - `record/tests/record.test.ts`, `score/tests/score.test.ts`, `match/tests/match.test.ts`
    - `match/tests/indexed.test.ts`: a property test that the indexed match equals the reference.
    - `ids/tests/ids.test.ts`
- `target-matching/attribute-comparison/`:
  - `calibration.ts`, `prepared-attribute.ts`, `compare.ts`, `compare-prepared.ts`
  - `text-similarity.ts`, `path-similarity.ts`, `set-overlap.ts`, `shared-overlap.ts`, `pairs-share.ts`, `bounds-closeness.ts`
  - `similarity-floor.ts`, `normalized-text.ts`, `index.ts`
  - `tests/compare.test.ts`
- `target-matching/matcher.ts` (modified): its comparisons now call the kernel; aggregation, reasons, metadata and signal order are unchanged.
- `framework/automation-service/public/index.ts` (modified): the one added line.

## Constants (source: FluxIQWebExtension `domain/src/element-fingerprint/matcher.ts` unless noted)

| Constant | Value | Source line |
| --- | --- | --- |
| `sameNodeAt` default | 0.35 | `apps/extension/src/content/identity/score.ts:137` (`TARGET_SCORE_FLOOR`) |
| `ambiguousWithin` default | 0.2 | `apps/extension/src/content/identity/score.ts:146` (`TARGET_SCORE_MARGIN`) |
| matched at | 0.78 | 66 |
| text: containment | 0.82 | 277 |
| text: floor / against / reported exact | 0.35 / -0.55 / 0.92 | 186 |
| exact: contradicted | -0.8 | 198 |
| loose: against | -0.35 | 215 |
| path: floor / against | 0.5 / -0.3 | 225 |
| path: separators | `/[\s>/.[\]()=:]+/` | 285 |
| set: floor / against | 0.2 / -0.1 | 244 |
| pairs: share | matches / asked | 255 |
| bounds: distance / size shares | 0.7 / 0.3 | 269 |
| absent (field matcher only): exact, loose, text, path, set, pairs, bounds | -0.1, -0.25, -0.45, -0.25, -0.1, -0.2, -0.15 | 197, 212, 182, 221, 240, 251, 261 |

## How `createElementMatcher` maps onto the engine

| Signals | Comparison |
| --- | --- |
| `visibleText`, `accessibleName`, `label` | `text` |
| `id`, `testId`, `automationId`, `entityId`, `statePath` | `exact` |
| `role`, `entityKind` | `loose` |
| `queryPath` | `path` |
| `bounds` | `bounds` (via `environmentNodeBoundsCloseness`, which also gives its metadata) |

- A candidate that lacks a signal is charged `CALIBRATION.absent[kind]`, as before.
- `matchedSignals` uses `CALIBRATION.matchedAt`.
- The visibility bonus, `aggregateElementFingerprintScore`, the weights and the order are untouched.

**Equivalence measured.** A temporary test (since deleted) scored 20,000 random fingerprint/candidate pairs through the old and new matcher, and the results were JSON-identical whenever `queryPath` held none of `> [ ] ( ) = :`. With those characters scores differ, because Core's old path split was `/[\s/.]+/` and the generalized one is the web scorer's (line 285). This is the only behaviour change to `createElementMatcher`.

## Commands run and observed results

1. `cd FLUX && pnpm.cmd exec vitest run src/runtime/environment-nodes src/runtime/target-matching`: 13 files passed, 61 tests passed. This includes W3's view tests that were present at the time.
   - `git -C CORE diff --stat -- packages/fluxiq/src/runtime/target-matching/tests packages/fluxiq/src/runtime/target-matching/fingerprinting/tests` printed nothing.
2. `cd FLUX && pnpm.cmd exec vitest related --run src/runtime/target-matching/matcher.ts <every attribute-comparison/*.ts>`: see the addendum below.
3. `cd CORE && pnpm.cmd --filter fluxiq check` (tsc over the whole package, W3's `view/**` included): no errors. The first run showed 2 type errors in my own `match/tests/indexed.test.ts`; I fixed them and re-ran clean.
4. `cd CORE && node scripts/structure-audit.mjs`: `structure-audit: passed (591 warning(s), 1747 baselined)`.
   - The first run failed `[naming]` because three files shared the `match-` prefix. I renamed them to `prepared.ts` and `indexed.ts`.
   - `.structure-baseline.json` was not touched.
5. Web-term check: `grep -rniwE "pages?|sites?|urls?|dom|selectors?|click…|browsers?|tabs?|scroll…|elements?|xpath"` over every new file found nothing (exit 1).

## Not verified

- W6 equivalence on the web scorer's own fixtures (W6's job). Two differences to expect:
  - Missing candidate attributes now add 0 instead of a negative score.
  - The web scorer's URL comparison and visibility bonus have no compare kind here.
- **Continuity cost at scale, measured but not solved.** The plan requires every new node whose key changed to be scored against every unmatched previous node. Measurements with plain `node`, one 3,000-node view replaced by another:
  - Index ceilings: about 230 ns per candidate. That is about 2 s for a total change, and about 4 s when every node also matches back (forward plus backward checks).
  - About 0.5 s at 1,500 nodes. Under 0.1 s at 500 nodes or for small changes.
  - The first version took 25 s at 1,500 nodes. Preparing values once, a token index, and a ceiling pass that is exact apart from text containment brought it down to these figures. A property test pins the new path to the reference result.
  - Why it is still quadratic: the text comparison's containment rule (0.82 when one text contains the other, even with no shared word) means no shared token proves a pair cannot match, so every candidate must be visited once.
  - Making it sub-linear needs either a substring index for containment or a decision that continuity may ignore containment. That decision belongs to the lead. Phase 2's recorded pages should give the real node counts.
- No live or runtime wiring (that is W4's job).

## Open questions or contradictions found

1. The brief places the engine in `identity/**` and also requires `createElementMatcher` rebuilt on it with unchanged tests. `fingerprinting/tests/index.test.ts` makes those two incompatible. I resolved this as described under Outcome. The phase 3 rename should move the kernel and update that test.
2. Plan wording versus the web scorer on missing attributes ("adds nothing" against a negative charge). I followed the plan; W6 will measure the effect.
3. With the web calibration, a short label whose only word changes and that has no stable `exact` attribute does not keep its id. For example, "Total 12.50" to "Total 14.00": text similarity is 1/3 below the 0.35 floor, which gives -0.55, and the normalized score is 0.32, below 0.35. "Total due 12.50" to "Total due 14.00" does keep its id, and so does any label with a matching handle. The plan's "a changed counter or label keeps its id" therefore holds only when the identity declares enough other evidence.

## Addendum: check 2 result

Check 2 was not completed. Two runs of `pnpm.cmd exec vitest related --run src/runtime/target-matching/matcher.ts <every attribute-comparison/*.ts>`:

1. A first run in the background ran past 10 minutes. It exited 0, but my output filter captured no summary line from it, so I cannot say it passed.
2. A second run under `timeout 590` was killed (exit 124) after printing only the `RUN v2.1.9` banner.

`matcher.ts` is imported by most of the runtime, so `related` selects a very large set of tests. No vitest processes were left running afterwards.

The tests that cover the changed files do pass (check 1, 61/61):
- the matcher and fingerprinting tests
- the new comparison, score, match and ids tests
- the property test that the indexed match equals the reference

Two other measurements also support the change:
- the 20,000-pair old-versus-new equivalence of `createElementMatcher`
- the whole-package `tsc` run, which was clean
