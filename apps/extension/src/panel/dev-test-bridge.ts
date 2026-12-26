// Dev-test bridge for driving the real Side Panel Chat UI from normal Chrome.
// Compiled in ONLY when `__FLUXIQ_DEV_TEST_BRIDGE__` is true; no top-level side effects.

import type { ChatTarget } from "@fluxiq/ui-components";

export const PANEL_DEV_TEST_PORT_NAME = "fluxiq.dev-test.panel";
export type PanelDevTestSurface = "sidepanel" | "popup";
export type PanelDevTestResult = Record<string, unknown> & { readonly ok: boolean };
export type PanelDevTestRequest = { readonly type: "dev_test.request"; readonly requestId: string; readonly command: string; readonly payload?: Record<string, unknown> };
export type PanelUiMessage = { readonly kind: "message" | "step"; readonly author: "person" | "fluxiq" | "step"; readonly text: string; readonly sendError?: string };
export type PanelUiState = {
  readonly screen: string;
  readonly connectionState?: string;
  readonly projectId?: string | null;
  readonly target?: ChatTarget;
  readonly composer: {
    readonly present: boolean; readonly disabled: boolean; readonly readOnly: boolean;
    readonly value: string; readonly placeholder: string; readonly sendDisabled: boolean;
    readonly sendLabel: string | null; readonly unavailableText: string | null; readonly heldText: string | null;
  };
  readonly activeRun: {
    readonly headerVisible: boolean; readonly state: string | null; readonly label: string;
    readonly now: string; readonly elapsed: string; readonly cost: string; readonly stopOffered: boolean;
  };
  readonly messages: PanelUiMessage[];
  readonly pendingAskVisible: boolean;
  readonly askBanners: string[];
  readonly errorBanners: string[];
  readonly notices: string[];
  readonly newChatAvailable: boolean;
};
export type PanelDevTestCommandDeps = {
  readonly root: HTMLElement; readonly showChatTab: () => void; readonly getScreen?: () => string | undefined;
  readonly getConnectionState?: () => string | undefined; readonly getProjectId?: () => string | null | undefined;
  readonly getTarget?: () => ChatTarget | undefined; readonly fillComposer?: (text: string) => void;
  readonly sleep?: (ms: number) => Promise<void>; readonly now?: () => number;
  readonly composerWaitMs?: number; readonly sendWaitMs?: number; readonly freshThreadWaitMs?: number;
};

const MAX_MESSAGES = 40;
const MAX_TEXT = 4_000;
const POLL_MS = 50;
const RECONNECT_MS = 500;
const COMPOSER_SEL = '#conversationInput, textarea[aria-label="Message to FluxIQ"]';
const SEND_SEL = '#conversationSendButton, button[aria-label="Send"], button[aria-label="Sending"]';
const NEW_CHAT_SEL = "button.chat-bar-new, button.chat-thread-new";

const defaultSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const isHidden = (el: HTMLElement | null): boolean => el === null || el.hidden || el.closest("[hidden]") !== null;
const clean = (raw: string | null | undefined): string => (raw ?? "").trim().slice(0, MAX_TEXT);
const visibleTexts = (root: ParentNode, selector: string): string[] => {
  const out: string[] = [];
  for (const node of Array.from(root.querySelectorAll<HTMLElement>(selector))) {
    const text = isHidden(node) ? "" : clean(node.textContent);
    if (text && !out.includes(text)) out.push(text);
  }
  return out;
};
const findNewChat = (root: ParentNode): HTMLButtonElement | null =>
  Array.from(root.querySelectorAll<HTMLButtonElement>(NEW_CHAT_SEL)).find((btn) => !isHidden(btn) && !btn.disabled) ?? null;

function setNativeValue(box: HTMLTextAreaElement, value: string): void {
  const view = box.ownerDocument?.defaultView as { HTMLTextAreaElement?: typeof HTMLTextAreaElement; Event?: typeof Event } | null | undefined;
  const proto = view?.HTMLTextAreaElement?.prototype ?? (typeof HTMLTextAreaElement === "function" ? HTMLTextAreaElement.prototype : undefined);
  const setter = proto ? Object.getOwnPropertyDescriptor(proto, "value")?.set : undefined;
  if (setter) setter.call(box, value);
  else box.value = value;
  const EventCtor = view?.Event ?? (typeof Event === "function" ? Event : undefined);
  if (EventCtor) box.dispatchEvent(new EventCtor("input", { bubbles: true }));
}

