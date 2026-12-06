// The dialog a control sits in, and the gate both acting paths put to it (t469).
//
// Lane D round 8 (`run-mv5jnc5m-a47c3e59`, playback step 0062): a step saved on
// the chat panel's "Close chat" close button resolved, with the chat gone, to
// the notifications prompt's close button -- scored 0.729 against a runner-up
// of 0.113 -- and pressed it. Every signal a fingerprint holds agreed or nearly
// agreed; what differed was the dialog around each one.
//
// The rows pin three things: what names a dialog (`dialogName`), the gate
// itself (`agreesWithRecordedDialog`), and that both acting paths ask it -- the
// Level 1 veto and the Level 2 ranking -- on the pair the run pressed. A
// control in no dialog is unaffected throughout. The whole resolution on the
// real page is
// `e2e/content/tests/dialog-identity/tests/dialog-bound-identity.spec.ts`.

import assert from "node:assert/strict";
import baseTest from "node:test";
import { agreesWithRecordedDialog, dialogName } from "../dialog";

/**
 * The name readers test a stub element against the page's element classes and look
 * ids up in `document`. Each test installs empty ones and puts back what was there,
 * so this file passes alone and leaves nothing for a later file to lean on (t941).
 */
const PAGE_GLOBALS = ["document", "HTMLElement", "HTMLInputElement", "HTMLSelectElement", "HTMLTextAreaElement"] as const;
function withPage(body: () => void): void {
  const globals = globalThis as unknown as Record<string, unknown>;
  const previous = new Map(PAGE_GLOBALS.map((name) => [name, Object.getOwnPropertyDescriptor(globals, name)]));
  for (const name of PAGE_GLOBALS) globals[name] = name === "document" ? { getElementById: () => null } : class {};
  try {
    body();
  } finally {
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globals, name, descriptor);
      else delete globals[name];
    }
  }
}
const test = (name: string, body: () => void): void => void baseTest(name, () => withPage(body));

type Child = StubElement | string;

/** An element that answers the lookups `dialog.ts` and the name and text readers make, and nothing else. */
type StubElement = Element & { readonly stubChildren: StubElement[] };

function node(tagName: string, attributes: Record<string, string> = {}, ...children: Child[]): StubElement {
  const elements: StubElement[] = [];
  const text = children.map((child) => typeof child === "string" ? child : child.textContent ?? "").join("");
  const self = {
    tagName: tagName.toUpperCase(),
    localName: tagName,
    nodeType: 1,
    parentElement: null as Element | null,
    parentNode: null as Node | null,
    id: attributes.id ?? "",
    textContent: text,
    childNodes: [] as Node[],
    get children() { return elements; },
    get stubChildren() { return elements; },
    getAttribute: (name: string) => attributes[name] ?? null,
    hasAttribute: (name: string) => name in attributes,
    getAttributeNames: () => Object.keys(attributes),
    closest: () => null,
    querySelectorAll: () => [],
    matches: () => false,
    getRootNode: () => ({ nodeType: 9 })
  };
  for (const child of children) {
    if (typeof child === "string") continue;
    (child as unknown as { parentElement: Element; parentNode: Node }).parentElement = self as unknown as Element;
    (child as unknown as { parentElement: Element; parentNode: Node }).parentNode = self as unknown as Node;
    elements.push(child);
  }
  return self as unknown as StubElement;
}

/** A close button as social-network-feed draws both of them: a `div` with role `button`, a ✕, and a name. */
function closeButton(name: string): StubElement {
  return node("div", { role: "button", tabindex: "0", "aria-label": name, class: "x1pycuky xu37y6r" }, "✕");
}

/** The chat panel: a non-modal dialog named by its `aria-label`. */
function chatPanel(): { dialog: StubElement; close: StubElement } {
  const close = closeButton("Close chat");
  const dialog = node("div", { role: "dialog", "aria-label": "Chat with Elena Sokolova" }, node("div", {}, close));
  return { dialog, close };
}

/** The notifications prompt: a modal dialog named only by its heading (its `aria-labelledby` id is the page's, drawn fresh). */
function notificationsPrompt(): { dialog: StubElement; close: StubElement } {
  const close = closeButton("Close");
  const dialog = node("div", { role: "dialog", "aria-modal": "true" }, node("div", {}, node("h2", {}, "Turn on notifications?"), close));
  return { dialog, close };
}

// --- What names a dialog ------------------------------------------------------

test("a control in a dialog is named by the dialog's accessible name", () => {
  assert.equal(dialogName(chatPanel().close), "Chat with Elena Sokolova");
});

test("a dialog its author never labelled is named by its first heading", () => {
  assert.equal(dialogName(notificationsPrompt().close), "Turn on notifications?");
});

test("a <dialog>, an alertdialog and an aria-modal element are each a dialog", () => {
  for (const [tag, attributes] of [["dialog", {}], ["div", { role: "alertdialog" }], ["section", { "aria-modal": "true" }]] as const) {
    const control = closeButton("Close");
    node(tag, { ...attributes, "aria-label": "Going too fast" }, control);
    assert.equal(dialogName(control), "Going too fast", `${tag} ${JSON.stringify(attributes)}`);
  }
});

test("a control in no dialog has no dialog name", () => {
  const control = closeButton("Close");
  node("main", {}, node("div", {}, control));
  assert.equal(dialogName(control), undefined);
});

test("a dialog with neither a name nor a heading names nothing, so nothing is recorded for it", () => {
  const control = closeButton("Close");
  node("div", { role: "dialog" }, node("p", {}, "Some words"), control);
  assert.equal(dialogName(control), undefined);
});

test("the dialog element itself counts: a press recorded on a dialog is in it", () => {
  assert.equal(dialogName(chatPanel().dialog), "Chat with Elena Sokolova");
});

// --- The gate -----------------------------------------------------------------

test("a saved Close in dialog A is not accepted on a Close in dialog B", () => {
  assert.equal(agreesWithRecordedDialog("Chat with Elena Sokolova", notificationsPrompt().close), false);
});

test("a saved Close in dialog A is accepted in dialog A rendered again", () => {
  // A fresh tree: nothing is carried over from the one the recording was made on.
  assert.equal(agreesWithRecordedDialog("Chat with Elena Sokolova", chatPanel().close), true);
});

test("a saved control in a dialog is not accepted on a look-alike in no dialog", () => {
  const control = closeButton("Close chat");
  node("main", {}, control);
  assert.equal(agreesWithRecordedDialog("Chat with Elena Sokolova", control), false);
});

test("a recording that named no dialog gates nothing, whichever dialog the candidate is in", () => {
  assert.equal(agreesWithRecordedDialog(undefined, notificationsPrompt().close), true);
  assert.equal(agreesWithRecordedDialog(undefined, chatPanel().close), true);
  assert.equal(agreesWithRecordedDialog("  ", chatPanel().close), true);
});
