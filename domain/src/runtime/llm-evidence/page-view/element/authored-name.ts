// The name a page wrote on an element itself, for an element the view would
// otherwise give no words (t1122).
//
// The user's rule (2026-11-28) is "the model gets the entire page, no
// exceptions". An element that is no control and says nothing of its own --
// a rating drawn as stars with `aria-label="Rated 4 out of 5"`, an anchor with
// no address and only a label, a badge whose words are its `title`, an inline
// icon named by its `<title>` -- carried its words only as its accessible
// name, so the view printed no line for it and the model never read them.
//
// Only a name the page *authored* on the element is said. The extension
// computes a name in the accessible-name order
// (`apps/extension/src/content/identity/accessible-name.ts`): `aria-labelledby`,
// `aria-label`, a field's `<label>`, `title` or `alt`, an `<svg>`'s `<title>`,
// then, for a role that takes its name from content, the element's own text.
// A name from content is the words of the elements inside it, which print on
// their own lines, so saying it again on the container would repeat them. And
// a name from `aria-labelledby` is the words of the elements it names, which
// print on their own lines when they are rendered. So the name is said exactly
// when the page authored it on the element: `aria-labelledby` naming elements
// none of which prints a line, an `aria-label`, `title` or `alt` attribute, or
// an `<svg>`, whose name never comes from content.

import type { WebLlmEvidenceElement } from "../../elements";
import { attributeValue } from "./attribute-value";
import { meaningfulWords } from "./meaningful";

const AUTHORED_ATTRIBUTES: readonly string[] = ["aria-label", "title", "alt"];
/**
 * A named ARIA group's line is `../group-names.ts`'s (`lineOf`), which says its
 * name once: not where a legend inside it or the group around it says the same.
 */
const GROUP_ROLES: ReadonlySet<string> = new Set(["group", "radiogroup"]);

/**
 * How the elements an `aria-labelledby` names stand in this view: some of them
 * print a line of their own, none of them does, or none of them is in the
 * capture (then the name came from the next source in the order).
 */
export type WebLlmLabelsShown = "printed" | "not_printed" | "absent";

/** The element's accessible name when the page wrote it on the element itself (header), else `undefined`. */
export function webLlmAuthoredName(element: WebLlmEvidenceElement, labels: (ids: readonly string[]) => WebLlmLabelsShown): string | undefined {
  const name = element.name;
  if (!meaningfulWords(name) || GROUP_ROLES.has(element.role?.trim().split(/\s+/u)[0]?.toLowerCase() ?? "")) return undefined;
  const ids = (attributeValue(element, "aria-labelledby") ?? "").split(/\s+/u).filter((id) => id !== "");
  const labelled = ids.length === 0 ? "absent" : labels(ids);
  if (labelled === "printed") return undefined;
  if (labelled === "not_printed" || element.tag === "svg") return name;
  return AUTHORED_ATTRIBUTES.some((attribute) => attributeValue(element, attribute)?.trim()) ? name : undefined;
}
