# t1117 service-bootstrap

Outcome: Done. All five files pass alone. Only test files changed; no product source.

## Causes
1. plan-parameters (4 tests) and unreadable-replies (1): the 235 / 118 count is the number of model decisions the $0.25 purse pays for before the judging reserve plus the next call's worst case no longer fits. That worst case is priced from the packed request's measured input tokens, so a larger request (the decision schema gained the `action_batch` variant, 1387ccd4e "Execute ordered action batches...", t1104; the in-tree `action-batch/grammar/schema.ts` edit adds more) costs one decision. Product verdict: honest (nothing capped; the purse still ends it on cost, rounds still 30 / 20). Test fixed: 234 decisions / 235 calls / $0.235, left $0.015 (plan-parameters); 117 replies / 118 calls / $0.235 (unreadable-replies).
2. deepseek-bootstrap exploration "more than sixteen decisions": at the harness's 30,000-token window the ever-growing evidence made the request exceed the window (`llm_budget.request_total_exceeded`, nothing trimmed to fit) at call 415, before the 600,000-token run budget the case measures. Same cause (larger base request). Test fixed: window doubled (58k/2k/60k) with the same 600,000 run budget, so the token budget is again the bound.
3. candidate-tool-cards: labels `X — outcome` became `X: outcome` in c5af60321 (t1107, no em dashes). Test updated (2 labels).
4. stalls "provider silent then back": 0108caf6b (t1099) makes each wait also emit a label-only event that ends the live status, so 6 lines carry the title. Product correct; test now asserts 3 notes and 3 status-clear events.

## Results (each `pnpm exec vitest run src/<file>` from packages/fluxiq)
- plan-parameters: Tests 9 passed (9)
- unreadable-replies: Tests 2 passed (2)
- exploration: Tests 8 passed (8)
- candidate-tool-cards: Tests 1 passed (1)
- stalls: Tests 6 passed (6)
- Also `src/framework/automation-service/tests/service-bootstrap` directory: Test Files 22 passed, Tests 123 passed.

Not verified: the exact per-call token growth (cause 1 and 2 inferred from the 1387ccd4e schema growth, not measured).
