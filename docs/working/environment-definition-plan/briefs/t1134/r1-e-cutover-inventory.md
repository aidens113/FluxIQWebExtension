# Brief r1-e (worker-heavy, read-only): inventory for the web cutover onto environment nodes

**Goal.** Phase 2 deletes the web's `tN` handles, its scorer and its renderer with no second path left. That code (`D/domain/src/runtime/llm-evidence/**`, 34.5k lines) also carries web behaviour that standing user rules require: every node retries (2026-10-07), a stale target is re-found from the step that found it (2026-10-28), no-effect presses count as failures, the full page reaches the model, permission questions for lasting acts. Before anyone deletes, classify every module so no required behaviour is dropped. EDIT NOTHING except your report.

**Scope.** Every module (directory or file) under `D/domain/src/runtime/llm-evidence/` — in depth `node-run/**`, `plan-resolution/**`, `harness-options/**`, `page-view/**`, `full-page/**`, `structure/**`, `state-digest/**`, `way-out-handles/**`, `judge-evidence/**`, `system-instructions/**`, `script-guidance/**`, `script-examples/**`; lighter for the rest. Also `D/domain/src/runtime/target-reacquire/**` and `D/apps/extension/src/content/identity/**`.

**For each module, one row:** path, lines, what it does in one sentence, and one class:
- **S superseded** by Core's identity engine or view (`C/runtime/environment-nodes/**`, `C/framework/environments/**`): name the Core piece.
- **X moves to the client's action code** (`D/apps/extension/src/content/action-runtime/**`): the behaviour is how a web act is performed or checked.
- **N needs Core**: required behaviour Core's environment path lacks; name the gap (use the G-numbers of `reports/t1134/map-pipeline.md` section 5 or add new ones) and the user rule it serves.
- **G guidance**: model-facing web text that moves into the web definition's `guidance`, rewritten for `[n…]` ids.
- **K keep** in the domain behind a definition hook (say which hook).
- **D dead**: nothing reachable needs it, or it exists only for old recordings (no backward compatibility, user 2026-12-02).
Then: the cutover split into 3-5 briefs partitioned by file with dependency order and the Core gaps each needs first; and a list of the tests that encode required behaviour, which must be ported, not deleted.

**Trees.** Downstream `C:/Users/osrs_/FluxStuff/fxwork/t1134/!FluxIQWebExtension` (`D/`), Core `C:/Users/osrs_/FluxStuff/fxwork/t1134/!FluxIQ` (`C/` = `packages/fluxiq/src/`).
**Context.** `D/docs/working/environment-definition-plan.md` "Design" and "Phase 2"; `D/docs/working/environment-definition-plan/reports/t1134/map-pipeline.md` (whole); the "Engineering Structure" and "Automated Testing Facility Boundary" rules in `D/AGENTS.md` for the user rules named above.

**Report** to `D/docs/working/environment-definition-plan/reports/t1134/r1-e-cutover-inventory.md`. Tables may be long; keep prose short. End with the return contract.
