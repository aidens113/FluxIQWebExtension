// The running commands whose waits are told to Core (t1099, `client.action_progress`).
//
// A command opens an entry when it starts and closes it just before its
// `client.action_result` is sent: Core's result ends every wait, so nothing is
// told after it. The worker's own waits are told through the entry's port
// (`shared/action-progress/`), debounced there. A page's are debounced in the
// page (`content/action-runtime/progress/`) and arrive as a runtime message
// carrying the command id it was sent; they are forwarded as they are, read as
// Core's closed words, only from this extension's own scripts, and only while
// that command is open. What leaves is never page data: a kind, a reason and a
// whole number of seconds.

import type { ClientGatewayActionProgress } from "@fluxiq/contracts/client-gateway";
import { ActionProgressWaits, readActionProgressMessage, type ActionProgressPort, type ActionProgressTimers } from "../../../shared/action-progress";

/** The runtime message event the book listens on; `chrome.runtime.onMessage` by default, tests pass their own. */
export type ProgressMessageEvents = {
  addListener(listener: ProgressListener): void;
  removeListener(listener: ProgressListener): void;
};

type ProgressListener = (message: unknown, sender: chrome.runtime.MessageSender) => boolean | void;

export type CommandProgressBookDeps = {
  /** Sends one progress message to Core. Must not throw; a failed send is the wait untold. */
  send(progress: ClientGatewayActionProgress): void;
  /** The extension's own id, which a forwarded page message must come from. */
  extensionId?: () => string | undefined;
  events?: ProgressMessageEvents | undefined;
  timers?: ActionProgressTimers;
};

export class CommandProgressBook {
  private readonly open = new Map<string, ActionProgressWaits>();
  private readonly events: ProgressMessageEvents | undefined;
  private listening = false;
  private readonly listener: ProgressListener = (message, sender) => {
    const progress = readActionProgressMessage(message);
    if (progress === undefined || !this.open.has(progress.commandId)) return false;
    if (sender.id === undefined || sender.id !== this.extensionId()) return false;
    this.deps.send(progress);
    return false;
  };

  constructor(private readonly deps: CommandProgressBookDeps) {
    this.events = "events" in deps ? deps.events : runtimeMessages();
  }

  /** Opens the command's entry and answers the port its worker-side waits are told through. */
  begin(commandId: string): ActionProgressPort {
    this.open.get(commandId)?.close();
    const waits = new ActionProgressWaits(commandId, (progress) => this.deps.send(progress), this.deps.timers);
    this.open.set(commandId, waits);
    this.listen();
    return waits;
  }

  /** Closes the command's entry: nothing more is told for it, from the worker or its page. Safe to call more than once. */
  end(commandId: string): void {
    this.open.get(commandId)?.close();
    this.open.delete(commandId);
    if (this.open.size === 0) this.unlisten();
  }

  private extensionId(): string | undefined {
    return this.deps.extensionId === undefined ? runtimeId() : this.deps.extensionId();
  }

  private listen(): void {
    if (this.listening || this.events === undefined) return;
    this.listening = true;
    this.events.addListener(this.listener);
  }

  private unlisten(): void {
    if (!this.listening || this.events === undefined) return;
    this.listening = false;
    this.events.removeListener(this.listener);
  }
}

/** The worker's own message event, where the runtime has one. */
function runtimeMessages(): ProgressMessageEvents | undefined {
  const runtime = (globalThis as { chrome?: { runtime?: { onMessage?: ProgressMessageEvents } } }).chrome?.runtime;
  return runtime?.onMessage && typeof runtime.onMessage.addListener === "function" ? runtime.onMessage : undefined;
}

function runtimeId(): string | undefined {
  return (globalThis as { chrome?: { runtime?: { id?: string } } }).chrome?.runtime?.id;
}