export function readChatUiState(
  deps: Pick<PanelDevTestCommandDeps, "root" | "getScreen" | "getConnectionState" | "getProjectId" | "getTarget">
): PanelUiState {
  const { root } = deps;
  const box = root.querySelector<HTMLTextAreaElement>(COMPOSER_SEL);
  const send = root.querySelector<HTMLButtonElement>(SEND_SEL);
  const header = root.querySelector<HTMLElement>(".chat-work-header");
  const unavailable = root.querySelector<HTMLElement>(".composer-unavailable");
  const held = root.querySelector<HTMLElement>(".composer-held");
  const messages: PanelUiMessage[] = Array.from(root.querySelectorAll<HTMLElement>(".chat-stream > li")).slice(-MAX_MESSAGES).map((entry) => {
    if (entry.classList.contains("chat-step-msg")) {
      const line = clean(entry.querySelector(".chat-step-line")?.textContent);
      const body = clean(entry.querySelector(".chat-step-body")?.textContent);
      return { kind: "step", author: "step", text: body ? `${line}\n${body}`.trim() : line };
    }
    const author = entry.getAttribute("data-author") === "person" ? "person" : "fluxiq";
    const textEl = entry.querySelector(".chat-bubble-text, .chat-record-text");
    const sendError = clean(entry.querySelector(".chat-send-error")?.textContent);
    return { kind: "message", author, text: clean(textEl ? textEl.textContent : entry.textContent), ...(sendError ? { sendError } : {}) };
  });
  const askBanners = visibleTexts(root, ".chat-pending, .turn-ask, .chat-work-action");
  const connectionState = deps.getConnectionState?.();
  const projectId = deps.getProjectId?.();
  const target = deps.getTarget?.();
  return {
    screen: deps.getScreen?.() ?? "unknown",
    ...(connectionState !== undefined ? { connectionState } : {}),
    ...(projectId !== undefined ? { projectId } : {}),
    ...(target !== undefined ? { target } : {}),
    composer: {
      present: box !== null,
      disabled: box?.disabled ?? true,
      readOnly: box?.readOnly ?? false,
      value: box?.value ?? "",
      placeholder: box?.placeholder ?? "",
      sendDisabled: send?.disabled ?? true,
      sendLabel: send?.getAttribute("aria-label") ?? null,
      unavailableText: !isHidden(unavailable) ? clean(unavailable?.textContent) || null : null,
      heldText: !isHidden(held) ? clean(held?.textContent) || null : null
    },
    activeRun: {
      headerVisible: !isHidden(header),
      state: header?.getAttribute("data-state") ?? null,
      label: clean(header?.querySelector(".chat-work-label")?.textContent),
      now: clean(header?.querySelector(".chat-work-now")?.textContent),
      elapsed: clean(header?.querySelector(".chat-work-time")?.textContent),
      cost: clean(header?.querySelector(".chat-work-cost")?.textContent),
      stopOffered: !isHidden(root.querySelector<HTMLButtonElement>(".chat-stop"))
    },
    messages,
    pendingAskVisible: !isHidden(root.querySelector<HTMLElement>(".chat-pending")) || askBanners.length > 0,
    askBanners,
    errorBanners: visibleTexts(root, '.chat-send-error, [role="alert"]'),
    notices: visibleTexts(root, ".notice"),
    newChatAvailable: findNewChat(root) !== null
  };
}

async function waitFor<T>(check: () => T | null | false, timeoutMs: number, sleep: (ms: number) => Promise<void>, now: () => number): Promise<T | null> {
  const deadline = now() + timeoutMs;
  while (true) {
    const value = check();
    if (value) return value;
    if (now() >= deadline) return null;
    await sleep(POLL_MS);
  }
}

