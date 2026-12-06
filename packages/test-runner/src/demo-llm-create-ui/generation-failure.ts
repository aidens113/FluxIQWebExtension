// What a failed Flow bootstrap generation is allowed to keep. A provider or
// Core error response never leaves this function as text: it becomes a fixed
// set of bounded facts, and the reason code survives only if Core's own phase
// vocabulary lists it.
//
// The evidence-step allowlists are read from the domain rather than restated.
// While they were hand-kept copies they had already drifted from it, silently
// dropping whole classes of step; deriving them means a tool or result code
// added in the domain is admitted here with no edit.
//
// A refused plan's issue codes are kept only as literals their producers
// spell; every other code is counted and dropped (see `admittedIssueCodes`).

import type { Response } from "@playwright/test";
import {
  AUTOMATION_STUDIO_FLOW_BOOTSTRAP_PHASE_FAILURE_CODES,
  AUTOMATION_STUDIO_LLM_DESCRIBE_NODES_TOOL_ID,
  AUTOMATION_STUDIO_LLM_NODE_PARAMETERS_REFUSED_CODE,
  AUTOMATION_STUDIO_LLM_RUN_FLOW_TOOL_ID,
  AUTOMATION_STUDIO_LLM_RUN_NODE_TOOL_ID,
  AUTOMATION_STUDIO_NODE_REPLAY_RESULT_CODES,
  AUTOMATION_STUDIO_NODE_WRITTEN_CODE,
  AUTOMATION_STUDIO_PLAN_PARAMETER_ISSUE_CODES,
  CORE_SHOW_MORE_TOOL_ID,
  parseAutomationStudioFlowBootstrapFailureDiagnostic,
  type AutomationStudioFlowBootstrapFailureStage,
  type AutomationStudioFlowBootstrapPhaseFailureCode
} from "fluxiq/automation";
import { WEB_AUTOMATION_ENVIRONMENT_ACTION_TYPES, WEB_AUTOMATION_FAILURE_CODES } from "@fluxiq-web-extension/domain/node";
import { hasExactEnvelope } from "./json-shapes.js";

export type SanitizedGenerationFailure = Readonly<{
  status: number;
  code: string;
  reasonCode: AutomationStudioFlowBootstrapPhaseFailureCode | null;
  responseBytes: number;
  parsed: boolean;
  providerCallKnown: boolean;
  providerCallCount: number;
  accountingKnown: boolean;
  accountingAvailable: boolean;
  evidenceLoop?: Readonly<{
    iterationCount: number;
    decisionCount: number;
    toolCallCount: number;
    evidenceBytes: number;
    steps?: ReadonlyArray<Readonly<{ toolId: string; effectApplied?: boolean; resultCode?: string }>>;
  }>;
  evidenceSteps?: ReadonlyArray<Readonly<{ toolId: string; effectApplied?: boolean; resultCode?: string }>>;
  /** Why Core refused a completed plan: the codes this module admits, in Core's order. Present only when Core sent codes. */
  issueCodes?: ReadonlyArray<string>;
  /** How many of Core's codes were not admitted, and so are not shown. Present exactly when `issueCodes` is. */
  issueCodesWithheld?: number;
  estimatedInputTokens?: number;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}>;

export async function readSanitizedGenerationFailure(response: Pick<Response, "status" | "headers" | "text">): Promise<SanitizedGenerationFailure> {
  const status = response.status();
  let body = "";
  try { body = await response.text(); } catch { /* fail closed without response content */ }
  return sanitizeGenerationFailureBody(status, body);
}

