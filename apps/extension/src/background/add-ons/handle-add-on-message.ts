// The add-on API's one entry: `chrome.runtime.onMessageExternal`. It is a separate listener with its
// own closed message set and never reaches `handleRuntimeMessage`, so an add-on can reach nothing the
// panel can. Refusals reply `{ ok: false, code }`; nothing here throws.

import { ADD_ON_MESSAGES } from "./messages";
import { addOnStorage } from "./storage";
import { applyNeedOutcome } from "./apply-need-outcome";
import { handleHello } from "./handle-hello";
import { parseAddOnMessage } from "./parse-add-on-message";
import { refuse, type AddOnRefusal } from "./refusal";
import type { AddOnHelloReply } from "./hello-reply";

export async function handleAddOnMessage(message: unknown, sender: chrome.runtime.MessageSender): Promise<AddOnHelloReply | AddOnRefusal | { ok: true }> {
  try {
    if (typeof sender.id !== "string" || sender.id === chrome.runtime.id || sender.tab !== undefined) return refuse("sender_not_allowed");
    const parsed = parseAddOnMessage(message);
    if ("ok" in parsed) return parsed;
    if (parsed.type === ADD_ON_MESSAGES.hello) return await handleHello(sender.id, parsed);

    const record = (await addOnStorage.read()).find((r) => r.addOnId === sender.id);
    if (!record || record.status === "pending") return refuse("consent_required");
    if (record.status === "revoked") return refuse("revoked");
    return applyNeedOutcome(record, parsed);
  } catch {
    return refuse("invalid_message");
  }
}
