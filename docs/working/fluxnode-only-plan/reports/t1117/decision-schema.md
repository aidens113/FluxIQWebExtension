# t1117 decision-schema report

Outcome: Done.

Cause (all three): 1387ccd4e "Execute ordered action batches through ordinary permission and settlement gates" (t1104) added the `action_batch` oneOf variant and the `action_batch` decision kind.

1. Schema size (authored-draft "costs one explanation, not one a tool"): PRODUCT wrong. The batch variant cloned each call variant, so the explained add/act/place sentences (on the first acting call) were repeated inside the batch. Fix in `runtime/llm/action-batch/grammar/schema.ts`: the cloned calls inside a batch carry add, act and place bare (no description, bare place), as every non-first variant does. The batch itself is correct where it appears (only when a batchable tool or core.run_node exists). Test left unchanged and now passes (was 1475 vs bound 1348).
2. `properties.toolId.const` errors (authored-draft x2, loop-decision tool-schema): TEST wrong. The batch variant is not a call and has no toolId. Tests now select only `kind: tool_call` variants; intent unchanged.
3. response-envelope: TEST wrong. The refusal message now lists the real kinds, "tool_call, action_batch, complete, amend_draft" (the kind list in harness/provider-result.ts). Expected substring updated. Path unchanged.

Results:
- `pnpm exec vitest run` on the 3 files: Test Files 3 passed, Tests 105 passed (before: 5 failed).
- `pnpm exec vitest run src/runtime/llm/action-batch src/runtime/llm/evidence-loop src/runtime/llm/loop-decision src/runtime/llm/deepseek`: Test Files 51 passed, Tests 582 passed.

Not verified: wider suites; whether a live provider accepts the bare in-batch properties (schema shape is otherwise the same as other variants).
