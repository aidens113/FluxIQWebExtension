import { webEnvironmentActionRequiresDeclaration } from "@fluxiq-web-extension/domain/node";

/**
 * Whether an action Core sends the extension is a committing act: a press, a
 * key press, a dialog answer, or typing that submits its form.
 *
 * The domain owns that definition on `webEnvironment.actions`, surfaced without
 * Zod schemas through `webEnvironmentActionRequiresDeclaration`. Both current
 * environment action names (`web-automation.<action>`) and historical
 * command types (`web.dom.<action>` / `web.browser.<action>`) map onto it.
 */
export function isCommittingAct(actionType: string, parameters: unknown): boolean {
  const actionName = actionType.replace(/^(?:web-automation|web\.dom|web\.browser)\./u, "");
  const record = parameters !== null && typeof parameters === "object" && !Array.isArray(parameters)
    ? parameters as Record<string, unknown>
    : undefined;
  return webEnvironmentActionRequiresDeclaration(actionName, record);
}
