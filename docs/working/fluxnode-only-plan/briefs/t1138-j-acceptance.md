# Brief (worker): finish t1138's acceptance

**Goal.** Every check in `docs/working/fluxnode-only-plan/reports/t1138-supervisor.md` ("Exact next commands") run on the final code and green, so the lead can merge. `dev` was merged in today (docs, and the README's shop example in `docs/fluxnodes/quick-start/`).

**Trees.** Core `C:/Users/osrs_/FluxStuff/fxwork/t1138/!FluxIQ`, downstream `C:/Users/osrs_/FluxStuff/fxwork/t1138/!FluxIQWebExtension`.

**Read.** Only that report. Do not read the plan or other reports.

**Do, in order.**
1. Rebuild the Core dists: `pnpm --filter @fluxiq/contracts --filter @fluxiq/sdk --filter fluxiq --filter @fluxiq/client-gateway-websocket --filter @fluxiq/ui-components build`.
2. Every command under "Exact next commands" item 1, by hand, with the report's paths. Add: the README quick-start test of the shop example (fluxiq readme quick start test, found by searching for `quick-start` in `packages/fluxiq/src` tests), and worker i's extension tests as the report names them.
3. `stalled-provider.test.ts` "ends at its deadline even when the signal does not reach": ENOENT on `meta.json`. Run it alone three times. If it fails, find why at the root (who deletes or never writes the file; is it a real race in the product or in the test). If it passes alone, read the test and the code and say whether the race is real; a real race is fixed at its root, never by a longer wait or a retry. If the cause is unclear after an honest try, stop on that item and report what you know.
4. Fix any other red check at its cause. A test is never loosened to pass.
5. `node scripts/structure-audit.mjs` last, in both trees, after your last edit.

**Owned.** Test files on the branch, and `packages/fluxiq/src/runtime/llm/provider-retry/**` if item 3 needs it. Anything else: say it in the report first, with the file and the reason, and keep the edit to a few lines. Must not touch: `.structure-baseline.json` (the lead regenerates it), versions, migrations.

**Rules.** Heavy steps (tsc, vitest, builds, audits), one at a time, each through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run <label> --need-gb <n> -- <command>`; a long wait is normal, keep waiting. Run long waits in the foreground with a long timeout, or in the background and wait for the completion notice; never end your turn while a job you need is running. No git that changes anything, no live model, no browser, ports 4000/3000/4777 stay free. Fable is never used.

**Report** to `docs/working/fluxnode-only-plan/reports/t1138/j-acceptance.md` (downstream tree): one table row for each command with its observed counts; the traced cause of item 3; what changed. End with the return contract.
