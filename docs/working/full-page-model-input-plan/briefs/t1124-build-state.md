# Brief: domain build state keeps what a build needs, with no cap that drops it

**Goal.** Core's domain build state (`packages/fluxiq/src/runtime/flow-authoring/domain-build-state/`, `limits.ts`, `document.ts`) refuses a value over 64 KiB, and a build scope over 256 KiB or 64 keys. It keeps only the 16 most recently written builds per Flow and silently drops the rest. A refused write is swallowed by the domain's callers, so state is lost without anyone being told.

t1122 found it: a large page's printed-handle numbering is never kept, so a restarted host refuses handles it printed.

The user's rules forbid this: "no arbitrary limit", fix the root cause, and every failure says why. Make build state keep exactly what a build may still need, with no size or count cap that refuses or drops it, and make every failed write visible.

**Trees.** Core `C:/Users/osrs_/FluxStuff/fxwork/t1124/!FluxIQ`, downstream `C:/Users/osrs_/FluxStuff/fxwork/t1124/!FluxIQWebExtension`, branch `task/t1124-build-state` in both.

**Do:**
1. **Read first.** Read how the state is stored today (`store.ts`, `document.ts`, `accessor.ts`) and every reader and writer, in Core and in the web domain (`domain/src/runtime/llm-evidence/**`: the build memories from t728 and t743, and `node-run/printed-handles/memory.ts` from t1122).
2. **Store values separately.** Each value is stored under its own key, one row or record per build and key, so writing one key never rewrites the others. Remove `maxValueBytes`, `maxScopeBytes` and `maxKeysPerScope`. Keep the key and id format checks: they are format rules, not caps.
3. **Retire by lifecycle, not count.** Replace `maxBuildsPerFlow` with the build's own lifecycle. A build's state lives while that build can still resume, and goes when the build ends (finished, failed for good, or superseded by the Flow's next build), at the point the engine already decides that. Name that point in your report. If it is in a file t1114 owns, stop and report the exact change.
4. **Make failures visible.** A write that fails (storage error, invalid key) reaches the caller as an error. The web domain's callers stop swallowing it: they keep today's safe behaviour (for printed handles, a refusal after a restart) and record the failure where a run's failures are recorded, with its reason.
5. **Tests first,** each failing on today's code:
   - a 1 MiB value round-trips;
   - 200 keys in one build;
   - 40 builds of one Flow, every live one kept;
   - an ended build's state is gone;
   - a storage failure reaches the domain caller and is recorded;
   - a page whose printed-handle numbering is over 64 KiB survives a restart.

**Owned:** Core `runtime/flow-authoring/domain-build-state/**` and its persistence module, plus the tests beside them; downstream the domain build-state callers named above.

**Must not touch:**
- **t1114:** `framework/automation-service/service.ts`, `service/fluxnode/**`, `service/answer-first/**`, `runtime/llm/evidence-loop*`, `runtime/llm/decision-handlers/loop-check.ts`, `runtime/conversations/**`, `programs/**`, `server/fluxnode-api/**`, `ui-components/src/chat/**`; downstream `domain/src/runtime/llm-evidence/{runtime-contract/runtime.ts,target/override.ts,tests/recovery-selector-hints.test.ts}`, `domain/src/host.ts`, `domain/src/tests/**`, `packages/test-runner/**`.
- **Check every file first** against `git -C C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ diff --name-only dev...HEAD` and its `status --porcelain`, and the same for the downstream t1114 tree. If a file you need is there, stop and report the change.
- **Also:** versions, baselines, working docs except reports, git. Write files with the file tools only.

**Acceptance** (quote each command and its output):
- fluxiq `vitest run` over the build-state folder and every reader's tests;
- `pnpm --filter fluxiq check`;
- domain `test-domain.mjs` over the changed directories;
- the domain check;
- both structure audits.

**Report** to `docs/working/full-page-model-input-plan/reports/t1124-build-state.md`. End with the return contract.
