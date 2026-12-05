import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { LAB_COST_CEILING_ENV, labCostCeilingValue } from "../cost-ceiling-env.js";

test("Claude live tests default to the one $0.25 per task budget for the whole build and preserve lower explicit limits", () => {
  const root = mkdtempSync(path.join(tmpdir(), "fluxiq-claude-cost-default-"));
  try {
    assert.equal(labCostCeilingValue(root, ["node", "cli", "--live-llm"], {}), "0.25");
    assert.equal(labCostCeilingValue(root, ["node", "cli", "--live-llm", "--llm-cost-ceiling-usd", "0.2"], {}), "0.2");
    assert.throws(() => labCostCeilingValue(root, ["node", "cli", "--live-llm", "--llm-cost-ceiling-usd", "6"], {}), /cannot raise/u);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// The Lab passes the per-build cost ceiling to every Core it starts from one
// configurable place: environment, then `.env` and `.env.local`. A run flag
// may only lower that configured amount (user clarification, 2026-10-03).

function checkout(files: Record<string, string>): string {
  const root = mkdtempSync(path.join(tmpdir(), "lab-ceiling-"));
  for (const [name, text] of Object.entries(files)) writeFileSync(path.join(root, name), text);
  return root;
}

test("a lower run flag narrows the ceiling configured by environment and env files", () => {
  const root = checkout({ ".env.local": `${LAB_COST_CEILING_ENV}=0.15\n` });
  try {
    assert.equal(labCostCeilingValue(root, ["node", "cli", "run", "--llm-cost-ceiling-usd", "0.05"], { [LAB_COST_CEILING_ENV]: "0.20" }), "0.05");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("the environment wins over the env files", () => {
  const root = checkout({ ".env.local": `${LAB_COST_CEILING_ENV}=0.15\n` });
  try {
    assert.equal(labCostCeilingValue(root, ["node", "cli"], { [LAB_COST_CEILING_ENV]: "0.20" }), "0.2");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test(".env.local is read, and wins over .env, quoted or not", () => {
  const root = checkout({ ".env": `${LAB_COST_CEILING_ENV}=0.20\n`, ".env.local": `OTHER=1\nexport ${LAB_COST_CEILING_ENV}="0.15"\n` });
  try {
    assert.equal(labCostCeilingValue(root, ["node", "cli"], {}), "0.15");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("nothing configured explicitly passes the one per-task budget, independent of ordinary UI defaults", () => {
  const root = checkout({ ".env.local": "OTHER=1\n" });
  try {
    assert.equal(labCostCeilingValue(root, ["node", "cli"], {}), "0.25");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a run flag cannot raise the checkout's $0.10 Lab ceiling", () => {
  const root = checkout({ ".env": `${LAB_COST_CEILING_ENV}=0.10\n` });
  try {
    assert.throws(() => labCostCeilingValue(root, ["node", "cli", "--llm-cost-ceiling-usd", "0.30"], {}), /cannot raise the Lab ceiling of \$0\.10/u);
    assert.equal(labCostCeilingValue(root, ["node", "cli", "--llm-cost-ceiling-usd", "0.04"], {}), "0.04");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a ceiling configured above the $0.25 per task budget is refused, never honored", () => {
  const root = checkout({ ".env": `${LAB_COST_CEILING_ENV}=0.40\n` });
  const local = checkout({ ".env.local": `${LAB_COST_CEILING_ENV}=0.50\n` });
  try {
    assert.throws(() => labCostCeilingValue(root, ["node", "cli"], {}), /above the \$0\.25 per task limit/u);
    assert.throws(() => labCostCeilingValue(local, ["node", "cli"], {}), /above the \$0\.25 per task limit/u);
    assert.throws(() => labCostCeilingValue(root, ["node", "cli"], { [LAB_COST_CEILING_ENV]: "0.26" }), /THE NEW LIMIT IS \$0\.25 per task/u);
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(local, { recursive: true, force: true });
  }
});

test("the default ceiling cannot be raised by a flag and invalid configured amounts cannot be masked", () => {
  const root = checkout({});
  try {
    assert.throws(() => labCostCeilingValue(root, ["node", "cli", "--llm-cost-ceiling-usd", "0.30"], {}), /cannot raise.*THE NEW LIMIT IS \$0\.25 per task/u);
    assert.throws(() => labCostCeilingValue(root, ["node", "cli", "--llm-cost-ceiling-usd", "0.04"], { [LAB_COST_CEILING_ENV]: "invalid" }), /FLUXIQ_LLM_RUN_COST_CEILING_USD/u);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

// The fence every other env-file reader already has: a ceiling in a checkout's
// file is this machine's configuration, and that file holds its provider key.
test("a test is refused a ceiling from an env file outside the temporary directory, and needs none when the environment sets it", () => {
  const root = mkdtempSync(path.join(fileURLToPath(new URL(".", import.meta.url)), "not-temporary-"));
  try {
    writeFileSync(path.join(root, ".env.local"), `${LAB_COST_CEILING_ENV}=0.20\n`);
    assert.throws(() => labCostCeilingValue(root, ["node", "cli"], {}), /A test may read \.env\.local only from a temporary directory/u);
    assert.equal(labCostCeilingValue(root, ["node", "cli"], { [LAB_COST_CEILING_ENV]: "0.20" }), "0.2");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a flag with no amount is refused", () => {
  assert.throws(() => labCostCeilingValue(tmpdir(), ["node", "cli", "--llm-cost-ceiling-usd"], {}), /needs an amount/u);
});
