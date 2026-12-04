# Brief r1-d (worker): remove the dead `controlIntent` companion

**Goal.** The domain adds a `controlIntent` companion to each resolved plan answer; Core validates and discards it. Remove the companion end to end, no backward compatibility (user, 2026-12-02). Keep the web's own intent-conflict ambiguity guards (`target-packets.ts:593-596,712-714`, `view-merge/moved-target.ts:34`): they compare intents inside the domain and stay until the phase 2 cutover deletes these files; only the sending and Core's reading go.

**Where (from `reports/t1134/map-items.md` item 3; verify each):**
- Downstream sends it: `D/domain/src/runtime/llm-evidence/plan-resolution/control-intents/answer.ts:12-15`, built in `resolve-plan-node.ts:610,684,730,758`, `target-packets.ts` (236, 280, 456, 547-548, 657, 756). Remove what only serves sending; keep `control-intents/same.ts` and whatever the guards need.
- Core reads it: `C/runtime/llm/resolved-control-intent/{contracts,index,read}.ts` (delete the directory), `C/runtime/llm/harness-options/binding.ts:23,561-566`, `harness-options/index.ts:87`, `harness-options/plan/parameter-resolution.ts:148,165,415,432`. After removal a stray `controlIntent` key beside an answer is refused as an unexpected key: change the tests that forge one (`harness-options/.../plan-parameter-resolution/tests/intent.test.ts`, `bootstrap-completion.test.ts`) to assert that.
- Docs: delete `!FluxIQ/docs/architecture/automation-studio/resolved-control-intent.md` and fix links to it; `D/docs/architecture/build-loop.md:351` and `D/docs/architecture/control-intent.md` (update to say the companion is gone; the classifier stays).
- **Do NOT delete** `D/domain/src/runtime/llm-evidence/control-intent/` (the classifier `took-offer.ts` uses).

**Trees.** Downstream `C:/Users/osrs_/FluxStuff/fxwork/t1134/!FluxIQWebExtension` (`D/`), Core `C:/Users/osrs_/FluxStuff/fxwork/t1134/!FluxIQ` (`C/` = `packages/fluxiq/src/`).
**Owned.** The files above and their tests; `D/domain/src/runtime/llm-evidence/plan-resolution/**`; `C/runtime/llm/resolved-control-intent/**`; `C/runtime/llm/harness-options/**`.
**Must not touch.** `D/domain/src/runtime/llm-evidence/control-intent/**` except reading; other Core paths; git; working documents except your report. Do not remove `RETAINED_*` counts in `target-packets.ts` (the cutover deletes the file).

**No Core build needed:** the domain stops sending, so the current Core `dist` serves downstream tests. Do not build Core.

**Acceptance** (quote commands and output):
- Core: `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/llm/harness-options src/runtime/llm/resolved-control-intent` (from `packages/fluxiq`; the second dir is gone, drop it once deleted); `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit` (other workers edit Core concurrently: report errors outside your files only).
- Downstream: `DOMAIN_TEST_BUILD_LABEL=t1134d node domain/scripts/test-domain.mjs runtime/llm-evidence/plan-resolution/ runtime/llm-evidence/tests/lineage runtime/llm-evidence/node-run/press-effect/`; `pnpm --filter @fluxiq-web-extension/domain check`.
- `grep -rn controlIntent` over both trees' `src` (excluding `dist`, `node_modules`) shows only the classifier and guards you kept; quote the count.
- `node scripts/structure-audit.mjs` in both trees.

**Report** to `D/docs/working/environment-definition-plan/reports/t1134/r1-d-control-intent.md`. End with the return contract.
