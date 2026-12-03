# t1130 j-judge-before: the judge gets the page as it was just before the lasting act

## Outcome
Done. The before page was read and then dropped inside Core, on the way from the witnesses to the judge. t1125's guess was wrong: the page channel did not leave it out. The fix is in Core files I own. A Core test failed first and passes now, and the downstream judged-lasting-act test passes with `witnesses.before` in the judge's `pageViews`.

## The cause, confirmed from a run
- **Before the fix**, the scratch copy of downstream `judged-lasting-act` case 1 printed the judge request's `pageViews` keys as `["note","endView","trail.4","trail.3","trail.1"]`. It had no `witnesses.before`.
- I patched `AutomationStudioJudgePageViews.read` (in the Core dist, from the scratch test only) to print what it was given:
  - `witnesses.after` arrived raw, as the look's view: keys `["pageView","judgeState"]`.
  - `witnesses.before` arrived as `{"judgeEvidence":{"version":1,"role":"observation","evidence":{"state":{...},"captureOmitted":true},...}}`. That is the journal's semantic finding, which holds no page.
  So the before look did answer with its page. The page was replaced before the judge saw it.
- **Where it was replaced:** Core `framework/automation-service/service/answer-first/trail/held.ts`, `witnesses()` (lines 95-101). The completion check gets its witnesses as `journal.witnesses(trail, witnesses.readings())` (`attempt/run-attempt.ts:356`). Wherever the attempt's semantic checkpoint already holds a before, `witnesses()` puts `{ judgeEvidence: <checkpoint before> }` in place of the attempt's own in-memory reading. The checkpoint is written on every journalled call (`run-attempt.ts:404`, through `run-trail/checkpoint/make.ts`), so by the end of the attempt it always holds one. It holds the domain's projected state only, because the checkpoint is saved for a restart. Nothing led from that finding back to the page, which was still in memory, so `page-views.ts` found no page for `witnesses.before`.
- The `endView` page and the trail pages still reached the judge, so it saw a page from before the act only indirectly, through `trail.3` (the page the save was pressed on came from the step before it).

## What changed and why (Core only)
- New file `runtime/result-verification/judge-evidence/witness-pages.ts`, class `AutomationStudioJudgeWitnessPages`, exported from the barrel. It keeps a witness reading's page in memory, beside the semantic finding the journal makes of it (`hold`). It hands the page on to each copy of that finding (`carry`), and `of` reads it back from a finding or from a `{ judgeEvidence }` wrapper around one. It works like the existing in-memory `AutomationStudioJudgeEvidenceRetry` and is carried at the same points. Nothing is persisted: a Core that restarted shows no before page for that side, and never shows a made-up page or a later one.
- `run-trail/checkpoint/make.ts`: each witness finding keeps its reading's page. A before side that already has an earlier finding takes its page from that finding only, never from this segment's own reading, which may have been taken after the acts.
- `flow-less/judged-summary.ts` `jsonForm`: the request's JSON copy keeps the page beside each copied object, as it already keeps the retry source.
- `judge-evidence/page-views.ts`: a witness's page is its own page, or else the one kept beside it. The header says so.
- `held.ts` is not my file and is unchanged. The `{ judgeEvidence }` wrapper it builds is read through `of`.
- New test `framework/automation-service/service/answer-first/witnesses/tests/judge-before-page.test.ts`. It drives the witnesses, the journal and checkpoint, and the Flow-less judge in the order an attempt does:
  1. The judge's `pageViews` has `witnesses.before` (the page before the act) as well as `endView` (with the after line).
  2. After a carry-on in the same process (the before side comes back from the journal), `witnesses.before` is still shown.
  3. A saved checkpoint holds no page text, and a restarted Core shows no `witnesses.before`.
- **Open question 1 from t1125** (`automation-parking/person-needed-tool-calls.ts`): already fixed and committed in `858995b0d` (t1125). Line 194 runs the look in `runAsAutomationStudioCoreMove`, and `tests/continue-look-core-move.test.ts` covers it. It passes (below). I made no change.

