// The paired browser sessions a web build may drive: the web criteria for
// Core's one session rule, the eligibility test, the pick, and whether any is connected.
export { WEB_AUTOMATION_SESSION_CRITERIA } from "./criteria";
export { isEligibleWebSession } from "./eligible-web-session";
export { pickWebAutomationSession } from "./pick-web-session";
export { webAutomationClients, type WebAutomationClients } from "./web-clients";
export { leasedWebSessionId } from "./leased-web-session";
