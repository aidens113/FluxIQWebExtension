# t1120 lane node-run-pages (briefs published-page + arrival-repeat)

## Outcome

Done. All 27 named failures pass: `# tests 81 # pass 81 # fail 0` across the six owned files. There were three shared causes, all from t1103 (`4eab11a3a`), plus one from t1106 (`62042abc4`). Two of the t1103 causes were product regressions, and those are fixed in the product.

## What changed and why

### Product fixes (three files, each unmodified before I edited it)

1. **`page-view/retained/memory.ts`: the view source is no longer random.** Since t1103 every publication printed `SOURCE "view.<randomUUID>"` in the model's page. So the same page never read the same twice. That broke three things:
   - the repeat check;
   - the "byte-identical" privacy tests;
   - zero-call replay, which is the same failure the per-run command id caused before t986 (`9685157f6`).

   The source is now `view.` plus the first 32 hex characters of a sha256 over the scope's publication sequence and the capture's evidence. It is still unique to each capture, as the docs and `retained/tests/memory.test.ts` require (a replaced capture gets a new source, and a stale source is refused). It is now the same on every run that publishes the same captures in the same order. A restarted host's source never matches an earlier capture with different content.
   - Fixes `acted-on-card` (2 tests). Those test files are unchanged.
2. **`tools.ts` `answered`: the repeat is judged before projection.** The repeat check ran after `retainedViews.project`, so a new source landed on every refusal and the same refusal was never seen as a repeat. It now judges the call's own answer first, then projects, retains and records what was printed. That restores the pre-t1103 comparison.
   - Fixes the covered-press repeat test (`covered_by_layer` instead of `answered_the_same_again`), and is needed for the repeat-across tests.
3. **`plan-resolution/target-packets.ts` `printed`: the refused handle now counts when the refusal's page view prints it.** Since t1103 only printed handles resolve. `printed()` excluded every handle the refused call named (the "echo"), even when the page the refusal handed back printed that handle on a line of its own. The result was a dead end: pressing a handle this process never printed was refused with the page, and pressing the same handle from that page was refused again, as a repeat, forever. The arrival restart test showed this.
   - Now, when the result carries a page view, only that view's element lines count (as `printed-handles.ts` already reads them), so no echo filter is needed. Without a page view, the echo filter stays.

### Test changes

| Test | Cause | Introduced by | Change |
| --- | --- | --- | --- |
| `press-raw-read` (3) | Look retired; page schema v5; reads need a complete capture | `4eab11a3a`, `62042abc4` | Arrive by the navigation, whose answer carries the page; expect `v5`; the stub runs through `createCapturedRuntimeFixture`. The read test now asserts what a read shows the model since t1106: only its capture receipt and counts, no page record, no rows. A navigation to `/deals/today`, which only a row holds, is now refused `address_not_shown` (see open questions). |
| `shown-addresses` (7) | Look retired | `4eab11a3a` | `arrive()` returns the navigation's answer, and `search()` types on that page. The two "unexpected key" tests now send `held`/`places` on a navigation (refused `invalid_input`, `unexpected_input_keys`) and check that the look is refused `web.look.retired`. I removed a do-nothing look call from the t728 restart test. |
| `covered-press` (4) | Schema v5; the refusal's view now sits beside the refusal rather than under `page`; repeat (product fix 2) | `4eab11a3a` | Expect `v5`; read the page text from the refusal itself (`shownPageText(evidence)`). |
| `arrival` (7) | Look retired; handles resolve only once this process has printed them | `4eab11a3a` | Arrival is now shown by a press instead of a look. The arrival mark is claimed on a press (`CLAIM`), refused `invalid_input` with nothing sent. In the resumed-build and restarted-host tests, the first press on a handle this process never printed is answered `target_unobserved` with the page (that proves arrival was honoured, since arrival is checked first). The press from that page then runs without navigating (needs product fix 3). |
| `repeat-across-explorations` (4) | Detection is no longer a model tool (look retired) | `4eab11a3a` | The repeated refusal is now a press on a handle no page here ever showed (`handle_not_in_packet`). The rules being tested are unchanged: the count restarts at Core's opening, per brief. |
| `acted-on-card` (2) | Random SOURCE line | `4eab11a3a` | No test change; product fix 1. |

No tests were removed.

## Commands run and observed results

All run from the worktree's `domain` directory with `DOMAIN_TEST_BUILD_LABEL=t1120-node-run-pages`.

- **Before:** the six fragments gave 27 failures, matching the briefs (output picked up two lines from another lane's run in a shared scratch file; I used unique filenames after that).
- **After:** `node scripts/test-domain.mjs node-run/tests/press-raw-read node-run/tests/shown-addresses node-run/tests/covered-press node-run/tests/arrival tests/repeat-across-explorations node-run/press-effect/tests/acted-on-card` printed `# tests 81 # pass 81 # fail 0`.
- **Tests beside the changed product files:** `node scripts/test-domain.mjs runtime/llm-evidence/tests/ runtime/llm-evidence/plan-resolution/tests/ runtime/llm-evidence/page-view/retained/tests/` printed `# tests 450 # pass 438 # fail 12`. Every failure is in a file another owner holds that the sweep had already listed as failing:
  - `extraction-failure-detail` (1, `capture.source_incomplete`);
  - `read-columns/tests/split-rows-read` (2, capture receipts or cell handle);
  - `recovery-selector-hints` (9, `web.look.retired` from `navigate_in_scope`; this file is on the must-not-touch list).

  Two tests the sweep had listed as failing in `extraction-failure-detail` and `split-rows-read` now pass, consistent with the repeat fix. `tools.test.ts`, `retained/tests/memory.test.ts` and plan-resolution `printed-*` pass.
- **Wider run:** `DOMAIN_TEST_BUILD_LABEL=t1120-node-run-pages-wide node scripts/test-domain.mjs runtime/llm-evidence/node-run/ runtime/llm-evidence/page-view/` had not finished when I handed back. At that point 320 tests had reported and none had failed. The lead should re-run it to get the final count.
- **Package check:** `pnpm --filter @fluxiq-web-extension/domain check` exited 0 with `{"build-cache":"reuse","step":"domain:check","reason":"inputs and outputs match the stamp"}`. The cache reused a passing stamp for the current inputs; tsc did not run again in my process.

## Not verified

- No live or Lab run: the replay-determinism benefit of the stable source is reasoned from `9685157f6`, not measured.
- tsc was not run fresh (the build cache reused a stamp). The structure audit was not run.
- I did not check whether Core's own loop detection compares view text (if it does, a per-capture source still changes on every capture).

## Open questions or contradictions found

- **Since t1106 the model cannot follow an address a read captured.** A read now shows the model counts only (`actions/extraction/capture/sample.ts`: "Any later row preview belongs to central token-allowance presentation"). Core shows no rows either (I found `read_sample` only in Core tests). So the model is never shown a read's rows, and the shown-address rule refuses their addresses. `press-raw-read` now asserts that refusal. If the user's rule ("show a full list while it fits the model-view token allowance") should cover reads, this is a gap for t1106's owner. The fix would be to present the rows and feed them to `addresses.ran`.
- **A restarted host forgets which handles it printed (t728 vs t1103).** The first press after a restart is refused with the page. That is safe now that a refusal's page publishes its handles (product fix 3), but it costs one call. Persisting printed handles in build state is a possible follow-up.
- **Tests under `runtime/llm-evidence/tests/` probably still drive the look or detection.** The 9 `recovery-selector-hints` failures (owned elsewhere) come from `web.look.retired` in `harness-options/execute.ts`.
