import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { RunAllocation } from "./allocation.js";
import { labCostCeilingUsd, labDefaultModelValue } from "./live-llm/index.js";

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
  /** Explicit construction admission (`server.modelProvidersEnabled`); saved replay disables all factory model wiring. */
  modelProvidersEnabled?: boolean;
  /**
   * Where Core writes one folder per model and tool step of the run, as
   * `server.llmStepLogDir` in `fluxiq.settings.json` (`runtime/llm/step-log/` in Core).
   * A live LLM run gives its central `lab-runs/<date>/<runId>/steps/` (`lab-runs/`);
   * any other run gives none, and Core logs no steps.
   */
  stepLogDirectory?: string;
  /**
   * Whether Core captures client gateway traces (`server.gatewayTrace` in the
   * run's settings file, decision D11): true, or absent, turns it on; false turns it off, for the
   * tracing-overhead measurement.
   */
  tracing?: boolean;
};

/** The variable that names a Core's settings file (`platform/server-settings/file/named.ts` in Core). */
const SETTINGS_FILE_ENV = "FLUXIQ_SETTINGS_FILE";

/** Deleted or file-owned Core setting variables stripped from every Lab child environment. */
const STRIPPED_CORE_SETTING_ENV_VARS = new Set([
  "FLUXIQ_LLM_DEFAULT_MODEL",
  "FLUXIQ_LLM_RUN_COST_CEILING_USD",
  "FLUXIQ_LLM_RUN_COST_CEILING_SCOPE",
  "FLUXIQ_LLM_STEP_LOG_DIR",
  "FLUXIQ_LLM_BUILD_CALL_LIMIT",
  "FLUXIQ_LLM_BUILD_CALL_LIMIT_SCOPE",
  "FLUXIQ_MODEL_PROVIDERS_ENABLED",
  "FLUXIQ_AUTHORING_MODE",
  "FLUXIQ_PROFILE",
  "FLUXIQ_DATA_DIR",
  "FLUXIQ_DATABASES_DIR",
  "FLUXIQ_CLIENT_GATEWAY_ENABLED",
  "FLUXIQ_CLIENT_GATEWAY_HOST",
  "FLUXIQ_CLIENT_GATEWAY_PORT",
  "FLUXIQ_CLIENT_GATEWAY_PATH",
  "FLUXIQ_PUBLIC_CLIENT_WS_URL",
]);

/** The per-run `fluxiq.settings.json` payload Core reads at startup (settings plan, E3/E5/E8/E9). */
export type LabServerSettingsDocument = {
  version: 1;
  settings: {
    budgetCeilingUsd: number;
    model?: string;
    server: {
      gatewayTrace: boolean;
      modelProvidersEnabled?: boolean;
      llmStepLogDir?: string;
      storage: {
        rootDir: string;
        dataDir: string;
        databasesDir: string;
      };
      gateway: {
        enabled: true;
        host: "127.0.0.1";
        port: number;
        path: "/client";
        publicUrl: string;
      };
    };
  };
};

/** The settings file of one run's Core: inside the run's own directory, never shared or tracked. */
export function labServerSettingsPath(allocation: RunAllocation): string {
  return path.join(allocation.runRoot, "fluxiq.settings.json");
}

/**
 * Builds the pure `fluxiq.settings.json` document for one Lab Core process (settings plan, E9):
 * per-build `budgetCeilingUsd`, optional `model`, and server settings (`gatewayTrace`,
 * `modelProvidersEnabled`, `llmStepLogDir`, `storage`, `gateway`). Validates flags and ceiling
 * before anything starts.
 */
