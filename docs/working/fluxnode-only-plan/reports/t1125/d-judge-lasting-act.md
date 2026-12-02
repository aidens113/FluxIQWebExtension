# t1125 d-judge-lasting-act: a judged web lasting act held unconfirmed

**Answer: yes, production web runs miss the states.** It was not only the fixture. Since 2026-11-28 (downstream commit `4eab11a3a`), every web FluxNode run that made a lasting act and asked Core's judge got its yes held unconfirmed. The before and after looks Core takes for the judge reach the same web evidence runtime the extension's host binds. That runtime refused them as model looks (`web.look.retired`), so both sides went unread. The fixture used the production path, so it showed the defect as it really happens.

## Outcome
Done. The cause was in Core: the witnesses did not run their looks as Core's own move. That is fixed in an owned Core file. A new domain test, run on the web FluxNode fixture, failed before the fix and passes after it. A wrong result is still refused.

## Step 1: which states, who reads them, who supplies them
- **What the hold wants:** `witnesses.before` (or `startView`) when a lasting act ran, and `witnesses.after` (or `endView`) after any act. Core `runtime/result-verification/judge-evidence/summary.ts:70-71` adds `judge_evidence.before_state_missing` / `after_state_missing` when they are absent. `flow-less/judge.ts:304` then turns the yes into unsure, using `flow-less/held-yes.ts`.
- **Who supplies them on a FluxNode run:** Core `framework/automation-service/service/answer-first/attempt/run-attempt.ts`:
  - `:257` builds `automationStudioEndViewLook` (`service/end-view/look.ts`). It finds the tool that carries `initialObservation`, which is the library's `core.run_node`, built from the domain's `runsNodes.initial`.
  - `:260` `lookNow` runs that look through `run.options.executeTool` with call id `core.attempt_look.N`.
  - `:271` gives that look to `automationStudioAnswerFirstWitnesses` as its `read`.
  - `call-chain.ts:165` reads the before side before the first lasting act. `:294` reads the end side (`atEnd(true)`). `:297` hands `witnesses.readings()` to the judge's summary.
- **The domain's half:** `domain/src/runtime/llm-evidence/tools.ts:254` declares `runsNodes.initial` as the observation node (`web.dom.capture_snapshot`). `WEB_LLM_VIEW_KEYS` (`observed-state/`) gives the top-level view keys the look keeps (`pageView`, `elements`, `judgeState`, ...).

## Step 2: the production trace
- The extension's host registers the domain with `registerWebAutomationDomain` (`domain/src/host.ts`), the same call the fixture lane makes. Every web FluxNode run goes through the same `run-attempt.ts` above.
- Core's registry binding wraps every call in a build scope. The only time it writes `move: "core"` is when `automationStudioCoreMoveRunning()` is true (`runtime/llm/harness-options/registry.ts:325`). The witness look runs with no `opening` and outside any Core move.
- The web runtime, `domain/src/runtime/llm-evidence/tools.ts:269` and `:309-312`, computes `internal = scope === undefined || opening !== undefined || coreMove` (`coreMove` is read in `node-run/build-state/build-key.ts:47`). It refuses any `capture_snapshot` node call that is not internal with `web.look.retired`. That refusal is the rule for the model, from the user on 2026-11-28: no look command.
- So the look returned no view (`look.ts`: no declared key in the answer, so `undefined`). The witnesses noted `answer_first.witness_unread`, and the judge's summary had neither side. Nothing in Core called `runAsAutomationStudioCoreMove` any more. Its one caller, the site reset's arrival, was removed in Core `7e7466ed6` (phase B). The marker existed, but no look of Core's used it.
- The p2 report's guess (no tool with `initialObservation`) was wrong. The tool is there. Its call was refused.

