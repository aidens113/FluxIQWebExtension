# t1120 workers: rules every brief shares

Worktree `C:/Users/osrs_/FluxStuff/fxwork/t1120/!FluxIQWebExtension` (branch `task/t1120-downstream-sweep`). Use absolute paths. Core beside it (`../!FluxIQ`) is read-only.

**Goal of every lane.** Make the named failing domain tests pass by fixing each at its cause. For each failure: find the commit that changed the behaviour (`git log -S '<marker>' -- domain/src`, `git log -p`), then decide whether the product or the test is wrong, using the user's rules in `AGENTS.md` sections "Automated Testing Facility Boundary" (from "The model gets the entire page" down) and "Engineering Structure And Modularity". Read only those sections. Likely introducing commits: `4eab11a3a` (t1103: explicit handle publication, look retired), `27c500aa6`, `ed147b910`, `62042abc4` (t1106: complete capture required for every read), `25e993d3f`.
- A test that encodes removed behaviour changes to assert the new behaviour. A product regression is fixed in the product.
- Never weaken an assertion, raise a timeout, or skip a test. A test that only exercises behaviour a rule deleted (for example the look action, `describe_element`), with nothing new to assert, is removed, with its reason in your report.
- A cause in Core or in a must-not-touch path is reported with its cause, not fixed.

**Editing.** Write files with the file tools only (Edit/Write), never shell redirects, `sed -i` or scripts that rewrite files: a text-encoding audit fails corrupted text. Never run mutating git. Never edit baselines, versions, working documents (other than your report) or `.structure-baseline.json`.

**Product source.** You own your listed test files outright. You may also edit a product (non-test) file under `domain/src` when the fix belongs there, but only if (a) no must-not-touch rule covers it, and (b) `git -C <worktree> diff --stat -- <file>` shows it unmodified (another lane may own it). If it is already modified, do not edit it: write the exact change you need in your report. List every product file you change. Shared test helper `domain/src/runtime/llm-evidence/page-view/tests/shown-page-lines.ts` is read-only for you; request changes in the report.

**Must not touch (other tasks own them):** `domain/src/host.ts`, `domain/src/tests/**`, `domain/src/runtime/llm-evidence/runtime-contract/runtime.ts`, `domain/src/runtime/llm-evidence/target/override.ts`, `domain/src/runtime/llm-evidence/tests/recovery-selector-hints.test.ts`, `domain/src/io/tests/{gateway-output-dispatcher-definition.test.ts,gateway-output-dispatcher-durable-reconcile.test.ts,required-context.ts}`, `domain/src/runtime/tests/{carried-row-service-repair.test.ts,carried-service-repair.test.ts}`, `domain/src/runtime/paging-progress/tests/playback.test.ts`, `domain/src/client/interrupted-action/**`, everything under `apps/`, `packages/`, `scripts/`, and Core.

**Running tests.** From the worktree's `domain` directory: `DOMAIN_TEST_BUILD_LABEL=t1120-<your label> node scripts/test-domain.mjs <path fragments>` (fragments like `node-run/tests/pager-press`). Never run `pnpm test` or the whole domain suite. Other lanes edit other files at the same time; if a file you did not touch fails to compile, re-run once before reporting it.

**Acceptance (run, quote output in the report).**
1. Your fragments: every named test passes (`# fail 0`).
2. If you changed a product file: also run the tests in that file's own `tests/` folder and the fragments of any test that imports it you can find with `grep -rl`, and quote results.
3. `pnpm --filter @fluxiq-web-extension/domain check` from the worktree root passes (run it once, at the end).

**Report** to `docs/working/fluxnode-only-plan/reports/t1120/t1120-<your label>.md`: per failing test, the cause, its introducing commit, the fix (test or product, and why by the rule), before and after results; product files changed; tests removed with reasons; anything out of reach with its cause. Short. End your final message with the return contract.
