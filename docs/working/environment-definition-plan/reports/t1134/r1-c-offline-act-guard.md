# r1-c offline act guard (t1134)

## Outcome

Done in source, with one step left for integration. The misread is real and is fixed in both trees. The downstream
acceptance passes only after Core's `dist` is rebuilt, and I could not rebuild it. Core `tsc` shows 4 errors in another
worker's files (`src/runtime/environment-nodes/view/build-entries.ts` and `written-attributes.ts`), so the brief told me
not to build. Against the stale `dist`, 67 of 68 downstream tests pass. The one failure is the new rule label that
only the rebuilt walker gives. With the fixed walker loaded from Core source (a scratch bundle), the same test passes.

## The trace (provider-free toggle lane)

I extended `toggle-offline-proof.test.ts` to record its third phase. That phase is the replay on a page where the job
is already saved. The test records every command the client got, with its answer, as the trace pairs them, then builds
the replay's own recording the way `recorded-calls.ts` does: 11 calls, and entry 7 is the stated press the client
answered `skipped: "already_in_state"`. Core's walker walks that recording through `webTraceStateDomain`.

- The recorded no-op press has the same canonical key as the same press sent plain. The Flow's element reads "Save
  job", so `stated_toggle` drops `ensureState`, and the plain press's key is identical.
- **Observed misread, before the fix** (`r1c-before.log`): the plain press, which on that page would unsave the job,
  was answered `{status: "answered", rule: "act", entry: 7}`, the recorded no-op standing as a landed act. So yes, the
  offline engine could pass a Flow that would undo the saved state live.
- **A second effect, not run:** I derived it by reading `recording.ts` and `end-check.ts`. Read as `succeeded`, the
  skipped press entered `actsBefore` of every later call and counted as a recorded act. A Flow that left the press out
  would therefore get `state_changed_by_act` gaps on the later reads and `recorded_act_skipped`, though the press changed
  nothing.

## The cause

1. Core `walker.ts` `act()` never asked `domain.recordedAnswerFits`, although `read()` does. A same-key recorded
   answer always stood for an act.
2. `answer-reading.ts` never read `payload.skipped`, so a no-op read as `succeeded`, which in Core's vocabulary means an
   act that starts a new state.

## The fix

**Core (`client-gateway/trace-state/`):**
- `walker.ts` `act()` now filters the same-key entries by `recordedAnswerFits` before anything else.
  - If none fits: gap `argument_mismatch` (refusedEntry = the last same-key entry), and the run is off the recording,
    since the act's effect is unknown. It never falls to `act_recorded_failure`.
  - A fitting entry still answers as before.
- A recorded `no_effect` act is answered with the new rule `act_recorded_no_effect` instead of being mislabelled
  `act_recorded_failure`. It is not used up and starts no state.
- The rule 3 header was updated, and so were the `ClientGatewayTraceStateDomain` docs (`recordedAnswerFits` is asked of
  reads and acts).
- `ClientGatewayTraceStateAnsweredRule` gains `act_recorded_no_effect` (additive). Nothing outside `trace-state`
  reads rule names (grep).
- The wording is domain-neutral (no web terms). Core's environment domain (`recordedAnswerFits: () => true`) is
  unaffected; its tests pass.

**Downstream (`domain/src/runtime/offline-reads/state-domain/`):**
- `press-answer-fits.ts` (new): `webTraceStatePressAnswerFits`, applied to `web.dom.click` only.
  - A `skipped: "already_in_state"` answer fits only a command whose `ensureState` the client can read.
  - A press whose `toggle` contradicts the command's stated state (it left the control out of it) does not fit. This
    is the guard for attribute and class toggles whose fingerprint carries no state.
  - Everything else fits as before.
- `web-trace-state-domain.ts`: `recordedAnswerFits` = list-read fit (row-computer) AND press fit.
- `answer-reading.ts`: a succeeded answer with `skipped: "already_in_state"` reads `no_effect`.
- `index.ts`: barrel export.
- Tests:
  - `tests/press-answer-fits.test.ts` (new, 4 cases);
  - `tests/toggle-offline-proof.test.ts` asserts three things on the replay's real recording:
    - the Flow's own commands pass, with the skipped press answered `act_recorded_no_effect`;
    - the press sent plain gets gap `argument_mismatch`;
    - a walk without the press has no gap and is not `fail`.

## Commands run and observed results

- **Core, failing first:** `node ../../scripts/vitest-groups.mjs --groups=parallel src/client-gateway/trace-state` gave
  `Tests 3 failed | 66 passed (69)`. All three new act-fit tests got `{status:'answered',…}` where they expected a gap
  or entry 1.
  - The no-op label test was written after the code. With the line temporarily reverted it gave
    `1 failed | 36 passed (37)` (walker file), and I restored the line.
- **Core, after:** `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/client-gateway/trace-state`
  gave `Tests 70 passed (70)`, `all groups passed: parallel, real-sql`. The baseline before any edit was 66 passed.
- **Core, neighbours:** the same runner over `offline-trial`, `answer-first/offline-engine` and `environments/offline`:
  - parallel: `Tests 49 passed (49)`;
  - real-sql: `Tests 8 passed (8)`, `all groups passed: real-sql`. A first combined run hit my 900 s `timeout` (exit
    143) while `engine-in-fluxnode-runs` was still running; the rerun without the timeout passed.
