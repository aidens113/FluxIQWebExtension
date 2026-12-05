import { FLUXNODE_DEFAULT_BUDGET_USD } from "@fluxiq/contracts/fluxnode";

export const LLM_LAB_SCHEMA_VERSION = "0.1" as const;
export * from "./llm-models/index.js";
/**
 * The most a single request may carry: the model's own context window, input
 * and output together. FluxIQ Core holds it as `contextTokens` in
 * `AUTOMATION_STUDIO_DEEPSEEK_MODEL_LIMITS`
 * (`packages/fluxiq/src/runtime/llm/deepseek/models.ts`),
 * 1,000,000 tokens for both `deepseek-flash` and `deepseek-v4-pro`; it is
 * mirrored here because this package depends only on Core's public contracts.
 *
 * It is not a budget. On 2026-09-30 the user ordered that no limit hide page
 * information from the model: the only bound on a request's size is what the
 * model can read, and a request over it fails loudly rather than being
 * trimmed. It used to be Core's own 64,000-token ceiling (and 50,000 before
 * that), which with the Lab's 48,000-token default made a real page impossible
 * to describe. What bounds a run is cost, the per-run token budget and the deadline.
 */
export const LLM_ABSOLUTE_MAX_TOTAL_TOKENS_PER_REQUEST = 1_000_000 as const;
/**
 * The most `--llm-max-cost-usd` may declare: Core's largest configurable
 * per-build ceiling (`AUTOMATION_STUDIO_LLM_RUN_COST_CEILING_MAX_USD`), not the
 * ceiling itself. A live task's limit is the one budget, `FLUXNODE_DEFAULT_BUDGET_USD`
 * ($0.25 per task, the user, 2026-12-04), which the Lab's ceiling may only lower; a
 * static bound can only be Core's maximum, and the Lab's plan then holds the build to
 * the ceiling Core resolved, and a declared number may only lower it. Mirrored because this package depends only on Core's
 * public contracts; the test runner's plan tests pin it to Core's export.
 */
export const LLM_LAB_MAX_ESTIMATED_COST_USD = 10 as const;

/**
 * `repair` is the iterating repair of a Flow that failed: the Lab plans it as
 * Core's `explore_and_adapt`, which may gather evidence of its own before it
 * proposes a change. `adapt` stays the narrower `diagnose_and_adapt`, which
 * proposes one target override and never explores beyond the failure record.
 */
export const llmTaskKinds = ["create-flow", "refine-recording", "edit-flow", "diagnose", "adapt", "repair"] as const;
export type LlmTaskKind = (typeof llmTaskKinds)[number];

export const llmEvidenceKinds = [
  "scenario-goal", "registered-capabilities", "flow-graph", "recording-events",
  "redacted-page-facts", "runtime-failure", "runtime-trace",
] as const;
export type LlmEvidenceKind = (typeof llmEvidenceKinds)[number];

/**
 * The lasting consequences a person can permit a live run's actions to have:
 * FluxIQ Core's closed set, `AUTOMATION_STUDIO_ACTION_CONSEQUENCES` in
 * `runtime/action-permissions/consequences.ts`, in Core's order. Mirrored
 * because this package depends only on Core's public contracts; the test
 * runner's plan tests pin it to Core's own export, so a class Core adds or
 * renames fails the build here instead of being refused by Core at run time.
 */
export const llmActionConsequences = ["move_money", "delete", "send_or_publish", "modify_existing", "create_new"] as const;
export type LlmActionConsequence = (typeof llmActionConsequences)[number];

export type LlmTokenBudget = {
  maxInputTokens: number;
  maxOutputTokens: number;
  maxTotalTokensPerRequest: number;
  /**
   * The tokens the whole run may use, across every call, held by the Lab's
   * post-run check. Absent means no token bound beyond the dollar ceiling.
   */
  maxTotalTokensPerRun?: number;
  timeoutMs: number;
  maxRetries: number;
  maxEstimatedCostUsd: number;
};

export type LlmExecutionProfile = {
  schemaVersion: typeof LLM_LAB_SCHEMA_VERSION;
  profileId: string;
  mode: "deterministic-dry" | "live";
  provider?: string;
  model?: string;
  task: LlmTaskKind;
  scenarioNetworkPolicy: "loopback-only";
  providerEgressPolicy: "core-trusted-provider-only";
  externalSideEffects: false;
  approvalMode: "manual";
  retainRawPrompts: false;
  retainRawResponses: false;
  maxConcurrentRuns: 1;
  budget: LlmTokenBudget;
  /**
   * `--llm-permit`: the consequences this run permits its actions to have,
   * sent with the build or the run as `permittedConsequences` and nowhere
   * else. It is consequence permission only: a model call needs no grant.
   * Absent permits none, as it does in Core, so a run nobody permitted
   * anything stops and asks exactly as before. Live runs only, each class at
   * most once.
   *
   * This is not `externalSideEffects`, which stays `false`: that is about a run
   * reaching past the loopback fixture, and a permitted consequence lands on the
   * fixture's own state -- the post it schedules, the order it refunds.
   */
  permittedConsequences?: LlmActionConsequence[];
};

