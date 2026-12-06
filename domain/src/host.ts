import { FluxIQ, type FluxIQOptions } from "fluxiq";
import { registerEnvironment } from "fluxiq/automation";
import { webEnvironment } from "./environment";
import { webAutomationRequestPolicies, type WebAutomationRequestPolicyInput } from "./requests";

export function registerWebAutomationDomain(fluxiq: FluxIQ, requestPolicy?: WebAutomationRequestPolicyInput): FluxIQ {
  webAutomationRequestPolicies.register(fluxiq, requestPolicy);
  if (!fluxiq.domains.maybeGet(webEnvironment.id)) {
    registerEnvironment(fluxiq, webEnvironment);
  }
  return fluxiq;
}

export function createWebAutomationFluxIQ(options: FluxIQOptions = {}, requestPolicy?: WebAutomationRequestPolicyInput): FluxIQ {
  const policy = webAutomationRequestPolicies.normalize(requestPolicy);
  return registerWebAutomationDomain(FluxIQ.create({
    ...options,
    domainId: options.domainId === undefined ? webEnvironment.id : options.domainId
  }), policy);
}
