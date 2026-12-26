import assert from "node:assert/strict";
import test from "node:test";
import { driveChatSubmit, handlePanelDevTestCommand, readChatUiState } from "../dev-test-bridge";

type FakeElement = {
  hidden: boolean;
  disabled: boolean;
  readOnly: boolean;
  value: string;
  placeholder: string;
  textContent: string;
  attrs: Record<string, string>;
  classes: Set<string>;
  classList: { contains: (name: string) => boolean };
  events: string[];
  clicks: number;
  ownerDocument: { defaultView: { Event: typeof Event } };
  getAttribute: (name: string) => string | null;
  closest: (selector: string) => FakeElement | null;
  querySelector: (selector: string) => FakeElement | null;
  querySelectorAll: (selector: string) => FakeElement[];
  dispatchEvent: (event: Event) => boolean;
  click: () => void;
};

function makeElement(init: {
  text?: string;
  hidden?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  value?: string;
  placeholder?: string;
  attrs?: Record<string, string>;
  classes?: string[];
  parentHidden?: boolean;
  onClick?: () => void;
  onInput?: (el: FakeElement) => void;
  children?: Record<string, FakeElement | FakeElement[]>;
} = {}): FakeElement {
  const classes = new Set(init.classes ?? []);
  const attrs = init.attrs ?? {};
  const map = init.children ?? {};
  const el: FakeElement = {
    hidden: init.hidden ?? false,
    disabled: init.disabled ?? false,
    readOnly: init.readOnly ?? false,
    value: init.value ?? "",
    placeholder: init.placeholder ?? "",
    textContent: init.text ?? "",
    attrs,
    classes,
    classList: { contains: (name) => classes.has(name) },
    events: [],
    clicks: 0,
    ownerDocument: { defaultView: { Event } },
    getAttribute: (name) => attrs[name] ?? null,
    closest: (selector) => (selector === "[hidden]" && (el.hidden || init.parentHidden) ? el : null),
    querySelector: (selector) => {
      const hit = map[selector];
      return Array.isArray(hit) ? hit[0] ?? null : hit ?? null;
    },
    querySelectorAll: (selector) => {
      const hit = map[selector];
      return hit === undefined ? [] : Array.isArray(hit) ? hit : [hit];
    },
    dispatchEvent: (event) => {
      el.events.push(event.type);
      if (event.type === "input") init.onInput?.(el);
      return true;
    },
    click: () => {
      el.clicks += 1;
      init.onClick?.();
    }
  };
  return el;
}

function buildPanelFixture(options: { freshThreadEnabled?: boolean; initialTabSelected?: boolean; sendStartsDisabled?: boolean } = {}) {
  const events: string[] = [];
  const send = makeElement({
    disabled: options.sendStartsDisabled ?? true,
    attrs: { "aria-label": "Send" },
    onClick: () => {
      events.push(`send:${composer.value}`);
    }
  });
  const composer = makeElement({
    placeholder: "Message FluxIQ",
    onInput: (el) => {
      events.push(`input:${el.value}`);
      send.disabled = el.value.trim().length === 0;
    }
  });
  const newChat = makeElement({
    hidden: options.freshThreadEnabled === false,
    onClick: () => {
      events.push("new-chat");
      composer.value = "";
      send.disabled = true;
    }
  });
  const chatTab = makeElement({
    attrs: { "aria-selected": options.initialTabSelected === false ? "false" : "true" },
    onClick: () => {
      events.push("tab-chat");
      chatTab.attrs["aria-selected"] = "true";
    }
  });
  const personMsg = makeElement({
    attrs: { "data-author": "person" },
    children: { ".chat-bubble-text, .chat-record-text": makeElement({ text: "Hello FluxIQ" }) }
  });
  const stepMsg = makeElement({
    classes: ["chat-step-msg"],
    children: {
      ".chat-step-line": makeElement({ text: "Clicking Submit" }),
      ".chat-step-body": makeElement({ text: "Opening form" })
    }
  });
  const fluxiqMsg = makeElement({
    attrs: { "data-author": "fluxiq" },
    children: {
      ".chat-bubble-text, .chat-record-text": makeElement({ text: "Done." }),
      ".chat-send-error": makeElement({ text: "Network timeout" })
    }
  });
  const workHeader = makeElement({
    hidden: false,
    attrs: { "data-state": "working" },
    children: {
      ".chat-work-label": makeElement({ text: "Working" }),
      ".chat-work-now": makeElement({ text: "Reading page" }),
      ".chat-work-time": makeElement({ text: "4s" }),
      ".chat-work-cost": makeElement({ text: "$0.02" })
    }
  });
  const root = makeElement({
    children: {
      "#panelTab-chat": chatTab,
      '#conversationInput, textarea[aria-label="Message to FluxIQ"]': composer,
      '#conversationSendButton, button[aria-label="Send"], button[aria-label="Sending"]': send,
      "button.chat-bar-new, button.chat-thread-new": [newChat],
      ".chat-stream > li": [personMsg, stepMsg, fluxiqMsg],
      ".chat-work-header": workHeader,
      ".chat-stop": makeElement({ hidden: false }),
      ".chat-pending": makeElement({ hidden: true }),
      ".chat-pending, .turn-ask, .chat-work-action": [makeElement({ text: "Approve step", hidden: false }), makeElement({ text: "Hidden ask", hidden: true })],
      '.chat-send-error, [role="alert"]': [makeElement({ text: "Network timeout", hidden: false })],
      ".notice": [makeElement({ text: "Retrying read", hidden: false })]
    }
  });
  return { root, composer, send, newChat, chatTab, events };
}

