import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AUTOMATION_STUDIO_AUTHORING_MODE_DEFAULT, AUTOMATION_STUDIO_AUTHORING_MODE_ENV, AUTOMATION_STUDIO_LLM_BUILD_CALL_LIMIT_ENV, AUTOMATION_STUDIO_LLM_BUILD_CALL_LIMIT_SCOPE_ENV } from "fluxiq/automation";
import type { RunAllocation } from "./allocation.js";
import { LAB_COST_CEILING_ENV, LAB_COST_CEILING_SCOPE_ENV, LAB_DEFAULT_MODEL_ENV, labCostCeilingValue, labDefaultModelValue } from "./live-llm/index.js";

/**
 * Provider credentials belong to the test driver. Child processes receive an
 * opaque key reference through FluxIQ state, never the source credential.
 * The list is explicit so unrelated runner tokens and application settings
 * are not accidentally removed, and it is defined once, in
 * `scripts/provider-secret-environment.mjs`: the root scripts import it before
 * any package is built, so it cannot live in compiled TypeScript. This module
 * loads that file at run time, from `src/` and `dist/` alike (both sit three
 * levels below the repository root), the way `webPanelHostModulePath` reads
 * `domain/package.json`. The specifier is a URL rather than a literal so tsc
 * does not pull a file outside this package into its program, which would put
 * it outside the build cache's fingerprint.
 */
const PROVIDER_SECRET_ENVIRONMENT_SOURCE = new URL("../../../scripts/provider-secret-environment.mjs", import.meta.url);

const providerSecretSource = await import(PROVIDER_SECRET_ENVIRONMENT_SOURCE.href) as {
  PROVIDER_SECRET_ENVIRONMENT_VARIABLES?: unknown;
  withoutProviderSecrets?: unknown;
};
const sourceVariables = providerSecretSource.PROVIDER_SECRET_ENVIRONMENT_VARIABLES;
const sourceFilter = providerSecretSource.withoutProviderSecrets;
if (!Array.isArray(sourceVariables) || sourceVariables.length === 0 || !sourceVariables.every((name) => typeof name === "string") || typeof sourceFilter !== "function") {
  throw new Error(`${fileURLToPath(PROVIDER_SECRET_ENVIRONMENT_SOURCE)} must export PROVIDER_SECRET_ENVIRONMENT_VARIABLES (a nonempty string list) and withoutProviderSecrets`);
}

export const PROVIDER_SECRET_ENVIRONMENT_VARIABLES: readonly string[] = sourceVariables as readonly string[];

const filterProviderSecrets = sourceFilter as (base: NodeJS.ProcessEnv) => Record<string, string>;

export function withoutProviderSecrets(base: NodeJS.ProcessEnv): Record<string, string> {
  return filterProviderSecrets(base);
}
export type TopologyPaths = {
  repositoryRoot: string;
  fluxiqRepositoryRoot: string;
  hostModulePath?: string;
  /** Explicit construction admission; saved replay disables all factory model wiring. */
  modelProvidersEnabled?: boolean;
  /**
   * Where Core writes one folder per model and tool step of the run, as
   * `FLUXIQ_LLM_STEP_LOG_DIR` (`runtime/llm/step-log/` in Core). A live LLM run
   * gives its central `lab-runs/<date>/<runId>/steps/` (`lab-runs/`); any other
   * run gives none, and Core logs no steps.
   */
  stepLogDirectory?: string;
  /**
   * Whether Core captures client gateway traces (`FLUXIQ_CLIENT_GATEWAY_TRACE`,
   * decision D11): true, or absent, turns it on; false turns it off, for the
   * tracing-overhead measurement.
   */
  tracing?: boolean;
};

/** Core's client gateway trace switch, read once at start (`programs/_shared/runtime.ts` in Core). */
const CLIENT_GATEWAY_TRACE_ENV = "FLUXIQ_CLIENT_GATEWAY_TRACE";

export function buildScenarioEnvironment(allocation: RunAllocation, seed: number, base: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return {
    ...withoutProviderSecrets(base),
    SCENARIO_LAB_RUN_TOKEN: allocation.controllerToken,
    SCENARIO_LAB_PORT: String(allocation.scenarioPort),
    SCENARIO_LAB_SEED: String(seed),
  };
}

/**
 * The FluxIQ web panel host module of the repository at `repositoryRoot`.
 * `domain/package.json` declares its path once, as `fluxiqHostModule`
 * (relative to the domain package): the host build writes that file and every
 * launcher reads the same field. The declaration is read from this checkout.
 */
export function webPanelHostModulePath(repositoryRoot: string): string {
  const manifest = new URL("../../../domain/package.json", import.meta.url);
  const { fluxiqHostModule } = JSON.parse(readFileSync(manifest, "utf8")) as { fluxiqHostModule?: unknown };
  if (typeof fluxiqHostModule !== "string" || !fluxiqHostModule.trim()) {
    throw new Error(`${fileURLToPath(manifest)} must declare "fluxiqHostModule", the path of the built web panel host`);
  }
  return path.resolve(repositoryRoot, "domain", fluxiqHostModule);
}

