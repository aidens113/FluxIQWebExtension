# Brief e-offer-replay (t1125 item 6)

Tier: worker-heavy (Opus). Read `briefs/t1125/_rules.md` (this folder) first; it holds the trees, rules and commands.

**Goal.** An interruption is answered through its way out, never its offer. t1114's w3 lane made the domain never mark a press that took an offer (pressed "Subscribe" or "Accept and subscribe" with `consequences: []`) as an interruption, so it stays a plain step. But Core's replay can still make a step optional when its target is gone on a later replay (`runtime/flow-authoring/draft/sometimes-present.ts`, applied by `runtime/llm/node-tools/dry-run-gate.ts` `madeOptional`) without checking whether the press took an offer. Rule: a step whose press took an offer is never made optional. Also remove the unused `controlIntents` output of Core's completion (`runtime/llm/harness-options/bootstrap-completion.ts`, `plan/parameter-resolution.ts`), or wire it into this rule, and update Core's `docs/architecture/automation-studio/resolved-control-intent.md` to describe today's code (the candidate controller it names is gone).

**Context.** Downstream `docs/working/fluxnode-only-plan/reports/phase-b3/w3-control-intent-checks.md` (whole file; it explains the classification, `webPressTookOffer`, and why a Core refusal was rejected: it would add a failure ending). Core must stay free of web concepts (downstream `AGENTS.md`, "Core automates any environment"): Core learns "this press took an offer" through a generic, environment-neutral fact the environment states, never by reading web words.

**Steps.**
1. Decide how Core knows a step's press took an offer: a fact on the drafted step that the domain sets from `webPressTookOffer`, or the host's control intent already carried. Prefer the smallest generic contract; say why.
2. Test first (Core): a drafted step marked as having taken an offer, whose target is gone on replay, is not made optional (and the replay reports the step's target as gone in plain terms); an ordinary missing step still is. Test (domain, on the shared web FluxNode fixture via `took-offer.test.ts`): a whole FluxNode run where the Subscribe offer disappears on the next replay keeps the step required.
3. Remove or wire `controlIntents`; never extract-and-drop. Update the doc.

**Owned:** Core `runtime/flow-authoring/draft/sometimes-present.ts` (and its tests), `runtime/llm/node-tools/dry-run-gate.ts` (and tests), `runtime/llm/harness-options/**`, `docs/architecture/automation-studio/resolved-control-intent.md`; downstream `domain/src/runtime/llm-evidence/node-run/run.ts`, `node-run/press-effect/**`. A new drafted-step field may go in the step contract file it belongs to; name it in your report.

**Must not touch:** `framework/automation-service/service.ts`, `service/answer-first/**`, `service/fluxnode/**`, other `runtime/flow-authoring/draft/**` files (lane b; report a needed change), `runtime/result-verification/**`, `framework/environments/**`, other `domain/src/runtime/llm-evidence/**` files (lane f), `domain/src/tests/web-fluxnode/` existing files, versions, baselines.

**Acceptance (quote command and output):**
- new tests fail before and pass after;
- Core `npx vitest run src/runtime/flow-authoring/draft src/runtime/llm/node-tools src/runtime/llm/harness-options` -> all pass; Core typecheck -> no errors in your files;
- after rebuilding Core libraries: `DOMAIN_TEST_BUILD_LABEL=t1125-e node domain/scripts/test-domain.mjs node-run/ control-intent/` -> all pass;
- domain check -> exit 0; both structure audits -> no new violation.

**Report:** `docs/working/fluxnode-only-plan/reports/t1125/e-offer-replay.md`.
