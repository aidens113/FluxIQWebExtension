// The extension's offline queue: Core's outbox over the extension's store, bound
// by the storage it lives in (`./byte-budget.ts`) and never by how many events
// were recorded while FluxIQ was unreachable. Whatever the bytes make it drop is
// declared in its loss record, which the next flush reports.

import { ClientGatewayOutbox, type ClientGatewayStorageArea } from "@fluxiq/client-gateway-websocket";
import { extensionOutboxByteBudget } from "./byte-budget";
import { extensionOutboxStore } from "./store";

export function extensionOutbox(area: ClientGatewayStorageArea, options: { onRepaired?: (fields: string[]) => void } = {}): ClientGatewayOutbox {
  // Core's outbox counts entries unless it is given a count; every countable one is no count.
  return new ClientGatewayOutbox(extensionOutboxStore(area, options), { limit: Number.MAX_SAFE_INTEGER, byteBudget: extensionOutboxByteBudget() });
}
