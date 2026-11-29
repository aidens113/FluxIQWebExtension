/** Trusted dispatch applies this rule after resolving a registered action; model options cannot opt out. */
export function webAutomationReadRequiresCapture(actionType: string): boolean {
  return actionType === "web.dom.extract" || actionType === "web.dom.extract_list" || actionType === "web.dom.extract_hierarchy";
}
