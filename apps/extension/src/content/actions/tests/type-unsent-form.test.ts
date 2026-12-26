// What the type verb says about a form it typed into and did not send.
//
// Live runs 36 and 37 (t193, bigbox) typed a shorter product name into the
// results page's search field, were told only "Text entered.", and then
// searched the unchanged page for results eleven and twelve times. Typing
// sends the characters and nothing else, so the result now says the form was
// not sent and names the control that sends it.
//
// The page is faked at the few things the verb reads, on the pattern of
// `gate-refusal.test.ts`.

import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { PAGE_WORK_BUSY_EVENT, PAGE_WORK_WATCHED_EVENT } from "../../../shared/scheduled-work-event";
import type { BrowserActionCommand, BrowserActionResult, BrowserActionValidation } from "../../types";
import type { ContentActionDependencies } from "../types";

class FakeInputElement {}
class FakeTextAreaElement {}
class FakeHTMLElement {}

async function installPlatform(t: TestContext) {
  const scope = globalThis as unknown as Record<string, unknown>;
  const names = ["HTMLInputElement", "HTMLTextAreaElement", "HTMLElement", "window"] as const;
  const before = Object.fromEntries(names.map((name) => [name, scope[name]]));
  const view: Record<string, unknown> = { innerWidth: 1280, innerHeight: 800, addEventListener: () => undefined };
  view.top = view;
  Object.assign(scope, { HTMLInputElement: FakeInputElement, HTMLTextAreaElement: FakeTextAreaElement, HTMLElement: FakeHTMLElement, window: view });
  t.after(() => Object.assign(scope, before));
  return (await import("../type")).typeAction;
}

/** A text field, in `form` when one is given. */
function field(form: unknown): Element {
  return Object.assign(Object.create(FakeInputElement.prototype as object) as object, { tagName: "INPUT", type: "search", isConnected: true, value: "", form, getAttribute: () => null }) as unknown as Element;
}

/** A form whose submit control is `submit`, or that has none. */
function form(submit?: Record<string, unknown>): unknown {
  return { querySelector: () => (submit ? { getAttribute: (name: string) => (submit[name] as string | undefined) ?? null, textContent: submit.textContent ?? "" } : null) };
}

async function run(typeAction: Awaited<ReturnType<typeof installPlatform>>, element: Element, keeps = true, submit?: { sends: boolean; pressed: string[]; status?: string | undefined }): Promise<string> {
  let said = "";
  const deps = {
    resolveTarget: () => ({ element, resolution: {} }),
    checkActionability: () => ({ actionable: true, point: { x: 4, y: 4 }, detail: "the point 4,4 landed on the target" }),
    describeElement: () => ({}),
    captureSnapshot: () => ({}),
    keyboard: {
      typeText: (target: { value: string }, text: string) => { target.value = keeps ? text : ""; },
      pressKey: (_target: Element, key: string) => {
        submit?.pressed.push(key);
        return { dispatched: true, defaultAction: submit?.sends ? "submitted" : "none", expected: "Enter submits the form", detail: submit?.sends ? "the form was submitted" : "the form refused to submit", held: submit?.sends === true };
      }
    },
    success: (action: BrowserActionCommand, startedAt: number, message: string, validation: BrowserActionValidation): BrowserActionResult => {
      said = message;
      if (submit) submit.status = validation.status;
      return { commandId: action.commandId, actionType: action.actionType, status: "succeeded", validation, startedAt, finishedAt: startedAt };
    }
  } as unknown as ContentActionDependencies;
  await typeAction({ commandId: "c", actionType: "web.dom.type", text: "napkins 250 count", ...(submit ? { submit: true } : {}) }, deps, 0);
  return said;
}

