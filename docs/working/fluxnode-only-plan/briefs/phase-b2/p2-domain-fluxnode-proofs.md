# Brief p2: domain tests on FluxNodes and the ten-scenario offline proof (t1114 phase B2/C)

Tier: worker-heavy (escalated from lane d1, whose report is attached by path below). Downstream tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension`; Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ` (read only; its dist is from before today's edits, so prefer APIs that existed in phase B). Provider-free, no browser.

**Context first:** `docs/working/fluxnode-only-plan/reports/phase-b2/d1-domain.md` (why a straight swap failed), then Core `packages/fluxiq/src/framework/automation-service/service/fluxnode/index.ts` (start, `importFlow`, `exportFlow`, runs by name), and `packages/fluxiq/src/framework/environments/register/tests/register-environment.test.ts` third case (an exported Flow brought in with `importFlow` and replayed with `cost.calls: 0`).

**Goal.**
1. Build one shared test-support fixture: a web FluxNode export with correct digests that `importFlow` accepts, for a Flow on one of the ten realistic scenarios (`everything-store`, `job-board`, ... see repository `AGENTS.md`), plus the runtime selection the web run uses (the process's own domain, the registry's fallback view). Place it by the placement rules as test support.
2. Rewrite these six files to run FluxNodes, keeping what each proves where it still exists:
   `domain/src/io/tests/{gateway-output-dispatcher-definition.test.ts,gateway-output-dispatcher-durable-reconcile.test.ts,required-context.ts}`, `domain/src/runtime/tests/{carried-row-service-repair.test.ts,carried-service-repair.test.ts}`, `domain/src/runtime/tests/paging-progress/tests/playback.test.ts`.
   Decisions (sub-supervisor): required-command behaviour is proven where it now lives, the environment dispatcher during a saved-Flow replay, through a FluxNode run of the fixture. For the two carried-repair files, keep the web-specific part (how the domain re-finds a carried row or target) proven through a FluxNode repair against a recording; delete only cases that prove Core's removed runtime-session repair loop, naming each deleted case and why.
3. **Ten-scenario offline proof.** One test, no browser: the web trace-state domain (`domain/src/runtime/offline-reads/state-domain/`) runs the fixture's Flow through Core's offline engine against a saved recording of that scenario, with zero provider calls asserted, and a FluxNode replay of it with `cost.calls: 0`. Record both counts.

**Owned:** the six files above; new files only elsewhere (the fixture, the proof test) placed by the placement rules. No edit to any existing file under `domain/src/**` outside the six.

**Must not touch:** existing `domain/src/**` files other than the six (a separate sweep owns them; list failures, do not fix; `llm-evidence/target/tests/{equivalence,renamed-control}.test.ts` are known), Core, `apps/extension/src/background/connection/**`, versions, baselines, git (never run mutating git), working docs other than your report.

**Rules:** file tools only for writes (no shell redirects, no `sed -i`). Both repositories are public: write no exploit steps or descriptions of past weaknesses. Model guidance and fixtures never mirror a scenario's answer into product text. No timeout raised.

**Acceptance (quote each command and its output):**
- `cd domain && DOMAIN_TEST_BUILD_LABEL=b2-p2 node scripts/test-domain.mjs io/tests/gateway-output runtime/tests/carried runtime/tests/paging-progress offline-reads` (plus your new test's path fragment) -> your files pass;
- `cd domain && npx tsc -p tsconfig.test.json --noEmit` -> no errors in your files (list the count elsewhere);
- `node scripts/structure-audit.mjs` -> no violation.

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/p2-domain-fluxnode-proofs.md`: per file what it proves now, deleted cases and why, the measured counts. End with the return contract.
