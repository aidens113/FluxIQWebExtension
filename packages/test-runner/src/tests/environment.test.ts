import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { parseServerSettingsFile } from "fluxiq";
import { DEFAULT_LLM_PROVIDER, DEFAULT_LLM_LAB_BUDGET, DEFAULT_LLM_MODEL, LLM_LAB_SCHEMA_VERSION } from "@fluxiq-web-extension/test-contracts";
import type { RunAllocation } from "../allocation.js";
import { PROVIDER_SECRET_ENVIRONMENT_VARIABLES, buildFluxIQEnvironment, buildLabServerSettings, buildScenarioEnvironment, webPanelHostModulePath, withoutProviderSecrets, writeLabServerSettings } from "../environment.js";
import { LiveLlmRun, planLiveLlmExecution } from "../live-llm/index.js";

const allocation: RunAllocation = {
  runId: "run-a", runRoot: path.resolve("runs/run-a"), fluxiqRoot: path.resolve("runs/run-a/fluxiq-root"),
  storageDir: path.resolve("runs/run-a/fluxiq-root/.fluxiq"), browserProfileDir: path.resolve("runs/run-a/profile"),
  coreWorkspaceDir: path.resolve("runs/run-a/core-workspace"), webWorkspaceDir: path.resolve("runs/run-a/core-workspace/apps/web"),
  logsDir: path.resolve("runs/run-a/logs"),
  scenarioPort: 31001, webPort: 31002, gatewayPort: 31003, controllerToken: "controller_token_1234567890",
};

test("provider-free replay explicitly disables model wiring in fluxiq.settings.json and strips the deleted env var", () => {
  const paths = { repositoryRoot: "C:/extension", fluxiqRepositoryRoot: "C:/core", modelProvidersEnabled: false };
  const doc = buildLabServerSettings(allocation, paths, { FLUXIQ_MODEL_PROVIDERS_ENABLED: "true" }, []);
  assert.equal(doc.settings.server.modelProvidersEnabled, false);
  const child = buildFluxIQEnvironment(allocation, paths, { FLUXIQ_MODEL_PROVIDERS_ENABLED: "true" }, []);
  assert.equal("FLUXIQ_MODEL_PROVIDERS_ENABLED" in child, false);
});

test("ordinary creation cannot inherit a provider-disabled host from another run", () => {
  const paths = { repositoryRoot: "C:/extension", fluxiqRepositoryRoot: "C:/core" };
  const doc = buildLabServerSettings(allocation, paths, { FLUXIQ_MODEL_PROVIDERS_ENABLED: "false" }, []);
  assert.equal(doc.settings.server.modelProvidersEnabled, undefined);
  const child = buildFluxIQEnvironment(allocation, paths, { FLUXIQ_MODEL_PROVIDERS_ENABLED: "false" }, []);
  assert.equal("FLUXIQ_MODEL_PROVIDERS_ENABLED" in child, false);
  const explicitPaths = { ...paths, modelProvidersEnabled: true };
  const explicit = buildLabServerSettings(allocation, explicitPaths, { FLUXIQ_MODEL_PROVIDERS_ENABLED: "false" }, []);
  assert.equal(explicit.settings.server.modelProvidersEnabled, true);
});

