import { DEFAULT_LLM_LAB_BUDGET, DEFAULT_LLM_MODEL, DEFAULT_LLM_PROVIDER, LLM_LAB_SCHEMA_VERSION, assertLlmExecutionProfile, type LlmExecutionProfile } from "@fluxiq-web-extension/test-contracts";

// The token limits the diagnosis lane's panel form shows. Kept from the former adaptation lane's profile
// so the form keeps its model-sized request limits.
export const FIRST_LIVE_ADAPTATION_PROFILE: Readonly<LlmExecutionProfile> = Object.freeze({
  schemaVersion: LLM_LAB_SCHEMA_VERSION,
  profileId: "deepseek-runtime-adaptation-first-live",
  mode: "live",
  provider: DEFAULT_LLM_PROVIDER,
  model: DEFAULT_LLM_MODEL,
  task: "adapt",
  scenarioNetworkPolicy: "loopback-only",
  providerEgressPolicy: "core-trusted-provider-only",
  externalSideEffects: false,
  approvalMode: "manual",
  retainRawPrompts: false,
  retainRawResponses: false,
  maxConcurrentRuns: 1,
  budget: {
    maxInputTokens: DEFAULT_LLM_LAB_BUDGET.maxInputTokens,
    maxOutputTokens: DEFAULT_LLM_LAB_BUDGET.maxOutputTokens,
    maxTotalTokensPerRequest: DEFAULT_LLM_LAB_BUDGET.maxTotalTokensPerRequest,
    timeoutMs: DEFAULT_LLM_LAB_BUDGET.timeoutMs,
    maxRetries: 0,
    maxEstimatedCostUsd: 0.25,
  },
});
assertLlmExecutionProfile(FIRST_LIVE_ADAPTATION_PROFILE);