- **Core typecheck:** `node --max-old-space-size=6144 node_modules/typescript/bin/tsc -p tsconfig.build.json --noEmit`
  gave exit 2, twice (03:05 and 03:29). Both times the only errors were the 4 in `src/runtime/environment-nodes/view/*`
  (another worker's), none in my files. So no `pnpm --filter fluxiq build`.
- **Downstream, failing first** (stale dist, before the domain fix):
  `DOMAIN_TEST_BUILD_LABEL=t1134c node domain/scripts/test-domain.mjs state-domain/tests/toggle-offline-proof` gave
  `not ok 1`, with actual `{status:'answered',rule:'act',entry:7}` against expected `gap argument_mismatch`.
  - `state-domain/tests/press-answer-fits` before the domain fix: 3 of 4 failed (reading `'succeeded'` vs `'no_effect'`,
    and both fit cases).
- **Downstream unit, after:** `... test-domain.mjs state-domain/tests/press-answer-fits state-domain/tests/web-trace-state-domain state-domain/tests/stated-toggle state-domain/tests/row-computer`
  gave `# tests 32`, `# pass 32`.
- **Downstream baseline acceptance before any edit** (label t1134c-base): `# tests 64`, `# pass 64`. Its diagnostics
  lines:
  - `{"scenario":"job-board","exploringRunModelCalls":4,"offlineEngine":{"passed":1,"failed":0,"notCovered":0,"verdict":"passed"},"offlineEngineModelCalls":0,"replayModelCalls":0}`
  - `{"importedReplayModelCalls":0}`
  - toggle proof: `{...,"exploringRunModelCalls":4,...,"offlineEngineModelCalls":0,"replayModelCalls":0,"alreadySavedReplay":{"status":"stopped","path":"replayed","modelCalls":1}}`
- **Downstream acceptance after** (stale dist):
  `DOMAIN_TEST_BUILD_LABEL=t1134c node domain/scripts/test-domain.mjs ten-scenario-offline-proof toggle-offline-proof judged-lasting-act runtime/offline-reads/`
  gave `# tests 68`, `# pass 67`, `# fail 1`.
  - The one failure is `not ok 34` (toggle proof): actual rule `act_recorded_failure`, expected `act_recorded_no_effect`.
    That is the old dist walker's label.
  - Ten-scenario diagnostics are unchanged: `exploringRunModelCalls 4, offlineEngineModelCalls 0, replayModelCalls 0`,
    `importedReplayModelCalls 0`.
- **Toggle proof with the fixed Core walker** (scratch:
  `scratchpad/r1c-src-core/run.mjs` bundles the test with its own `fluxiq/client-gateway` import from Core source,
  everything else on the dist): `ok 1`, `# pass 1`. Diagnostics:
  - `{"alreadySavedRecording":{...,"skippedPress":7,"ownCommands":{"skippedPress":{"status":"answered","rule":"act_recorded_no_effect","entry":7},"verdict":"pass","reasons":[]},"pressSentPlain":{"status":"gap","code":"argument_mismatch","refusedEntry":7},"pressLeftOut":{"verdict":"pass","reasons":[]}}}`
  - `{"scenario":"job-board","exploringRunModelCalls":4,"offlineEngine":{...,"verdict":"passed"},"offlineEngineModelCalls":0,"replayModelCalls":0,"alreadySavedReplay":{"status":"stopped","path":"replayed","modelCalls":1}}`
  - Model calls are unchanged from baseline: 4 / 0 / 0 / 1.
- **Domain typecheck:** `node --max-old-space-size=6144 ../node_modules/typescript/bin/tsc -p tsconfig.test.json --noEmit`
  gave 0 errors (after fixing a narrowing error in `press-answer-fits.ts` that the first run showed).
- **Structure audit, downstream:** `node scripts/structure-audit.mjs` gave `structure-audit: passed (243 warning(s), 524 baselined)`.
  The only `offline-reads` warning is the pre-existing `reevaluator.test.ts: 401 lines`.
- **Structure audit, Core:** `node scripts/structure-audit.mjs` gave `2 violation(s) across 2 rule(s)`, both in files I
  did not touch: `runtime/llm/harness-options/tests/bootstrap-completion/.../bootstrap-completion.test.ts` (`as never`)
  and `runtime/automation-activity/call-context.ts` (failure-as-empty). Nothing under `trace-state`.

## Not verified

- The downstream acceptance on a rebuilt Core `dist` has not run. The supervisor must build `packages/fluxiq` once
  `environment-nodes/view` typechecks, then re-run the acceptance command. I expect 68/68.
- The real extension (live) was not run.
- The "press left out" before-state (gaps and `recorded_act_skipped`) was derived by reading, not run.
- I did not check that a recorded skipped command stated the same state as the command it answers. The fit sees only
  the operation and the answer. Contradictory stated states that both get normalised away seem impossible for one
  element, but this is not proven.

## Open questions or contradictions found

1. **Replay of a Flow already in its end state** (out of scope, as briefed). It is unchanged: `stopped`, `replayed`,
   1 model call. The offline engine never runs there, because the run ends without a result. My changes do not touch
   it.
2. **Semantics to confirm:** a walk that leaves out a press recorded as a no-op now passes on that recording. The
   recording cannot say the press is needed; the exploration's recording, where the press landed, still requires it
   (`recorded_act_skipped`). This relies on the Flow's whole offline suite being run, which is the stated rule.
3. **Process note:** the scratch check wrote and then removed `domain/.test-build-scratch/t1134c-srccore` (ignored
   build output). The baseline label directory `t1134c-base` was removed too.
