import type { WebAutomationHierarchyNode } from "@fluxiq-web-extension/domain/client";
import type { HierarchyPrivacy } from "./privacy";

/** Safe live form state is separate from original attributes. File names never enter capture. */
export function hierarchyLiveState(element: Element, privacy: HierarchyPrivacy): Extract<WebAutomationHierarchyNode, { kind: "element" }>["state"] {
  if (privacy.excluded(element) || privacy.stateBlocked(element)) return undefined;
  if (element.namespaceURI !== null && element.namespaceURI !== "http://www.w3.org/1999/xhtml") return undefined;
  const tag = (element.localName ?? element.tagName).toLowerCase();
  if (tag === "input") {
    const input = element as HTMLInputElement;
    if ((input.type ?? "").toLowerCase() === "file") return { hasFiles: (input.files?.length ?? 0) > 0 };
    return { value: input.value ?? "", checked: input.checked === true, indeterminate: input.indeterminate === true };
  }
  if (tag === "textarea") return { value: (element as HTMLTextAreaElement).value ?? "" };
  if (tag === "select") return { value: (element as HTMLSelectElement).value ?? "", selectedIndex: (element as HTMLSelectElement).selectedIndex ?? -1 };
  if (tag === "option") return { selected: (element as HTMLOptionElement).selected === true };
  if (tag === "details" || tag === "dialog") return { open: (element as HTMLDetailsElement).open === true };
  return undefined;
}
