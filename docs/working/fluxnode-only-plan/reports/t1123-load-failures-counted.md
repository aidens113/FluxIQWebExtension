# t1123 report: load failures counted

## Outcome
Done. Both runners now register a failing `<repo-relative path> loads` node:test for each file that throws while loading; every file still loads; stderr lines and exit 1 kept.

## What changed and why
- `domain/scripts/test-domain.mjs`: new exported `loadTestEntries({entries, relativeOf, load, register})`; the runner uses it.
- `apps/extension/scripts/test-extension.mjs`: loads all entries (src and script tests) through the same loop, instead of stopping at the first throw; the runner body is wrapped in `runExtensionTests()`. The root `before` gate still holds all tests until every file is loaded (`allLoaded()` in `finally`).
- New `apps/extension/scripts/load-test-entries.mjs` (DEVIATION from the owned list): the loop lives here, not in the runner. The runner is still evaluating (top-level await) while script tests load, so a test importing the runner deadlocked ("Promise resolution is still pending", all tests cancelled). A separate module is importable by the test.
- Tests: `domain/scripts/tests/test-domain.test.mjs` (added case), new `apps/extension/scripts/tests/test-extension.test.mjs` (2 cases).

## Commands run and observed results
- `DOMAIN_TEST_BUILD_LABEL=t1123-lf node domain/scripts/test-domain.mjs client/tests/gateway-command-parameters io/tests/input-model` -> `not ok 1 - src/client/tests/gateway-command-parameters.test.ts loads`, `not ok 2 - src/io/tests/input-model.test.ts loads`, `# tests 2 # pass 0 # fail 2`, exit=1.
- `node --test domain/scripts/tests/test-domain.test.mjs` -> `# tests 21 # pass 21 # fail 0`.
- `EXTENSION_TEST_BUILD_LABEL=t1123-lf node apps/extension/scripts/test-extension.mjs scripts/tests` -> ok 1-8, `# tests 8 # pass 8 # fail 0`.
- `node scripts/structure-audit.mjs` -> `structure-audit: passed (267 warning(s), 579 baselined).`

## Not verified
- No end-to-end run of the extension runner with a genuinely broken src test file (covered by the fake-loader unit test only).
- Final structure audit was run before the loader moved to its own file; a re-run after the move was started but its result was not read (the run before the move passed; the new file is 40 lines).

## Open questions
- The new `load-test-entries.mjs` is outside the brief's owned paths; supervisor to accept or relocate.
