import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

import {
  LISTINGS_100_BATCHES,
  LISTINGS_100_BY_TIER,
  LISTINGS_100_TASKS
} from "../index.mjs";
import { REAL_WEB_TASKS } from "../../real-web-tasks.mjs";
import { REAL_WEB_TASKS_100 } from "../../real-web-tasks-100/index.mjs";
import { COMMERCE_200_TASKS } from "../../real-web-tasks-commerce-200/index.mjs";
import { REPO_ROOT } from "../../real-web-lab/index.mjs";

const VALID_TIERS = new Set(["major", "mid", "small"]);
const TIER_RANK = Object.freeze({ major: 0, mid: 1, small: 2 });

function normalizeHost(urlStr) {
  const parsed = new URL(urlStr);
  return parsed.hostname.replace(/^www\./u, "").toLowerCase();
}

function registrableDomain(host) {
  const parts = host.split(".");
  return parts.length >= 2 ? parts.slice(-2).join(".") : host;
}

test("listings-100 suite exports 100 tasks across 4 batches of 25 and 3 tiers", () => {
  assert.equal(LISTINGS_100_TASKS.length, 100);
  assert.deepEqual(Object.keys(LISTINGS_100_BATCHES), ["1", "2", "3", "4"]);

  const flattened = [];
  for (const batchNum of [1, 2, 3, 4]) {
    const batch = LISTINGS_100_BATCHES[batchNum];
    assert.equal(batch.length, 25, `Batch ${batchNum} must contain exactly 25 tasks`);
    for (const task of batch) {
      assert.equal(task.batch, batchNum, `Task ${task.id} batch field mismatch`);
      flattened.push(task);
    }
  }
  assert.equal(flattened.length, 100);
  assert.deepEqual(
    flattened.map((t) => t.id),
    LISTINGS_100_TASKS.map((t) => t.id)
  );

  assert.deepEqual(Object.keys(LISTINGS_100_BY_TIER), ["major", "mid", "small"]);
  const tierTotal =
    LISTINGS_100_BY_TIER.major.length +
    LISTINGS_100_BY_TIER.mid.length +
    LISTINGS_100_BY_TIER.small.length;
  assert.equal(tierTotal, 100);
  assert.ok(LISTINGS_100_BY_TIER.major.length > 0, "Expected major tier tasks");
  assert.ok(LISTINGS_100_BY_TIER.mid.length > 0, "Expected mid tier tasks");
  assert.ok(LISTINGS_100_BY_TIER.small.length > 0, "Expected small tier tasks");

  for (const tier of ["major", "mid", "small"]) {
    for (const task of LISTINGS_100_BY_TIER[tier]) {
      assert.equal(task.tier, tier, `Task ${task.id} placed in wrong tier bucket`);
    }
  }
});

test("every task matches the required schema, uses valid HTTPS URLs, and is read-only", () => {
  for (const task of LISTINGS_100_TASKS) {
    assert.equal(typeof task.id, "string");
    assert.ok(task.id.startsWith("l100-"), `Task ID should start with l100-: ${task.id}`);
    assert.equal(typeof task.name, "string");
    assert.ok(task.name.trim().length > 5, `Task name too short: ${task.id}`);
    assert.equal(typeof task.industry, "string");
    assert.ok(task.industry.trim().length > 2, `Missing industry: ${task.id}`);
    assert.ok(VALID_TIERS.has(task.tier), `Invalid tier "${task.tier}" for ${task.id}`);
    assert.equal(task.readOnly, true, `Task ${task.id} must have readOnly: true`);

    const parsed = new URL(task.startUrl);
    assert.equal(parsed.protocol, "https:", `Task ${task.id} must use https:`);
    assert.ok(parsed.hostname.includes("."), `Task ${task.id} has invalid hostname: ${parsed.hostname}`);

    assert.equal(typeof task.instruction, "string");
    assert.ok(task.instruction.trim().length >= 80, `Instruction too short for ${task.id}`);
    assert.ok(Array.isArray(task.capabilities) && task.capabilities.length >= 3, `Insufficient capabilities for ${task.id}`);
    assert.ok(Array.isArray(task.expectedColumns) && task.expectedColumns.length >= 4, `Insufficient expectedColumns for ${task.id}`);
    assert.ok(Array.isArray(task.expect) && task.expect.length >= 2, `Insufficient expect entries for ${task.id}`);
  }
});