/** Sanitize a body already consumed by the caller; Playwright response bodies are single-read. */
export function sanitizeGenerationFailureBody(status: number, body: string): SanitizedGenerationFailure {
  const responseBytes = Math.min(Buffer.byteLength(body, "utf8"), 1_000_000);
  if (!body || responseBytes > 4096) return sanitizedGenerationFailure(status, responseBytes, false);
  try {
    const root = JSON.parse(body) as unknown;
    if (!hasExactEnvelope(root, ["ok", "error", "payload"])) return sanitizedGenerationFailure(status, responseBytes, false);
    if (root.ok !== false || !hasExactEnvelope(root.payload, ["diagnostic"])) return sanitizedGenerationFailure(status, responseBytes, false);
    const diagnostic = parseAutomationStudioFlowBootstrapFailureDiagnostic(root.payload.diagnostic);
    const exactError = diagnostic?.code === "flow_bootstrap.unsupported_request_field"
      ? "Flow bootstrap generation request contains unsupported fields."
      : diagnostic ? `Flow Bootstrap generation failed (${diagnostic.code}).` : "";
    if (!diagnostic || root.error !== exactError) {
      return sanitizedGenerationFailure(status, responseBytes, false);
    }
    return Object.freeze({
      status,
      code: generationFailureCodeForStage(diagnostic.stage),
      reasonCode: allowlistedGenerationFailureReason(diagnostic.stage, diagnostic.code),
      responseBytes,
      parsed: true,
      providerCallKnown: true,
      providerCallCount: diagnostic.providerInvocation === "attempted" ? 1 : 0,
      accountingKnown: true,
      accountingAvailable: diagnostic.accounting !== undefined,
      ...(diagnostic.evidenceLoop ? { evidenceLoop: Object.freeze({ iterationCount: diagnostic.evidenceLoop.iterationCount, decisionCount: diagnostic.evidenceLoop.decisionCount, toolCallCount: diagnostic.evidenceLoop.toolCallCount, evidenceBytes: diagnostic.evidenceLoop.evidenceBytes }) } : {}),
      ...(diagnostic.evidenceLoop?.steps ? { evidenceSteps: sanitizeEvidenceSteps(diagnostic.evidenceLoop.steps) } : {}),
      ...(diagnostic.issueCodes ? admittedIssueCodes(diagnostic.issueCodes) : {}),
      ...(diagnostic.accounting ? {
        estimatedInputTokens: diagnostic.accounting.estimatedInputTokens,
        ...(diagnostic.accounting.inputTokens === undefined ? {} : { inputTokens: diagnostic.accounting.inputTokens }),
        ...(diagnostic.accounting.outputTokens === undefined ? {} : { outputTokens: diagnostic.accounting.outputTokens }),
        ...(diagnostic.accounting.totalTokens === undefined ? {} : { totalTokens: diagnostic.accounting.totalTokens }),
      } : {}),
    });
  } catch {
    return sanitizedGenerationFailure(status, responseBytes, false);
  }
}

function sanitizedGenerationFailure(status: number, responseBytes: number, parsed: boolean): SanitizedGenerationFailure {
  return Object.freeze({
    status,
    code: Number.isInteger(status) && status >= 100 && status <= 599 ? `generation.http-${status}` : "generation.http-unknown",
    reasonCode: null,
    responseBytes,
    parsed,
    providerCallKnown: false,
    providerCallCount: 0,
    accountingKnown: false,
    accountingAvailable: false,
  });
}

const LOCAL_FLOW_BOOTSTRAP_FAILURE_REASON_CODES = Object.freeze({
  pre_provider_validation: new Set<string>(AUTOMATION_STUDIO_FLOW_BOOTSTRAP_PHASE_FAILURE_CODES.pre_provider_validation),
  provider_resolution: new Set<string>(AUTOMATION_STUDIO_FLOW_BOOTSTRAP_PHASE_FAILURE_CODES.provider_resolution),
  provider_request: new Set<string>(AUTOMATION_STUDIO_FLOW_BOOTSTRAP_PHASE_FAILURE_CODES.provider_request),
  provider_output_validation: new Set<string>(AUTOMATION_STUDIO_FLOW_BOOTSTRAP_PHASE_FAILURE_CODES.provider_output_validation),
  post_provider_validation: new Set<string>(AUTOMATION_STUDIO_FLOW_BOOTSTRAP_PHASE_FAILURE_CODES.post_provider_validation),
  persistence: new Set<string>(AUTOMATION_STUDIO_FLOW_BOOTSTRAP_PHASE_FAILURE_CODES.persistence),
});

