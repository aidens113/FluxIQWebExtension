import { webAutomationResolvedActionEffect } from "./resolve";

/**
 * Whether a command this domain sends can make a change that lasts, the
 * `lasting` every gateway command carries: a committing act by the trusted,
 * parameter-aware effect floor (a press, a key press, a dialog answer, typing
 * that sends its form, a download, a tab, a Next page). The client records it
 * before acting and carries out an act that can last only once that record is
 * kept. It never changes how a lost answer is read: lasting or not, that is
 * unknown, and Core settles it by looking.
 */
export function webAutomationCommandLasting(actionType: string, parameters: Readonly<Record<string, unknown>> | undefined): boolean {
  return webAutomationResolvedActionEffect(actionType, parameters)?.effectClass === "commit";
}
