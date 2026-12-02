// Whether a press that states the state it keeps (`ensureState`, t775) is, where the call was
// written, the plain press it presses. The client presses a control that does not show the
// stated state, and presses nothing on one that does (`apps/extension/src/content/actions/
// click.ts`). A Flow's press carries the state only because the press it was drafted from
// flipped its control into it (Core `answer-first/flow-run/stated-toggles.ts`), so the
// exploration that recorded that press sent it plain, and the two are one act there.
//
// Which it is turns on the control's state before the press, and the call carries one look at
// it: the element it was written for. An element that already shows the stated state is a
// press that presses nothing, a different call. One that does not, or does not say, is the
// press; its element stays in the key, so it equals only a recorded press of a control that
// read the same. A stated state the client could not read is left as it was written, a
// difference: a false gap, never a false match.

import { webToggleClassTokens, webToggleSignatureShown, webToggleSignatureValue, type WebToggleAttribute, type WebToggleReading } from "../../../actions/toggle-signature";

const STATED_ATTRIBUTES: readonly Exclude<WebToggleAttribute, "checked">[] = ["aria-pressed", "aria-checked", "aria-selected"];

/** Whether `parameters` (a `web.dom.click`'s) state a readable state that their own element does not show (header). */
export function webTraceStateStatedTogglePresses(parameters: { readonly [key: string]: unknown }): boolean {
  const stated = webToggleSignatureValue(parameters.ensureState);
  if (stated === undefined) return false;
  return !webToggleSignatureShown(stated, readingOf(parameters.element));
}

/** The element as a toggle reading: what it states, its words, and its classes, each only where it carries them. */
function readingOf(element: unknown): WebToggleReading {
  if (!isRecord(element)) return { states: {}, name: "" };
  const attributes = isRecord(element.attributes) ? element.attributes : {};
  const states: WebToggleReading["states"] = {};
  for (const attribute of STATED_ATTRIBUTES) {
    const written = attributes[attribute];
    const value = typeof written === "string" ? written.trim().toLowerCase() : undefined;
    if (value === "true") states[attribute] = true;
    else if (value === "false") states[attribute] = false;
  }
  if (typeof element.checked === "boolean") states.checked = element.checked;
  const name = [element.accessibleName, element.visibleText, element.text].find((each): each is string => typeof each === "string") ?? "";
  const classes = Array.isArray(element.classNames) ? element.classNames.filter((token): token is string => typeof token === "string") : typeof attributes.class === "string" ? webToggleClassTokens(attributes.class) : undefined;
  return { states, name, ...(classes ? { classes: [classes] } : {}) };
}

function isRecord(value: unknown): value is { readonly [key: string]: unknown } {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
