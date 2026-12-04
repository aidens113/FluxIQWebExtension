// The Lab launcher refuses any scenario outside the ten realistic ones before
// it starts anything (user rule, 2026-09-29). On 2026-10-07 a lead ran
// `node scripts/lab/run-lab.mjs run basic-form --flow` because nothing refused it.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { labScenarioRefusal } from "../index.mjs";

const TEN = ["everything-store", "crossborder-marketplace", "bigbox-retail", "job-board", "local-classifieds", "auction-marketplace", "photo-social", "social-network-feed", "company-website", "professional-network"];
const RULE = /every Lab or browser test run, live or provider-free, uses only the ten realistic scenarios \(user rule, 2026-09-29\): everything-store, crossborder-marketplace, bigbox-retail, job-board, local-classifieds, auction-marketplace, photo-social, social-network-feed, company-website, professional-network\./u;
const RUN_LAB = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "run-lab.mjs");

test("run, interactive and replay refuse basic-form and product-catalog, naming the rule and the ten", () => {
  for (const command of ["run", "interactive", "replay"]) {
    for (const scenario of ["basic-form", "product-catalog"]) {
      const refusal = labScenarioRefusal([command, scenario, "--flow"]);
      assert.ok(refusal, `${command} ${scenario}`);
      assert.ok(refusal.startsWith(`lab ${command} refused ${scenario}: `), refusal);
      assert.match(refusal, RULE);
    }
  }
});

test("run, interactive and replay admit each of the ten", () => {
  for (const command of ["run", "interactive", "replay"]) {
    for (const scenario of TEN) assert.equal(labScenarioRefusal([command, scenario, "--live-llm"]), null, `${command} ${scenario}`);
  }
});

test("a scenario that does not follow the command is refused rather than guessed", () => {
  assert.match(labScenarioRefusal(["run", "--flow", "basic-form"]), /takes its scenario right after the command/u);
  assert.match(labScenarioRefusal(["run"]), /takes its scenario right after the command/u);
});

test("matrix: --scenarios-json is held to the ten; --all is admitted because the runner expands it to the ten", () => {
  assert.match(labScenarioRefusal(["matrix", "--scenarios-json", JSON.stringify(["job-board", "basic-form"])]), /^lab matrix refused basic-form: /u);
  assert.equal(labScenarioRefusal(["matrix", "--scenarios-json", JSON.stringify(TEN)]), null);
  assert.equal(labScenarioRefusal(["matrix", "--all"]), null);
  assert.match(labScenarioRefusal(["matrix", "--scenarios-json", "[basic-form"]), /is not JSON/u);
});

test("commands that open no scenario pass the guard", () => {
  for (const args of [["inspect", "run-1"], ["auth", "status"], ["clone-cache", "status"], ["compare", "a", "b"], ["bench", "--corpus", "week1"], ["stop", "slot-1"], []]) {
    assert.equal(labScenarioRefusal(args), null, args.join(" "));
  }
});

test("run-lab.mjs refuses `run basic-form --flow` before the live-run guards, the Core checks and the build", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "fluxiq-scenario-guard-"));
  try {
    // Every place a started run would write is under `root`; a refusal leaves it empty.
    const env = { ...process.env, FLUXIQ_TEST_RUNS_DIR: path.join(root, "runs"), FLUXIQ_LAB_INSTANCE: "scenario-guard-test", FLUXIQ_CORE_ROOT: path.join(root, "no-core") };
    for (const args of [["run", "basic-form", "--flow"], ["run", "product-catalog", "--live-llm", "--llm-task", "create-flow"], ["interactive", "basic-form"], ["offline-preflight", "basic-form", "--task", "x"]]) {
      const result = await spawnNode([RUN_LAB, ...args], env);
      assert.equal(result.code, 1, result.stderr);
      assert.match(result.stderr, RULE);
      const lines = result.stderr.split(/\r?\n/u).filter((line) => line.startsWith("{")).map((line) => JSON.parse(line));
      assert.deepEqual(lines.map((line) => `${line.lab}:${line.state}`), ["scenario-guard:refused"], "nothing ran before the refusal: no live guard, Core check, build or paths line");
    }
    assert.deepEqual(await readdir(root), []);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("offline proof commands refuse live providers and preflight requires a realistic site before setup", () => {
  assert.equal(labScenarioRefusal(["offline-preflight", "company-website", "--task", "x"]), null);
  assert.match(labScenarioRefusal(["offline-preflight"]), /takes its scenario right after/u);
  for (const command of ["recorded-replay", "offline-preflight"]) {
    assert.match(labScenarioRefusal([command, "company-website", "--live-llm"]), /refuses --live-llm/u);
  }
});

/** @param {string[]} args @param {NodeJS.ProcessEnv} env */
function spawnNode(args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.once("error", reject);
    child.once("close", (code) => resolve({ code, stdout, stderr }));
  });
}