test("constructs isolated scenario environment, FluxIQ bootstrap environment, and per-run settings document", () => {
  const scenario = buildScenarioEnvironment(allocation, 42, { INHERITED: "yes" });
  assert.deepEqual({ token: scenario.SCENARIO_LAB_RUN_TOKEN, port: scenario.SCENARIO_LAB_PORT, seed: scenario.SCENARIO_LAB_SEED }, {
    token: allocation.controllerToken, port: "31001", seed: "42",
  });
  const paths = { repositoryRoot: "C:/extension", fluxiqRepositoryRoot: "C:/core" };
  const fluxiq = buildFluxIQEnvironment(allocation, paths, { INHERITED: "yes" }, []);
  assert.equal(fluxiq.FLUXIQ_ROOT, allocation.fluxiqRoot);
  assert.equal(fluxiq.PORT, "31002");
  assert.equal(fluxiq.INHERITED, "yes");
  // Every build writes its content-free trace into core.log, however it was started, unless the launcher turned it off.
  assert.equal(fluxiq.FLUXIQ_BUILD_PROGRESS_TRACE, "1");
  assert.equal(buildFluxIQEnvironment(allocation, paths, { FLUXIQ_BUILD_PROGRESS_TRACE: "0" }, []).FLUXIQ_BUILD_PROGRESS_TRACE, "0");
  // Storage and gateway settings live in fluxiq.settings.json, never as deleted env vars.
  for (const deleted of ["FLUXIQ_DATA_DIR", "FLUXIQ_DATABASES_DIR", "FLUXIQ_CLIENT_GATEWAY_ENABLED", "FLUXIQ_CLIENT_GATEWAY_HOST", "FLUXIQ_CLIENT_GATEWAY_PORT", "FLUXIQ_CLIENT_GATEWAY_PATH", "FLUXIQ_PUBLIC_CLIENT_WS_URL", "FLUXIQ_LLM_DEFAULT_MODEL", "FLUXIQ_LLM_RUN_COST_CEILING_USD", "FLUXIQ_LLM_RUN_COST_CEILING_SCOPE", "FLUXIQ_PROFILE"]) {
    assert.equal(deleted in fluxiq, false, `${deleted} must not be passed to Core`);
  }
  const settings = buildLabServerSettings(allocation, paths, {}, []);
  assert.deepEqual(settings.settings.server.storage, { rootDir: allocation.fluxiqRoot, dataDir: allocation.storageDir, databasesDir: allocation.storageDir });
  assert.deepEqual(settings.settings.server.gateway, { enabled: true, host: "127.0.0.1", port: 31003, path: "/client", publicUrl: "ws://127.0.0.1:31003/client" });
});

test("gives Core a step log folder via fluxiq.settings.json only when the run has one, never an inherited env var", () => {
  const paths = { repositoryRoot: "C:/extension", fluxiqRepositoryRoot: "C:/core" };
  const steps = path.resolve("lab-runs/2026-10-01/run-a/steps");
  assert.equal(buildLabServerSettings(allocation, { ...paths, stepLogDirectory: steps }, {}, []).settings.server.llmStepLogDir, steps);
  assert.equal(buildLabServerSettings(allocation, paths, {}, []).settings.server.llmStepLogDir, undefined, "absent, not set");
  const inherited = { FLUXIQ_LLM_STEP_LOG_DIR: "C:/somewhere-else", INHERITED: "yes" };
  assert.equal(buildLabServerSettings(allocation, paths, inherited, []).settings.server.llmStepLogDir, undefined, "a launcher's value does not reach a run given none");
  assert.equal("FLUXIQ_LLM_STEP_LOG_DIR" in buildFluxIQEnvironment(allocation, { ...paths, stepLogDirectory: steps }, inherited, []), false);
  assert.equal("FLUXIQ_LLM_STEP_LOG_DIR" in buildFluxIQEnvironment(allocation, paths, inherited, []), false);
  assert.equal(buildFluxIQEnvironment(allocation, paths, inherited, []).INHERITED, "yes");
});

test("takes the provider key list and its filter from the one root-script source", async () => {
  // environment.js sits in src/ or dist/, three levels below the repository root; this test one deeper.
  const source = await import(new URL("../../../../scripts/provider-secret-environment.mjs", import.meta.url).href) as {
    PROVIDER_SECRET_ENVIRONMENT_VARIABLES: readonly string[];
    withoutProviderSecrets: (base: NodeJS.ProcessEnv) => Record<string, string>;
  };
  assert.equal(PROVIDER_SECRET_ENVIRONMENT_VARIABLES, source.PROVIDER_SECRET_ENVIRONMENT_VARIABLES, "the same frozen array, not a copy");
  assert.ok(Object.isFrozen(PROVIDER_SECRET_ENVIRONMENT_VARIABLES));
  const probe: NodeJS.ProcessEnv = { SAFE_VALUE: "kept", [source.PROVIDER_SECRET_ENVIRONMENT_VARIABLES[0] ?? ""]: "fixture", missing: undefined };
  assert.deepEqual(withoutProviderSecrets(probe), source.withoutProviderSecrets(probe));
  const own = await readFile(new URL("../environment.js", import.meta.url), "utf8");
  assert.doesNotMatch(own, /"OPENAI_API_KEY"|"DEEPSEEK_API_KEY"/u, "environment.ts must not restate the list");
});

