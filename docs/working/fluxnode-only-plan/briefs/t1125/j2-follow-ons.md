# Brief j2-follow-ons (t1125, follow-ons from wave 1)

Tier: worker (Sonnet). Read `briefs/t1125/_rules.md` (this folder) first. Each item names the lane report that found it (in `docs/working/fluxnode-only-plan/reports/t1125/`); read only that part.

1. **Core's own look, marked once at its home** (lane d). Lane d found the web runtime refuses Core's unmarked page look as if the model asked (`web.look.retired`), so the judge's before/after states were never read; d fixed it in `service/answer-first/witnesses/witnesses.ts` by wrapping the read in `runAsAutomationStudioCoreMove`. The look after a person presses Continue (`runtime/automation-parking/person-needed-tool-calls.ts:192`) has the same gap. Move the marker to the look's home (`service/end-view/look.ts`, or wherever `automationStudioEndViewLook` lives) so every Core caller gets it, remove the now-redundant wrap in `witnesses.ts` only if the home covers it, and cover the Continue path with a test that fails before.
2. **Binding type** (lane f). `runtime/llm/harness-options/binding.ts` still declares `validateTargetOverrideEvidence`, `captureSanitizedFailureEvidence` and `handleEvidence`, and lane f's `buildEnded` hook is read from the binding without being declared. Remove the dead members if no Core code reads them (grep Core and downstream `domain/src`), including the `handleEvidence` pass-through in `plan/parameter-resolution.ts`; declare `buildEnded?` with its port type (`runtime/flow-authoring/domain-build-state/build-ended.ts`). The domain may still define `captureSanitizedFailureEvidence`; if Core never calls it, report it for removal downstream.
3. **Offer wording** (lane e). `runtime/llm/node-tools/dry-run.ts` (~line 341) tells the model an unreproducible step with no acts "is made optional by the test itself": add that a step whose press took an offer never is. In `runtime/flow-authoring/draft/interruption.ts`, a step with `tookOffer: true` is never an interruption (covers imported steps). Tests for both.
4. **`standing` principal** (lane b, item 4 of its report). It is dead in production; remove the kind and its branches from the files lane b listed (in `apps/web/src/server/connect/**` and wherever else b named), with their tests.

**Owned:** Core `service/end-view/**`, `service/answer-first/witnesses/**`, `runtime/automation-parking/**`, `runtime/llm/harness-options/**`, `runtime/llm/node-tools/dry-run.ts` (+tests), `runtime/flow-authoring/draft/interruption.ts` (+tests), the files lane b named for `standing`, `apps/web/src/server/connect/**`.

**Must not touch:** `service.ts`, `service/answer-first/{attempt,attempt-in-flight,attempt-store,offline-engine,draft-assembly,result}/**`, `framework/environments/**`, `packages/sdk`, `packages/client-gateway-websocket`, anything under `domain/`, versions, baselines.

**Acceptance (quote command and output):**
- each new test fails before and passes after;
- Core `npx vitest run` on every changed directory -> all pass; Core typecheck -> no errors in your files;
- apps/web: `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/server/connect` -> pass (if `packages/fluxiq/dist` is missing, rebuild Core libraries first); `npx tsc --noEmit -p .` in `apps/web` -> no errors in your files;
- Core structure audit -> no new violation.

**Report:** `docs/working/fluxnode-only-plan/reports/t1125/j2-follow-ons.md`, one section per item.
