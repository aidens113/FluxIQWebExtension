# Report: w1 stale domain tests (t1114 phase B3)

## Outcome
Done. Domain check exits 0 with the test-config pass clean; the changed test files show `# fail 0`; the structure audit passes.

## What changed and why
Core's t1114 removal of candidate authoring, runtime patch and recovery exploration took Core's Flow script format renderer, candidate submission, patch execution and Stage A diagnosis with it. Each test was rewritten against what the domain still owns, or deleted when it only tested the removed path.

Rewritten (behaviour that still exists):
- `script-examples/tests/support.ts`: `sections` is now the domain's authored example tails joined (Core no longer renders a grammar around them). `act`, `loop`, `records`, `saved`, `state`, `acceptance` tests keep every assertion about the examples (they parse, are accepted by the registry, save as Flows, declare consequences, avoid scenario vocabulary). Assertions that quoted Core's removed grammar text, the legacy completion schema, or Core's act rules were dropped. Act-guidance assertions on the web operation paragraphs now read `WEB_FLOW_SCRIPT_CONTROL_OPERATIONS` directly.
- `script-guidance/tests/guidance.test.ts`: kept the frozen-paragraph hash, guidance validation, and no-gateway-call checks; the render-based checks are replaced by "the examples never carry the paragraphs".
- `runtime/failure/tests/codes.test.ts`: the two tests that ran Core's Stage A diagnosis now assert the category and parsed record for the dialog, challenge and refused-by-page codes.
- `harness-options/tests/options.test.ts`: the Core exploration-runner test became a direct one (registry refusal code, the domain's classifier reading it as `out_of_scope_refused`, no navigation).
- `target/tests/{equivalence,renamed-control}.test.ts`: the failed-action type now comes from the domain's own `WebTargetCheckFailedAction`.
- `target/tests/repair-proposal.test.ts` (moved from `tests/`, which was at the 25-file limit): calls the domain validator directly instead of Core's removed proposal step. Cases: list extraction refused `action_not_repairable`, recorded and created click repairs resolve to the same fingerprint, another control refused `target_not_equivalent`.
- `tests/opaque-target-execution.test.ts`: drops Core's patch execution round trip; keeps the target-shape guard, web normalization and fingerprint matching.
- `output-nodes/tests/trial-close-handler.test.ts`: kept the plan-check test; removed the layer-lowering test.
- `runtime/llm-evidence/tests/tools.test.ts`: removed an unused import of a removed export.
- `runtime/llm-evidence/tests/lineage.test.ts` (moved up from `tests/control-intent/tests/`, which the structure audit refused as a one-file group); imports adjusted.

Deleted (only tested removed paths):
- `script-examples/tests/parity.test.ts`: pinned the bytes and hashes of Core's rendered format plus examples, and the completion schema digest. Core's renderer no longer exists.
- `script-examples/tests/candidate-schema.test.ts`: the candidate submit tool's schema.
- `tests/control-intent/tests/host.ts` and `paired.test.ts`: candidate submission controller checks (way-out-accepts refusal, step permission); Core's `way-out-steps` and the controller are gone.

Count and class tests:
- `tests/domain.test.ts`: 21 outputs (t1106 added `web.dom.extract_hierarchy`). The binding test now lists the frame parameters (`browserFrameUrlPath`, `browserFrameId`) as the other deliberate no-state-binding parameters (t1062, `output-nodes/frame-parameters.ts`) beside `recordOutput`, on the 18 DOM nodes that declare them.
- `tests/safety.test.ts`: `web.dom.extract_hierarchy` is in the safe list; `actions/safety.ts` classes it `safe` (a read).

List-extraction case (traced): `tests/web-panel-host.test.ts` "a recorded list extraction proposes extract_list ..." expected `recordOutput.maxRecords === 1000`. Cause: the product deliberately sets no `maxRecords` (`output-nodes/extract-list/record-output.ts` and `complete-record-output.ts`: "Capture and computation have no infrastructure row limit", from the user's rule that preview or answer bounds never limit captured data; Core also calls `maxRecords` deprecated metadata that never cuts data). The test was stale. It now asserts `maxRecords` is absent and that the request keeps `maxItems: 200`. No assertion was weakened; the old one contradicted the standing rule.

Also fixed (not in the named list, needed for check exit 0): `src/tests/web-fluxnode/lane.ts` `runtimeView` had an inferred type from `fluxiq/dist/runtime/automation-runtimes` (TS2742, only reported once the semantic errors were gone). Typed through `ReturnType<FluxIQ["runtimeBundles"]["forRuntime"]>`.

Note on process: I created `support.ts` once with a shell heredoc by mistake and immediately rewrote it with the Write tool (identical content). Deletions and one directory removal used `rm`, since no file tool deletes.

## Commands run and observed results
- Core libraries rebuilt in `fxwork/t1114/!FluxIQ` (contracts, sdk, fluxiq, client-gateway-websocket, ui-components): all `Done`.
- `pnpm --filter @fluxiq-web-extension/domain check` before: 29 type errors. After: exit 0, no `error TS`. The final step line read `"reuse" ... "waited 12.7s for pid 23060's run of this step, then inputs and outputs match the stamp"` (another worker's run of the same step finished on identical inputs); an earlier run of mine printed `"build" ... "stored in the shared store"` with exit 0.
- `DOMAIN_TEST_BUILD_LABEL=t1114-w1 node domain/scripts/test-domain.mjs <changed files and dirs>` -> `# tests 202 / # pass 202 / # fail 0 / # cancelled 0`.
- Whole domain suite, `DOMAIN_TEST_BUILD_LABEL=t1114-w1 node domain/scripts/test-domain.mjs` from the repo root, run mid-work: 3405 tests, 4 failed. Three were not defects: `matcher.test.ts` "remains browser safe" and `read-vocabulary.test.ts` "every token the element printer can emit" read paths relative to the working directory (they need `domain/`), and `control-intents/tests/repair.test.ts` "repair intent comes only from the exact runtime-retained packet binding" failed while another worker was editing `runtime/llm-evidence`. Rerun from `domain/` with label `t1114-w1b`: `# tests 13 / # pass 13 / # fail 0`. The fourth was the list-extraction case above, now passing (`web-panel-host.test.ts`: `# tests 10 / # pass 10 / # fail 0`).
- `node scripts/structure-audit.mjs` -> `structure-audit: passed (244 warning(s), 524 baselined).` Two earlier failures (a one-file test group; 26 files in `llm-evidence/tests/`) were fixed by the two moves above.

## Not verified
- The whole suite was not rerun after the final edits; only the changed files, the three environment-sensitive ones, and `web-panel-host`.
- The moved `repair-proposal.test.ts` no longer proves that Core refuses failure classes a different target cannot fix before asking the domain; that was Core's behaviour and Core removed it.
- The deleted control-intent submission tests (consent membership, forged intent fields) have no downstream replacement; whether the same rules are checked on the FluxNode path was not investigated.
- `pnpm structure:baseline` was not run (it says 11 baseline entries can be lowered); that is a tracked-file change for the lead.

## Open questions or contradictions found
- Brief said to run the acceptance test command from the repo root; two existing tests only pass with `domain/` as the working directory (pnpm runs from there).
- Brief lists `frame parameters` as "older"; they are in fact deliberate (t1062), so the test now documents them rather than excluding them.
