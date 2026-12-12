import type { ClientGatewayDatasetCaptureAck, ClientGatewayDatasetCaptureGrant, ClientGatewayDatasetCaptureRequest } from "@fluxiq/contracts/client-gateway";
import { CONTENT_DATASET_CAPTURE, type ContentDatasetCaptureContext } from "../../../shared/dataset-capture";

type Listener = (message: unknown, sender: chrome.runtime.MessageSender, respond: (value: ClientGatewayDatasetCaptureAck) => void) => boolean | void;
type Held = { context: ContentDatasetCaptureContext; sessionId: string; sendTurn: Promise<void>; tabId?: number; frameId?: number; documentId?: string };
type Pending = { commandId: string; operation: ClientGatewayDatasetCaptureRequest["operation"]; resolve(ack: ClientGatewayDatasetCaptureAck): void };
type Navigation = (target: { tabId: number; frameId: number }) => void;

/** Routes pipelined acknowledged parts in arrival order from the exact dispatched document to its live gateway session. */
export class DatasetCaptureCommands {
  private readonly commands = new Map<string, Held>();
  private readonly pending = new Map<string, Pending>();
  private listening = false;
  constructor(private readonly ports: { sessionId(): string | undefined; send(request: ClientGatewayDatasetCaptureRequest): Promise<void>; extensionId?(): string | undefined; events?: { addListener(listener: Listener): void; removeListener(listener: Listener): void }; navigation?: { addListener(listener: Navigation): void; removeListener(listener: Navigation): void }; token?(): string }) {}
  private readonly navigated: Navigation = (target) => {
    for (const [commandId, held] of [...this.commands]) {
      if (held.tabId === target.tabId && (target.frameId === 0 || held.frameId === target.frameId)) this.end(commandId);
    }
  };
  private readonly listener: Listener = (value, sender, respond) => {
    if (typeof value !== "object" || value === null || (value as { type?: unknown }).type !== CONTENT_DATASET_CAPTURE) return false;
    const message = value as { token?: unknown; request?: ClientGatewayDatasetCaptureRequest };
    const request = message.request;
    if (!request || typeof request.requestId !== "string" || typeof request.commandId !== "string" || !["begin", "append", "finish", "fail"].includes(request.operation)) return false;
    const held = this.commands.get(request.commandId);
    const ownId = this.ports.extensionId?.() ?? globalThis.chrome?.runtime?.id;
    if (!held || held.tabId === undefined || held.frameId === undefined || !ownId || sender.id !== ownId || message.token !== held.context.token || sender.tab?.id !== held.tabId || sender.frameId !== held.frameId || (held.documentId !== undefined && sender.documentId !== held.documentId) || this.ports.sessionId() !== held.sessionId) {
      respond(refused(request, "capture.not_authorized"));
      return true;
    }
    if (this.pending.has(request.requestId)) {
      respond(refused(request, "capture.conflict"));
      return true;
    }
    const pending = new Promise<ClientGatewayDatasetCaptureAck>((resolve) => this.pending.set(request.requestId, { commandId: request.commandId, operation: request.operation, resolve }));
    held.sendTurn = held.sendTurn.then(() => {
      if (this.commands.get(request.commandId) !== held || this.ports.sessionId() !== held.sessionId) throw new Error("capture.interrupted");
      return this.ports.send(request);
    }).catch(/* best-effort: report a source-free send failure through the pending content acknowledgement. */ () => this.reject(request.requestId, "capture.interrupted"));
    void pending.then(respond);
    return true;
  };

  begin(commandId: string, grant: ClientGatewayDatasetCaptureGrant): void {
    const sessionId = this.ports.sessionId();
    if (!sessionId || !this.events()) throw new Error("capture.interrupted");
    if (this.commands.has(commandId)) throw new Error("capture.conflict");
    this.commands.set(commandId, { context: { grant, token: this.ports.token?.() ?? crypto.randomUUID() }, sessionId, sendTurn: Promise.resolve() });
    if (!this.listening) {
      this.events()?.addListener(this.listener);
      this.navigation()?.addListener(this.navigated);
      this.listening = true;
    }
  }
  context(commandId: string): ContentDatasetCaptureContext | undefined { return this.commands.get(commandId)?.context; }
  dispatched(commandId: string, target: { tabId: number; frameId: number; documentId?: string }): void {
    const held = this.commands.get(commandId);
    if (!held) return;
    if (held.tabId !== undefined) {
      if (held.tabId === target.tabId && held.frameId === target.frameId && held.documentId === target.documentId) return;
      this.end(commandId);
      throw new Error("capture.not_authorized");
    }
    if (target.documentId === undefined && !this.navigation()) {
      this.end(commandId);
      throw new Error("capture.not_authorized");
    }
    held.tabId = target.tabId;
    held.frameId = target.frameId;
    if (target.documentId !== undefined) held.documentId = target.documentId;
    else delete held.documentId;
  }
  acknowledged(ack: ClientGatewayDatasetCaptureAck): void {
    const pending = this.pending.get(ack.requestId);
    const held = pending && this.commands.get(pending.commandId);
    if (!pending || !held || this.ports.sessionId() !== held.sessionId || ack.commandId !== pending.commandId || ack.operation !== pending.operation) return;
    this.pending.delete(ack.requestId);
    pending.resolve(ack);
  }
  end(commandId: string): void {
    this.commands.delete(commandId);
    for (const [requestId, pending] of [...this.pending]) if (pending.commandId === commandId) this.reject(requestId, "capture.command_closed");
    if (this.commands.size === 0 && this.listening) {
      this.events()?.removeListener(this.listener);
      this.navigation()?.removeListener(this.navigated);
      this.listening = false;
    }
  }
  disconnect(): void { for (const commandId of [...this.commands.keys()]) this.end(commandId); }
  private reject(requestId: string, code: Extract<ClientGatewayDatasetCaptureAck, { ok: false }>["code"]): void {
    const pending = this.pending.get(requestId);
    if (!pending) return;
    this.pending.delete(requestId);
    pending.resolve({ requestId, commandId: pending.commandId, operation: pending.operation, ok: false, code });
  }
  private events() { return this.ports.events ?? globalThis.chrome?.runtime?.onMessage; }
  private navigation() { return this.ports.navigation ?? globalThis.chrome?.webNavigation?.onCommitted; }
}

function refused(request: ClientGatewayDatasetCaptureRequest, code: Extract<ClientGatewayDatasetCaptureAck, { ok: false }>["code"]): ClientGatewayDatasetCaptureAck { return { requestId: request.requestId, commandId: request.commandId, operation: request.operation, ok: false, code }; }
