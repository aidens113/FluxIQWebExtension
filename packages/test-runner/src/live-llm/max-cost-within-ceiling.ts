// `--llm-max-cost-usd` may only lower the per-build ceiling the run's Core
// resolves (`liveLlmBuildCostCeilingUsd`: the one $0.25 per task budget, or less); a
// typed number above it is refused rather than clamped, and nothing here can raise it.
//
// Read from the run's own arguments, not the parsed profile, because the
// profile gives an unset flag the Lab's default allowance and so cannot tell
// "not typed" from "typed". An unusable value is the command
// parser's to refuse (`../commands.ts`).

import { RunnerFailure } from "../failure.js";
import { LAB_COST_CEILING_ENV, LAB_COST_CEILING_FLAG } from "./cost-ceiling-env.js";

const FLAG = "--llm-max-cost-usd";

/**
 * Refuses, before anything is allocated or started, a `--llm-max-cost-usd`
 * in `args` above `ceilingUsd`, the per-build ceiling the run's Core resolves.
 * Equal or lower amounts, and an absent flag, pass.
 */
export function assertLlmMaxCostWithinCeiling(args: readonly string[], ceilingUsd: number): void {
  const at = args.indexOf(FLAG);
  if (at < 0) return;
  const requested = Number(args[at + 1]);
  if (!Number.isFinite(requested) || requested <= ceilingUsd) return;
  throw new RunnerFailure("fixture.invalid", `Live LLM execution refused: ${FLAG} ${requested} is above the per-build cost ceiling of $${ceilingUsd} this run's Core resolves, and a live task has one limit, $0.25 per task (the user, 2026-12-04: "THE NEW LIMIT IS $0.25 per task"), which can only be lowered, never raised. Pass ${FLAG} at or below ${ceilingUsd}, or leave it out; ${LAB_COST_CEILING_ENV} and ${LAB_COST_CEILING_FLAG} lower it too.`);
}
