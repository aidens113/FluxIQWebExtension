// A press that caused a non-dialog error/retry layer to cover the pressed control
// did not take effect (`run-mxb3jaxh-40944502`). Reporting it as `no_effect` both
// surfaces the error text and retry control directly in the tool outcome and stops
// Core's act record from locking a failed lasting act as `landed`.

import { quotedWords, webLlmElementWords } from "../../page-view";
import type { WebLlmEvidenceElement } from "../../elements";
import type { WebLlmSnapshotBinding } from "../../sanitize";
import type { WebRunnableNode } from "../catalog";
import { webPressedControlWords } from "./press-words";

const PRESS_ACTION_TYPE = "web.dom.click";
const RETRY_CONTROL_PATTERN = /\b(try again|retry)\b/iu;
const ERROR_TEXT_PATTERN = /\b(something went wrong|could not|couldn't|failed|unable to|error)\b/iu;

/**
 * Returns a plain explanation when pressing `handle` left the same control newly covered
 * by a non-dialog error or retry layer, or `undefined` otherwise.
 */
export function webPressErrorLayer(
  node: WebRunnableNode,
  before: WebLlmSnapshotBinding | undefined,
  after: WebLlmSnapshotBinding | undefined,
  handle: string | undefined
): string | undefined {
  if (node.actionType !== PRESS_ACTION_TYPE || before === undefined || after === undefined || handle === undefined) return undefined;
  if (before.evidence.location !== after.evidence.location) return undefined;
  const beforeControl = before.evidence.elements.find((element) => element.target === handle);
  if (beforeControl === undefined || (beforeControl.coveredBy?.length ?? 0) > 0) return undefined;

  const afterControl = findAfterControl(beforeControl, after.evidence.elements, handle);
  const covers = afterControl?.coveredBy ?? [];
  if (covers.length === 0) return undefined;

  const byHandle = new Map(after.evidence.elements.map((element) => [element.target, element]));
  for (const layerHandle of covers) {
    const layer = byHandle.get(layerHandle);
    if (layer === undefined || layer.isDialog !== undefined) continue;
    const members = layerMembers(after.evidence.elements, byHandle, layerHandle);
    const retryControl = members.find((element) => isInteractive(element) && matchesWord(element, RETRY_CONTROL_PATTERN));
    const messages = members
      .filter((element) => element !== retryControl)
      .map((element) => webLlmElementWords(element))
      .filter((words): words is string => words !== undefined && words.length > 0);
    const hasErrorText = messages.some((words) => ERROR_TEXT_PATTERN.test(words));
    if (retryControl === undefined && !hasErrorText) continue;

    const pressed = webPressedControlWords(before, handle);
    const messageSummary = messages.length > 0 ? ` showing ${quotedWords(messages.join(" "))}` : "";
    const retryWords = retryControl === undefined ? undefined : webLlmElementWords(retryControl);
    const retryHint = retryControl === undefined
      ? "Treat this press as having failed and try again."
      : `Treat this press as having failed; use ${retryControl.target}${retryWords === undefined ? "" : ` ${quotedWords(retryWords)}`} to retry.`;
    return `${capital(pressed)} was pressed, and covering layer ${layerHandle}${messageSummary} appeared over it, so the action did not take effect. ${retryHint}`;
  }
  return undefined;
}

function findAfterControl(
  beforeControl: WebLlmEvidenceElement,
  afterElements: readonly WebLlmEvidenceElement[],
  handle: string
): WebLlmEvidenceElement | undefined {
  const exact = afterElements.find((element) => element.target === handle);
  if (exact !== undefined) return exact;
  const beforeWords = webLlmElementWords(beforeControl)?.toLowerCase();
  if (beforeWords === undefined) return undefined;
  return afterElements.find((element) =>
    (element.coveredBy?.length ?? 0) > 0
    && element.focused === true
    && webLlmElementWords(element)?.toLowerCase() === beforeWords
  );
}

function layerMembers(
  elements: readonly WebLlmEvidenceElement[],
  byHandle: ReadonlyMap<string, WebLlmEvidenceElement>,
  layerHandle: string
): WebLlmEvidenceElement[] {
  return elements.filter((element) => {
    if (element.target === layerHandle) return true;
    const seen = new Set<string>();
    for (let at = element.parent; at !== undefined && !seen.has(at); ) {
      if (at === layerHandle) return true;
      seen.add(at);
      at = byHandle.get(at)?.parent;
    }
    return false;
  });
}

function isInteractive(element: WebLlmEvidenceElement): boolean {
  return element.hasClickHandler === true
    || element.cursor === "pointer"
    || element.tag === "button"
    || element.tag === "a"
    || element.role === "button"
    || element.role === "link";
}

function matchesWord(element: WebLlmEvidenceElement, pattern: RegExp): boolean {
  const words = webLlmElementWords(element);
  return words !== undefined && pattern.test(words);
}

function capital(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}
