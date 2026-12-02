# Brief c5: remove the dead candidate leftovers (t1114 phase B2)

Tier: worker. Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`, package `packages/fluxiq` (paths under its `src/`). Downstream tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension`.

**Goal.** Phase B removed the candidate build mode; lane B16 listed what it left behind. Remove each item that is dead, proven symbol by symbol (no caller in Core source, Core `apps/web`, or downstream `apps/`, `packages/`, `domain/src/`, `scripts/`).
1. `recoverStall` and the `recover` outcome it alone sets: `runtime/llm/decision-handlers/{stall-recovery,ladder-top}.ts`, `runtime/llm/loop-configuration.ts`, `runtime/llm/prior-nodes/settlement-context.ts`, and whatever `repeat-stall.ts`, `refused-repeat.ts`, `refusal-run.ts` and the evidence loop keep only for it. Loop detection and the model's loop decision stay; only the unreachable branch goes.
2. `runtime/llm/context-window.ts` `currentFlow` and `AUTOMATION_STUDIO_LLM_EVIDENCE_CURRENT_FLOW_TOOL_ID` (keyed on `core.submit_candidate`), the submission wording in `harness-options/bootstrap-completion.ts:244-249`, and `core.current_flow` in `evidence-moves/evidence-that-moves.ts:16`.
3. The public subpath `fluxiq/automation/candidate-authoring`: its `exports` entry in `packages/fluxiq/package.json` (line ~46) and its path in Core `tsconfig.base.json` (line 28). Remove the module behind it only if nothing else imports it.
4. The candidate tool words in `runtime/automation-activity/candidate/`, `decision-answer/`, `folded-test/`, `wording/core-tool.ts` and `ui/activity-*`. Decision (sub-supervisor): keep a word only if a reader of stored activity (a run recorded before today, rendered in the panel or chat) still needs it to show that activity in plain words; remove the rest. Name what you kept and the reader that needs it.
Tests that only exercised removed branches go with them; tests of surviving behaviour are updated, never deleted to pass.

**Owned:** `runtime/llm/**` and `runtime/automation-activity/**` (source and tests), the one `exports` entry in `packages/fluxiq/package.json` (nothing else in that file, never the version), the one path in `tsconfig.base.json`.

**Must not touch:** `framework/**`, `programs/**`, `client-gateway/**`, downstream files, versions, baselines, git (never run mutating git), working docs other than your report.

**Context:** downstream `docs/working/fluxnode-only-plan/reports/phase-b/b16-dead-branches.md` lines 190-215.

**Rules:** file tools only for writes (no shell redirects, no `sed -i`). Both repositories are public: write no exploit steps or descriptions of past weaknesses.

**Acceptance (quote each command and its output):**
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` in `packages/fluxiq` -> no errors from your change (others work in parallel; list unrelated errors, do not fix);
- `npx vitest run src/runtime/llm src/runtime/automation-activity` -> all pass;
- `node scripts/structure-audit.mjs` at the Core root -> no new violation.

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/c5-candidate-leftovers.md`: each removed symbol with its proof of deadness, each kept item and why. End with the return contract.
