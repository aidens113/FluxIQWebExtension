import assert from "node:assert/strict";
import test from "node:test";
import { PAGE_WORK_BUSY_EVENT, PAGE_WORK_DRAINED_EVENT, PAGE_WORK_WATCHED_EVENT } from "../../../shared/scheduled-work-event";
import { watchActionTransition } from "../transition-settle";

test("watchActionTransition ignores ambient script/style/comment mutations and still waits on real content changes", async (t) => {
  const scope = globalThis as unknown as Record<string, unknown>;
  const prevDoc = scope.document;
  const prevWindow = scope.window;
  const prevObserver = scope.MutationObserver;
  let deliver: ((records: MutationRecord[]) => void) | undefined;
  let busy = false;
  let busyChecks = 0;
  scope.document = { body: {} };
  scope.MutationObserver = class {
    constructor(cb: (records: MutationRecord[]) => void) { deliver = cb; }
    observe(): void {}
    disconnect(): void {}
  };
  const listeners = new Map<string, Set<EventListener>>();
  const fakeWindow = {
    location: { href: "https://shop.test/items" },
    addEventListener: (type: string, cb: EventListener) => {
      const set = listeners.get(type) ?? new Set();
      set.add(cb);
      listeners.set(type, set);
    },
    removeEventListener: (type: string, cb: EventListener) => { listeners.get(type)?.delete(cb); },
    dispatchEvent: (event: Event): boolean => {
      if (event.type === PAGE_WORK_WATCHED_EVENT) return false;
      if (event.type === PAGE_WORK_BUSY_EVENT) {
        busyChecks += 1;
        return !busy;
      }
      for (const listener of listeners.get(event.type) ?? []) listener(event);
      return true;
    },
    requestAnimationFrame: (cb: () => void) => setTimeout(cb, 5)
  } as unknown as Window;
  scope.window = fakeWindow;
  t.after(() => {
    if (prevDoc === undefined) delete scope.document;
    else scope.document = prevDoc;
    if (prevWindow === undefined) delete scope.window;
    else scope.window = prevWindow;
    if (prevObserver === undefined) delete scope.MutationObserver;
    else scope.MutationObserver = prevObserver;
  });

  // Ambient metadata/comment/style mutations must not trigger askPageQuiet
  const ambientWatch = watchActionTransition(fakeWindow);
  deliver?.([
    { type: "childList", addedNodes: [{ nodeType: 1, tagName: "SCRIPT", nodeName: "SCRIPT" }], removedNodes: [] } as unknown as MutationRecord,
    { type: "childList", addedNodes: [{ nodeType: 1, tagName: "STYLE", nodeName: "STYLE" }], removedNodes: [] } as unknown as MutationRecord,
    { type: "childList", addedNodes: [{ nodeType: 8, nodeName: "#comment" }], removedNodes: [] } as unknown as MutationRecord,
    { type: "characterData", target: { parentNode: { tagName: "STYLE", nodeName: "STYLE" } } } as unknown as MutationRecord
  ]);
  const ambientResult = await ambientWatch.settle({ commandId: "ambient", actionType: "web-automation.click", timeoutMs: 3_000 }, Date.now());
  ambientWatch.stop();
  assert.deepEqual(ambientResult, { settled: true, leaving: false });
  assert.equal(busyChecks, 1, "ambient script/style/comment mutations must not trigger askPageQuiet");

  // Real content node insertion must still wait for askPageQuiet to settle
  busy = true;
  const contentWatch = watchActionTransition(fakeWindow);
  deliver?.([
    { type: "childList", addedNodes: [{ nodeType: 1, tagName: "SECTION", nodeName: "SECTION" }], removedNodes: [] } as unknown as MutationRecord
  ]);
  const pending = contentWatch.settle({ commandId: "content", actionType: "web-automation.click", timeoutMs: 3_000 }, Date.now());
  await new Promise((r) => setTimeout(r, 40));
  busy = false;
  (fakeWindow as unknown as { dispatchEvent(event: Event): boolean }).dispatchEvent(new CustomEvent(PAGE_WORK_DRAINED_EVENT));
  const contentResult = await pending;
  contentWatch.stop();
  assert.deepEqual(contentResult, { settled: true, leaving: false });
});
