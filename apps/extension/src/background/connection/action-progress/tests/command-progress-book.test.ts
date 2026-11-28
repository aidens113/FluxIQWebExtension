// Coverage of the worker's book of running commands (t1099): a page's progress
// message is forwarded to Core only for a command still running, only from the
// extension's own scripts, and only as Core's closed words; the worker's own
// waits are told through the entry's port; nothing is told for a command once
// its entry is closed, which the channel does just before the result.

import assert from "node:assert/strict";
import test from "node:test";
import type { ClientGatewayActionProgress } from "@fluxiq/contracts/client-gateway";
import { ACTION_PROGRESS_MESSAGE } from "../../../../shared/action-progress";
import { CommandProgressBook, type ProgressMessageEvents } from "..";

type Listener = Parameters<ProgressMessageEvents["addListener"]>[0];

const OWN_ID = "fluxiq-extension";

function setup(): { sent: ClientGatewayActionProgress[]; book: CommandProgressBook; listeners: Set<Listener>; deliver(message: unknown, senderId?: string): void } {
  const sent: ClientGatewayActionProgress[] = [];
  const listeners = new Set<Listener>();
  const events: ProgressMessageEvents = { addListener: (listener) => listeners.add(listener), removeListener: (listener) => listeners.delete(listener) };
  const book = new CommandProgressBook({ send: (progress) => sent.push(progress), extensionId: () => OWN_ID, events });
  const deliver = (message: unknown, senderId: string = OWN_ID): void => {
    for (const listener of listeners) listener(message, { id: senderId, tab: { id: 3 } as chrome.tabs.Tab, frameId: 0 });
  };
  return { sent, book, listeners, deliver };
}

test("a page's progress for a running command is forwarded as Core's contract", () => {
  const { sent, book, deliver } = setup();
  book.begin("cmd-7");
  deliver({ type: ACTION_PROGRESS_MESSAGE, commandId: "cmd-7", kind: "retrying", reason: "target_missing", seconds: 2 });
  deliver({ type: ACTION_PROGRESS_MESSAGE, commandId: "cmd-7", kind: "acting" });
  assert.deepEqual(sent, [
    { commandId: "cmd-7", kind: "retrying", reason: "target_missing", seconds: 2 },
    { commandId: "cmd-7", kind: "acting" }
  ]);
});

test("nothing is forwarded for a command whose result was sent, and the listener goes with the last command", () => {
  const { sent, book, listeners, deliver } = setup();
  book.begin("cmd-8");
  assert.equal(listeners.size, 1);
  book.end("cmd-8");
  assert.equal(listeners.size, 0);
  deliver({ type: ACTION_PROGRESS_MESSAGE, commandId: "cmd-8", kind: "acting" });
  assert.deepEqual(sent, []);
});

test("a message from another sender, for another command, or outside the closed words is dropped", () => {
  const { sent, book, deliver } = setup();
  book.begin("cmd-9");
  deliver({ type: ACTION_PROGRESS_MESSAGE, commandId: "cmd-9", kind: "acting" }, "another-extension");
  deliver({ type: ACTION_PROGRESS_MESSAGE, commandId: "cmd-other", kind: "acting" });
  deliver({ type: ACTION_PROGRESS_MESSAGE, commandId: "cmd-9", kind: "Loading the checkout page" });
  deliver({ type: ACTION_PROGRESS_MESSAGE, commandId: "cmd-9", kind: "page_loading", reason: "the cart page" });
  deliver({ type: ACTION_PROGRESS_MESSAGE, commandId: "cmd-9", kind: "site_pace", seconds: 2.5 });
  deliver({ type: "fluxiq.pageLoad.pace", commandId: "cmd-9", kind: "acting" });
  assert.deepEqual(sent, []);
});

test("the worker's own waits are told through the entry's port, and not after the entry closes", async () => {
  const { sent, book } = setup();
  const port = book.begin("cmd-10");
  const end = port.wait("site_pace", "rate_limited", 4_000);
  assert.deepEqual(sent, [{ commandId: "cmd-10", kind: "site_pace", reason: "rate_limited", seconds: 4 }]);
  book.end("cmd-10");
  end();
  port.wait("page_loading", "loading", 2_000);
  assert.equal(sent.length, 1, "the result ended every wait; no acting and no new wait after it");
});
