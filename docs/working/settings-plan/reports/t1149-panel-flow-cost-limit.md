# Report (worker): t1149, the panel offers no cost setting that does nothing

**Outcome:** Done

## Proof: No Runtime Path Reads `llmExecutionSettings` or Its Removed Fields

Traced `llmExecutionSettings` and every field edited in Flow Settings across `packages/fluxiq/src` and `apps/web/src` (comparing pre-WIP `96c3c403a~1` against `HEAD`):

### Removed fields (all 7 had zero runtime readers)
1. `llmExecutionSettings.maxEstimatedCostUsd` (form `llmMaxCostUsd`, "Max cost (USD)")
2. `llmExecutionSettings.tokenLimits.maxInputTokens` (form `llmMaxInputTokens`, "Input tokens")
3. `llmExecutionSettings.tokenLimits.maxOutputTokens` (form `llmMaxOutputTokens`, "Output tokens")
4. `llmExecutionSettings.tokenLimits.maxTotalTokens` (form `llmMaxTotalTokens`, "Total tokens")
5. `llmExecutionSettings.timeoutMs` (form `llmTimeoutSeconds`, "Timeout (seconds)")
6. `llmExecutionSettings.retryCount` (form `llmRetryCount`, "Provider retries")
7. `llmExecutionSettings.maxCalls` (removed from the form earlier in t1056; still carried by `storedLlmCallCount` before t1149)

