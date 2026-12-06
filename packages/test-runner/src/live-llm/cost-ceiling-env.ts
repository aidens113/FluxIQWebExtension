// The per-build cost ceiling every Core the Lab starts is held to, written into
// the run's `fluxiq.settings.json` as `settings.budgetCeilingUsd` (settings plan, E5/E9).
//
// A live task has one limit: the one per-task budget, `FLUXNODE_DEFAULT_BUDGET_USD`
// ($0.25; the user, 2026-12-04: "THE NEW LIMIT IS $0.25 per task"), which Core's purse
// uses too (`DEFAULT_LLM_LAB_BUDGET.maxEstimatedCostUsd` imports it, never copies it).
// Everything here may only lower it: the Lab environment, then .env/.env.local, or with
// neither what a `lab attempt` run names with `--llm-max-cost-usd`, and
// `--llm-cost-ceiling-usd`. A configured amount above it is refused at launch, and there
// is no way to raise it. Core reads `budgetCeilingUsd` from the run's settings file, never
// from an environment variable.
//
// `FLUXIQ_TEST_ENV_FILES=none` with `FLUXIQ_PROVIDER_KEY_FILES=none` is a provider-free
// run's way of saying no env file of this checkout is any of its business
// (`./provider-credential.ts`), so with both set no file is opened here either.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { AUTOMATION_STUDIO_LLM_RUN_COST_CEILING_MAX_USD } from "fluxiq/automation";
import { DEFAULT_LLM_LAB_BUDGET } from "@fluxiq-web-extension/test-contracts";
import { assertTestMayReadEnvFile } from "../env-files/index.js";

/** The one limit a live task has, in US dollars: Core's own default budget. Nothing in the Lab may exceed it. */
export const LAB_TASK_BUDGET_USD: number = DEFAULT_LLM_LAB_BUDGET.maxEstimatedCostUsd;

/** The Lab launcher variable / dotenv key that lowers the per-run `budgetCeilingUsd` written into `fluxiq.settings.json`. */
export const LAB_COST_CEILING_ENV = "FLUXIQ_LLM_RUN_COST_CEILING_USD";

/** The flag that sets it for one run. */
export const LAB_COST_CEILING_FLAG = "--llm-cost-ceiling-usd";

const FILES = [".env", ".env.local"];

const MAX_COST_FLAG = "--llm-max-cost-usd";

/** The attempt lane's command word (`lab attempt`), as the run's arguments carry it. */
const ATTEMPT_COMMAND = "attempt";

/** A provider-free run's two switches, both off: it may open no env file of the checkout. */
function readsNoEnvFiles(env: NodeJS.ProcessEnv): boolean {
  return env.FLUXIQ_TEST_ENV_FILES === "none" && env.FLUXIQ_PROVIDER_KEY_FILES === "none";
}

/**
 * The budget a `lab attempt` run named, which stands as its ceiling when nothing is
 * configured. Any other run, or one that names no budget, has none, so its value stays
 * the live default, and a `lab run` above it is still refused
 * (`./max-cost-within-ceiling.ts`). An invalid value is refused by `parseCostCeilingUsd`.
 */
function attemptNamedBudget(args: readonly string[]): string | undefined {
  if (!args.includes(ATTEMPT_COMMAND)) return undefined;
  const at = args.indexOf(MAX_COST_FLAG);
  const named = at < 0 ? undefined : args[at + 1];
  return named === undefined || named.startsWith("--") ? undefined : named;
}

