# Brief (worker, read-only): map phase 2's smaller items to files

**Goal.** For each item below, find where it lives today, whether it is already done, and the smallest root-cause change, with file:line evidence. EDIT NOTHING except your report.

**Trees.** Downstream `C:/Users/osrs_/FluxStuff/fxwork/t1134/!FluxIQWebExtension`, Core `C:/Users/osrs_/FluxStuff/fxwork/t1134/!FluxIQ` (Core code under `packages/fluxiq/src/`).

**Items.**
1. **`$row` node parameters.** Phase 1 refuses a node-id parameter bound to `$row` (search Core `framework/environments/**` and `runtime/environment-nodes/**` for the refusal). What would accepting it need (how the web's row-bound steps bind targets today, `domain/src/runtime/llm-evidence/**`, Core For Each / row binding)?
2. **Act-only completion.** Where Core requires `core.set_result_processing` (with `process: null`) before accepting completion of a task that asks for no data. What decides "asks for no data" (FluxNode outputs? chat?). Smallest change.
3. **`controlIntent` companion.** Where the domain sends it and where Core validates and discards it. List every file to remove it from, both trees.
4. **Offline act guard.** `webTraceStateReadAnswer` (downstream) and the offline walker `walker.ts` (`act()` vs `read()` filtering by `recordedAnswerFits`). Trace whether a skipped `already_in_state` press reads as `succeeded` offline and whether filtering `act()` by `recordedAnswerFits` is the right guard. See `docs/working/fluxnode-only-plan/reports/t1125-supervisor.md` "Ready-to-brief lane, replay of a Flow already in its end state" and its diagnostic `alreadySavedReplay`. Name the owning directory of `walker.ts`.
5. **Offline simulation target resolution.** Where the offline simulation / offline engine resolves a saved step's target today (a domain resolver? `domain/src/runtime/offline-reads/**`?), and where Core's `framework/environments/targets/resolve-saved.ts` and `offline/**` would take over.
6. **Fixed counts** in owned paths: every `RETAINED_*`, `REMEMBERED_*` or other fixed-count cache/memory in `domain/src/runtime/llm-evidence/**`, `domain/src/element-fingerprint/**`, `domain/src/recording/**`, `domain/src/runtime/offline-reads/**`, `apps/extension/src/content/**`, Core `framework/environments/**`: name, file:line, what it holds, and what owner (build end, run end, `close()`) could release it.
7. **Old-recording readers** in those same paths: code kept only to read older recordings or saved Flows (t1122 kept some; grep "legacy", "older", "old recording", "v4", "schema", "compat"). List them.
8. **Acceptance commands.** How to run the provider-free FluxNode lanes `ten-scenario-offline-proof`, `toggle-offline-proof`, `judged-lasting-act` (find the test files, which package, the exact command, and their current model-call counts if asserted); the W6 equivalence test command; how domain and extension tests in a directory are run (`docs/architecture/repository-layout.md`).

**Report** to `docs/working/environment-definition-plan/reports/t1134/map-items.md` (downstream tree), at most ~150 lines. End with the return contract.
