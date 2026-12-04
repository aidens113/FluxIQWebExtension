// Which invocations are guarded, and the instance and task they are ledgered under.

import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { describeLiveLaunch } from "../index.mjs";

const identity = ["--live-llm", "--llm-profile", "production", "--llm-provider", "deepseek", "--llm-model", "deepseek-flash"];

test("a live create-flow run is guarded under its instance and instruction task", () => {
  const args = ["run", "bigbox-retail", "--variant", "sale", ...identity, "--llm-task", "create-flow", "--instruction-task", "bigbox-retail-pickup-cart"];
  assert.deepEqual(describeLiveLaunch(args, { FLUXIQ_LAB_INSTANCE: "t174-slot-1" }), { instance: "t174-slot-1", scenarioId: "bigbox-retail", task: "bigbox-retail/bigbox-retail-pickup-cart/variant=sale", authoringMode: "answer-first", provider: "deepseek", model: "deepseek-flash" });
});

test("a live repair run is named by its llm task and workflow; no instance is 'default'", () => {
  const args = ["run", "job-board", "--workflow", "apply", "--flow", ...identity, "--llm-task", "repair"];
  assert.deepEqual(describeLiveLaunch(args, {}), { instance: "default", scenarioId: "job-board", task: "job-board/repair/workflow=apply", authoringMode: "answer-first", provider: "deepseek", model: "deepseek-flash" });
});

test("a live matrix names its one scenario", () => {
  const args = ["matrix", "--scenarios-json", "[\"photo-social\"]", ...identity, "--llm-task", "adapt"];
  assert.equal(describeLiveLaunch(args, {})?.task, "photo-social/adapt");
});

test("a launch names its --authoring-mode, and the product's only mode (answer-first) when it names none", () => {
  const args = ["run", "everything-store", ...identity, "--llm-task", "create-flow", "--instruction-task", "earbuds"];
  assert.equal(describeLiveLaunch(args, {})?.authoringMode, "answer-first");
  for (const mode of ["legacy", "candidate", "project", "answer-first"]) assert.equal(describeLiveLaunch([...args, "--authoring-mode", mode], {})?.authoringMode, mode);
  // The mode is not part of the task: the same task in two modes is told apart by the mode alone.
  assert.equal(describeLiveLaunch([...args, "--authoring-mode", "answer-first"], {})?.task, describeLiveLaunch(args, {})?.task);
});

test("provider-free invocations are not guarded: no --live-llm, or a --dry-run", () => {
  assert.equal(describeLiveLaunch(["run", "bigbox-retail"], {}), null);
  assert.equal(describeLiveLaunch(["inspect", "run-x"], {}), null);
  assert.equal(describeLiveLaunch(["run", "bigbox-retail", ...identity, "--llm-task", "create-flow", "--instruction-task", "x", "--dry-run"], {}), null);
});

test("only --live-llm makes lab attempt a live run: the scripted form and a dry run are not guarded, and write nothing to the ledger", () => {
  const attempt = ["attempt", "company-website", "--task", "company-website-apprentices", "--authoring-mode", "answer-first"];
  assert.equal(describeLiveLaunch([...attempt, "--scripted-model"], {}), null);
  assert.equal(describeLiveLaunch([...attempt, "--live-llm", "--llm-max-cost-usd", "5", "--dry-run"], {}), null);
  assert.deepEqual(describeLiveLaunch([...attempt, "--live-llm", "--llm-max-cost-usd", "5"], { FLUXIQ_LAB_INSTANCE: "t869-slot-1" }), { instance: "t869-slot-1", scenarioId: "company-website", task: "company-website/company-website-apprentices", authoringMode: "answer-first", provider: "anthropic", model: "claude-haiku-5-5" });
});

test("a launch names the provider and exact model it resolves to: the flags, else the provider's Lab default", () => {
  const args = ["attempt", "company-website", "--task", "company-website-apprentices", "--live-llm"];
  const of = (extra, env = {}) => {
    const launch = describeLiveLaunch([...args, ...extra], env);
    return [launch?.provider, launch?.model];
  };
  assert.deepEqual(of([]), ["anthropic", "claude-haiku-5-5"]);
  assert.deepEqual(of(["--llm-provider", "deepseek"]), ["deepseek", "deepseek-flash"]);
  assert.deepEqual(of(["--llm-provider", "anthropic", "--llm-model", "claude-sonnet-5-5"]), ["anthropic", "claude-sonnet-5-5"]);
  // The Lab's own environment never picks a model.
  assert.deepEqual(of([], { FLUXIQ_LLM_DEFAULT_MODEL: "deepseek-flash" }), ["anthropic", "claude-haiku-5-5"]);
});

test("a live real-attempt is ledgered as real-site/<task id>, the name its run record gives it, and a dry run is not guarded", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "real-launch-"));
  try {
    const file = path.join(directory, "task.json");
    await writeFile(file, JSON.stringify({ taskId: "some-task", instruction: "Read the list.", startUrl: "https://example.com/", expect: ["The list is shown."], readOnly: true }));
    const args = ["real-attempt", "--task-file", file, ...identity];
    assert.deepEqual(describeLiveLaunch(args, {}), { instance: "default", scenarioId: "real-site", task: "real-site/some-task", authoringMode: "answer-first", provider: "deepseek", model: "deepseek-flash" });
    assert.equal(describeLiveLaunch([...args, "--dry-run"], {}), null);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
