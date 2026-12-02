// A two-button entries page and a call framed in its build, shared by the
// build state tests beside it (t1124).

import { runWithAutomationStudioEvidenceBuildScope } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { WEB_LLM_RUN_NODE_TOOL_ID, type createWebAutomationLlmEvidenceRuntime, type WebLlmEvidenceGateway } from "../../..";

const PROJECT = { projectId: "project.ledger", flowId: "flow.ledger" };
const BUILD = "build.ledger";
const PAGE = "https://ledger.test/entries";
const PERMITTED = async () => ({ permitted: true as const });

/** The page, and the selector of every press it received. */
export function ledgerPage() {
  const clicked: string[] = [];
  const button = (selector: string, words: string, row: number): JsonObject => ({ tagName: "button", selector, visibleText: words, accessibleName: words, bounds: { x: 10, y: 10 + row * 30, width: 120, height: 24 } });
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      if (command.actionType === "web.dom.click") {
        clicked.push(String(command.parameters.selector ?? (command.parameters.target as JsonObject | undefined)?.selector ?? ""));
        return { status: "succeeded", payload: { validation: { status: "passed", expected: "the press lands", actual: "it landed" }, url: PAGE } };
      }
      if (command.actionType !== "web.dom.capture_snapshot") return { status: "succeeded" };
      return { status: "succeeded", payload: { snapshot: { url: PAGE, title: "Entries", viewport: { width: 800, height: 600, scrollX: 0, scrollY: 0 }, interactiveElements: [button("#post", "Post entry", 0), button("#void", "Void entry", 1)] } } };
    }
  };
  return { gateway, clicked };
}

/** One node run in the ledger's build, as Core frames it; `opening` marks Core's opening look. */
export function ledgerCall(runtime: ReturnType<typeof createWebAutomationLlmEvidenceRuntime>, callId: string, value: JsonObject, opening?: "fresh") {
  return runWithAutomationStudioEvidenceBuildScope(opening ? { ...PROJECT, buildId: BUILD, opening } : { ...PROJECT, buildId: BUILD },
    () => runtime.executeTool({ ...PROJECT, callId, toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: PERMITTED, value }));
}
