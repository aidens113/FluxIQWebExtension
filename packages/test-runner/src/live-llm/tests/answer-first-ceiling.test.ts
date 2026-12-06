// `lab attempt ... --llm-max-cost-usd N` reaches Core's ceiling with no variable to remember: an
// attempt's budget is the smaller of its own and the one $0.25 per task budget, and a budget above it
// is refused at launch (the user, 2026-12-04). Nothing else moves: a run that is not an attempt, or
// names no budget, holds the task to the one budget.

import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { RunAllocation } from "../../allocation.js";
import { buildFluxIQEnvironment, buildLabServerSettings } from "../../environment.js";
import { assertLlmMaxCostWithinCeiling, LAB_COST_CEILING_ENV, LAB_COST_CEILING_FLAG, labCostCeilingValue, liveLlmBuildCostCeilingUsd } from "../index.js";
import { LAB_CEILING_USD } from "./lab-ceiling.js";

const DEFAULT = String(LAB_CEILING_USD);
const ABOVE = /above the \$0\.25 per task limit/u;
const COST = (amount: string) => ["--llm-max-cost-usd", amount];
const ATTEMPT = ["node", "lab", "attempt", "company-website"];

async function checkout(t: test.TestContext, envLocal?: string): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), "fluxiq-answer-first-ceiling-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  if (envLocal !== undefined) await writeFile(path.join(root, ".env.local"), envLocal, "utf8");
  return root;
}

test("an attempt's named budget with nothing configured is the ceiling while it is within the one budget", async (t) => {
  const root = await checkout(t);
  const args = [...ATTEMPT, ...COST("0.2")];
  assert.equal(labCostCeilingValue(root, args, {}), "0.2");
  assert.equal(liveLlmBuildCostCeilingUsd(root, args, {}), 0.2);
  assert.doesNotThrow(() => assertLlmMaxCostWithinCeiling(args, liveLlmBuildCostCeilingUsd(root, args, {})));
  assert.equal(labCostCeilingValue(root, [...args, "--live-llm"], {}), "0.2", "the paid form too");
  assert.equal(labCostCeilingValue(root, [...ATTEMPT, ...COST(DEFAULT), "--live-llm"], {}), DEFAULT, "the whole budget is allowed");
  assert.equal(labCostCeilingValue(root, [...ATTEMPT, ...COST("0.05"), "--live-llm"], {}), "0.05", "a lower budget holds its Core to it too");
});

test("an attempt's named budget above $0.25 is refused at launch, with the user's rule, and nothing raises it", async (t) => {
  const root = await checkout(t);
  for (const named of ["0.26", "5", "7"]) assert.throws(() => labCostCeilingValue(root, [...ATTEMPT, ...COST(named), "--live-llm"], {}), ABOVE, named);
  assert.throws(() => labCostCeilingValue(root, [...ATTEMPT, ...COST("5")], {}), /THE NEW LIMIT IS \$0\.25 per task/u, "the message names the rule");
});

test("a run that is not an attempt, or an attempt that names no budget, keeps every value", async (t) => {
  const root = await checkout(t);
  assert.equal(labCostCeilingValue(root, ATTEMPT, {}), DEFAULT, "the attempt alone");
  assert.equal(labCostCeilingValue(root, ["node", "lab", "run", ...COST("0.05")], {}), DEFAULT, "the budget alone");
  assert.equal(labCostCeilingValue(root, ["node", "lab", "run", "--live-llm", ...COST("0.05")], {}), DEFAULT, "a live run without a ceiling is held to the one budget, not to its named amount");
  assert.equal(labCostCeilingValue(root, [...ATTEMPT, "--llm-max-cost-usd"], {}), DEFAULT, "a flag with no amount names nothing");
  assert.throws(() => assertLlmMaxCostWithinCeiling(["node", "lab", "run", ...COST("5")], liveLlmBuildCostCeilingUsd(root, ["node", "lab", "run", ...COST("5")], {})), /is above the per-build cost ceiling/u);
  assert.throws(() => assertLlmMaxCostWithinCeiling(["node", "lab", "run", ...COST("5")], LAB_CEILING_USD), /can only be lowered, never raised/u);
});

test("a configured ceiling lower than the flag is still refused, by the environment or by a file", async (t) => {
  const args = [...ATTEMPT, ...COST("0.2")];
  const plain = await checkout(t);
  const fromEnvironment = { [LAB_COST_CEILING_ENV]: "0.1" };
  assert.equal(labCostCeilingValue(plain, args, fromEnvironment), "0.1");
  assert.throws(() => assertLlmMaxCostWithinCeiling(args, liveLlmBuildCostCeilingUsd(plain, args, fromEnvironment)), /is above the per-build cost ceiling/u);
  const withFile = await checkout(t, `${LAB_COST_CEILING_ENV}=0.1\n`);
  assert.equal(labCostCeilingValue(withFile, args, {}), "0.1");
  assert.throws(() => assertLlmMaxCostWithinCeiling(args, liveLlmBuildCostCeilingUsd(withFile, args, {})), /is above the per-build cost ceiling/u);
});

