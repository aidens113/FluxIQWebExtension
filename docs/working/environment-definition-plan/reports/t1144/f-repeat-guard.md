# f-repeat-guard (t1144)

## Outcome
Done. Source fixed, test untouched.

## Cause
`packages/fluxiq/src/runtime/llm/decision-handlers/completion.ts` (~line 97). Removing the dead `answerability` fact (c2-answerability) deleted `const answered = attempt.answerability ? {answerability} : {}` and its use as the third argument of `context.unusable(...)`. That argument was always an object (`{}` when no answerability), and `unusable` in `evidence-loop.ts` (lines ~284-299) uses `transition !== undefined` as the hidden marker for "this is a refused completion" (vs a refused decision, which passes none). With the argument gone the refused completion was treated as an ordinary refused decision: `noProgress.completionRefused` was not called, `sameDraftRefusedAgain` was always false, so the loop never caught a completion refused again over the same draft; the steer fell on `core.run_flow` instead.

## Fix
`completion.ts`: pass `{}` explicitly as the transition, with a comment saying why the (even empty) transition is the marker. Behaviour restored to HEAD's exactly. No cap, no special case; test unchanged.

## Proof (bisect by swapping HEAD versions in, files backed up under scratchpad `t1144-f/`)
- Full current tree: target test fails (run `t1144-f-one`).
- All 66 modified non-test files under runtime/llm + flow-authoring/draft... at HEAD: target test passes (the one other failure was a wording test of the new "view" text, expected).
- Narrowed: node-tools not it; repeat-guard/evidence-progress/loop-decision not it; draft-amendment-feedback not it; decision-handlers/completion.ts at HEAD alone: 22/22 pass. Restored all current files, applied the one-line fix: 22/22 pass.

## Restore check
`git diff --name-only` identical before and after (223 files, same names, diffed). `git diff --stat` before: 1022 insertions, 2029 deletions; after: 1024 insertions, 2029 deletions (+2 = my comment lines). Note: files deleted in the working tree (answerability etc.) were temporarily recreated by `git show HEAD:` and were deleted again; confirmed same name list.

## Commands
- `vitest-groups --groups=parallel repeat-guard.test.ts`: after fix 22 passed.
- `vitest-groups --groups=parallel,real-sql src/runtime/llm`: 315 files / 2733 tests passed; second group 2 files / 2 tests passed.
- `tsc --noEmit -p tsconfig.json` (need-gb 9): no errors printed.

## Not verified
Wider suites outside runtime/llm. tsc was run before the final delete-again cleanup of recreated files (that cleanup restores the pre-existing state).

## Open questions
The implicit `transition !== undefined` marker is fragile (it caused this); a named flag on `unusable` would be sturdier. Left as is (outside this brief's scope: evidence-loop.ts is owned by others' edits).