## Commands run and observed results
- Red (Core): `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/framework/automation-service/service/answer-first/witnesses/tests/judge-before-page.test.ts` -> exit 1. `AssertionError: expected [ 'endView' ] to include 'witnesses.before'` (case 1). `expected undefined to deeply equal [ 'PAGE "Recipes"', …(2) ]` (case 2). `Tests 2 failed | 1 passed (3)`.
- Green (Core), same command -> exit 0. `Tests 3 passed (3)`. real-sql: `No test files found`. `all groups passed: parallel, real-sql`.
- Changed directories: `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/result-verification src/framework/automation-service/service/answer-first/witnesses src/framework/automation-service/service/answer-first/trail src/runtime/automation-parking/tests/continue-look-core-move.test.ts` -> exit 0. parallel: `Test Files 116 passed (116)`, `Tests 827 passed (827)`. real-sql: `Test Files 1 passed (1)`, `Tests 2 passed (2)`.
- Core typecheck: `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` -> exit 0, 0 `error TS` lines.
- Core structure audit: `node scripts/structure-audit.mjs` -> `7 violation(s) across 3 rule(s)`, none in my files. They are in `fluxnode/tests/` (27 files), `attempt/flow-stage.ts:152`, `command-context/tests/controller.test.ts`, `command-execution/tests/controller.test.ts`, `command-run/tests/controller.test.ts`, `fluxnode/tests/fluxnode-harness.ts:77` and `fluxnode/tests/already-done/` (test placement). These are other lanes' files. A grep of the audit output for my files matched nothing.
- Core rebuild: `pnpm --filter @fluxiq/contracts --filter @fluxiq/sdk --filter fluxiq --filter @fluxiq/client-gateway-websocket --filter @fluxiq/ui-components build` -> `exit 0`. `fluxiq build: Done`, after waiting 463 s for another worker's run of the same step (it took 1943 s in all). The build was "not stamped, because inputs changed while it ran", because other workers were editing. `ui-components build: Done`. `dist/runtime/result-verification/judge-evidence/witness-pages.js` exists, and `page-views.js` names `AutomationStudioJudgeWitnessPages`.
- Downstream: `DOMAIN_TEST_BUILD_LABEL=t1130-j node domain/scripts/test-domain.mjs scratch-t1130-j src/runtime/llm-evidence/tests/judged-lasting-act` -> exit 0. `ok 1` (yes confirmed with before and after), `ok 2` (wrong job refused by the judge's no), `ok 3` (scratch), `# pass 3 # fail 0`.
  - **Judge `pageViews` keys after the fix:** `["note","endView","witnesses.before","trail.4","trail.3","trail.1"]`. Before the fix they were `["note","endView","trail.4","trail.3","trail.1"]`.
  - The `witnesses.before` text is the search results with four controls and no "Saved jobs (1)". `endView` holds "Saved jobs (1)".
  - The scratch copy was `domain/src/tests/scratch-t1130-j/tests/judge-pages-t1130j.test.ts`, outside `llm-evidence`. It has been deleted. `judged-lasting-act.test.ts` was not edited.
- Another worker started a new `fluxiq:build` (pid 2448) while the domain test ran. The run passed against the dist that held my change, and that build was still in flight when I finished.

## Not verified
- Live extension behaviour. No browser was run. The production path is the same Core code as the lane's (`run-attempt.ts`, `held.ts`, `make.ts`, the Flow-less judge), but I did not see it live.
- A Core restart in the middle of an attempt. The third test case only shows that a stored checkpoint carries no page and that no before page is shown from it.
- The Flow judge (`verify.ts`) and build-test judges. They do not take witnesses through the answer-first journal, so this change does not reach them, and I did not test them.

## Open questions or contradictions found
1. **A tighter home for the fix.** `held.ts` `witnesses()` could keep the attempt's own in-memory before reading when it has one, and use the checkpoint's finding only when it has none. That covers the same-part case without a side table. It does not cover a carry-on, whose before only exists as the checkpoint's finding, so I kept the side table. That file is not mine.
2. **Repeat pages are not dropped.** `page-views.ts` drops a page whose text matches one already shown. The web page channel now gives every capture its own `SOURCE "view.<id>"` line, so the same page captured twice never matches: `endView` and `trail.4` were both sent with identical elements. The pages fit the budget, so this costs page budget but loses nothing. The page channel is downstream `llm-evidence` (not mine).
3. **A before page from after the acts.** When an earlier attempt's acts were carried and its before reading is no longer held, `witnesses.ts` `shown()` sends `{ note: takenAfter, reading }`. `page-views.ts` then finds that reading's page and labels it `witnesses.before`, but it was taken after the carried acts. The note says so, but the page-views NOTE calls `witnesses.before` "the page before its first lasting act". This predates my change. I did not change it.