/**
 * The Core process of a Lab run. Its build trace is on unless the launcher
 * says otherwise: `FLUXIQ_BUILD_PROGRESS_TRACE` makes every build -- started by
 * the Lab's own call or typed into the extension's chat -- write its decisions,
 * tools, result codes and endings into `logs/core.log`, content-free
 * (`runtime/llm/evidence-progress/progress-trace.ts` in Core). It used to be on
 * only when whoever launched the Lab exported it, so the first chat-driven live
 * runs (t227, 2026-10-01) left a `core.log` of six lines and could not be
 * debugged.
 *
 * `FLUXIQ_LLM_STEP_LOG_DIR` is set from `paths.stepLogDirectory` and from
 * nothing else: a value inherited from whoever launched the Lab is dropped, so
 * a run that was given no folder logs no steps, and four lanes never write
 * their steps into one folder.
 *
 * `FLUXIQ_LLM_DEFAULT_MODEL` is likewise set from the run's `--llm-model` and
 * from nothing else (`./live-llm/default-model-env.ts`): the model a new Flow's
 * build runs on, which is the one a build typed into the extension's chat gets.
 * An inherited value is dropped, so a run without the flag gives Core nothing
 * and Core builds on its own default.
 *
 * `FLUXIQ_AUTHORING_MODE` is always set, to Core's one mode, `answer-first`
 * (t1114: Core removed every other with every door that could select it, and
 * refuses any other value at start). An inherited value is dropped, so a
 * launcher that still carries a removed mode cannot make Core refuse to start.
 * No run chooses it, so the Lab takes no flag for it. Core has no candidate
 * trials any more, so no Core gets a candidate start hook.
 *
 * `FLUXIQ_CLIENT_GATEWAY_TRACE` is "1" for every Core the Lab starts, set
 * after the inherited environment so a launcher's value cannot switch it off
 * (decision D11); only `paths.tracing` false gives "0".
 */
export function buildFluxIQEnvironment(allocation: RunAllocation, paths: TopologyPaths, base: NodeJS.ProcessEnv = process.env, args: readonly string[] = process.argv): NodeJS.ProcessEnv {
  const hostModulePath = paths.hostModulePath ?? webPanelHostModulePath(paths.repositoryRoot);
  // The Lab-only ceiling, configured by environment/env files and only lowered by a run flag.
  // Explicit test scope applies it to this child; ordinary user UI defaults stay independent.
  const costCeiling = labCostCeilingValue(paths.repositoryRoot, args, base);
  // Core's default model, from the run's --llm-model only; refused here when Core would refuse it at start.
  const defaultModel = labDefaultModelValue(args);
  if (paths.modelProvidersEnabled !== undefined && typeof paths.modelProvidersEnabled !== "boolean") throw new Error("modelProvidersEnabled must be an explicit boolean");
  const { FLUXIQ_MODEL_PROVIDERS_ENABLED: _inheritedModelAdmission, FLUXIQ_LLM_STEP_LOG_DIR: _inheritedStepLogDirectory, [LAB_DEFAULT_MODEL_ENV]: _inheritedDefaultModel, [AUTOMATION_STUDIO_AUTHORING_MODE_ENV]: _inheritedAuthoringMode, [AUTOMATION_STUDIO_LLM_BUILD_CALL_LIMIT_ENV]: _inheritedCallLimit, [AUTOMATION_STUDIO_LLM_BUILD_CALL_LIMIT_SCOPE_ENV]: _inheritedCallScope, ...inherited } = withoutProviderSecrets(base);
  return {
    FLUXIQ_BUILD_PROGRESS_TRACE: "1",
    ...inherited,
    [CLIENT_GATEWAY_TRACE_ENV]: paths.tracing === false ? "0" : "1",
    [LAB_COST_CEILING_ENV]: costCeiling,
    [LAB_COST_CEILING_SCOPE_ENV]: "test",
    ...(paths.modelProvidersEnabled === undefined ? {} : { FLUXIQ_MODEL_PROVIDERS_ENABLED: String(paths.modelProvidersEnabled) }),
    ...(defaultModel === undefined ? {} : { [LAB_DEFAULT_MODEL_ENV]: defaultModel }),
    [AUTOMATION_STUDIO_AUTHORING_MODE_ENV]: AUTOMATION_STUDIO_AUTHORING_MODE_DEFAULT,
    ...(paths.stepLogDirectory ? { FLUXIQ_LLM_STEP_LOG_DIR: paths.stepLogDirectory } : {}),
    PORT: String(allocation.webPort),
    FLUXIQ_ROOT: allocation.fluxiqRoot,
    FLUXIQ_IMPORTER_ROOT: allocation.fluxiqRoot,
    FLUXIQ_HOST_ROOT: allocation.fluxiqRoot,
    FLUXIQ_DATA_DIR: allocation.storageDir,
    FLUXIQ_DATABASES_DIR: allocation.storageDir,
    FLUXIQ_HOST_MODULE: hostModulePath,
    FLUXIQ_CLIENT_GATEWAY_ENABLED: "true",
    FLUXIQ_CLIENT_GATEWAY_HOST: "127.0.0.1",
    FLUXIQ_CLIENT_GATEWAY_PORT: String(allocation.gatewayPort),
    FLUXIQ_CLIENT_GATEWAY_PATH: "/client",
    FLUXIQ_PUBLIC_CLIENT_WS_URL: `ws://127.0.0.1:${allocation.gatewayPort}/client`,
  };
}