export async function driveChatSubmit(deps: PanelDevTestCommandDeps, payload: Record<string, unknown> = {}): Promise<PanelDevTestResult> {
  const prompt = typeof payload.prompt === "string" ? payload.prompt : "";
  if (!prompt.trim()) return { ok: false, submitted: false, error: "missing_prompt" };
  const sleep = deps.sleep ?? defaultSleep;
  const now = deps.now ?? (() => Date.now());
  const waitComposer = () => waitFor(() => {
    const el = deps.root.querySelector<HTMLTextAreaElement>(COMPOSER_SEL);
    return el && !el.disabled ? el : null;
  }, deps.composerWaitMs ?? 10_000, sleep, now);
  deps.showChatTab();
  const chatTab = deps.root.querySelector<HTMLButtonElement>("#panelTab-chat");
  if (chatTab && chatTab.getAttribute("aria-selected") !== "true") chatTab.click();
  let box = await waitComposer();
  if (!box) return { ok: false, submitted: false, error: "composer_unavailable", panel_ui_state: readChatUiState(deps) };
  let freshThreadTriggered = false;
  if (payload.freshThread !== false) {
    const newChat = findNewChat(deps.root);
    if (newChat) {
      newChat.click();
      freshThreadTriggered = true;
      await sleep(Math.min(100, deps.freshThreadWaitMs ?? 5_000));
      await waitFor(() => {
        const cur = deps.root.querySelector<HTMLButtonElement>(NEW_CHAT_SEL);
        return cur === null || cur.hidden || !cur.disabled;
      }, deps.freshThreadWaitMs ?? 5_000, sleep, now);
      box = await waitComposer();
      if (!box) return { ok: false, submitted: false, error: "composer_unavailable_after_new_chat", freshThreadTriggered, panel_ui_state: readChatUiState(deps) };
    }
  }
  setNativeValue(box, prompt);
  let send = await waitFor(() => {
    const btn = deps.root.querySelector<HTMLButtonElement>(SEND_SEL);
    return btn && !btn.disabled ? btn : null;
  }, deps.sendWaitMs ?? 5_000, sleep, now);
  if (!send && deps.fillComposer) {
    deps.fillComposer(prompt);
    const retry = deps.root.querySelector<HTMLButtonElement>(SEND_SEL);
    if (retry && !retry.disabled) send = retry;
  }
  if (!send) return { ok: false, submitted: false, error: "send_button_disabled", freshThreadTriggered, panel_ui_state: readChatUiState(deps) };
  send.click();
  return { ok: true, submitted: true, freshThreadTriggered, panel_ui_state: readChatUiState(deps) };
}

export async function handlePanelDevTestCommand(deps: PanelDevTestCommandDeps, message: PanelDevTestRequest): Promise<PanelDevTestResult> {
  if (message.command === "read_chat_ui") return { ok: true, panel_ui_state: readChatUiState(deps) };
  if (message.command === "chat_submit") return await driveChatSubmit(deps, message.payload ?? {});
  return { ok: false, error: `unknown_panel_command:${message.command}` };
}

export function mountPanelDevTestBridge(deps: PanelDevTestCommandDeps & { readonly surface: PanelDevTestSurface }): () => void {
  const runtime = (globalThis as { chrome?: typeof chrome }).chrome?.runtime;
  if (!runtime?.connect) return () => undefined;
  let disposed = false;
  let port: chrome.runtime.Port | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const connect = (): void => {
    if (disposed) return;
    const next = runtime.connect({ name: PANEL_DEV_TEST_PORT_NAME });
    port = next;
    try {
      next.postMessage({ type: "dev_test.panel_ready", surface: deps.surface });
    } catch {
      return;
    }
    next.onMessage.addListener((raw: unknown) => {
      const msg = raw as Partial<PanelDevTestRequest> | null;
      if (!msg || msg.type !== "dev_test.request" || typeof msg.requestId !== "string" || typeof msg.command !== "string") return;
      void handlePanelDevTestCommand(deps, msg as PanelDevTestRequest)
        .catch((error: unknown) => ({ ok: false, error: error instanceof Error ? error.message : String(error) }))
        .then((result) => {
          if (port !== next) return;
          try {
            next.postMessage({ type: "dev_test.response", requestId: msg.requestId, result });
          } catch {
            /* best-effort: panel port closed before response could be posted */
          }
        });
    });
    next.onDisconnect.addListener(() => {
      if (port === next) port = undefined;
      if (disposed || timer !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined;
        connect();
      }, RECONNECT_MS);
    });
  };
  const onPageHide = (): void => {
    disposed = true;
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    port?.disconnect();
    port = undefined;
  };
  globalThis.addEventListener?.("pagehide", onPageHide);
  connect();
  return () => {
    globalThis.removeEventListener?.("pagehide", onPageHide);
    onPageHide();
  };
}