## What changed and why
- **Core** `packages/fluxiq/src/framework/automation-service/service/answer-first/witnesses/witnesses.ts`: each side's read now runs inside `runAsAutomationStudioCoreMove(() => input.read(side))`. The header records why. A witness read is a look Core takes itself, and Core's frame says so (t743's mechanism). The domain then answers it, and the model's no-look rule still holds for every call the model writes. The marker is never derived from a call id.
- **Core** new test `.../witnesses/tests/core-move.test.ts`: both sides' reads run as Core's move, and the caller's own work after them is not one.
- **Downstream** `domain/src/tests/web-fluxnode/lane.ts`: the lane keeps `judgeRequests`, so a test can read what the judge was shown. This is an addition only.
- **Downstream** new test `domain/src/runtime/llm-evidence/tests/judged-lasting-act.test.ts` (job-board, judge `auto`, no developer check):
  1. Search, then save the first job, then the judge's yes. Result `achieved`, `explored`. The judge's summary holds `witnesses.before` and `witnesses.after`, and `evidenceProjection.missing` is `[]`.
  2. Search, then save the second job (wrong), then the judge's no. The judge's summary still holds both sides. The run is not achieved, and the model is told `answer_first.judged_no`.

## Commands run and observed results
- **Red (domain, old Core dist):** `DOMAIN_TEST_BUILD_LABEL=t1125-d node domain/scripts/test-domain.mjs judged-lasting-act`. Test 1: `not ok 1`. The completion check answered `{"code":"answer_first.judged_unsure","instruction":"The check said yes, but Core held it unconfirmed: Some required evidence was not available, ... witnesses.before (judge_evidence.before_state_missing); witnesses.after (judge_evidence.after_state_missing)..."}`. This matches the p2 finding.
  - My first version of test 2 (saved nothing) failed for a reason unrelated to the defect. The run is refused as `answer_first.nothing_to_judge` before any judge is asked, so I rewrote it as "saved the wrong job".
- **Red (Core):** `npx vitest run .../witnesses/tests/core-move.test.ts`: 1 failed. It expected `[["before", true], ["after", true]]` and got `false`.
- **Green (Core):** `npx vitest run src/framework/automation-service/service/answer-first/witnesses`: `Test Files 5 passed (5)`, `Tests 23 passed (23)`.
- **Core acceptance:** `npx vitest run src/runtime/result-verification src/runtime/answer-first`: `Test Files 124 passed (124)`, `Tests 1152 passed (1152)`.
- **Core typecheck:** `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .`: exit 0, 0 errors.
- **Core structure audit:** `node scripts/structure-audit.mjs` reported 7 violations across 5 rules. None is in my files. They are in `environments/offline/start-view.ts`, `evidence-loop/tests/authored-draft.test.ts`, `client-gateway-websocket/.../environment-client/`, `environments/views/` (x2), `offline/tests/start-view.test.ts` and `domain-build-state/tests/build-lifetime.test.ts`.
- **Core rebuild:** run three times. The first run failed in `ui-components` (`rewrite-declaration-imports.mjs`: `"fluxiq/ui" (not resolvable...)`) because three other workers' `fluxiq:build` runs were going at the same moment and had cleaned `dist`. After they finished, my rebuild gave `exit 0` and `fluxiq build: Done`, `ui-components build: Done`. I ran it once more for another lane's newer Core source, again `exit 0`. `dist/.../witnesses/witnesses.js` contains `runAsAutomationStudioCoreMove(() => input.read`.
- **Green (domain, acceptance):** `DOMAIN_TEST_BUILD_LABEL=t1125-d node domain/scripts/test-domain.mjs src/tests/web-fluxnode src/runtime/llm-evidence/tests/judged-lasting-act ten-scenario-offline-proof`: `ok 1` (yes confirmed), `ok 2` (wrong job refused), `ok 3` (p2's offline proof, which uses the lane), `# tests 3 # pass 3 # fail 0`. `src/tests/web-fluxnode` has no test files of its own at present.
- **Domain check:** `pnpm --filter @fluxiq-web-extension/domain check` gave exit 1. Once Core's build was current, the only errors were 6 `TS2353 'tookOffer' does not exist` errors in `domain/src/runtime/llm-evidence/node-run/run.ts` (222, 599, 682, 729, 740) and `node-run/written-step.ts:128`. Those are another lane's files and depend on a Core type. None is in my files: `tsc -p tsconfig.test.json` shows no error in `judged-lasting-act.test.ts` or `tests/web-fluxnode/`. Earlier attempts were refused by the Core-currency gate while other workers' Core edits and rebuilds were in flight.
- **Downstream structure audit:** `node scripts/structure-audit.mjs` reported 1 violation, `[test-placement] domain/src/tests/web-fluxnode/tests/`. That is lane c's folder, which existed at that moment and is gone now. Nothing in my files.

## Not verified
- Live extension behaviour. No browser and no real content script were run. The trace that production goes through the same path rests on the shared `registerWebAutomationDomain` and `run-attempt.ts`, not on a live run.
- The before page's text in the judge's `pageViews`. The judge got `witnesses.before` as the domain's projected state, plus `trail.3` (the page the save was pressed on, without "Saved jobs (1)") and `endView` (with "Saved jobs (1)"). There was no separate `pageViews["witnesses.before"]` entry. Probably the before look's answer carried no `pageView`, for example because the page channel leaves out a page that has not changed since the last result, but I did not prove it. The judge still has a before page through the trail.
- The domain check's exit 0. It is blocked by another lane's `tookOffer` errors, see above.

## Open questions or contradictions found
1. **The same refusal probably hits Core's other own looks.** `runtime/automation-parking/person-needed-tool-calls.ts:192` runs the `initialObservation` look after a person's Continue, and does not wrap it in `runAsAutomationStudioCoreMove`. On the web it would be refused `web.look.retired` in the same way, unless that call carries an `opening`. I did not test it. It is not my file. The likely change is: `ran = await runAsAutomationStudioCoreMove(() => input.executeTool({ ... }));`.
2. **Where the marker belongs.** I put it in the witnesses, which I own and which cover every use of the end-view look today (run-attempt only). A tighter home would be `service/end-view/look.ts`, which wraps its `request.executeTool(...)` in `runAsAutomationStudioCoreMove`, so any future caller of the look gets it too. That file is not mine.
3. The `tookOffer` type errors (domain `node-run/run.ts`, `written-step.ts`) block the domain check for every lane until their Core type reaches `dist`.