test("lab attempt is held to the ten like every run", () => {
  const refusal = labScenarioRefusal(["attempt", "basic-form", "--task", "x", "--authoring-mode", "answer-first", "--scripted-model"]);
  assert.ok(refusal?.startsWith("lab attempt refused basic-form: "), refusal);
  assert.match(refusal, RULE);
  assert.equal(labScenarioRefusal(["attempt", "company-website", "--task", "x", "--scripted-model"]), null);
  assert.match(labScenarioRefusal(["attempt", "--task", "x"]) ?? "", /takes its scenario right after the command/u);
});

test("managed-host proofs require one explicit realistic scenario and refuse ambiguous forms before setup", () => {
  assert.equal(labScenarioRefusal(["fluxnode-host", "--scenario", "company-website", "--scripted-model", "--lifecycle-only"]), null);
  assert.match(labScenarioRefusal(["fluxnode-host", "--scenario", "basic-form"]), RULE);
  for (const args of [[], ["--scenario"], ["--scenario=company-website"], ["--scenarios", "company-website"], ["--scenario", "company-website", "--scenario", "job-board"]]) {
    assert.match(labScenarioRefusal(["fluxnode-host", ...args]), /exactly one --scenario/u);
  }
  assert.match(labScenarioRefusal(["fluxnode-host", "--scenario", "company-website", "--live-llm"]), /refuses --live-llm/u);
});

test("fresh capture is scrubbed and refused outside realistic scenarios before setup", () => {
  assert.match(labScenarioRefusal(["recorded-capture", "basic-form", "--task", "x"]), RULE);
  assert.equal(labScenarioRefusal(["recorded-capture", "company-website", "--task", "x"]), null);
  assert.match(labScenarioRefusal(["recorded-capture", "company-website", "--live-llm"]), /refuses --live-llm/u);
});

test("recorded reader is held to the same realistic-site/provider-free launch boundary", () => {
  assert.match(labScenarioRefusal(["recorded-read", "basic-form", "--input", "x", "--out", "y"]), RULE);
  assert.match(labScenarioRefusal(["recorded-read", "everything-store", "--live-llm"]), /refuses --live-llm/u);
  assert.equal(labScenarioRefusal(["recorded-read", "everything-store", "--input", "x", "--out", "y"]), null);
});

test("real-attempt is admitted with a task file that parses and --live-llm, and refused otherwise", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "real-site-task-"));
  try {
    const good = path.join(directory, "good.json");
    const bad = path.join(directory, "bad.json");
    await writeFile(good, JSON.stringify({ taskId: "some-task", instruction: "Do it.", startUrl: "https://example.com/", expect: ["It is done."], readOnly: true }));
    await writeFile(bad, JSON.stringify({ taskId: "some-task", instruction: "Do it.", startUrl: "http://example.com/", expect: ["It is done."], readOnly: true }));
    assert.equal(labScenarioRefusal(["real-attempt", "--task-file", good, "--live-llm", "--dry-run"]), null);
    assert.match(labScenarioRefusal(["real-attempt", "--live-llm"]), /requires --task-file/u);
    assert.match(labScenarioRefusal(["real-attempt", "--task-file", good]), /requires --live-llm/u);
    assert.match(labScenarioRefusal(["real-attempt", "--task-file", bad, "--live-llm"]), /refused the task file .*https/u);
    assert.match(labScenarioRefusal(["real-attempt", "--task-file", path.join(directory, "missing.json"), "--live-llm"]), /cannot read the task file/u);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("every other start still has to name a realistic scenario, whatever else it carries", async () => {
  assert.match(labScenarioRefusal(["attempt", "basic-form", "--task", "x", "--live-llm", "--task-file", "good.json"]), /refused basic-form/u);
  assert.match(labScenarioRefusal(["run", "https://example.com", "--live-llm"]), /refused https:\/\/example\.com/u);
  assert.equal(labScenarioRefusal(["attempt", "everything-store", "--task", "x", "--live-llm"]), null);
});