/** The value of `name` in a dotenv file's text, or `undefined`. */
function dotenvValue(text: string, name: string): string | undefined {
  for (const line of text.split(/\r?\n/u)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/u.exec(line);
    if (match?.[1] !== name) continue;
    const value = match[2] ?? "";
    return value.replace(/^(['"])(.*)\1$/u, "$2");
  }
  return undefined;
}

/** Parses one US-dollar ceiling amount against Core's maximum, or defaults to the per-task budget when unset. */
function parseCostCeilingUsd(raw: string | undefined, source: string): number {
  if (raw === undefined || raw.trim() === "") return LAB_TASK_BUDGET_USD;
  const parsed = Number(raw.trim());
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > AUTOMATION_STUDIO_LLM_RUN_COST_CEILING_MAX_USD) {
    throw new Error(`${source} must be a finite number greater than 0 and at most ${AUTOMATION_STUDIO_LLM_RUN_COST_CEILING_MAX_USD} US dollars; received ${JSON.stringify(raw)}.`);
  }
  return parsed;
}

/** The refusal for an amount above the one per-task budget, naming where it came from. */
function refuseAboveBudget(source: string): never {
  throw new Error(`${source} is above the $${LAB_TASK_BUDGET_USD.toFixed(2)} per task limit (the user, 2026-12-04: "THE NEW LIMIT IS $0.25 per task"). A live task's exploration, repairs and judging share it; the Lab can only lower it, never raise it.`);
}

/**
 * One numeric ceiling (in US dollars) for the run's `fluxiq.settings.json` (`budgetCeilingUsd`)
 * and the Lab plan: the one per-task budget, lowered by what is configured. The environment wins
 * over checkout files; .env.local wins over .env. With neither, a `lab attempt` run that names
 * `--llm-max-cost-usd` is held to that amount. An amount above the budget is refused.
 * `--llm-cost-ceiling-usd` may lower the configured amount, but may never bypass it with a higher amount.
 */
export function labCostCeilingUsd(repositoryRoot: string, args: readonly string[] = process.argv, env: NodeJS.ProcessEnv = process.env): number {
  const at = args.indexOf(LAB_COST_CEILING_FLAG);
  if (at >= 0) {
    const flagged = args[at + 1];
    if (flagged === undefined || flagged.startsWith("--")) throw new Error(`${LAB_COST_CEILING_FLAG} needs an amount in US dollars, such as 0.10 (it may only lower the $0.25 per task limit)`);
  }
  const set = env[LAB_COST_CEILING_ENV];
  let found = set !== undefined && set.trim() !== "" ? set : undefined;
  if (found === undefined && !readsNoEnvFiles(env)) {
    for (const file of FILES) {
      const full = path.join(repositoryRoot, file);
      if (!existsSync(full)) continue;
      // A test reads only an env file it wrote; a checkout's holds this machine's configuration and key.
      assertTestMayReadEnvFile(repositoryRoot, file);
      const value = dotenvValue(readFileSync(full, "utf8"), LAB_COST_CEILING_ENV);
      if (value !== undefined && value.trim() !== "") found = value;
    }
  }
  const named = found === undefined ? attemptNamedBudget(args) : undefined;
  const configured = parseCostCeilingUsd(found ?? named, found === undefined ? MAX_COST_FLAG : LAB_COST_CEILING_ENV);
  if (configured > LAB_TASK_BUDGET_USD) refuseAboveBudget(found === undefined ? `${MAX_COST_FLAG} ${configured}` : `${LAB_COST_CEILING_ENV}=${configured}`);
  if (at < 0) return configured;
  const requested = parseCostCeilingUsd(args[at + 1], LAB_COST_CEILING_FLAG);
  if (requested > configured) throw new Error(`${LAB_COST_CEILING_FLAG} cannot raise the Lab ceiling of $${configured.toFixed(2)}; it may only lower it. A live task's limit is the one $${LAB_TASK_BUDGET_USD.toFixed(2)} per task budget (the user, 2026-12-04: "THE NEW LIMIT IS $0.25 per task").`);
  return requested;
}

/** String form of {@link labCostCeilingUsd}. */
export function labCostCeilingValue(repositoryRoot: string, args: readonly string[] = process.argv, env: NodeJS.ProcessEnv = process.env): string {
  return String(labCostCeilingUsd(repositoryRoot, args, env));
}
