# r1-d control-intent companion removal

## Outcome
Done, with two caveats (below): the domain no longer sends `controlIntent`; Core no longer reads it and refuses a stray one as an unexpected key.

## What changed and why
Downstream (`D/domain/src/runtime/llm-evidence/plan-resolution/`):
- `control-intents/answer.ts`: no longer copies `controlIntent` onto the answer.
- `resolve-plan-node.ts`: removed `controlIntent` from `WebPlanNodeResolution` and the `WebPlanNodeOutcome` resolved arm, and from the three places that built it (absolute-intent branch, main return, Run Output wrapper). Kept on the internal `Resolved` and `replaced` entries, `resolveTarget`: the slot-disagreement guard (`sameWebPlanControlIntent`, ~line 623) still needs it. Header comment updated.
- NEW `control-intents/intent.ts`: local `WebPlanControlIntent` type (same shape), exported from the barrel. `same.ts`, `absolute.ts`, `target-packets.ts`, `view-merge/moved-target.ts` now use it instead of `AutomationStudioResolvedControlIntent` from `fluxiq/automation`, because Core no longer exports that type. `target-packets.ts` sending-side code (547-548, 756) kept: it feeds the guards via the store resolution, not the answer.
- Tests: stripped the `controlIntent: {intent:"neutral"}` expectations (`resolve-plan-node`, `fact-target`), `view-history` key list, and in `control-intents/tests/{resolution,targets}.test.ts` the answer-level intent assertions became `Object.hasOwn(answer,"controlIntent") === false`. Store-level (`targets.resolve`) intent assertions untouched. The ambiguity/refusal tests are unchanged and pass.
- Docs: `docs/architecture/build-loop.md` (annotation stays in the domain, no longer sent) and `docs/architecture/control-intent.md` (companion gone, classifier stays).

Core (`C/runtime/llm/`):
- Deleted `resolved-control-intent/`; removed imports/exports in `harness-options/{binding,index}.ts`; `plan/parameter-resolution.ts` no longer reads it and allows only `handleViews`/`effect` beside an answer. Header comments updated. Deleted `docs/architecture/automation-studio/resolved-control-intent.md` (no remaining links outside historical `docs/working/**` reports, which I left).
- Tests: `intent.test.ts` rewritten (any `controlIntent` key, on any outcome, refuses); `bootstrap-completion.test.ts` now asserts a host answer with `controlIntent` is refused (typed with `satisfies Resolver`, no `as never`).

## Commands run and observed
- Core: `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/llm/harness-options` -> parallel group "Test Files 29 passed (29), Tests 246 passed" (the real-sql group output was truncated in my capture; I did not read its summary). After the final test edits, `--groups=parallel` on `tests/bootstrap-completion` -> "3 passed"; earlier on `bootstrap-completion` + `plan-parameter-resolution` -> "6 passed".
- Core `tsc --noEmit`: no errors in my files after the last fix; remaining errors are only `src/runtime/automation-activity/tests/call-context.test.ts` (2 errors, another worker's file).
- Core `node scripts/structure-audit.mjs`: one violation, `automation-activity/call-context.ts` failure-as-empty (not mine). My earlier `as never` violation was fixed (not re-run after the final edit; tsc and tests clean).
- Downstream `DOMAIN_TEST_BUILD_LABEL=t1134d node domain/scripts/test-domain.mjs runtime/llm-evidence/plan-resolution/ runtime/llm-evidence/tests/lineage runtime/llm-evidence/node-run/press-effect/` -> "# tests 482, # pass 482, # fail 0".
- Downstream `node scripts/structure-audit.mjs` -> "structure-audit: passed (243 warning(s), 524 baselined)".
- `pnpm --filter @fluxiq-web-extension/domain check` REFUSED: "Core's build is not current with its source" (other workers editing Core; brief says not to build Core). Substitute: `tsc -p tsconfig.json --noEmit` and `tsconfig.test.json --noEmit` in `domain/` -> only errors in `src/runtime/offline-reads/state-domain/press-answer-fits.ts` (WebToggleSignature `attribute`/`to`), a file I did not touch; no errors in plan-resolution or my tests.
- grep: `controlIntent` in Core `src`: 3 files, 16 lines, all in the rewritten tests/header comment that assert refusal. Downstream `domain/src`: 87 lines in 12 files, all guards (`absolute.ts`, `resolve-plan-node.ts`, `target-packets.ts`, `moved-target.ts`) and tests of them (classifier dir `control-intent/` has none; it uses `ControlIntent`).

## Not verified
- Core real-sql group result; `pnpm domain check` proper (needs Core rebuild).
- Full Core suite.

## Open questions or contradictions found
- CAVEAT: `D/domain/src/runtime/llm-evidence/control-intent/{collect,contracts}.ts` (classifier, off-limits to me) still import `AutomationStudioResolvedControlIntent` from `fluxiq/automation`. Core removed that type, so once Core's dist is rebuilt those two files fail to compile. Fix: point them at `WebPlanControlIntent` (or a local type) in a follow-up that owns that directory, before or with the Core rebuild.
- The brief's `target-packets.ts:236,280` / "190" lines were kept deliberately (guards).
