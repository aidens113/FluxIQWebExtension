import assert from "node:assert/strict";
import test from "node:test";
import { FLUXNODE_DEFAULT_BUDGET_USD } from "@fluxiq/contracts/fluxnode";
import * as testContracts from "../../dist/index.js";
import { DEFAULT_LLM_LAB_BUDGET, DEFAULT_LLM_MODEL, DEFAULT_LLM_PROVIDER, defaultLlmModelForProvider, isLlmModelForProvider, llmProviderForModel } from "../../dist/index.js";
import * as liveDefaults from "../../../../scripts/lab/provider/index.mjs";
import { LIVE_LLM_DEFAULT_MODEL, LIVE_LLM_DEFAULT_PROVIDER } from "../../../../scripts/lab/provider/index.mjs";
import { withoutProviderSecrets } from "../../../../scripts/provider-secret-environment.mjs";

test("every live entry has the same Claude default and provider/model pairing", () => {
  assert.equal(DEFAULT_LLM_PROVIDER, "anthropic");
  assert.equal(DEFAULT_LLM_MODEL, "claude-haiku-5-5");
  assert.equal(LIVE_LLM_DEFAULT_PROVIDER, DEFAULT_LLM_PROVIDER);
  assert.equal(LIVE_LLM_DEFAULT_MODEL, DEFAULT_LLM_MODEL);
  // One per-task budget, Core's own ($0.25, the user, 2026-12-04): no second Lab default stands beside it.
  assert.equal(DEFAULT_LLM_LAB_BUDGET.maxEstimatedCostUsd, FLUXNODE_DEFAULT_BUDGET_USD);
  assert.equal(DEFAULT_LLM_LAB_BUDGET.maxEstimatedCostUsd, 0.25);
  assert.equal("CLAUDE_LIVE_BUILD_COST_USD" in testContracts, false);
  assert.equal("LIVE_LLM_DEFAULT_COST_USD" in liveDefaults, false);
  assert.equal(defaultLlmModelForProvider("deepseek"), "deepseek-flash");
  assert.equal(isLlmModelForProvider("deepseek", DEFAULT_LLM_MODEL), false);
  assert.equal(isLlmModelForProvider("anthropic", "deepseek-flash"), false);
  assert.equal(llmProviderForModel("claude-haiku-5-5"), "anthropic");
});

test("both Claude credential names are stripped before child processes start", () => {
  assert.deepEqual(withoutProviderSecrets({ CLAUDE_API_KEY: "fixture-claude-key", ANTHROPIC_API_KEY: "fixture-alias-key", PATH: "fixture-path" }), { PATH: "fixture-path" });
});
