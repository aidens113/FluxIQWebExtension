# t1138 d2: the rest of the rerun chain

## Outcome

Partial, on one point only: every removal in the brief is done and its own checks pass, but the fluxiq build cannot be stamped, so `pnpm --filter @fluxiq-web-extension/domain check` refuses at its first gate (`core-build`). The cause is outside my paths and in the must-not-touch list: `answer-first/run-control/open.ts` line 33. The two typechecks that script runs were run directly against the emitted fluxiq `dist` and exit 0.

## What was wrong and why

Nothing can pass `rerunAuthority`, so Core's rerun capture was always unavailable and its execution always ordinary. Everything downstream that only a capture or a selected capsule could reach, and the Core coordinator behind it, was dead.

- Downstream: `node-run/frozen-execution/` is gone. What the ordinary path used is now `node-run/final-gateway/` (the check allowance put on each command just before it is sent) and `node-run/page/` (the page readers). `run.ts`, `context.ts`, `retries/{dispatch,reacquire}.ts` and `tools.ts` lost their capture and selected branches.
- Core: `runtime/llm/rerun-provenance/**` and `runtime/llm/node-reruns/**` are gone with their exports, the tool id in `judge-evidence/core-call.ts`, and the `core.run_nodes` policy id, grammar sentence, test uses and docs row.
- Left with no caller by that, so also removed: `components/automation/action-effect/repeat-safe.ts`; the `veto` and preflight of `action-permission-requests/assessment-observation` (only the rerun scope supplied one; the observation itself is live, through `action-batch`).
- `bootstrap/person-needed.ts` had no production caller; the live one is `automationStudioPersonNeededToolCalls` (`answer-first/attempt/round.ts`). Removed with the failure only it produced (`flow_bootstrap.user_intervention_required`).

Suspects traced and kept, because they are live: `AUTOMATION_STUDIO_LLM_EVIDENCE_RERUN_NEEDS_INPUT_CODE` and `decision-handlers/rerun-result.ts` belong to `amend_draft`'s `rerun` amendment (`amendment.ts`, `evidence-loop-decision.ts`), not to this chain.

## Files changed

Downstream:
- Deleted `domain/src/runtime/llm-evidence/node-run/frozen-execution/**`, `docs/architecture/frozen-node-reruns.md`.
- New `node-run/final-gateway/{index,final-gateway}.ts`, `tests/final-gateway.test.ts`; `node-run/page/{index,current,readable,read-page}.ts` (moved).
- Edited `node-run/{run,context}.ts`, `node-run/retries/{dispatch,reacquire}.ts`, `node-run/tests/captured-read.test.ts` (import), `llm-evidence/tools.ts`, `docs/architecture/{build-loop,failure-taxonomy}.md`.

Core (`packages/fluxiq/src/` unless named):
- Deleted `runtime/llm/rerun-provenance/**`, `runtime/llm/node-reruns/**`, `components/automation/action-effect/repeat-safe.ts` and its test, `runtime/flow-authoring/bootstrap/person-needed.ts`.
- Edited `framework/automation-service/index.ts`, `framework/automation-service/nodes/action-effect/index.ts`, `components/automation/action-effect/index.ts`, `runtime/llm/node-tools/{index,replay/draft,run/node}.ts`, `runtime/llm/{evidence-loop/tool-execution,evidence-loop-decision}.ts` (comments), `runtime/llm/action-batch/{admission,run}.ts` (comments), `action-batch/grammar/schema.ts`, `action-batch/tests/schema.test.ts`, `runtime/llm/evidence-moves/tests/evidence-that-moves.test.ts`, `result-verification/judge-evidence/core-call.ts` and test, `runtime/action-permission-requests/{gate,assessment-observation/types,assessment-observation/observation}.ts` and `tests/assessment-observation.test.ts`, `runtime/flow-authoring/bootstrap/index.ts`, `bootstrap/generation-failure/{codes,evidence-failure}.ts`, `runtime/automation-parking/person-needed-tool-calls.ts` (header).
- Contracts `src/fluxnode/overrides/tool-policies.ts`; `docs/fluxnodes/reference/overrides.md`.

Outside the brief's literal list, under common.md's second-round bullet: the `action-effect`, `action-permission-requests`, `automation-parking`, `generation-failure` and two downstream architecture documents above.

### Each test: moved or removed, and why

