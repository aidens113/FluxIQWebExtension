import type { FluxIQRuntimeAdapter } from "fluxiq/runtime";
import type { FluxIQ } from "fluxiq";
import { WEB_AUTOMATION_DOMAIN_ID } from "../constants";
import { createWebAutomationRuntimeAdapter } from "./adapter";
import { bindWebAutomationHostRuntime } from "./host-runtime";
import { bindWebAutomationLlmEvidenceRuntime } from "./llm-evidence";
import { webAutomationRequestPolicies, type WebAutomationRequestPolicyInput } from "../requests";

export function registerWebAutomationRuntime(fluxiq: FluxIQ, requestPolicy?: WebAutomationRequestPolicyInput): FluxIQ {
  webAutomationRequestPolicies.register(fluxiq, requestPolicy);
  registerWebAutomationRuntimeAdapter(fluxiq);
  bindAutomationStudioRuntimeService(fluxiq);
  bindWebAutomationLlmEvidenceRuntime(fluxiq);
  fluxiq.runtimeBundles?.fallback.rebind({ domainId: WEB_AUTOMATION_DOMAIN_ID, runtime: WEB_AUTOMATION_DOMAIN_ID });
  return fluxiq;
}

export function registerWebAutomationRuntimeAdapter(fluxiq: FluxIQ, requestPolicy?: WebAutomationRequestPolicyInput): FluxIQRuntimeAdapter {
  webAutomationRequestPolicies.register(fluxiq, requestPolicy);
  const existing = fluxiq.runtime.adaptersList().find((adapter) => adapter.adapterId === "web-automation.gateway");
  if (existing) return existing;
  const adapter = createWebAutomationRuntimeAdapter({ fluxiq });
  fluxiq.runtime.registerAdapter(adapter);
  return adapter;
}

export function bindAutomationStudioRuntimeService(fluxiq: FluxIQ): void {
  fluxiq.programs.automationStudio.bindRuntimeService(fluxiq.runtime);
  // The host runtime rides the same binding step: it is what gives a web
  // attempt its `stateRefs`, and it carries the expectation evaluator Core
  // reads off the same boundary object.
  bindWebAutomationHostRuntime(fluxiq);
}

export async function validateWebAutomationRuntime(fluxiq: FluxIQ): Promise<{ ok: boolean; issues: string[] }> {
  const capabilities = await fluxiq.runtime.capabilities();
  const hasWebActions = capabilities.some((capability) =>
    capability.id === "web.actions" &&
    capability.outputIds?.includes("web.dom.click")
  );
  return hasWebActions
    ? { ok: true, issues: [] }
    : { ok: false, issues: ["web-automation.runtime.missing_actions"] };
}