function allowlistedGenerationFailureReason(stage: AutomationStudioFlowBootstrapFailureStage, code: string): AutomationStudioFlowBootstrapPhaseFailureCode | null {
  return LOCAL_FLOW_BOOTSTRAP_FAILURE_REASON_CODES[stage].has(code) ? code as AutomationStudioFlowBootstrapPhaseFailureCode : null;
}
function generationFailureCodeForStage(stage: AutomationStudioFlowBootstrapFailureStage): string {
  const codes: Readonly<Record<string, string>> = Object.freeze({
    pre_provider_validation: "generation.pre-provider-validation",
    provider_resolution: "generation.provider-resolution",
    provider_request: "generation.provider-request",
    provider_output_validation: "generation.provider-output-validation",
    post_provider_validation: "generation.post-provider-validation",
    persistence: "generation.persistence",
  });
  return codes[stage] ?? "generation.http-unknown";
}
// Sanitizer allowlists derived from Core (`fluxiq/automation`) and `@fluxiq-web-extension/domain/node`
// (`WEB_AUTOMATION_ENVIRONMENT_ACTION_TYPES`, `WEB_AUTOMATION_FAILURE_CODES`) instead of restated as literals.
const CORE_ENVIRONMENT_RESULT_CODES: readonly string[] = [
  "permission_required",
  "core.show_more.view",
  "core.show_more.shown",
  "core.show_more.invalid",
  "environment.node_not_runnable",
  "environment.invalid_params",
  "environment.undeclared_lasting_act",
  "environment.not_at_start",
  "environment.not_allowed",
  "environment.no_client",
  "environment.target_unsaved",
  "environment.consequences_changed",
  "environment.client_rejected",
  "environment.client_threw",
];
const WEB_ENVIRONMENT_ACTION_RESULT_CODES = WEB_AUTOMATION_ENVIRONMENT_ACTION_TYPES.flatMap((actionType) => [
  `${actionType}.done`,
  `${actionType}.failed`,
  `${actionType}.rejected`,
  `${actionType}.timed_out`,
  `${actionType}.unknown`,
]);
const WEB_EVIDENCE = Object.freeze({
  toolIds: new Set<string>([
    AUTOMATION_STUDIO_LLM_RUN_NODE_TOOL_ID,
    CORE_SHOW_MORE_TOOL_ID,
    AUTOMATION_STUDIO_LLM_RUN_FLOW_TOOL_ID,
    AUTOMATION_STUDIO_LLM_DESCRIBE_NODES_TOOL_ID,
  ]),
  resultCodes: new Set<string>([
    ...WEB_ENVIRONMENT_ACTION_RESULT_CODES,
    ...Object.values(WEB_AUTOMATION_FAILURE_CODES),
    ...Object.values(AUTOMATION_STUDIO_NODE_REPLAY_RESULT_CODES),
    AUTOMATION_STUDIO_NODE_WRITTEN_CODE,
    AUTOMATION_STUDIO_LLM_NODE_PARAMETERS_REFUSED_CODE,
    ...CORE_ENVIRONMENT_RESULT_CODES,
  ]),
});
function sanitizeEvidenceSteps(steps: ReadonlyArray<{ toolId: string; effectApplied?: boolean; resultCode?: string }>): NonNullable<SanitizedGenerationFailure["evidenceSteps"]> {
  return Object.freeze(steps.flatMap(step => WEB_EVIDENCE.toolIds.has(step.toolId) && (step.resultCode === undefined || WEB_EVIDENCE.resultCodes.has(step.resultCode))
    ? [Object.freeze({ toolId: step.toolId, ...(step.effectApplied === undefined ? {} : { effectApplied: step.effectApplied }), ...(step.resultCode === undefined ? {} : { resultCode: step.resultCode }) })]
    : []));
}

// Core accepts any `[a-z0-9_.:-]` code of up to 100 characters, in either case,
// so the field alone could spell a value. A code is admitted only when it is a
// lower-case dotted identifier the evidence recorder can name (at most 64
// characters) and comes from a vocabulary its producer spells as literals:
// - Core's own `bootstrap.`, `environment.`, `record_output.`, and
//   `record_schema.` codes.
// - Core's published plan-parameter codes, by exact value.
// - The web domain's list-extraction contract, `web.extract_list.`.
const ISSUE_CODE_IDENTIFIER = /^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)+$/u;
const ISSUE_CODE_MAX_LENGTH = 64;
const LITERAL_ISSUE_CODE_NAMESPACES = Object.freeze(["bootstrap.", "environment.", "record_output.", "record_schema.", "web.extract_list."]);
const PUBLISHED_ISSUE_CODES: ReadonlySet<string> = new Set<string>(Object.values(AUTOMATION_STUDIO_PLAN_PARAMETER_ISSUE_CODES));
function admittedIssueCodes(codes: readonly string[]): Pick<SanitizedGenerationFailure, "issueCodes" | "issueCodesWithheld"> {
  const admitted = codes.filter(code => code.length <= ISSUE_CODE_MAX_LENGTH && ISSUE_CODE_IDENTIFIER.test(code)
    && (PUBLISHED_ISSUE_CODES.has(code) || LITERAL_ISSUE_CODE_NAMESPACES.some(namespace => code.startsWith(namespace))));
  return { issueCodes: Object.freeze(admitted), issueCodesWithheld: codes.length - admitted.length };
}
