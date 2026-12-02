# Brief s1: home-project access and the engine-failure ending (t1114 phase B2)

Tier: worker-heavy. Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`, package `packages/fluxiq` (paths under `src/framework/automation-service/service/fluxnode/`).

**Goal.**
1. **A person's FluxNode work stays in projects that person may use.** The lead's decision: members may import a Flow into their own home project only. Make that hold for every request that names a home project (`context.home` on a run, `home` on `importFlow` and `exportFlow`, a run by Flow id): for a person caller (`panel_session`, `paired_client`, `api_key`), the named project must be one that person may use, decided by the same project access check the panel's own program reads use (find what makes `list-flows`/`get-flow` answer 403 to another member; reuse it, never a second rule). Today `run-context/admission.ts` and `flow-import/import-flow.ts` only check that the project exists. Refuse with a plain `invalid_request`-class message that does not reveal whether the project exists. Non-person callers (the process owner, loopback open mode) keep today's behaviour. Tests both ways for each request kind: the person's own project is accepted; another member's project in the same workspace is refused, and nothing is written there.
2. **A run whose offline engine cannot run ends truthfully.** When recordings exist and the engine cannot run them, `finish()` in `create-fluxnode-service.ts` (about line 425) catches the error and ends the run `stopped` with `cost.calls: 0`, no `offline` block and no `attemptId`, and the chat shows "Build failed: what the model wrote could not be used". The rule (Core `AGENTS.md`, "HARD RULE: the offline engine is never left out"): such a run fails with the cause. Make the result carry the real ending (`flow_bootstrap.offline_engine_failed`, its cause in plain words), the calls actually spent, the attempt id and the `offline` block, and the person-facing words name the real cause. Phase C's `service/fluxnode/tests/phase-c/tests/offline-in-runs.test.ts` measures today's wrong ending: update it to assert the true one.

**Owned:** `service/fluxnode/**` source and tests, except `runtime-view/**` and `tests/phase-c/tests/chat-turn-runs.test.ts`; plus the one wording file the chat ending comes from (name it).

**Must not touch:** `framework/environments/**`, `service/answer-first/offline-engine/**`, `runtime/automation-runtimes/**`, `programs/_shared/runtime.ts` (another worker edits these now), `client-gateway/**` (t1119), `apps/web/src/server/connect/**`, versions, baselines, git (never run mutating git), working docs other than your report.

**Rules:** file tools only for writes. Both repositories are public: in code, comments, tests and your report, describe only the rule as it now holds; write no exploit steps and no description of the earlier behaviour as a weakness.

**Acceptance (quote each command and its output):**
- `npx vitest run src/framework/automation-service/service/fluxnode src/server/fluxnode-api` in `packages/fluxiq` -> all pass;
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` -> no errors in your files;
- `node scripts/structure-audit.mjs` at the Core root -> passed.

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/s1-home-and-engine-ending.md`. End with the return contract.