| Test | Disposition |
| --- | --- |
| downstream `binding.test.ts` (15) | Removed. 13 prove capture, capsules, or selected execution. The two that touch ordinary behaviour (a missing implicit scope leaves an ordinary call unchanged; adapter input copied at entry) proved only that capture did not disturb it. Retry counts, uncertain committing acts and permission refusals on the live path stay proven by `node-run/retries/tests/**` |
| downstream `capture.test.ts` (6) | Removed but for the live half of "post-gateway defaults...": that commands get their check allowance. It moved to `final-gateway/tests/final-gateway.test.ts` (3 tests) |
| downstream `fresh-receipts.test.ts` (12), `core-loop.test.ts` (2) | Removed: receipts of a selected run and the paired loop. The lowering assertions moved to the same new file. Retries, effect-check and uncertain outcomes: `retries/tests/{dispatch,reacquire,effect-check,lasting-act,uncertain-outcome,transient}.test.ts` |
| downstream harness, paired-host | Removed, only for the tests above |
| downstream `captured-read.test.ts` | Kept, import only |
| Core `node-reruns/tests/run-nodes.test.ts` | Removed: the prior-call coordinator only |
| Core `rerun-provenance/tests/{provenance,reference-ownership,settled-safety}.test.ts`, fixtures | Removed: capture and frozen execution only |
| Core `action-effect/tests/repeat-safe.test.ts` | Removed with the classifier; the live `repeat-safety.test.ts` stays |
| Core `assessment-observation.test.ts` | "vetoes before instruction derivation" and the preflight-throws half of "leaves a failed declaration pending" removed; the rest kept |
| Core `bootstrap/tests/person-needed.test.ts` (10) | Moved to `automation-parking/tests/person-needed-asks.test.ts`, driving the live function |
| Core `bootstrap/tests/person-needed-replay.test.ts` (2) | Moved to `automation-parking/tests/person-needed-replay.test.ts`, likewise |
| Core `action-batch/tests/schema.test.ts`, `core-call` test, `evidence-that-moves.test.ts` | Kept; the `core.run_nodes` name removed or replaced |

## Commands and observed results

| Command | Result |
| --- | --- |
| Core `vitest-groups.mjs --groups=parallel,real-sql` over the changed directories | parallel files 320 passed, 1 skipped; tests 3485 passed, 2 skipped. real-sql 2 files, 2 tests passed. "all groups passed" |
| contracts `tsc --noEmit` | exit 0 |
| contracts `vitest run src/fluxnode` | 39 files, 233 tests passed |
| contracts `pnpm run build` | exit 0, rebuilt |
| fluxiq `tsc --noEmit` | errors only in `answer-first/run-control/open.ts(33,169) TS18048` and `answer-first/run-control/tests/ending.test.ts` (both must-not-touch) |
| fluxiq `dist` | rebuilt at 04:22 by another worker, not by me; it carries my removals, but that build exits 1 on `open.ts`, so it is unstamped and its declaration rewriting did not run |
| downstream `test-domain.mjs llm-evidence/node-run llm-evidence/tests/tools` | tests 662, pass 662, fail 0 |
| downstream `test-domain.mjs toggle-offline-proof ten-scenario-offline-proof judged-lasting-act` | tests 4, pass 4: exploring 4, engine 0, replay 0, imported 0, `alreadySavedReplay {"status":"achieved","path":"replayed","modelCalls":0}`; same as t1130 |
| downstream `node scripts/check/core-build.mjs` (first step of `domain check`) | exit 1: Core's fluxiq build has no stamp |
| downstream `domain`: `tsc -p tsconfig.json --noEmit`, `tsc -p tsconfig.test.json` (the rest of `domain check`) | exit 0, exit 0 |
| downstream structure audit | passed (243 warnings, 524 baselined) |
| Core structure audit | exit 1, one violation, not mine: `flow-recordings/carried-on.ts` line 81 `failure-as-empty`. It also says 2 baseline entries can be lowered, which are mine (below) |
| search for `run_nodes`, `rerunAuthority`, `LlmRerun`, `rerun-provenance`, `node-reruns`, `frozen-execution` in both trees outside working documents | only the recorded request fixture `anthropic/tests/fixtures/run-mwohvt8n-0021-decide.json` |

## Red proof

`final-gateway.ts` sending the command as given, without `webAutomationCheckWaitParameters`: 3 tests, 2 pass, 1 fail ("a command that can land on a check is sent with its check allowance on top of its own timeout"). Restored; byte-identical to the copy taken before. The removals themselves have no red proof beyond typecheck and the search.

## Not verified

- `domain check` end to end and a stamped fluxiq build: blocked by `open.ts`.
- Any browser or live run. The extension's own typecheck and the Lab's were not run.
- Core tests ran before the last edits of other workers in `flow-recordings` and `answer-first`.

## Open items

1. `packages/fluxiq/src/framework/automation-service/service/answer-first/run-control/open.ts` line 33: `signal.aborted` should be `signal?.aborted`. `run-control/tests/ending.test.ts` imports `AutomationStudioActivityEvent` from `runtime/activity/index.ts`, which does not export it, and uses `findLast`, which is not in the configured lib. With those fixed, run the Core library builds (sdk, fluxiq, client-gateway-websocket, ui-components are stale or unstamped) and then `domain check`.
2. Core `.structure-baseline.json` still lists the two deleted files (line 373 `bootstrap/person-needed.ts`, line 683 `bootstrap/tests/person-needed.test.ts`). I did not run `pnpm structure:baseline`, so it would not record another worker's open violation; run it when the Core audit is clean.
3. The recorded Anthropic fixture still names `core.run_nodes`. It is a real recorded request, so it was left.
