# Brief p1b: phase C through the API, the SDK and the panel (t1114)

Tier: worker-heavy. Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`. Provider-free: scripted providers only, no network beyond loopback test servers, no browser.

**Goal.** Prove that what a client sees of a FluxNode run is the same run, end to end, for every client path:
1. **API and SDK event order.** A FluxNode run that explores, then runs the offline engine after its draft, then ends, delivers its `activity` and `offline` events (start and end of offline work, distinct from live work) in order through the HTTP API (`packages/fluxiq/src/server/fluxnode-api/`) and through `@fluxiq/sdk`'s client `follow`/`startRun` (`packages/sdk/src/`). Same order, same markers, on both. A later run of the same request replays with zero model calls and shows no offline work.
2. **The panel shows the Flow in the person's project.** A chat request made as a signed-in person (panel session) or a paired client, on the authenticated mount (`apps/web/src/app/api/fluxnode/v1/[...path]`), saves its Flow in that person's home project, and the panel's project and Flow reads that person uses show it; another person in the same workspace does not see it. Find the reads the panel's project and Flow pages use and assert through them.
3. Record the provider-call counts you observe on each path, for the docs page.
Reuse existing lanes and fixtures (`packages/fluxiq/src/framework/automation-service/service/fluxnode/tests/library-lane.ts`, `framework/tests/kiosk-fluxnode-lane.ts`, the mount's tests from lanes B5, B12, B15) rather than writing new harnesses. Do not rebuild Core packages (other workers edit `packages/fluxiq` source while you run, so a build would catch them mid-edit). If `apps/web` tests refuse a stale dist, run them with a scratch source-alias vitest config kept in your scratchpad (as lanes B9a and B15 did), and say so.

**Owned:** new test files under `packages/fluxiq/src/server/fluxnode-api/tests/`, `packages/sdk/src/**/tests/`, and the `tests/` folders beside the `apps/web` mount and panel reads you assert through. Test-only changes; if a test exposes a product defect, report it with its cause and stop, unless the fix is a single file you can name and is outside the must-not-touch list.

**Must not touch:** `packages/fluxiq/src/framework/**` source (other workers edit it now), `programs/_shared/runtime.ts`, `client-gateway/**` and `client-gateway-websocket/**` (t1119), `apps/web/src/server/connect/**`, versions, baselines, git (never run mutating git), working docs other than your report.

**Rules:** file tools only for writes (no shell redirects, no `sed -i`). Both repositories are public: write no exploit steps or descriptions of past weaknesses. No timeout raised. Mark any test that opens real SQLite with `// @fluxiq-test-group real-sql`.

**Acceptance (quote each command and its output):**
- `npx vitest run src/server/fluxnode-api` in `packages/fluxiq` -> pass;
- `npx vitest run` in `packages/sdk` -> pass;
- the `apps/web` tests you added, with the command you used -> pass;
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` in `apps/web` and `packages/sdk` -> no errors in your files;
- `node scripts/structure-audit.mjs` at the Core root -> passed.

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/p1b-phase-c-clients.md`: each proof with file and test name, the observed event sequence, provider-call counts. End with the return contract.