test("a ceiling configured above $0.25, by the environment or by a file, is refused at launch", async (t) => {
  const plain = await checkout(t);
  assert.throws(() => labCostCeilingValue(plain, ATTEMPT, { [LAB_COST_CEILING_ENV]: "0.30" }), ABOVE);
  assert.throws(() => labCostCeilingValue(plain, ATTEMPT, { [LAB_COST_CEILING_ENV]: "5" }), /THE NEW LIMIT IS \$0\.25 per task/u);
  const withFile = await checkout(t, `${LAB_COST_CEILING_ENV}=8\n`);
  assert.throws(() => labCostCeilingValue(withFile, ATTEMPT, {}), ABOVE);
});

test("--llm-cost-ceiling-usd still only lowers it", async (t) => {
  const root = await checkout(t);
  const args = [...ATTEMPT, ...COST("0.2")];
  assert.equal(labCostCeilingValue(root, [...args, LAB_COST_CEILING_FLAG, "0.1"], {}), "0.1");
  assert.throws(() => labCostCeilingValue(root, [...args, LAB_COST_CEILING_FLAG, "0.24"], {}), /cannot raise/u);
  assert.throws(() => labCostCeilingValue(root, [...ATTEMPT, LAB_COST_CEILING_FLAG, "6"], {}), /cannot raise/u, "with nothing configured the flag still cannot go past the one budget");
});

test("above Core's maximum is Core's refusal", async (t) => {
  const root = await checkout(t);
  assert.throws(() => labCostCeilingValue(root, [...ATTEMPT, ...COST("11")], {}), /10/u);
});

test("a provider-free run's two switches open no env file for the ceiling", async (t) => {
  const root = await checkout(t, `${LAB_COST_CEILING_ENV}=0.1\n`);
  const args = [...ATTEMPT, ...COST("0.2")];
  assert.equal(labCostCeilingValue(root, args, { FLUXIQ_TEST_ENV_FILES: "none", FLUXIQ_PROVIDER_KEY_FILES: "none" }), "0.2");
  assert.equal(labCostCeilingValue(root, args, { FLUXIQ_TEST_ENV_FILES: "none" }), "0.1", "a real isolated run keeps its file's ceiling, as it always has");
});

const allocation: RunAllocation = {
  runId: "run-a", runRoot: path.resolve("runs/run-a"), fluxiqRoot: path.resolve("runs/run-a/fluxiq-root"),
  storageDir: path.resolve("runs/run-a/fluxiq-root/.fluxiq"), browserProfileDir: path.resolve("runs/run-a/profile"),
  coreWorkspaceDir: path.resolve("runs/run-a/core-workspace"), webWorkspaceDir: path.resolve("runs/run-a/core-workspace/apps/web"),
  logsDir: path.resolve("runs/run-a/logs"),
  scenarioPort: 31001, webPort: 31002, gatewayPort: 31003, controllerToken: "controller_token_1234567890",
};

test("the Core child receives the named budget via fluxiq.settings.json and no deleted env vars, from the flags alone", async (t) => {
  const root = await checkout(t);
  const paths = { repositoryRoot: root, fluxiqRepositoryRoot: "C:/core", hostModulePath: "C:/host.js" };
  const args = ["node", "lab", "attempt", "company-website", "--live-llm", ...COST("0.2")];
  const settings = buildLabServerSettings(allocation, paths, {}, args);
  const core = buildFluxIQEnvironment(allocation, paths, {}, args);
  assert.equal(settings.settings.budgetCeilingUsd, 0.2);
  assert.equal("FLUXIQ_LLM_RUN_COST_CEILING_USD" in core, false);
  assert.equal("FLUXIQ_AUTHORING_MODE" in core, false);
  const scripted = ["attempt", "company-website", "--scripted-model", "--llm-max-cost-usd", DEFAULT, "--llm-model", "claude-sonnet-5-5"];
  const provided = buildLabServerSettings(allocation, paths, { FLUXIQ_TEST_ENV_FILES: "none", FLUXIQ_PROVIDER_KEY_FILES: "none" }, scripted);
  assert.equal(provided.settings.budgetCeilingUsd, LAB_CEILING_USD, "a scripted run's Core, from the arguments the command gives it");
});
