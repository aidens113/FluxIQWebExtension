# Brief c-toggle-engine (t1125 item 3)

Tier: worker-heavy (Opus). Read `briefs/t1125/_rules.md` (this folder) first; it holds the trees, rules and commands.

**Goal.** A web press that flips its own control's words (a toggle: "Save" becomes "Saved") is drafted with `parameters.ensureState`, which the run's recording lacks, so Core's offline engine fails that Flow on the run's own exploration. Every live web run uses the engine (user rule "HARD RULE: the offline engine is never left out", downstream `AGENTS.md`), so this blocks live runs. Make the recording carry what the engine needs, or make the engine read the step as it was recorded, whichever is the real root. A Flow must pass the engine on the very recording it was explored on.

**Context.** Phase B2's p2 lane found it: downstream `docs/working/fluxnode-only-plan/reports/phase-b2/p2-*.md` (read only the toggle part). `ensureState` appears in Core `engine/automation/node-execution/already-in-state.ts`, `service/answer-first/flow-run/{stated-toggles,stamped-plan,input-bound-steps}.ts`, `service/answer-first/draft-assembly/assembled.ts`, `service/answer-first/task-memory/stated-toggle.ts`. The web engine's state half is the domain's `domain/src/runtime/offline-reads/state-domain/`; the proof test is `domain/src/runtime/offline-reads/state-domain/tests/ten-scenario-offline-proof.test.ts`.

**Steps.**
1. Test first on the web FluxNode fixture (`domain/src/tests/web-fluxnode/`; add your own test file, do not edit the fixture's existing files): a FluxNode run that presses a toggle, saves its Flow, and the engine runs it on that run's recording. Show it fail with the engine's cause.
2. Trace why: what the recording holds for the press, what the engine expects for `ensureState`, and which side is wrong. Fix that side. A replay must still never repeat a lasting act whose state already holds.
3. Re-run the proof test and quote its model-call counts (they must not rise).

**Owned:** Core `service/answer-first/offline-engine/**`, `service/answer-first/flow-run/**`, `service/answer-first/task-memory/stated-toggle.ts`, `engine/automation/node-execution/**`, `runtime/automation-runtimes/offline-acts/**`, `runtime/recording/**`; downstream `domain/src/runtime/offline-reads/**`, new test files under `domain/src/tests/web-fluxnode/tests/`. If the fix belongs in `service/answer-first/draft-assembly/assembled.ts` (lane b's), report the exact change.

**Must not touch:** `framework/automation-service/service.ts`, `service/answer-first/{attempt,draft-assembly,result,setup,attempt-in-flight}/**`, `service/fluxnode/**`, `runtime/flow-authoring/**`, `runtime/llm/**`, `runtime/result-verification/**`, `framework/environments/**`, `domain/src/runtime/llm-evidence/**`, existing files in `domain/src/tests/web-fluxnode/`, versions, baselines.

**Acceptance (quote command and output):**
- the new test fails before the fix and passes after;
- Core `npx vitest run` on each changed Core directory -> all pass; Core typecheck -> no errors in your files;
- after rebuilding Core libraries: `DOMAIN_TEST_BUILD_LABEL=t1125-c node domain/scripts/test-domain.mjs runtime/offline-reads src/tests/web-fluxnode` -> all pass, with model calls per phase quoted;
- domain check -> exit 0; both structure audits -> no new violation.

**Report:** `docs/working/fluxnode-only-plan/reports/t1125/c-toggle-engine.md`.
