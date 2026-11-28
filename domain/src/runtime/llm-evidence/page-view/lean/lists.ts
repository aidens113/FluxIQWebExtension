import type { WebLlmEvidenceElement } from "../../elements";
import { webLlmViewTraits } from "../element";

export type WebLlmCapturedList = { target: string; items: readonly string[] };

/** Repeated sibling records, derived only from captured structure, never the task or field values. */
export function webLlmCapturedLists(elements: readonly WebLlmEvidenceElement[]): WebLlmCapturedList[] {
  const byHandle = new Map(elements.map((element) => [element.target, element]));
  const children = new Map<string, WebLlmEvidenceElement[]>();
  for (const element of elements) {
    if (element.hidden || element.parent === undefined) continue;
    const siblings = children.get(element.parent) ?? [];
    siblings.push(element);
    children.set(element.parent, siblings);
  }
  const data = new Map<string, { text: boolean; link: boolean }>();
  for (const element of [...elements].reverse()) {
    const nested = (children.get(element.target) ?? []).map((child) => data.get(child.target));
    const traits = webLlmViewTraits(element);
    data.set(element.target, {
      text: (!traits.control && (element.ownText ?? element.text ?? "").trim() !== "") || nested.some((child) => child?.text === true),
      link: element.tag === "a" || element.role === "link" || nested.some((child) => child?.link === true)
    });
  }
  const lists: WebLlmCapturedList[] = [];
  for (const [parent, siblings] of children) {
    const container = byHandle.get(parent);
    if (!container || container.tag === "nav" || container.landmark === "navigation" || container.role === "navigation") continue;
    const groups = new Map<string, WebLlmEvidenceElement[]>();
    for (const item of siblings) {
      const fields = data.get(item.target);
      const semantic = item.tag === "li" || item.tag === "article" || (item.tag === "tr" && (children.get(item.target) ?? []).some((cell) => cell.tag === "td"));
      if (!semantic && !(fields?.text && fields.link && !webLlmViewTraits(item).control)) continue;
      const signature = JSON.stringify([item.frameId ?? 0, item.tag, item.role ?? "", (children.get(item.target) ?? []).map((child) => [child.tag, child.role ?? ""])]);
      const group = groups.get(signature) ?? [];
      group.push(item);
      groups.set(signature, group);
    }
    const largest = [...groups.values()].sort((a, b) => b.length - a.length)[0];
    if (largest && largest.length > 1) lists.push({ target: parent, items: largest.map((item) => item.target) });
  }
  return lists;
}