test("removes provider credentials case-insensitively without mutating the driver environment", () => {
  const source: NodeJS.ProcessEnv = { SAFE_VALUE: "retained", DEEPSEEK_API_KEY: "deepseek-fixture", openai_api_key: "openai-fixture" };
  const sanitized = withoutProviderSecrets(source);
  assert.deepEqual(sanitized, { SAFE_VALUE: "retained" });
  assert.equal(source.DEEPSEEK_API_KEY, "deepseek-fixture");
  assert.ok(PROVIDER_SECRET_ENVIRONMENT_VARIABLES.includes("DEEPSEEK_API_KEY"));

  const providerEnvironment = Object.fromEntries(PROVIDER_SECRET_ENVIRONMENT_VARIABLES.map(key => [key, `fixture-${key}`]));
  const scenario = buildScenarioEnvironment(allocation, 42, { ...providerEnvironment, SAFE_VALUE: "retained" });
  const fluxiq = buildFluxIQEnvironment(allocation, { repositoryRoot: "C:/extension", fluxiqRepositoryRoot: "C:/core" }, { ...providerEnvironment, SAFE_VALUE: "retained" }, []);
  for (const key of PROVIDER_SECRET_ENVIRONMENT_VARIABLES) {
    assert.equal(scenario[key], undefined, `${key} leaked to Scenario Lab`);
    assert.equal(fluxiq[key], undefined, `${key} leaked to FluxIQ Core`);
  }
  assert.equal(scenario.SAFE_VALUE, "retained");
  assert.equal(fluxiq.SAFE_VALUE, "retained");
});

test("resolves the web panel host from the domain package's one declaration", async () => {
  const manifest = JSON.parse(await readFile(new URL("../../../../domain/package.json", import.meta.url), "utf8")) as { fluxiqHostModule?: unknown };
  const declared = manifest.fluxiqHostModule;
  assert.equal(typeof declared, "string", "domain/package.json declares fluxiqHostModule");
  // Core imports the host with import(), and FluxIQ packages are ESM-only.
  assert.match(declared as string, /\.mjs$/, "the host is an ES module");

  const repositoryRoot = path.resolve("runs/repository");
  const hostModule = webPanelHostModulePath(repositoryRoot);
  assert.equal(hostModule, path.resolve(repositoryRoot, "domain", declared as string));
  assert.ok(!path.relative(path.join(repositoryRoot, "domain", "dist"), hostModule).startsWith(".."), "the built host stays in the ignored domain/dist/");

  const paths = { repositoryRoot, fluxiqRepositoryRoot: path.resolve("runs/core") };
  assert.equal(buildFluxIQEnvironment(allocation, paths, {}, []).FLUXIQ_HOST_MODULE, hostModule);
  const explicit = path.resolve("runs/other-host.mjs");
  assert.equal(buildFluxIQEnvironment(allocation, { ...paths, hostModulePath: explicit }, {}, []).FLUXIQ_HOST_MODULE, explicit);
});

test("a Lab Core never inherits deleted build call allowance or retired authoring-mode env vars", () => {
  const paths = { repositoryRoot: "C:/extension", fluxiqRepositoryRoot: "C:/core" };
  const env = buildFluxIQEnvironment(allocation, paths, {
    FLUXIQ_LLM_BUILD_CALL_LIMIT: "999",
    FLUXIQ_LLM_BUILD_CALL_LIMIT_SCOPE: "test",
    FLUXIQ_AUTHORING_MODE: "candidate",
    FLUXIQ_PROFILE: "service",
  }, []);
  assert.equal("FLUXIQ_LLM_BUILD_CALL_LIMIT" in env, false);
  assert.equal("FLUXIQ_LLM_BUILD_CALL_LIMIT_SCOPE" in env, false);
  assert.equal("FLUXIQ_AUTHORING_MODE" in env, false, "a stale launcher value is stripped so Core uses answer-first without tripping its retired-variable check");
  assert.equal("FLUXIQ_PROFILE" in env, false);
});

