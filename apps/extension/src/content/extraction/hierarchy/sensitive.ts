import { isSensitiveFieldSignature } from "../../../shared/sensitive-field";

/** Uses the shared policy with live signatures from any document realm. No instanceof gate can hide an input. */
export function hierarchySensitiveElement(element: Element): boolean {
  const input = (element.namespaceURI === null || element.namespaceURI === "http://www.w3.org/1999/xhtml") && (element.localName ?? element.tagName).toLowerCase() === "input";
  const control = input ? element as HTMLInputElement : undefined;
  const labels: Array<string | undefined> = [];
  if (control) {
    labels.push(element.getAttribute("aria-label") ?? undefined, element.getAttribute("placeholder") ?? undefined);
    for (const label of control.labels ?? []) labels.push(label.textContent ?? undefined);
    const labelled = element.getAttribute("aria-labelledby");
    if (labelled && typeof element.ownerDocument?.getElementById === "function") for (const id of labelled.split(/\s+/u)) if (id) labels.push(element.ownerDocument.getElementById(id)?.textContent ?? undefined);
  }
  return isSensitiveFieldSignature({ inputType: control ? control.type || element.getAttribute("type") || "text" : undefined, controlType: control ? element.getAttribute("type") ?? undefined : undefined, autocomplete: element.getAttribute("autocomplete") ?? undefined, dataSensitive: element.getAttribute("data-sensitive") ?? undefined, names: control ? [element.getAttribute("name"), element.getAttribute("id")] : undefined, labels });
}