test("chat_submit activates Chat tab, triggers New chat when requested, dispatches input, and clicks Send", async () => {
  const fixture = buildPanelFixture({ initialTabSelected: false });
  let tabShown = 0;
  const result = await driveChatSubmit({
    root: fixture.root as unknown as HTMLElement,
    showChatTab: () => {
      tabShown += 1;
    },
    getScreen: () => "chat",
    getConnectionState: () => "connected",
    sleep: async () => undefined
  }, { prompt: "Check pixelscan", freshThread: true });

  assert.equal(result.ok, true);
  assert.equal(result.submitted, true);
  assert.equal(result.freshThreadTriggered, true);
  assert.equal(tabShown, 1);
  assert.deepEqual(fixture.events, ["tab-chat", "new-chat", "input:Check pixelscan", "send:Check pixelscan"]);
});

test("chat_submit skips New chat when freshThread is false and rejects blank prompt", async () => {
  const fixture = buildPanelFixture();
  const blank = await handlePanelDevTestCommand({ root: fixture.root as unknown as HTMLElement, showChatTab: () => undefined, sleep: async () => undefined }, {
    type: "dev_test.request",
    requestId: "r1",
    command: "chat_submit",
    payload: { prompt: "   " }
  });
  assert.equal(blank.ok, false);
  assert.equal(blank.error, "missing_prompt");

  const ok = await handlePanelDevTestCommand({ root: fixture.root as unknown as HTMLElement, showChatTab: () => undefined, sleep: async () => undefined }, {
    type: "dev_test.request",
    requestId: "r2",
    command: "chat_submit",
    payload: { prompt: "Follow up", freshThread: false }
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.freshThreadTriggered, false);
  assert.deepEqual(fixture.events, ["input:Follow up", "send:Follow up"]);
});

test("read_chat_ui reports composer, active run, messages, ask/error banners, and ignores hidden banners", () => {
  const fixture = buildPanelFixture();
  const state = readChatUiState({
    root: fixture.root as unknown as HTMLElement,
    getScreen: () => "chat",
    getConnectionState: () => "connected",
    getProjectId: () => "proj-1",
    getTarget: () => ({ kind: "latest" })
  });
  assert.equal(state.screen, "chat");
  assert.equal(state.connectionState, "connected");
  assert.equal(state.projectId, "proj-1");
  assert.equal(state.activeRun.headerVisible, true);
  assert.equal(state.activeRun.label, "Working");
  assert.equal(state.activeRun.stopOffered, true);
  assert.equal(state.messages.length, 3);
  assert.deepEqual(state.messages[1], { kind: "step", author: "step", text: "Clicking Submit\nOpening form" });
  assert.equal(state.messages[2]?.sendError, "Network timeout");
  assert.equal(state.pendingAskVisible, true);
  assert.deepEqual(state.askBanners, ["Approve step"]);
  assert.deepEqual(state.errorBanners, ["Network timeout"]);
  assert.deepEqual(state.notices, ["Retrying read"]);
  assert.equal(state.newChatAvailable, true);
});