export function buildLabServerSettings(
  allocation: RunAllocation,
  paths: TopologyPaths,
  base: NodeJS.ProcessEnv = process.env,
  args: readonly string[] = process.argv,
): LabServerSettingsDocument {
  if (paths.modelProvidersEnabled !== undefined && typeof paths.modelProvidersEnabled !== "boolean") {
    throw new Error("modelProvidersEnabled must be an explicit boolean");
  }
  const budgetCeilingUsd = labCostCeilingUsd(paths.repositoryRoot, args, base);
  const defaultModel = labDefaultModelValue(args);
  const stepLogDir = paths.stepLogDirectory?.trim();
  return {
    version: 1,
    settings: {
      budgetCeilingUsd,
      ...(defaultModel === undefined ? {} : { model: defaultModel }),
      server: {
        gatewayTrace: paths.tracing !== false,
        ...(paths.modelProvidersEnabled === undefined ? {} : { modelProvidersEnabled: paths.modelProvidersEnabled }),
        ...(stepLogDir ? { llmStepLogDir: stepLogDir } : {}),
        storage: {
          rootDir: allocation.fluxiqRoot,
          dataDir: allocation.storageDir,
          databasesDir: allocation.storageDir,
        },
        gateway: {
          enabled: true,
          host: "127.0.0.1",
          port: allocation.gatewayPort,
          path: "/client",
          publicUrl: `ws://127.0.0.1:${allocation.gatewayPort}/client`,
        },
      },
    },
  };
}

/**
 * Writes the run's `fluxiq.settings.json` (settings plan, E3/E9). Call it before starting
 * the Core `buildFluxIQEnvironment` makes the environment for.
 */
export function writeLabServerSettings(
  allocation: RunAllocation,
  paths: TopologyPaths,
  base: NodeJS.ProcessEnv = process.env,
  args: readonly string[] = process.argv,
): string {
  const document = buildLabServerSettings(allocation, paths, base, args);
  const file = labServerSettingsPath(allocation);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(document, null, 2)}\n`, "utf8");
  return file;
}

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
 * (`runtime/llm/evidence-progress/progress-trace.ts` in Core).
 *
 * Every registered behaviour and server setting (`budgetCeilingUsd`, `model`,
 * `server.gatewayTrace`, `server.modelProvidersEnabled`, `server.llmStepLogDir`,
 * `server.storage.*`, `server.gateway.*`) reaches Core through the run's own
 * `fluxiq.settings.json` (`writeLabServerSettings`), named by `FLUXIQ_SETTINGS_FILE`
 * after the inherited environment so a launcher's file cannot override it.
 *
 * Deleted or file-owned Core setting variables (`FLUXIQ_LLM_DEFAULT_MODEL`,
 * `FLUXIQ_LLM_RUN_COST_CEILING_USD`, `FLUXIQ_LLM_RUN_COST_CEILING_SCOPE`,
 * `FLUXIQ_LLM_STEP_LOG_DIR`, `FLUXIQ_MODEL_PROVIDERS_ENABLED`,
 * `FLUXIQ_AUTHORING_MODE`, `FLUXIQ_PROFILE`, etc.) are stripped from the child
 * environment so no stale launcher variable leaks into Core or trips Core's
 * retired-variable startup check.
 */
export function buildFluxIQEnvironment(allocation: RunAllocation, paths: TopologyPaths, base: NodeJS.ProcessEnv = process.env, args: readonly string[] = process.argv): NodeJS.ProcessEnv {
  const hostModulePath = paths.hostModulePath ?? webPanelHostModulePath(paths.repositoryRoot);
  // Validate the run's settings (ceiling, model, provider admission) before Core starts.
  buildLabServerSettings(allocation, paths, base, args);
  const inherited = Object.fromEntries(
    Object.entries(withoutProviderSecrets(base)).filter(([key]) => !STRIPPED_CORE_SETTING_ENV_VARS.has(key)),
  );
  return {
    FLUXIQ_BUILD_PROGRESS_TRACE: "1",
    ...inherited,
    [SETTINGS_FILE_ENV]: labServerSettingsPath(allocation),
    PORT: String(allocation.webPort),
    FLUXIQ_ROOT: allocation.fluxiqRoot,
    FLUXIQ_IMPORTER_ROOT: allocation.fluxiqRoot,
    FLUXIQ_HOST_ROOT: allocation.fluxiqRoot,
    FLUXIQ_HOST_MODULE: hostModulePath,
  };
}
