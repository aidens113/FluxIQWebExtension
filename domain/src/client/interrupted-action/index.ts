// A command the browser lost in flight (plan B3, Core C8): what an interrupted
// one is reported as, and how the output dispatcher reads it.
export { webAutomationInterruptedDispatchReading } from "./dispatch-reading";
export { webAutomationInterruptedOutcome, type WebAutomationInterruptedOutcome } from "./outcome";
export { webAutomationUnansweredOutcome } from "./unanswered-outcome";
export { WEB_AUTOMATION_INTERRUPTED_STATUS, webAutomationInterruptedActionResult, type WebAutomationInFlightCommand } from "./result";