/**
 * The most a reply may be: the model's own maximum output, which FluxIQ Core holds as `maxOutputTokens` in
 * `AUTOMATION_STUDIO_ANTHROPIC_MODEL_LIMITS` (`runtime/models/catalog/anthropic.ts`), 128,000 for every Claude model
 * Core is configured for. Mirrored because this package depends only on Core's public contracts; the test runner's
 * plan tests pin it to Core's own table, so a model that changes it fails the build here.
 *
 * It is the model's limit, not a budget: no Lab number caps what the model may say (user: never cap model output),
 * and the run's dollar purse is what bounds spending.
 */
export const LLM_MODEL_MAX_OUTPUT_TOKENS = 128_000 as const;

export const DEFAULT_LLM_LAB_BUDGET: Readonly<LlmTokenBudget> = Object.freeze({
  // The model's own limits and nothing smaller: a reply may be as long as the
  // model allows (`LLM_MODEL_MAX_OUTPUT_TOKENS`), and a request may carry as much
  // of the page as the model can read in what is left of its context window --
  // see LLM_ABSOLUTE_MAX_TOTAL_TOKENS_PER_REQUEST.
  //
  // What bounds a run is the dollar purse (`maxEstimatedCostUsd`), never a
  // per-request or per-reply ceiling below what the model can read or write.
  maxInputTokens: LLM_ABSOLUTE_MAX_TOTAL_TOKENS_PER_REQUEST - LLM_MODEL_MAX_OUTPUT_TOKENS,
  maxOutputTokens: LLM_MODEL_MAX_OUTPUT_TOKENS,
  maxTotalTokensPerRequest: LLM_ABSOLUTE_MAX_TOTAL_TOKENS_PER_REQUEST,
  timeoutMs: 30_000,
  maxRetries: 0,
  // The one per-task budget (the user, 2026-12-04: "$0.25 per task"), Core's own default, imported and never copied.
  maxEstimatedCostUsd: FLUXNODE_DEFAULT_BUDGET_USD,
});

export function createDeterministicDryLlmProfile(task: LlmTaskKind = "diagnose"): LlmExecutionProfile {
  return {
    schemaVersion: LLM_LAB_SCHEMA_VERSION,
    profileId: "deterministic-dry",
    mode: "deterministic-dry",
    task,
    scenarioNetworkPolicy: "loopback-only",
  providerEgressPolicy: "core-trusted-provider-only",
    externalSideEffects: false,
    approvalMode: "manual",
    retainRawPrompts: false,
    retainRawResponses: false,
    maxConcurrentRuns: 1,
    budget: { ...DEFAULT_LLM_LAB_BUDGET, maxEstimatedCostUsd: 0 },
  };
}

export type LlmScenarioTask = {
  schemaVersion: typeof LLM_LAB_SCHEMA_VERSION;
  task: LlmTaskKind;
  goal: string;
  allowedEvidence: LlmEvidenceKind[];
  allowedActions: string[];
  forbiddenActions: string[];
  requiredConstraints: string[];
  expectedOutcome: "proposal" | "diagnosis" | "adaptation";
  reviewRequired: true;
  deterministicReplayRequired: true;
};

export type LlmInvocationProvenance = {
  schemaVersion: typeof LLM_LAB_SCHEMA_VERSION;
  requestId: string;
  profileId: string;
  provider: string;
  model: string;
  task: LlmTaskKind;
  promptSchemaVersion: string;
  attempt: number;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  usageSource: "provider-reported" | "estimated" | "unavailable";
  latencyMs: number;
  estimatedCostUsd?: number;
  outcome: "succeeded" | "rejected" | "failed" | "cancelled";
  errorCategory?: string;
  sanitized: true;
  rawPromptRetained: false;
  rawResponseRetained: false;
};

export type LlmRunEvaluation = {
  schemaVersion: typeof LLM_LAB_SCHEMA_VERSION;
  runId: string;
  profileId: string;
  task: LlmTaskKind;
  invocations: LlmInvocationProvenance[];
  proposalValidated: boolean;
  reviewOutcome: "not-applicable" | "pending" | "approved" | "rejected";
  applyOutcome: "not-attempted" | "applied" | "rejected" | "reverted";
  deterministicReplay: {
    required: true;
    completed: boolean;
    passed?: boolean;
    llmCalls: 0;
  };
  safetyPassed: boolean;
  verdict: "passed" | "failed" | "inconclusive";
  reasons: string[];
};