test("typing into a search form says the form was not sent, and names the button that sends it", async (t) => {
  const typeAction = await installPlatform(t);
  const said = await run(typeAction, field(form({ textContent: "\n  Search \n" })));
  assert.match(said, /^Text entered\. Typing pressed no other key, so the field's form was not sent/u);
  assert.match(said, /press its "Search" button \(or Enter in the field\) to send it, or type with submit set to true\.$/u);
});

test("a submit control named only by its label is named by it; a form with none is sent with Enter", async (t) => {
  const typeAction = await installPlatform(t);
  assert.match(await run(typeAction, field(form({ "aria-label": "Find a product", textContent: "" }))), /press its "Find a product" button/u);
  assert.match(await run(typeAction, field(form())), /if the page has not answered the text, press Enter in the field to send it, or type with submit set to true\.$/u);
});

test("a field outside any form, or one that did not keep the text, says nothing about sending", async (t) => {
  const typeAction = await installPlatform(t);
  assert.equal(await run(typeAction, field(null)), "Text entered.");
  assert.equal(await run(typeAction, field(form({ textContent: "Search" })), false), "The field did not keep the text.");
});

test("a command with submit types, then presses Enter in the field, and fails when Enter sent nothing", async (t) => {
  const typeAction = await installPlatform(t);
  const sent = { sends: true, pressed: [] as string[], status: undefined as string | undefined };
  assert.equal(await run(typeAction, field(form({ textContent: "Search" })), true, sent), "Text entered, then Enter pressed in the field.");
  assert.deepEqual(sent.pressed, ["Enter"]);
  assert.equal(sent.status, "passed");
  const refused = { sends: false, pressed: [] as string[], status: undefined as string | undefined };
  assert.equal(await run(typeAction, field(form({ textContent: "Search" })), true, refused), "Text entered, but Enter did not send the field's form.");
  assert.equal(refused.status, "failed");
  // Text the field did not keep is never sent.
  const kept = { sends: true, pressed: [] as string[], status: undefined as string | undefined };
  assert.equal(await run(typeAction, field(form({ textContent: "Search" })), false, kept), "The field did not keep the text.");
  assert.deepEqual(kept.pressed, []);
});

test("lazy-hydrated field replacement recovers connected control and submits Enter on the live field", async (t) => {
  const typeAction = await installPlatform(t);
  const scope = globalThis as unknown as Record<string, unknown>;
  const prevDoc = scope.document;
  t.after(() => { scope.document = prevDoc; });

  const attrs = (map: Record<string, string>) => (name: string) => map[name] ?? null;
  const makeInput = (name: string, value = "") =>
    Object.assign(Object.create(FakeInputElement.prototype as object) as object, {
      tagName: "INPUT",
      type: "search",
      isConnected: true,
      value,
      form: form({ textContent: "Search" }),
      getAttribute: attrs({ name })
    }) as unknown as Element & { isConnected: boolean; value: string };

  // Case 1: SSR field detaches during typing while hydrated activeElement inherits the typed value
  const original = makeInput("search");
  const hydrated = makeInput("search");
  scope.document = { activeElement: hydrated };
  let enterTarget: Element | undefined;
  let lastValidation: BrowserActionValidation | undefined;
  const deps = {
    resolveTarget: () => ({ element: original, resolution: {} }),
    checkActionability: () => ({ actionable: true, point: { x: 4, y: 4 }, detail: "the point 4,4 landed on the target" }),
    describeElement: () => ({}),
    captureSnapshot: () => ({}),
    keyboard: {
      typeText: (target: { value: string; isConnected: boolean }, text: string) => {
        target.value = text;
        if (target === original) {
          original.isConnected = false;
          hydrated.value = text;
        }
      },
      pressKey: (target: Element, key: string) => {
        enterTarget = target;
        assert.equal(key, "Enter");
        return { dispatched: true, defaultAction: "submitted", expected: "Enter submits the form", detail: "the form was submitted", held: true };
      }
    },
    success: (action: BrowserActionCommand, startedAt: number, message: string, validation: BrowserActionValidation): BrowserActionResult => {
      lastValidation = validation;
      return { commandId: action.commandId, actionType: action.actionType, status: "succeeded", message, validation, startedAt, finishedAt: startedAt };
    }
  } as unknown as ContentActionDependencies;

  const res = await typeAction({ commandId: "c-hydrated", actionType: "web.dom.type", text: "quantum optics", submit: true }, deps, 0);
  assert.equal(res.message, "Text entered, then Enter pressed in the field.");
  assert.equal(lastValidation?.status, "passed");
  assert.equal(enterTarget, hydrated, "Enter must run on the live hydrated replacement field");

  // Case 2: detached field with NO matching live replacement still reports detached failure
  const gone = makeInput("search");
  const unrelated = makeInput("email");
  scope.document = { activeElement: unrelated };
  let pressedGone = false;
  const goneDeps = {
    ...deps,
    resolveTarget: () => ({ element: gone, resolution: {} }),
    keyboard: {
      typeText: (target: { value: string; isConnected: boolean }, text: string) => {
        target.value = text;
        target.isConnected = false;
      },
      pressKey: () => {
        pressedGone = true;
        return { dispatched: true, defaultAction: "submitted", expected: "Enter submits the form", detail: "submitted", held: true };
      }
    }
  } as unknown as ContentActionDependencies;

  const goneRes = await typeAction({ commandId: "c-gone", actionType: "web.dom.type", text: "quantum optics", submit: true }, goneDeps, 0);
  assert.equal(goneRes.message, "The field did not keep the text.");
  assert.equal(lastValidation?.status, "failed");
  assert.equal(pressedGone, false);
});

test("formless instant-search Enter waits up to ~800ms for URL, mutation, page-work, or popover reaction before failing", async (t) => {
  const typeAction = await installPlatform(t);
  const scope = globalThis as unknown as Record<string, unknown>;
  const prevKeys = ["document", "location", "MutationObserver"] as const;
  const saved = Object.fromEntries(prevKeys.map((k) => [k, scope[k]]));
  t.after(() => {
    for (const k of prevKeys) {
      if (saved[k] === undefined) delete scope[k];
      else scope[k] = saved[k];
    }
  });

  const makeField = (expandedRef?: { value: boolean }) => Object.assign(Object.create(FakeInputElement.prototype as object) as object, {
    tagName: "INPUT",
    type: "search",
    isConnected: true,
    value: "",
    form: null,
    getAttribute: (name: string) => (name === "aria-expanded" && expandedRef?.value ? "true" : null),
    dispatchEvent: () => true
  }) as unknown as Element;

  const runFormless = async (el: Element, onEnter: () => void) => {
    let validation: BrowserActionValidation | undefined;
    const deps = {
      resolveTarget: () => ({ element: el, resolution: {} }),
      checkActionability: () => ({ actionable: true, point: { x: 4, y: 4 }, detail: "hit" }),
      describeElement: () => ({}),
      captureSnapshot: () => ({}),
      keyboard: {
        typeText: (target: { value: string }, text: string) => { target.value = text; },
        pressKey: () => {
          onEnter();
          return { dispatched: true, defaultAction: "none", expected: "Enter submits the form", detail: "belongs to no form, so Enter submits nothing", held: false, noFormSubmission: true };
        }
      },
      success: (action: BrowserActionCommand, startedAt: number, message: string, v: BrowserActionValidation): BrowserActionResult => {
        validation = v;
        return { commandId: action.commandId, actionType: action.actionType, status: v.status === "passed" ? "succeeded" : "failed", message, validation: v, startedAt, finishedAt: startedAt };
      }
    } as unknown as ContentActionDependencies;
    const res = await typeAction({ commandId: "c-formless", actionType: "web.dom.type", text: "coffee", submit: true }, deps, 0);
    return { res, validation };
  };

  // Delayed URL change
  const loc = { href: "https://shop.test/" };
  scope.location = loc;
  scope.document = { body: {}, querySelectorAll: () => [] };
  delete scope.MutationObserver;
  assert.equal((await runFormless(makeField(), () => { setTimeout(() => { loc.href = "https://shop.test/?q=coffee"; }, 120); })).res.status, "succeeded");

  // Delayed DOM mutation
  loc.href = "https://shop.test/";
  let fireMutation: (() => void) | undefined;
  scope.MutationObserver = class {
    constructor(cb: (records: Array<{ type: string }>) => void) { fireMutation = () => cb([{ type: "childList" }]); }
    observe() {}
    disconnect() {}
  };
  assert.equal((await runFormless(makeField(), () => { setTimeout(() => fireMutation?.(), 120); })).res.status, "succeeded");

  // Delayed page-work busy transition
  delete scope.MutationObserver;
  let busy = false;
  scope.window = {
    innerWidth: 1280, innerHeight: 800, addEventListener: () => undefined, removeEventListener: () => undefined,
    dispatchEvent: (event: Event) => (event.type === PAGE_WORK_WATCHED_EVENT ? false : event.type === PAGE_WORK_BUSY_EVENT ? !busy : true)
  };
  assert.equal((await runFormless(makeField(), () => { setTimeout(() => { busy = true; }, 100); })).res.status, "succeeded");

  // Newly expanded autocomplete popover
  scope.window = { innerWidth: 1280, innerHeight: 800, addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => true };
  const expanded = { value: false };
  assert.equal((await runFormless(makeField(expanded), () => { setTimeout(() => { expanded.value = true; }, 100); })).res.status, "succeeded");

  // Nothing changes within settle window -> fails
  const started = Date.now();
  const noop = await runFormless(makeField(), () => undefined);
  assert.equal(noop.res.status, "failed");
  assert.ok(Date.now() - started >= 700, `expected full ~800ms settle wait, got ${Date.now() - started}ms`);
  assert.match(noop.validation?.actual ?? "", /neither the URL, network activity, autocomplete popover, nor page content changed after Enter/u);
});