test("tier ordering is strictly big-to-small (major -> mid -> small) inside every batch", () => {
  for (const batchNum of [1, 2, 3, 4]) {
    const batch = LISTINGS_100_BATCHES[batchNum];
    let prevRank = -1;
    let prevId = "";
    for (const task of batch) {
      const rank = TIER_RANK[task.tier];
      assert.ok(
        rank >= prevRank,
        `Batch ${batchNum} violates big-to-small tier ordering: ${prevId} (rank ${prevRank}) -> ${task.id} (${task.tier}, rank ${rank})`
      );
      prevRank = rank;
      prevId = task.id;
    }
  }
});

test("zero duplicate IDs, hosts, or root domains internally or against all existing suites", () => {
  const existingTasks = [
    ...REAL_WEB_TASKS,
    ...REAL_WEB_TASKS_100,
    ...COMMERCE_200_TASKS
  ];
  const existingIds = new Set(existingTasks.map((t) => t.id));
  const existingHosts = new Set(existingTasks.map((t) => normalizeHost(t.startUrl)));
  const existingRootDomains = new Set([...existingHosts].map(registrableDomain));

  const seenIds = new Set();
  const seenHosts = new Set();

  for (const task of LISTINGS_100_TASKS) {
    assert.ok(!seenIds.has(task.id), `Duplicate ID within listings-100: ${task.id}`);
    seenIds.add(task.id);
    assert.ok(!existingIds.has(task.id), `ID collides with existing suite: ${task.id}`);

    const host = normalizeHost(task.startUrl);
    assert.ok(!seenHosts.has(host), `Duplicate host within listings-100: ${host}`);
    seenHosts.add(host);
    assert.ok(!existingHosts.has(host), `Host collides with existing suite: ${host}`);

    const rootDom = registrableDomain(host);
    assert.ok(
      !existingRootDomains.has(rootDom),
      `Root domain collides with existing suite: ${host} (${rootDom})`
    );
  }

  assert.equal(seenIds.size, 100);
  assert.equal(seenHosts.size, 100);
});

test("all 100 English instructions compile deterministically with Core zero-LLM goal compiler", async () => {
  const envCoreRoot = process.env.FLUXIQ_CORE_ROOT?.trim();
  const coreRoot = path.resolve(
    envCoreRoot && envCoreRoot.length > 0
      ? envCoreRoot
      : path.resolve(REPO_ROOT, "..", "FluxIQ_Connections_Experimental")
  );
  const goalCompilerPath = path.join(
    coreRoot,
    "packages",
    "fluxiq",
    "dist",
    "runtime",
    "connections",
    "goal-compiler",
    "index.js"
  );
  const goalCompiler = await import(pathToFileURL(goalCompilerPath).href);
  assert.equal(typeof goalCompiler.compilePlainEnglishGoal, "function");
  assert.equal(typeof goalCompiler.createCachedGoalCompiler, "function");

  let translatorCalls = 0;
  const cachedCompiler = goalCompiler.createCachedGoalCompiler({
    translator: async () => {
      translatorCalls += 1;
      throw new Error("Zero-LLM compilation violation: translator port was invoked");
    }
  });

  const failures = [];
  for (const task of LISTINGS_100_TASKS) {
    const direct = goalCompiler.compilePlainEnglishGoal({ text: task.instruction });
    if (!direct.ok) {
      failures.push(`${task.id}: direct compile failed (${direct.code}: ${direct.reason})`);
      continue;
    }
    const cached = await cachedCompiler.compile({ goal: task.instruction });
    if (cached.source !== "grammar" || !cached.goalSpec) {
      failures.push(`${task.id}: cached compiler did not resolve via zero-LLM grammar (source=${cached.source})`);
    }
  }

  assert.equal(translatorCalls, 0, "Expected zero LLM translator calls across all 100 tasks");
  assert.deepEqual(failures, [], `Goal compilation failures:\n${failures.join("\n")}`);
});
