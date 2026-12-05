// Which Lab invocations the live-run guards apply to, and what they are called
// in the ledger.
//
// Every `--live-llm` run is guarded except `--dry-run`, which the runner
// defines as a provider-free check that the run would start: it spends
// nothing, so there is nothing for the guards to protect. Only `--live-llm`
// counts as live: `lab attempt --scripted-model` reaches no provider, and leaves
// nothing in the ledger.
//
// A launch also names the provider and the exact model the run is resolved to,
// from `--llm-provider` and `--llm-model`, else the provider's Lab default
// (`../provider/defaults.mjs`, the mirror of the runner's `labDefaultModelValue`;
// the Lab's own environment never picks a model). A value the runner would refuse
// is recorded as given, for the same reason as the authoring mode.
//
// A launch also names the authoring mode its Core is started in
// (`--authoring-mode`), because a run in another mode is another experiment
// (`rules/unchanged.mjs`). With no flag it is the product's only mode, `answer-first`,
// restated from `LAB_DEFAULT_AUTHORING_MODE` in
// `packages/test-runner/src/live-llm/authoring-mode-env.ts` because `scripts/`
// resolves no workspace package. A value the runner would refuse is recorded
// as given: the runner refuses it before anything is spent.

import { readFileSync } from "node:fs";
import path from "node:path";
import { parseRealSiteTask } from "@fluxiq-web-extension/test-runner/real-site-task";
import { LIVE_LLM_DEFAULT_PROVIDER, LIVE_LLM_PROVIDER_DEFAULT_MODELS } from "../provider/index.mjs";

/** The mode a launch that names none runs its Core in (the product's only one). */
const LAB_DEFAULT_AUTHORING_MODE = "answer-first";

/**
 * @param {string[]} args the Lab arguments, as `run-lab.mjs` received them
 * @param {NodeJS.ProcessEnv} env
 * @returns {{ instance: string, scenarioId: string, task: string, authoringMode: string, provider: string, model: string } | null} null for a run that makes no provider call
 */
export function describeLiveLaunch(args, env) {
  if (!args.includes("--live-llm") || args.includes("--dry-run")) return null;
  const real = args[0] === "real-attempt" ? realTaskOf(args) : null;
  const scenarioId = real ? "real-site" : scenarioOf(args) ?? "unknown-scenario";
  const work = real ?? option(args, "--instruction-task") ?? option(args, "--task") ?? option(args, "--llm-task") ?? "unknown-task";
  const workflow = option(args, "--workflow");
  const variant = option(args, "--variant");
  const task = [scenarioId, work, ...(workflow ? [`workflow=${workflow}`] : []), ...(variant ? [`variant=${variant}`] : [])].join("/");
  const authoringMode = option(args, "--authoring-mode") ?? LAB_DEFAULT_AUTHORING_MODE;
  const provider = option(args, "--llm-provider") ?? LIVE_LLM_DEFAULT_PROVIDER;
  const model = option(args, "--llm-model") ?? LIVE_LLM_PROVIDER_DEFAULT_MODELS[provider] ?? "unknown-model";
  return { instance: env.FLUXIQ_LAB_INSTANCE?.trim() || "default", scenarioId, task, authoringMode, provider, model };
}

/** `lab run <scenario>` and `lab attempt <scenario>` name it second; a live `lab matrix` names exactly one in `--scenarios-json`. */
function scenarioOf(args) {
  if ((args[0] === "run" || args[0] === "attempt") && args[1] !== undefined && !args[1].startsWith("--")) return args[1];
  const json = option(args, "--scenarios-json");
  if (json === undefined) return null;
  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch (error) {
    // The runner refuses this argument itself; the ledger just cannot name it.
    if (error instanceof SyntaxError) return null;
    throw error;
  }
  return Array.isArray(parsed) && typeof parsed[0] === "string" ? parsed.join(",") : null;
}

function option(args, name) {
  const index = args.indexOf(name);
  const value = index === -1 ? undefined : args[index + 1];
  return value === undefined || value.startsWith("--") ? undefined : value;
}

/**
 * `lab real-attempt --task-file FILE` is ledgered as `real-site/<taskId>`, the name the run's own record gives it
 * (`ledgerTask` in the runner), so a rerun of a failed task on unchanged source is recognised. The file is read by
 * the one parser the scenario guard and the runner use; a file that cannot be read or does not parse throws its own
 * reason here, so a launch is never ledgered under a made-up name.
 */
function realTaskOf(args) {
  const file = option(args, "--task-file");
  if (file === undefined) return null;
  return parseRealSiteTask(readFileSync(path.resolve(file), "utf8")).taskId;
}