### File:line proof
- **Full pre-WIP grep** (`git grep -n "llmExecutionSettings" 96c3c403a~1 -- packages/fluxiq/src apps/web/src`): matched only Flow settings form/tests (`apps/web/src/features/automation-studio/settings/flow-settings-model.ts`, `settings/tests/*`), `update-flow-settings` request validation (`packages/fluxiq/src/framework/automation-service/service/flow-settings-requests/llm-execution-settings.ts` and its test), settings revision hash (`packages/fluxiq/src/framework/automation-service/service/flow-settings/settings-fingerprint.ts:28`), SQL settings projection (`packages/fluxiq/src/framework/automation-service/service/flows/store.ts:344` and `service-flows/tests/creation.test.ts:125`), paired-client refusal tests (`packages/fluxiq/src/server/program-route/tests/program-route.test.ts:237`, `apps/web/src/app/api/programs/[programId]/[endpoint]/tests/route.test.ts:233,288`), and t1146's test asserting `session-key-provider` ignores it (`packages/fluxiq/src/tests/session-key-provider.test.ts:58`). Zero runtime readers.
- **SQL projection `settings.llm.execution` grep** (`git grep -n -E "\.llm\??\.execution|llm\.execution" packages/ apps/`): zero runtime readers; only `flow-settings-model.ts` read it to hydrate the form.
- **Provider binding (`packages/fluxiq/src/programs/_shared/runtime.ts:363-389,690`)**: reads only `metadata.llmSecretKeyId` (:366, :690), `metadata.llmProvider` (:370), and `metadata.llmModel` (:372).
- **Session-key provider resolver (`packages/fluxiq/src/runtime/llm/session-key-provider.ts:90-151`)**: reads only `input.metadata?.llmModel` (:93), `input.metadata?.llmProvider` (:96), and `input.metadata?.llmSecretKeyId` (:112, :149). Delegates to `automationStudioKeyedProviderResolution` (`packages/fluxiq/src/runtime/llm/keyed-provider-resolution.ts:23-50`), which derives `tokenLimits` solely from the catalog model's context window (:42-47) and `timeoutMs` from `AUTOMATION_STUDIO_LLM_MAX_TIMEOUT_MS` (:48), and names no money (t1146).
- **Bootstrap & instruction authority (`packages/fluxiq/src/framework/automation-service/service.ts:1424,1446` -> `packages/fluxiq/src/framework/automation-service/service/instruction-authority.ts:98-127`)**: passes `parent.metadata` into `automationStudioAnswerFirstModelResolution` -> `this.llmProviderResolver` (above); `service.ts:1446` does not pass `maxEstimatedCostUsd` into `automationStudioFlowBootstrapInstructionAuthority`, and `instruction-authority.ts:122-124` forwards only `input.provider.tokenLimits`, `input.provider.timeoutMs`, and caller-supplied `input.maxEstimatedCostUsd` — never Flow `llmExecutionSettings`.
- **Adaptation policy reader (`packages/fluxiq/src/framework/automation-service/service/flow-settings/adaptation-policy.ts:14,37,42-44`)**: reads `adaptationPolicySettings.maxEstimatedCostUsdPerRun` (kept: the Flow's chosen run cost limit, t1146) plus `llmProvider`, `llmModel`, and `llmSecretKeyId` (kept: all three are read at runtime).
- **New Flow defaults (`packages/fluxiq/src/flows/authoring/model/flows.ts:209-276,301-352`)**: `defaultAutomationStudioFlowSettingsMetadata()` and `createBlankAutomationStudioFlowArtifact()` write no `llmExecutionSettings`.

## What Changed and Why

### Reviewed WIP commits already on branch (`96c3c403a`, `f85cafe89`)
- Removed the 6 per-request LLM limit inputs, constants (`FLOW_LLM_HARD_MAX_TOKENS`, `FLOW_LLM_MAX_TIMEOUT_SECONDS`, `FLOW_LLM_DIAGNOSIS_MAX_COST_USD`, `FLOW_LLM_EXECUTION_DEFAULTS`), draft fields, validation rules, persistence-check labels, save payload `llmExecutionSettings`, and `flowSettingsMetadata` default from `apps/web/src/features/automation-studio/settings/{FlowSettingsView.tsx,flow-settings-model.ts,persistence-check.ts}` and dropped the 5 removed constants from `scripts/structure-audit/bounds-register.json`.
- Updated `packages/fluxiq/src/framework/automation-service/service/flow-settings-requests/llm-execution-settings.ts` to refuse `metadata.llmExecutionSettings !== undefined`.
- Removed `llmExecutionSettings` from `service/flow-settings/settings-fingerprint.ts` and `llm.execution` from `service/flows/store.ts` (and updated `service-flows/tests/creation.test.ts`).
- Updated `docs/architecture/automation-studio/{flow-authoring.md,persistence.md}` and replaced `flow-settings-call-count.test.tsx` with `flow-llm-limits-removed.test.tsx`.

### Additional fixes and completions landed in working tree (on top of WIP)
- `packages/fluxiq/src/framework/automation-service/service/flow-settings-requests/update.ts`: strip any legacy `current.metadata.llmExecutionSettings` during `updateFlowSettingsForRequest` so saving another setting on an existing Flow drops the removed key instead of preserving it.
- `packages/fluxiq/src/framework/automation-service/service/flow-settings-requests/bounded-whole-number.ts` (deleted) and `index.ts`: removed dead `boundedWholeNumber` helper whose only caller was the deleted `llmExecutionSettings` validator.
- `packages/fluxiq/src/framework/automation-service/service/flow-settings-requests/tests/llm-execution-settings.test.ts`: expanded refusal coverage to every removed field shape (`maxEstimatedCostUsd`, `tokenLimits`, `timeoutMs`, `retryCount`, `maxCalls`, `{}`, `null`) and added an `updateFlowSettingsForRequest` test verifying refusal without calling `saveFlow` plus dropping a legacy stored `llmExecutionSettings` on ordinary saves.
- `packages/fluxiq/src/flows/authoring/model/tests/flows.test.ts`: added explicit assertions that `defaultAutomationStudioFlowSettingsMetadata()` and `createBlankAutomationStudioFlowArtifact(...)` carry no `llmExecutionSettings`.
- `apps/web/src/features/automation-studio/settings/tests/flow-llm-limits-removed.test.tsx`: fixed two bugs in the WIP test uncovered by running vitest — changed invalid model `"deepseek-pro"` to catalog model `"deepseek-v4-pro"`, and narrowed text regex from `max cost` (which matched `"Max cost/training window"` in the unrelated LLM Budget section) to `max cost \(usd\)`.
- `apps/web/src/features/automation-studio/settings/tests/settings-view.test.tsx`: fixed the same WIP assertion (`not.toContain("Max cost")` -> `not.toContain("Max cost (USD)")`).
- `apps/web/src/features/automation-studio/settings/humanness/tests/humanness.test.tsx`: removed the stale `execution: { ... }` fixture property from `detail.settings.llm`.
- `docs/architecture/automation-studio.md`: updated lines 584-592 (which still documented the removed per-request token, call, timeout, cost, and retry settings and API limits) to match t1149.
- `docs/architecture/package-boundaries.md`: annotated the historical `FLOW_LLM_HARD_MAX_TOKENS` reference (line 1130) to note its removal with `llmExecutionSettings` in t1149.

## Commands Run and Observed Results

All commands ran in `C:/Users/osrs_/FluxStuff/fxwork/t1149/!FluxIQ` (PowerShell, no live model, no browser, panel not started):

1. `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd "C:/Users/osrs_/FluxStuff/fxwork/t1149/!FluxIQ"` (final run after all edits)
   - Result: `exit 0` — `typecheck-changed: 17 file(s) in 2 project(s), 0 error(s), 61.0 s`
2. `Push-Location packages/fluxiq; node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1149-fluxiq-tests --need-gb 3 -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/framework/automation-service/service/flow-settings-requests src/framework/automation-service/service/flow-settings src/framework/automation-service/tests/service-flows src/flows/authoring/model/tests/flows.test.ts src/tests/session-key-provider.test.ts; Pop-Location`
   - Result: `real-sql`: `14 passed (14)` files, `59 passed (59)` tests. `parallel`: `7 passed` files (`61 passed` tests); 1 failure in new test (`"deepseek-pro"` rejected as unsupported model). Fixed `"deepseek-pro"` -> `"deepseek-v4-pro"` and re-ran:
3. `Push-Location packages/fluxiq; node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1149-fluxiq-requests --need-gb 3 -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/framework/automation-service/service/flow-settings-requests; Pop-Location`
   - Result: `exit 0` — `parallel`: `2 passed (2)` files (`cost-limit-choice.test.ts`, `llm-execution-settings.test.ts`), `10 passed (10)` tests; `real-sql`: no matching files, `[vitest-groups] all groups passed: parallel, real-sql`.
4. `Push-Location apps/web; ... t1149-web-tests ...` (first attempt)
   - Result: refused by `apps/web/vitest.config.ts` (`Core's library build is 310 minute(s) behind its source`, `update.ts` newer than `dist`).
5. `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1149-fluxiq-build --need-gb 3 -- node scripts/build-cache/cli.mjs fluxiq:build`
   - Result: `exit 0` — `{"build-cache":"build","step":"fluxiq:build","ms":249875,"source":"command"}`.
6. `Push-Location apps/web; node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1149-web-settings --need-gb 3 -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/features/automation-studio/settings; Pop-Location` (before fixing `"Max cost"` text assertions)
   - Result: `11 passed`, `2 failed` (`flow-llm-limits-removed.test.tsx:92` and `settings-view.test.tsx:125` matched `"Max cost/training window"`). Fixed both to check `"Max cost (USD)"` and re-ran:
7. `Push-Location apps/web; node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1149-web-settings-final --need-gb 3 -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/features/automation-studio/settings; Pop-Location`
   - Result: `exit 0` — `parallel`: `13 passed (13)` files, `89 passed (89)` tests; `real-sql`: no matching files; `[vitest-groups] all groups passed: parallel, real-sql`.
8. `node scripts/structure-audit.mjs` (final run after all edits)
   - Result: `exit 0` — `structure-audit: 1 baseline entries can be lowered. Run "pnpm structure:baseline" to record the improvement.` / `structure-audit: passed (474 warning(s), 1278 baselined).`

## Not Verified

- Full monorepo test suite (`pnpm test`) and live browser/panel E2E tests (out of scope per brief; no panel started, no browser launched).
- `packages/fluxiq/docs/reference/framework-reference.md` (generated API reference still lists `assertFlowLlmExecutionSettings`, which still exists and is exported).

## Open Questions, Baseline & Version Notes

- **Version bump needed (not edited per Must not touch):** `packages/fluxiq/package.json` is currently `0.76.1` (`publishConfig.access: "public"`, below 1.0). Refusing `metadata.llmExecutionSettings` on `update-flow-settings` and removing `settings.llm.execution` from `getFlowMetadataDetail` is a breaking change below 1.0, so `fluxiq` needs a **minor** bump (`0.76.1` -> `0.77.0`) when merged to `dev`. `@fluxiq/web` is `"private": true` and needs no npm version bump.
- **Structure baseline (not edited per Must not touch):** `node scripts/structure-audit.mjs` reports `1 baseline entries can be lowered`; the lead can run `pnpm structure:baseline` if desired during integration.
- **Note on WIP commit scope:** WIP commit `96c3c403a` also modified `packages/fluxiq/src/framework/automation-service/service/flows/store.ts` and `service-flows/tests/creation.test.ts` (to drop `settings.llm.execution` from the SQL settings projection), and commit `f85cafe89` updated `scripts/structure-audit/bounds-register.json`. Neither is in `Must not touch`, and both are required for clean removal and passing `structure-audit`.
