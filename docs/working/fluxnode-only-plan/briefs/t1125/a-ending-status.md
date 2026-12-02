# Brief a-ending-status (t1125 item 1)

Tier: worker (Sonnet). Read `briefs/t1125/_rules.md` (this folder) first; it holds the trees, rules and commands.

**Goal.** A FluxNode run that ends in failure (for example, its offline engine could not run its recordings) has no `failed` status or ending code in the run result contract. Today the code rides only on the failed step event and the cause in `offline.note`, so the chat's closing line reads like a stop. Add an ending status and an ending code (with a short cause) to the run result contract in `@fluxiq/contracts` (`packages/contracts/src/fluxnode*`), have Core set it wherever a run ends in failure, and make the chat's closing line say plainly what happened and why, written for the person, with no em dashes. A stop by the person stays a stop; budget gone stays its own ending.

**User rules to respect** (downstream `AGENTS.md`): "A task ends only with its final result or with its budget gone" (do not add a new failure ending; label the existing ones truthfully), "HARD RULE: the offline engine is never left out", "Every chat message is written for the person".

**Steps.**
1. Find every way a FluxNode run ends today and what its result says (Core `framework/automation-service/service/fluxnode/**`, `service/answer-first/result/**`, the SDK's run result in `packages/sdk`). List them in your report.
2. Tests first: a FluxNode run whose engine cannot run ends with the new failed status and code, through the SDK the client uses; the chat's closing line for it (in `packages/ui-components`) names the cause in plain words.
3. Add the contract fields (additive: existing clients keep working), set them in Core, render them in ui-components. Update `docs/fluxnodes/reference/` pages that describe the run result (not `options.md`, lane b owns it).

**Owned:** `packages/contracts/src/fluxnode*/**`, `packages/sdk/src/**`, `packages/ui-components/src/**`, Core `framework/automation-service/service/fluxnode/**`, `service/answer-first/result/**`, `docs/fluxnodes/reference/*` except `options.md`; downstream `apps/extension/src/panel/chat/**` only if the closing line is drawn there.

**Must not touch:** `framework/automation-service/service.ts`, `service/answer-first/{attempt,draft-assembly,offline-engine,flow-run,attempt-in-flight}/**`, `runtime/flow-authoring/**`, `runtime/llm/**`, `runtime/result-verification/**`, `framework/environments/**`, anything under `domain/`, versions, baselines. If the code must be set in one of these, report the exact line.

**Acceptance (quote command and output):**
- `npx vitest run` on each changed Core directory, in `packages/contracts`, `packages/sdk`, `packages/ui-components` and `packages/fluxiq` -> all pass;
- typecheck of each changed package -> no errors in your files;
- Core structure audit -> no new violation in your files;
- if you changed the extension: `pnpm check` in `apps/extension` -> exit 0.

**Report:** `docs/working/fluxnode-only-plan/reports/t1125/a-ending-status.md`. Name every public API change (for versions).
