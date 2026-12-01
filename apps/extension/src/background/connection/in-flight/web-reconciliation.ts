// The extension's in-flight command reconciliation (plan B3, Core C8): Core's
// `ClientGatewayCommandReconciliation` -- the record written before a command
// goes to a page, the report of one an earlier worker lost, the answer to a
// repeated id and to Core asking what became of one -- with this domain's
// facts handed in:
//
//  - which acts commit (`webAutomationActionCommits`): a lost committing act
//    is reported `unknown`, any other an `unacted` failure
//    (`webAutomationInterruptedActionResult`);
//  - what a late copy of a command answered `not_seen` is refused with
//    (`webAutomationNotSeenActionResult`).
//
// The records, the ids received and the sessions held live in a session-long
// storage area (`./record-area.ts`), under Core's default keys --
// `fluxiq.inFlight.` and `fluxiq.commandSeen.`, the ones earlier builds wrote,
// and `fluxiq.sessionHeld.` -- so a worker started by an upgrade still finds
// what the one before it kept. A record's place is the tab and document the
// command went to (`./frame-document.ts`); it never holds a value the command
// carried or a page address.
//
// What is kept of a command lives until Core retires it
// (`server.retire_commands`) or declares it will never ask about it
// (`server.outstanding_commands`), with no count and no timer. The browser
// vouches that a command never reached it only for a session its own storage
// recorded: session storage is emptied when the browser closes, so an emptied
// or new area vouches for nothing, and a command on any other session is
// answered `unknown`, with whether its act can be lasting. A session on which
// a command could not be recorded is no longer vouched for either.

import {
  ClientGatewayCommandReconciliation,
  ClientGatewayInFlightRecordStore,
  ClientGatewaySeenCommandStore,
  type ClientGatewayCommandReconciliationDeps,
  type ClientGatewayStorageArea
} from "@fluxiq/client-gateway-websocket";
import {
  webAutomationActionCommits,
  webAutomationInterruptedActionResult,
  webAutomationNotSeenActionResult
} from "@fluxiq-web-extension/domain/client";

/**
 * A reconciliation over `area`. `queuedResult` reads the offline queue
 * (`GatewaySession.queuedActionResult`); `send` sends a result as
 * `client.action_result`, or queues it while the socket is down. `acknowledge`
 * sends `client.commands_forgotten` once a retirement or declaration is applied.
 */
export function webCommandReconciliation(
  deps: Pick<ClientGatewayCommandReconciliationDeps, "queuedResult" | "send" | "acknowledge" | "now"> & { readonly area: ClientGatewayStorageArea }
): ClientGatewayCommandReconciliation {
  return new ClientGatewayCommandReconciliation({
    store: new ClientGatewayInFlightRecordStore(deps.area),
    seen: new ClientGatewaySeenCommandStore(deps.area),
    queuedResult: deps.queuedResult,
    send: deps.send,
    ...(deps.acknowledge === undefined ? {} : { acknowledge: deps.acknowledge }),
    commits: (actionType, parameters) => webAutomationActionCommits(actionType, parameters),
    interruptedResult: (record, completedAt) => webAutomationInterruptedActionResult(record, completedAt),
    notSeenResult: (commandId, at) => webAutomationNotSeenActionResult(commandId, at),
    ...(deps.now === undefined ? {} : { now: deps.now })
  });
}
