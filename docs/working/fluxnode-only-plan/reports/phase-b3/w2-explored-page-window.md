# W2 report: the explored-page window counts packets, not pages

## Outcome

Done, with one exception. The failing case is fixed at its cause. The count of packets is gone, and the packets now stay for as long as the build they belong to. The acceptance suite shows `# fail 1`, not `# fail 0`. The one failure is `page-view/tests/read-vocabulary.test.ts`, which is not my file and not caused by this change. It looks for a source file relative to the current folder, so it can only pass when run from `domain/` (see Open questions).

## What the window was for (the decision)

- **What it protected: memory only.** The windows in `tools.ts` (`toolPackets`, `failurePackets`) map "the page as the model read it" (location plus view text) to the structured packet behind it. Only `validateTargetOverrideEvidence` and `resolvePlanNodeParameters` with `handleEvidence` read them. A lookup is by the exact text the model was shown, so keeping more packets can never make a handle point at another control. Handle reuse is a separate job: the run's stable handles (`stable-handles.ts`) and `targetPackets` deal with it, and neither reads these windows. The code's own comment said "Small on purpose: this is a convenience ... not a store."
- **Where the number came from.** `git log -S RETAINED_SHOWN_PACKETS` gives `25e993d3f` (2026-10-01, t223). The number was set to "Core's default exploration budget of 24 actions (`AS/runtime/recovery/exploration-budget.ts`)". Before that it was `RETAINED_SELECTOR_BINDINGS = 8` (`9d323a172`). That budget no longer exists. Core's `runtime/adaptation/recovery/exploration-budget.ts` now says the budget "went with `runRuntimeSession` (t1114 B8b)", and t1056 removed every count of tool calls. Core's `runtime/llm/harness/explored-evidence.ts` carries **every** explored packet to the repair, with "no byte allowance, no count and no newest-first selection". So the number had lost its basis, and it was an arbitrary limit on what a repair could name.
- **Why 24 held only 12 pages (the root cause of the failure).** In `harness-options/execute.ts`, `shown()` kept each capture under the page as captured. `publication()` then kept it again under the published view, which carries its own `SOURCE` line. The model only ever reads the published view, so the first entry could never be named by any repair, yet it still counted against the window.
- **Choice:** retention now follows the build, as the brief's first branch asks. No count of pages or packets remains.

## What changed and why

- **New module `domain/src/runtime/llm-evidence/shown-packets/` (`store.ts`, `index.ts`, `tests/store.test.ts`).** It keeps each build's packets:
  - **One packet per capture**, however many ways the model read it. Each read is a key (stored as a sha256 digest, because a key is a whole page's text) that points at the capture.
  - **A page captured again exactly as before replaces its own older packet.** Captures are identified by a digest of their evidence, so every read of the older capture now finds the newer one.
  - **Nothing a repair may still name is let go.** A build's packets go only when the build starts over (`startOver`, which runs once per Core fresh-opening call; it is keyed by Core's frame object for that call) or on `forget`. Builds are kept apart, so one build's pages never push out another's.
  - **The process holds the packets of the 16 most recently served builds.** This is the same `REMEMBERED_BUILDS` rule every other build memory in this domain follows (`node-run/build-state/memory.ts`). It limits how many builds one process serves at once, never how much of one build is kept.
- **`tools.ts`:**
  - Removed `RETAINED_SHOWN_PACKETS` and `keepNewest`.
  - `retain(scope, binding, shownAs?)` keys by the build Core frames the call with (`webNodeBuildOf` / `webNodeBuildSlot`). On a fresh opening it starts that build's packets over, the same moment the build's other memories forget (`arrival.ts`, `held-literals`, `own-layers`, `standing-choices`).
  - Failure pages go into a separate store, keyed by the run (`runId`). They are kept for the whole run, so a recovery's fresh opening never drops the failure it explores.
  - Every call site now passes its scope. The harness bundle's `retainSelectors` is wired as `(binding, shownAs, scope) => retain(scope, binding, shownAs)`.
