/**
 * Canonical action names and consequence-declaration rules from `webEnvironment.actions`.
 *
 * Kept free of runtime `zod` validation schemas so `.d.ts` declarations for
 * downstream consumers (`@fluxiq-web-extension/domain/node`) do not leak
 * transitive `zod` imports. Parity with `webEnvironment.actions` is enforced
 * at compile time in `../actions` and at test time in
 * `../tests/web-environment.test.ts`.
 */
export const WEB_ENVIRONMENT_ACTION_NAMES = [
  "click",
  "hover",
  "type",
  "clear",
  "select",
  "check",
  "upload",
  "keypress",
  "scroll",
  "read",
  "read_list",
  "next_page",
  "navigate",
  "back",
  "tab",
  "dialog",
  "download",
  "wait_for_text"
] as const;

export type WebEnvironmentActionName = (typeof WEB_ENVIRONMENT_ACTION_NAMES)[number];

const ALWAYS_DECLARED: ReadonlySet<string> = new Set(["click", "keypress", "dialog"]);

/**
 * Whether `actionName` with `parameters` requires a consequence declaration on
 * `webEnvironment.actions` (`consequences: "declared"`, or `{ declaredWhen: "submit" }`
 * when `parameters.submit === true`).
 */
export function webEnvironmentActionRequiresDeclaration(
  actionName: string,
  parameters?: Record<string, unknown>
): boolean {
  if (ALWAYS_DECLARED.has(actionName)) return true;
  return actionName === "type" && parameters?.submit === true;
}
