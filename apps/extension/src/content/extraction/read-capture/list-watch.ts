import type { WebAutomationExtractListRequest } from "../../types";
import type { WebHierarchySourceWatch } from "../hierarchy";
import { listCaptureSourceRoots } from "./source-roots";
import type { CaptureSourceCheck } from "../capture-stream";
import { querySelectorAllDeep } from "../shadow-query";

/** Cache DOM-defined membership; retain full privacy/control checks at every read and write boundary. */
export function watchWebListCapture(items: readonly Element[], roots: readonly Element[], request: WebAutomationExtractListRequest, watched: WebHierarchySourceWatch): WebHierarchySourceWatch {
  let observer: MutationObserver | undefined;
  let dirty = true, checkedThisTurn = false, scheduled = false;
  const dynamic = hasPseudoSelector(request);
  try {
    const Constructor = document.defaultView?.MutationObserver ?? globalThis.MutationObserver;
    if (typeof Constructor !== "function") throw new Error("source.observer_unavailable");
    observer = new Constructor((records) => { if (records.length) dirty = true; });
    observer.observe(document, { subtree: true, attributes: true, childList: true, characterData: true });
    const check: CaptureSourceCheck = (boundary) => {
      watched.check(boundary);
      if (observer!.takeRecords().length) dirty = true;
      if (boundary === "phase" || dirty || dynamic && (boundary === "write" || !checkedThisTurn)) {
        const current = querySelectorAllDeep(request.item);
        if (current.length !== items.length || current.some((element, index) => element !== items[index])) throw new Error("source.changed");
        const sources = listCaptureSourceRoots(current, request);
        if (sources.length !== roots.length || sources.some((source, index) => source !== roots[index])) throw new Error("source.changed");
        dirty = false;
      }
      checkedThisTurn = true;
      if (!scheduled) {
        scheduled = true;
        queueMicrotask(() => {
          checkedThisTurn = false;
          scheduled = false;
        });
      }
    };
    return { ...watched, check, close: () => {
      observer!.disconnect();
      watched.close();
    } };
  } catch (error) {
    observer?.disconnect();
    watched.close();
    throw error;
  }
}

/** Pseudo selectors can depend on silent live properties; conservatively re-resolve after every yield. */
function hasPseudoSelector(request: WebAutomationExtractListRequest): boolean {
  const pending: unknown[] = [request.item, ...Object.values(request.fields), ...(request.where ?? []).map((condition) => condition.read)];
  while (pending.length) {
    const value = pending.pop();
    if (typeof value === "string" && value.includes(":")) return true;
    if (value !== null && typeof value === "object") pending.push(...Object.values(value));
  }
  return false;
}
