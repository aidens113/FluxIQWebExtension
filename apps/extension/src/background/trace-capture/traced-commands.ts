// The command ids Core asked this worker to trace, with each request's scope,
// noted from the raw server message and taken once, when the command's result is about to go out.
//
// The request rides in the command's `metadata`, which the gateway session's
// action mapping drops (it keeps only the fields an action has). The socket
// hands every server message to the channel's `handleMessage` before it
// dispatches the typed `execute_action` (`transport.ts` in
// `@fluxiq/client-gateway-websocket` emits `message` first), so the id is
// noted here before the command can start, and the action itself carries
// nothing new.
//
// A request belongs to its command: it is held while the command is handled
// (`begin` to `end`), however many others are, and goes with it. One noted for a
// message that never became a command (its action was refused as unreadable) goes
// when its connection closes; a command still being handled keeps its request
// across the close, because its result is queued and still owed its trace.

import type { ClientGatewayServerMessage } from "../../shared/protocol";
import { readTraceRequest } from "./read-trace-request";
import type { TraceRequest } from "./types";

export class TracedCommands {
  private readonly requests = new Map<string, TraceRequest>();
  private readonly handled = new Set<string>();

  /** Notes the command a server message carries when Core asked for it to be traced. */
  note(message: ClientGatewayServerMessage): void {
    if (message.type !== "server.execute_action") return;
    const { commandId, metadata } = message.payload;
    const request = readTraceRequest(metadata);
    if (typeof commandId !== "string" || request === undefined) return;
    this.requests.set(commandId, request);
  }

  /** The command is being handled now. Answers false for a repeat of one already being handled, which owns its own request. */
  begin(commandId: string): boolean {
    if (this.handled.has(commandId)) return false;
    this.handled.add(commandId);
    return true;
  }

  /** The command `begin` answered true for is over, its result sent or refused: nothing is kept for it. */
  end(commandId: string): void {
    this.handled.delete(commandId);
    this.requests.delete(commandId);
  }

  /** The connection closed: what was noted on it and never became a command goes. */
  connectionClosed(): void {
    for (const commandId of this.requests.keys()) {
      if (!this.handled.has(commandId)) this.requests.delete(commandId);
    }
  }

  /** The command's trace request when it was asked to be traced, at most once per noting; `undefined` otherwise. */
  take(commandId: string): TraceRequest | undefined {
    const request = this.requests.get(commandId);
    this.requests.delete(commandId);
    return request;
  }
}
