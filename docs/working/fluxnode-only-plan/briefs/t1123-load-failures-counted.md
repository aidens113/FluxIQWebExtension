# Brief: a test file that fails to load is counted as a failure

**Goal.** Today a test file that throws while it loads never appears in the TAP failure counts, in either test runner. The day's sweep reported domain failures by `# fail`, and two such files hid in plain sight (`src/client/tests/gateway-command-parameters.test.ts`, `src/io/tests/input-model.test.ts`). Make every load failure a counted, named failure in both runners, so no summary can miss one.

**Worktree.** `C:/Users/osrs_/FluxStuff/fxwork/t1123/!FluxIQWebExtension`, branch `task/t1123-load-failures-counted`. The Core worktree beside it is read-only.

**Today:**
- `domain/scripts/test-domain.mjs` catches a load failure, prints it to stderr and sets exit 1, then keeps loading the rest. The TAP output has no `not ok` for it.
- `apps/extension/scripts/test-extension.mjs` stops at the first file that throws: every file after it never loads, and the TAP output again has no `not ok` for it.

**Do:**
- In both runners, load every file. For each one that throws while loading, register a failing node:test test named `<repository-relative path> loads`, which fails with that file's error. The file then appears as `not ok`, is counted in `# fail`, and the rest still load. Keep the stderr lines and exit 1.
- The extension runner's `before` gate must still hold every test until all files have loaded.
- Put the loading loop behind a small exported function in each runner, so each can be tested with a fake loader: one file throwing, the others still loaded, and the failure registered. Tests go in `domain/scripts/tests/test-domain.test.mjs` and `apps/extension/scripts/tests/` (the extension runner already runs that folder's tests).
- Prove it end to end: run `DOMAIN_TEST_BUILD_LABEL=t1123-lf node domain/scripts/test-domain.mjs client/tests/gateway-command-parameters io/tests/input-model`. Both files fail to load today; the output must now show `not ok` for each and count them in `# fail`. Do not fix those two files; t1122 owns them.

**Owned:** `domain/scripts/test-domain.mjs`, `domain/scripts/tests/test-domain.test.mjs`, `apps/extension/scripts/test-extension.mjs`, and new test files under `apps/extension/scripts/tests/`.

**Must not touch:** the root `package.json` (t1114), any `src/**` file, Core, working docs except your report, git. Write files with the file tools only, never shell redirects or sed -i.

**Acceptance** (quote each command and its output):
- the end-to-end run above;
- `node --test domain/scripts/tests/test-domain.test.mjs`;
- `EXTENSION_TEST_BUILD_LABEL=t1123-lf node apps/extension/scripts/test-extension.mjs scripts/tests`, or the narrowest equivalent that runs the runner's tests;
- `node scripts/structure-audit.mjs`.

**Report** to `docs/working/fluxnode-only-plan/reports/t1123-load-failures-counted.md`. End with the return contract.
