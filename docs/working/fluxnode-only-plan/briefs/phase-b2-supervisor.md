# Brief: t1114 phase B completion and phase C

Assigned 2026-12-01 by the lead to one `supervisor` (Opus).

**Trees.** Core `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ` and downstream `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension`, branch `task/t1114-fluxnode-only` in both. Phase B is committed there. The lead has merged both `dev` branches in: t1113's environment definition, plus t1117's Core test fixes, contracts 0.33.1 and fluxiq 0.65.1. The lead runs all git.

**Read:**
- `docs/working/fluxnode-only-plan/reports/phase-b.md` (downstream tree), especially "after the merge", "Core defects", "Downstream items" and "Phase C";
- the plan's phases C and D;
- Core `AGENTS.md` (hard rule, Code Structure).

**Goal.** Finish phase B on the merged code, then run phase C and write the replay and offline page. When it is done, a chat request in any client is a FluxNode run, with nothing left behind.

**Work:**
1. **Make the merged tree build and pass.** Typecheck every Core package (fluxiq with an 8 GB heap), and fix every break between t1113 and phase B. One known break: t1113's `framework/environments/evidence/tests/model-projection.test.ts` uses `automationStudioFlowDraftSeedFromFlow`, which phase B deleted. Find how a FluxNode repair reads a saved Flow back for the model, and point that guard at it, so the "hidden values never reach the model" proof covers the path that actually runs. If no such path exists, say how repair edits a saved Flow.
2. **Hand-overs.**
   - T2: delete `framework/environments/permission/act-consequences.ts` and import your exported table.
   - T1: bind `environmentScopeAllows` and the `scope.start` check at FluxNode start, failing closed, with tests both ways.
   - `runtime.ts`: pass `runtimes: fluxiq.runtimeBundles` and bind the conversations' environments.
   - Regenerate the assistant tools (`FLUXIQ_REGENERATE_ASSISTANT_TOOLS=1`) and re-run `generated-module.test.ts`.
   - Narrow `framework/automation-service/public/index.ts`; the lead gives the go. Also remove B16's dead candidate leftovers.
   - Skip the `FluxIQServerConnection` swap: `environment-client/**` belongs to t1119, and the lead does the swap once both have landed.
3. **Core defects.** Fix `run-attempt.ts` `carriedOn()` restoring a never-published result, turning its `it.fails` test into an ordinary one. Fix the "Carry on" test wrapper as B14 describes.
4. **Downstream:**
   - Make `domain:build` pass: `domain/src/runtime/llm-evidence/{runtime-contract/runtime.ts,target/override.ts,tests/recovery-selector-hints.test.ts}` use what replaced the two removed Core types.
   - Rewrite the six domain test files in `d3-downstream-rule.md` to run FluxNodes.
   - Rewrite the e2e cancel specs that name removed endpoints.
   - `flow-lane/persisted-flow-run.ts` should read evidence `flowRuns` first.
   - The `live-launch.mjs` wording.
   - The engine-entry violation at `packages/test-runner/src/commands.ts:4`: change the `dev` copy so the downstream audit passes. t1109's held edits rebase onto it later, so list the lines you changed in the report.
5. **Phase C**, provider-free, as the report's "Phase C" lists it: the library-lane harness with measured model calls for exploration, simulation and replay; engine coverage; the Lab refusal; the panel showing the Flow in the person's project; and one ten-scenario fixture proof downstream with no browser.
6. **Docs.** Hand-write `docs/fluxnodes/guides/replay-and-offline-building.md` (Core) with the measured counts, written so a developer sees at once that replay and the offline engine are the core of FluxIQ. Link it from the FluxNodes docs index and the Core README.

**Lead's decisions on phase B's questions (not the user's words):**
- Members may import a Flow into their own home project only.
- A long API-key run moves to the person's newer valid session, re-checked at each key release, and stops when there is none.
- The SDK allows plain `http:`/`ws:` to a non-loopback host only with `allowUnencryptedConnection: true`, never for an API key. The environment client gets the same option in t1119.
- The SDK docs tell clients to keep tokens out of the start address.

**Must not touch:**
- **t1119:** contracts `client-gateway/{reconcile,message}/**`; client-gateway-websocket `{reconcile,storage-area,environment-client}/**`; fluxiq `client-gateway/service/{command-reconcile/**,commands.ts,sessions.ts}` and `client-gateway/tests/**`; downstream `apps/extension/src/background/connection/**`.
- **The downstream sweep:** every other file under `domain/src/**`. Report a failure there; do not fix it.
- **Also:** versions, baselines (lower only), working docs except reports, git.

**Acceptance** (quote every command and its output):
- every changed package's `check`;
- tests in every changed directory;
- `domain:build` and the domain check;
- extension check;
- both structure audits, with the engine-entry rule at zero.

**Tiers.** Opus for 1, 3 and 5; Sonnet for 2, 4 and 6. Partition by file, at most about eight workers. Write your reports under `reports/phase-b2/`, and end with the return contract.