- **`harness-options/execute.ts`:**
  - `retainSelectors` gains a third parameter, `scope`. Existing one-argument callbacks in other workers' tests still type-check.
  - `shown()` now keeps the packet only when there is no `projectEvidence`. Where the runtime publishes the page, `publication()` keeps it once, under the view the model actually read. Direct callers without projection (`options.test.ts`, which expects one retained packet per call) behave as before.
- **`tests/recovery-selector-hints.test.ts`:** the brief's case now asserts the new rule, and it is stricter than before. It is now "an exploration of any length never evicts the failure page or any page it was shown":
  - 60 pages; every explored page resolves its handle through the target check and through a repair step.
  - The failure page still resolves.
  - A new case, "a fresh round lets the earlier round's pages go but keeps every failure page of the run", checks the release rule.
- **A rule I tried and dropped.** At first I also dropped a run's earlier failure page when a new failure was captured. `plan-resolution/control-intents/tests/repair.test.ts` ("repair intent comes only from the exact runtime-retained packet binding...") captures two failure pages in one run and resolves both, so I removed that rule. Every failure page of a run is now kept.

## Commands run and observed results

- `DOMAIN_TEST_BUILD_LABEL=t1114-w2 node domain/scripts/test-domain.mjs runtime/llm-evidence` (final run, after all edits; log at `C:/Users/osrs_/AppData/Local/Temp/claude/bc302d3e1bd85154/43a5d5e1-fd52-4040-88b3-9ccf6139a0ca/scratchpad/w2-llm-evidence-2.log`):
  - Summary: `# tests 1885`, `# pass 1884`, `# fail 1`, `# cancelled 0`. No load failures: a search for `failed to load|ERR_MODULE_NOT_FOUND|SyntaxError` found 0 matches.
  - The one failure: `not ok 932 - every token the element printer can emit is claimed by a row of this table or a named view token`, with `ENOENT ... open '...\!FluxIQWebExtension\src\runtime\llm-evidence\page-view\element\state-tokens.ts'`.
  - Passing: `ok 1720 - an exploration of any length never evicts the failure page or any page it was shown`, `ok 1721 - a fresh round lets the earlier round's pages go but keeps every failure page of the run`, `ok 939 - repair intent comes only from the exact runtime-retained packet binding...`, and the four `shown-packets/tests/store.test.ts` cases (`ok 1382`-`1385` in the earlier run).
- An earlier run, made before I dropped the failure-replacement rule, showed `# fail 2`: number 932 and number 939. Number 939 is what led me to drop that rule.
- `pnpm --filter @fluxiq-web-extension/domain check`: exit 0, and it printed `core-build: FluxIQ Core's build ... is current with its source.` An earlier run failed only on `src/tests/web-fluxnode/lane.ts(76,23) TS2742`, which is the other worker's file. That error had gone by the final run.
- `npx tsc -p tsconfig.test.json --noEmit` (in `domain/`): no errors on the final code.
- `node scripts/structure-audit.mjs`: `structure-audit: passed (244 warning(s), 524 baselined).`, exit 0. Earlier it failed only on `tests/control-intent/tests/` (the other worker's). The advisory file-lines warnings for `tools.ts` (618 lines, down from 634) and `recovery-selector-hints.test.ts` (about 432 lines) are not failures.

## Not verified

- I did not run test number 932 from `domain/` to prove it passes there.
- No live or browser run.
- Core in this worktree no longer calls `validateTargetOverrideEvidence` or passes `handleEvidence` (I found no call sites in `!FluxIQ/packages/fluxiq/src`). So the retention lifecycle is proven only by domain tests driving Core's registry binding, not by a Core recovery path.
- I did not measure memory.

## Open questions or contradictions found

- `domain/src/runtime/llm-evidence/page-view/tests/read-vocabulary.test.ts:87` reads `path.resolve(process.cwd(), "src/runtime/...")`. Run from the repository root, as the brief's acceptance command is, it can never find the file. It should resolve from its own location. It is not in my owned paths, so I did not change it.
- With Core's recovery path removed (B8b), these packet stores and both lookups have no caller in Core today. If a later phase does not bring a repair path back, the stores and `validateTargetOverrideEvidence` can be removed. That is the supervisor's call.
- Failure pages are kept for their whole run, bounded only by the 16-build rule across runs. A very long run with many failures keeps each failure's page until the run ends or 16 newer builds are served.
