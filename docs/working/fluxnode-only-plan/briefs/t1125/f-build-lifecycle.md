# Brief f-build-lifecycle (t1125 items 7 and 8)

Tier: worker-heavy (Opus). Read `briefs/t1125/_rules.md` (this folder) first; it holds the trees, rules and commands.

**Goal 1 (item 8, first).** The domain keeps explored-packet stores (`domain/src/runtime/llm-evidence/shown-packets/`, the `toolPackets`/`failurePackets` windows in `tools.ts`) only for `validateTargetOverrideEvidence` and `resolvePlanNodeParameters`' `handleEvidence`. Check in Core (`C:/.../t1125/!FluxIQ/packages`) whether anything still calls either or passes `handleEvidence`. If nothing does, remove the stores, both lookups and everything only they use, with their tests; never extract-and-drop. If something does, keep them and cite the caller.

**Goal 2 (item 7).** t1124 calls `this.domainBuildState.startBuild`/`endBuild` around each build in Core `framework/automation-service/service.ts` (lines ~1438 and ~1456). Give the domain a build-ended hook at that same point: a generic port on the environment/domain bundle Core already passes (no web words in Core), called after `endBuild` with `{ projectId, flowId, buildId }`, whatever way the build ended. Then every in-process build memory in the domain drops that build's memory on the hook and reloads from the build-state store on next use: whatever of shown packets survives Goal 1, printed handles, shown addresses, the t728/t743 build memories (`node-run/build-state/memory.ts` and its users), and the cleared-way-out in-process cache (`domain/src/cleared-way-outs/registry.ts`). This replaces the "16 most recently served builds" (`REMEMBERED_BUILDS`) rule everywhere it appears in the domain: grep for it and for any other count of builds, and remove every one.

**Context.** Downstream `docs/working/full-page-model-input-plan/reports/t1124-build-state.md` (sections "Downstream" and "Step 3") and `docs/working/fluxnode-only-plan/reports/phase-b3/w2-explored-page-window.md`. User rule "No arbitrary limit" (downstream `AGENTS.md`).

**Tests first.**
- Core: the hook is called once per build on success, on failure and on a throw, after `endBuild`; a bundle without the hook still works.
- Domain: 40 builds served in one process keep every running build's memory (no eviction by count); a build's memory is gone from the process after its hook and comes back from the store on next use; a cleared way out survives its build ending (it is Flow-scoped) and is reloaded from the store.

**Owned:** Core `framework/automation-service/service.ts` (only the build start/end block and the hook call), the bundle or port type file that declares the hook (name it), `runtime/flow-authoring/domain-build-state/**`; downstream `domain/src/runtime/llm-evidence/**` except `node-run/run.ts` and `node-run/press-effect/**`, `domain/src/cleared-way-outs/**`, the domain file that registers the bundle (name it), Core `docs/architecture/automation-studio/llm-flow-bootstrap.md` ("Durable domain build state" only), downstream `docs/architecture/build-loop.md`.

**Must not touch:** `service.ts` outside that block (lane g will edit `close()` after you), `service/answer-first/**`, `service/fluxnode/**`, `runtime/llm/**`, `runtime/flow-authoring/draft/**`, `framework/environments/**` except the port type if it lives there (then name it), `domain/src/runtime/offline-reads/**`, `domain/src/runtime/act-landing/**`, `domain/src/tests/web-fluxnode/` existing files, versions, baselines.

**Acceptance (quote command and output):**
- new tests fail before and pass after;
- Core `npx vitest run src/runtime/flow-authoring/domain-build-state` plus the directory of your hook test -> all pass; Core typecheck -> no errors in your files;
- after rebuilding Core libraries: `DOMAIN_TEST_BUILD_LABEL=t1125-f node domain/scripts/test-domain.mjs runtime/llm-evidence/ cleared-way-outs/tests/ io/tests/gateway-output-dispatcher` -> all pass (name any failure outside your files);
- `grep -rn "REMEMBERED_BUILDS\|validateTargetOverrideEvidence" domain/src` -> only what your report justifies;
- domain check -> exit 0; both structure audits -> no new violation (run `pnpm structure:baseline` only to lower entries your removals freed, and say so).

**Report:** `docs/working/fluxnode-only-plan/reports/t1125/f-build-lifecycle.md`.
