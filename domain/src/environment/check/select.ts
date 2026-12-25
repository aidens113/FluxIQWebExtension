import type { EnvironmentActionCall, EnvironmentView } from "@fluxiq/contracts/environment-nodes";

/** Refuses `select` when the target control lacks listed options (except closed ARIA comboboxes) or `option` is unlisted. */
export function checkSelectAction(call: EnvironmentActionCall, _view: EnvironmentView): true | string {
  const requested = call.params.option;
  if (typeof requested !== "string") {
    return "Name the option to choose as text.";
  }

  const targetAttrs = call.nodes.target;
  const isCombobox = targetAttrs?.kind === "combobox" || targetAttrs?.role === "combobox";
  if (!targetAttrs || !Array.isArray(targetAttrs.options)) {
    return isCombobox ? true : "That control does not list any options.";
  }

  const options = targetAttrs.options.filter((item): item is string => typeof item === "string");
  if (options.length === 0) {
    return isCombobox ? true : "That control has no listed options.";
  }

  return options.includes(requested) ? true : "Choose one of the options listed on that control.";
}
