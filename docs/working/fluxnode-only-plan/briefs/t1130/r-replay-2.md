# Brief r2 (worker-heavy): finish r-replay

**Read first:** `_rules.md`, then `r-replay.md` (its goal, owned paths and acceptance bind you). Worker r was cut off by a login expiry with no report. It left `answer-first/completion/states-held.ts` (new), an edit in `completion/check.ts` (a state a whole replay found already shown is evidence as a landed act is), and `service/fluxnode/tests/already-done/tests/{already-done.test.ts,hold-lane.ts}`. It was cut while mutating the line to show the red: `check.ts` held `(true || ...)`, which the supervisor removed. Treat the work as a claim: review the design, not only the tests.

**Check in particular**
1. The counted steps are only those a replay skipped because the client said the asked state is shown. A skip for another reason, or a replay that stopped short, counts nothing.
2. With no developer check and `judge: "off"`, does a replay whose only act was skipped end `achieved` with nothing confirming it? State what decides it and whether that is right: a state is never taken for granted where nothing checks.
3. With `judge: "auto"` and no check, what happens on this replay? The item says it "must return the result with zero model calls". If existing replay rules (`replay-stands.ts`) let a proven Flow's replay stand unjudged, make the proof cover that case; if not, say exactly why.
4. A task with rows as well as an act, where the act is already done.

**Then** show the red by running the proof with your one-line mutation, restore it (confirm with `git diff`), run all of `r-replay.md`'s acceptance, including the Core rebuild and both downstream proofs, and write its "For environment phase 2" section.

**Report:** `docs/working/fluxnode-only-plan/reports/t1130/r-replay.md`. Other workers (s2, p1b, p2) edit disjoint Core files at the same time.
