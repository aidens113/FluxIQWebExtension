import type { WebLlmEvidenceElement } from "../../elements";
import type { WebLlmPageEvidence } from "../../sanitize";
import { attributeValue, quotedWords, webLlmAuthoredName, webLlmElementKind, webLlmElementWords, webLlmStateTokens, webLlmViewTraits, type WebLlmLabelsShown } from "../element";
import type { WebLlmPageView } from "../keyed-view";
import { webLlmPageKey } from "../location-key";
import { webLlmPageHeader } from "../header";
import { webLlmGroupNames } from "../group-names";
import { webLlmPageTree } from "../page-tree";
import { webLlmCapturedLists } from "./lists";
import { webLlmShortAddress } from "./short-address";

export type WebLlmLeanViewOptions = { shownItems?: ReadonlyMap<string, number> | undefined; starts?: ReadonlyMap<string, number> | undefined; source?: string | undefined };

/** The current captured view: text, controls and state, with explicitly shortened repeated lists. */
export function webLlmLeanPageView(evidence: WebLlmPageEvidence, options: WebLlmLeanViewOptions = {}): WebLlmPageView {
  const byHandle = new Map(evidence.elements.map((element) => [element.target, element]));
  const groups = webLlmGroupNames(evidence.elements, webLlmPageTree(evidence.elements));
  const lists = webLlmCapturedLists(evidence.elements);
  const startOf = (list: (typeof lists)[number]) => options.starts?.get(list.target) ?? 0;
  const shownCount = (list: (typeof lists)[number]) => options.shownItems?.get(list.target) ?? list.items.length - startOf(list);
  const hiddenItems = new Set(lists.flatMap((list) => [...list.items.slice(0, startOf(list)), ...list.items.slice(startOf(list) + shownCount(list))]));
  const listByTarget = new Map(lists.map((list) => [list.target, list]));
  const labels = labelsShown(evidence.elements);
  const omitted = new Set<string>();
  const depth = new Map<string, number>();
  const body: WebLlmPageView["lines"] = [];
  for (const element of evidence.elements) {
    const traits = webLlmViewTraits(element);
    if (element.hidden || hiddenItems.has(element.target) || (element.parent !== undefined && omitted.has(element.parent))) {
      omitted.add(element.target);
      continue;
    }
    const nesting = element.parent === undefined ? 0 : depth.get(element.parent) ?? 0;
    if (!traits.visible) {
      depth.set(element.target, nesting);
      continue;
    }
    const ordinary = element.ownText ?? element.text ?? (traits.semantic || element.role === "heading" ? element.name : undefined);
    // Last, a name the page wrote on the element itself: the entire page reaches the model, an element that says
    // nothing but its label included (`../element/authored-name.ts`, t1122).
    const words = traits.control || traits.layer || traits.image
      ? webLlmElementWords(element)
      : ordinary || (element.role === "heading" || /^h[1-6]$/u.test(element.tag) ? element.name : undefined) || groups.lineOf(element) || webLlmAuthoredName(element, labels);
    const list = listByTarget.get(element.target);
    const state = webLlmStateTokens(element, webLlmElementKind(element), element.href === undefined ? undefined : webLlmShortAddress(element.href), words);
    const group = groups.groupOf(element);
    if (traits.control && group) state.push(`group=${quotedWords(group)}`);
    if (element.frameId !== undefined) state.push(`frame ${element.frameId}`);
    const carries = traits.control || traits.layer || (words !== undefined && words.trim() !== "") || list !== undefined;
    if (carries) {
      const label = traits.control || traits.layer || traits.image ? webLlmElementKind(element) ?? element.tag : element.role === "heading" ? "heading" : element.tag;
      body.push({ key: element.target, text: `${"  ".repeat(nesting)}${element.target} ${label}${words?.trim() ? ` ${quotedWords(words)}` : ""}${state.length ? ` ${state.join(" ")}` : ""}` });
      if (list) {
        const shown = shownCount(list);
        const start = startOf(list);
        const end = start + shown;
        const source = options.source === undefined ? "" : `, source ${quotedWords(options.source)}`;
        const next = end < list.items.length ? `; nextStart ${end}. Use web.show_more with list ${quotedWords(element.target)}${source}, start ${end} only if needed` : start > 0 ? "; nextStart none; use start 0 to revisit earlier records" : "";
        body.push({ key: `list:${element.target}`, text: `${"  ".repeat(nesting + 1)}LIST ${element.target}: ${shown} of ${list.items.length} captured records shown (records ${start + 1}-${end})${next}. Counts describe this capture, not the site's total.` });
      }
    }
    depth.set(element.target, nesting + (carries ? 1 : 0));
  }
  // Header writers keep loading, covering, frame and incomplete-capture facts. Only their addresses are abbreviated.
  const links = { base: webLlmShortAddress(evidence.location), write: webLlmShortAddress };
  const header = webLlmPageHeader(evidence, links, body.filter((line) => byHandle.has(line.key)).length)
    .map((line) => line.key === "URL" ? { key: "URL", text: `URL ${webLlmShortAddress(evidence.location)}` } : line);
  const source = options.source === undefined ? [] : [{ key: "SOURCE", text: `SOURCE ${quotedWords(options.source)}; expansion refers only to this retained capture` }];
  const view: WebLlmPageView = { key: webLlmPageKey(evidence.location), lines: [...header, ...source, { key: "-", text: "" }, ...body] };
  if (options.source !== undefined) view.source = options.source;
  return view;
}

/**
 * How the elements an `aria-labelledby` names stand in this capture (`../element/authored-name.ts`): printed when any
 * of them is a rendered element with a line of its own, so its words are on the page already.
 */
function labelsShown(elements: readonly WebLlmEvidenceElement[]): (ids: readonly string[]) => WebLlmLabelsShown {
  const byId = new Map<string, WebLlmEvidenceElement>();
  for (const element of elements) {
    const id = attributeValue(element, "id")?.trim();
    if (id !== undefined && id !== "" && !byId.has(id)) byId.set(id, element);
  }
  return (ids) => {
    const named = ids.flatMap((id) => byId.get(id) ?? []);
    if (named.length === 0) return "absent";
    return named.some((label) => {
      const traits = webLlmViewTraits(label);
      return traits.visible && traits.lineRole !== undefined;
    }) ? "printed" : "not_printed";
  };
}
