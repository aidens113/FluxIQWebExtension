// The refusal of a text field whose own visible disclosure still hides its
// remainder. Reading never presses a control here; a list read, unless it says
// `discloseText: false` (`read-disclosing.ts`), presses the one this refusal
// names and reads again, so a refusal that reaches the author means that press
// could not open the text, or the control was one never pressed.
//
// So the repair it names is narrowing the read: leave the field out, or narrow
// the conditions so the row is not kept. Until t752 (2026-10-20) it prescribed a
// two-read shape -- a row-context read, an optional row-bound press repeated over
// it, then the full read -- which builds got wrong in three rounds running, and
// whose unconditioned context read pressed every row of a long list one model
// step at a time until a build ran out of time; t752's first unit named
// `discloseText: true`, which its unit C2 made the default.

import { WEB_AUTOMATION_FAILURE_CODES, webAutomationFailureRecord } from "@fluxiq-web-extension/domain/client";
import { textDisclosureControl } from "./disclosure-control";
import { REFUSED_DISCLOSURE_CONTROLS } from "./refused-controls";

const ITEM_CONTAINER_TAGS = new Set(["article", "li", "tr"]);
const ITEM_CONTAINER_ROLES = new Set(["article", "listitem", "row", "option"]);
const LIST_PARENT_TAGS = new Set(["ul", "ol", "tbody", "dl"]);
const LIST_PARENT_ROLES = new Set(["feed", "list", "grid", "table", "listbox"]);

/** Refuse a text field whose own visible disclosure still hides its remainder. */
export function assertTextDisclosed(element: Element, name: string, explicitActions = false): void {
  const control = textDisclosureControl(element);
  if (!control) return;
  const hint = disclosureTargetHint(control, element);
  const expected = `field ${name} contains fully disclosed text`;
  const actual = explicitActions
    ? `incomplete_text: field ${name} requires source-changing disclosure (${hint}); rebuild this saved read with an explicit disclosure Flow action before capturing again. Reading never clicks or scrolls implicitly.`
    : `incomplete_text: field ${name} contains unexpanded text (${hint}); the read presses each kept row's own disclosure control itself (unless discloseText: false), and this row's did not open its text or is a link or form button, so it cannot be read whole: leave this field out, or narrow the conditions so this row is not kept`;
  const refusal = Object.assign(new Error(actual), {
    failure: webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.OUTPUT_NOT_OBSERVED, { expected, actual })
  });
  REFUSED_DISCLOSURE_CONTROLS.set(refusal, control);
  throw refusal;
}

/** Accessible control description plus enclosing item position/heading outside `fieldElement` (never quoting field prose). */
function disclosureTargetHint(control: Element, fieldElement: Element): string {
  const role = control.getAttribute("role")?.trim().toLowerCase() || control.tagName.toLowerCase();
  const rawCaption = control.getAttribute("aria-label") ?? control.textContent ?? "";
  const caption = normalizeHintText(rawCaption);
  const controlPart = caption ? `${role} ${JSON.stringify(caption)}` : role;
  const item = enclosingListItem(fieldElement);
  if (!item) return controlPart;
  const position = itemPosition(item);
  const heading = itemHeadingOutsideField(item, fieldElement, control);
  if (position !== undefined && heading) return `${controlPart} in item #${position} (${JSON.stringify(heading)})`;
  if (position !== undefined) return `${controlPart} in item #${position}`;
  if (heading) return `${controlPart} in ${JSON.stringify(heading)}`;
  return controlPart;
}

function enclosingListItem(fieldElement: Element): Element | undefined {
  for (let current = fieldElement.parentElement; current; current = current.parentElement) {
    const tag = current.tagName.toLowerCase();
    if (tag === "body" || tag === "html") break;
    const role = current.getAttribute("role")?.trim().toLowerCase() ?? "";
    if (ITEM_CONTAINER_TAGS.has(tag) || ITEM_CONTAINER_ROLES.has(role)) return current;
    const parent = current.parentElement;
    if (parent) {
      const parentTag = parent.tagName.toLowerCase();
      const parentRole = parent.getAttribute("role")?.trim().toLowerCase() ?? "";
      if (LIST_PARENT_TAGS.has(parentTag) || LIST_PARENT_ROLES.has(parentRole)) return current;
    }
  }
  return undefined;
}

function itemPosition(item: Element): number | undefined {
  const posinset = Number(item.getAttribute("aria-posinset"));
  if (Number.isInteger(posinset) && posinset >= 1) return posinset;
  const parent = item.parentElement;
  if (!parent) return undefined;
  const tag = item.tagName.toLowerCase();
  const siblings = Array.from(parent.children).filter((child) => child.tagName.toLowerCase() === tag);
  if (siblings.length < 2) return undefined;
  const index = siblings.indexOf(item);
  return index >= 0 ? index + 1 : undefined;
}

const HEADING_TAGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6", "strong"]);

function itemHeadingOutsideField(item: Element, fieldElement: Element, control: Element): string | undefined {
  const stack: Element[] = Array.from(item.children).reverse();
  while (stack.length > 0) {
    const candidate = stack.pop()!;
    if (candidate === control || candidate === fieldElement || fieldElement.contains(candidate)) continue;
    const tag = candidate.tagName.toLowerCase();
    const role = candidate.getAttribute("role")?.trim().toLowerCase() ?? "";
    if (tag === "button" || role === "button") continue;
    if ((HEADING_TAGS.has(tag) || role === "heading") && !candidate.contains(fieldElement)) {
      const text = normalizeHintText(candidate.getAttribute("aria-label") ?? candidate.textContent ?? "");
      if (text) return text;
    }
    const children = candidate.children;
    for (let i = children.length - 1; i >= 0; i -= 1) stack.push(children[i]!);
  }
  const labelled = normalizeHintText(item.getAttribute("aria-label") ?? "");
  return labelled || undefined;
}

function normalizeHintText(raw: string): string {
  return raw.replace(/\s+/gu, " ").trim();
}
