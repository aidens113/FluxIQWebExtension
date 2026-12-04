// The extension's offline queue: Core's outbox over the extension's store, bound
// by the storage it lives in (`./byte-budget.ts`) and never by how many events
// were recorded while FluxIQ was unreachable. Whatever the bytes make it drop is
// declared in its loss record, which the next flush reports.
//
// An entry is measured as the storage counts it: its JSON, plus the key it is
// stored under and the size recorded beside it (`./store.ts` keeps each entry
// under its own key), so a queue of many small events fills its budget when the
// storage area says so and not after.

import { ClientGatewayOutbox, clientGatewayOutboxEntryBytes, type ClientGatewayStorageArea } from "@fluxiq/client-gateway-websocket";
import { extensionOutboxByteBudget } from "./byte-budget";
import { extensionOutboxStore } from "./store";

// What one stored entry takes beside its own JSON: its key (`fluxiq.outbox.entry.` and up to 16 digits) and the
// `"bytes"` field with its digits.
const STORED_ENTRY_OVERHEAD = 64;

export function extensionOutbox(area: ClientGatewayStorageArea, options: { onRepaired?: (fields: string[]) => void } = {}): ClientGatewayOutbox {
  // No entry count: Core's outbox has none unless it is given one.
  return new ClientGatewayOutbox(extensionOutboxStore(area, options), {
    byteBudget: extensionOutboxByteBudget(),
    measure: (entry) => clientGatewayOutboxEntryBytes(entry) + STORED_ENTRY_OVERHEAD
  });
}
