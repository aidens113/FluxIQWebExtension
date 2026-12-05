// The per-build cost ceiling the Lab's tests plan against: the one per-task budget
// (Core's `FLUXNODE_DEFAULT_BUDGET_USD`, $0.25), so every amount a test derives comes
// from Core rather than a number written into the test. It is never this checkout's configuration. It used to
// resolve from the process's environment and the checkout's `.env`/`.env.local`,
// so what the suite passed or failed followed whatever ceiling this machine had
// set: no failures at $0.10, one at $5, ten at $8 (the numbers it once let a machine choose). A test of a configured ceiling
// writes its own env file in a directory it made (`cost-ceiling-reach.test.ts`).

import type { LlmExecutionProfile } from "@fluxiq-web-extension/test-contracts";
import { LAB_TASK_BUDGET_USD } from "../cost-ceiling-env.js";
import { planLiveLlmExecution, type LiveLlmPlan } from "../live-llm-plan.js";

/** The ceiling, in US dollars, that a Lab run with nothing configured holds a build to. */
export const LAB_CEILING_USD = LAB_TASK_BUDGET_USD;

/** `profile` planned against {@link LAB_CEILING_USD}. */
export function planAtLabCeiling(profile: LlmExecutionProfile): LiveLlmPlan {
  return planLiveLlmExecution(profile, LAB_CEILING_USD);
}
