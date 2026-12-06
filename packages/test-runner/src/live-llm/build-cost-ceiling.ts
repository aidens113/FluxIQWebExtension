// The most one Flow build may spend on the model, in all, whatever its call
// count: the one $0.25 per task budget (`FLUXNODE_DEFAULT_BUDGET_USD`), which Core's
// purse uses too, lowered by `budgetCeilingUsd` written into the run's
// `fluxiq.settings.json` (settings plan, E5/E9).
//
// The Lab writes that ceiling into every Core's `fluxiq.settings.json` from its
// own environment or `.env`/`.env.local`, or, with nothing configured, from the
// budget an answer-first run names. It is never above the budget, and
// `--llm-cost-ceiling-usd` only lowers it (`./cost-ceiling-env.ts`). The Lab's
// plan, its post-run check and its spend reports must hold a build to the very
// same number, so this reads the same sources in the same order. Read when asked
// rather than at import, which saw only the Lab's own environment and so missed
// the flag and the files. A recovery run, and each re-author build, is held to
// it on its own; `--llm-max-cost-usd` may only lower it, and nothing multiplies
// it by a call count.

import { labCostCeilingUsd } from "./cost-ceiling-env.js";

/**
 * The per-build cost ceiling, in US dollars, written into the run's `fluxiq.settings.json`
 * (`settings.budgetCeilingUsd`): env, then .env/.env.local, else the $0.25 per task budget.
 * The run flag only lowers it. Core's ordinary user defaults are independent. Invalid or
 * raised amounts fail.
 */
export function liveLlmBuildCostCeilingUsd(repositoryRoot: string, args: readonly string[] = process.argv, env: NodeJS.ProcessEnv = process.env): number {
  return labCostCeilingUsd(repositoryRoot, args, env);
}