test("a new-flow chat's resolved authorization reaches Core before there is a Flow to configure", async () => {
  const run = new LiveLlmRun(planLiveLlmExecution({
    schemaVersion: LLM_LAB_SCHEMA_VERSION, profileId: "new-chat", mode: "live",
    provider: DEFAULT_LLM_PROVIDER, model: DEFAULT_LLM_MODEL, task: "create-flow",
    scenarioNetworkPolicy: "loopback-only", providerEgressPolicy: "core-trusted-provider-only",
    externalSideEffects: false, approvalMode: "manual", retainRawPrompts: false,
    retainRawResponses: false, maxConcurrentRuns: 1,
    budget: { ...DEFAULT_LLM_LAB_BUDGET, maxEstimatedCostUsd: 0.1 },
  }, 0.1), { name: "CLAUDE_API_KEY", source: "test", value: "synthetic-test-key" });
  const keyCalls: string[] = [];
  await run.chatBuildAuthorizer({
    async reauthenticate() {},
    async secretKeysCall(endpoint, payload) {
      keyCalls.push(endpoint);
      return endpoint === "snapshot" ? { keys: [] }
        : { id: "test-key", name: payload.name, kind: "llm", provider: DEFAULT_LLM_PROVIDER, scope: "global", enabled: true };
    },
    async automationStudioCall() { throw new Error("A new chat must not configure a nonexistent Flow"); },
  }, { projectId: "test-project", authorizationPassword: "synthetic-password" })();
  assert.deepEqual(keyCalls, ["snapshot", "create-key"]);
});

test("every Lab-started Core is given a Core-valid per-run fluxiq.settings.json, and an inherited FLUXIQ_SETTINGS_FILE never overrides it", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "fluxiq-trace-settings-"));
  try {
    const own: RunAllocation = { ...allocation, runRoot: path.join(dir, "run-a") };
    const paths = { repositoryRoot: dir, fluxiqRepositoryRoot: "C:/core", stepLogDirectory: path.join(dir, "steps"), modelProvidersEnabled: true };
    const file = path.join(own.runRoot, "fluxiq.settings.json");
    const written = (tracing?: boolean, args: readonly string[] = []) => {
      writeLabServerSettings(own, tracing === undefined ? paths : { ...paths, tracing }, {}, args);
      const raw = readFileSync(file, "utf8");
      const parsed = parseServerSettingsFile(raw, file);
      assert.equal(parsed.path, file);
      return { json: JSON.parse(raw) as Record<string, unknown>, parsed };
    };
    const live = written(undefined, ["--live-llm", "--llm-model", "claude-sonnet-5-5", "--llm-cost-ceiling-usd", "0.15"]);
    assert.equal(live.parsed.layer.values?.["budgetCeilingUsd"], 0.15);
    assert.equal(live.parsed.layer.values?.["model"], "claude-sonnet-5-5");
    assert.equal(live.parsed.layer.values?.["server.gatewayTrace"], true);
    assert.equal(live.parsed.layer.values?.["server.modelProvidersEnabled"], true);
    assert.equal(live.parsed.layer.values?.["server.llmStepLogDir"], path.join(dir, "steps"));
    assert.equal(live.parsed.layer.values?.["server.gateway.port"], 31003);
    assert.equal(live.parsed.layer.values?.["server.storage.dataDir"], own.storageDir);
    assert.equal(written(true).parsed.layer.values?.["server.gatewayTrace"], true);
    assert.equal(written(false).parsed.layer.values?.["server.gatewayTrace"], false);
    for (const inherited of [{}, { FLUXIQ_SETTINGS_FILE: "C:/elsewhere/fluxiq.settings.json" }]) {
      const child = buildFluxIQEnvironment(own, paths, inherited, []);
      assert.equal(child.FLUXIQ_SETTINGS_FILE, file);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
