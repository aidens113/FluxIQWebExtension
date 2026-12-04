// Where the extension keeps its offline queue, in a session-long storage area
// -- `chrome.storage.session`, which survives a service-worker restart and is
// forgotten when the browser closes, or worker memory in a browser without it
// (`../in-flight/record-area.ts`). Never `chrome.storage.local`: queued page
// data must not outlive the browser session that recorded it.
//
// The queue's head (its lineage, its loss record and the count of what it
// holds) is one small value under `fluxiq.outbox`, and each queued message is
// its own value under `fluxiq.outbox.entry.<number>`. Queueing a message reads
// the head by its key and writes the head and that one entry in one `set`, so
// an event recorded after hours offline costs what the first one cost. Only a
// read of every entry (a flush, a step removed, a result looked up) reads the
// area whole.
//
// Every read goes through the saved-state readers, so a head or an entry of
// the wrong shape is repaired or removed, written back, and reported by field
// name, never thrown from the send that queued behind it.

import type { ClientGatewayOutboxNumbered, ClientGatewayOutboxStore, ClientGatewayStorageArea } from "@fluxiq/client-gateway-websocket";
import { readSavedOutboxEntry, readSavedOutboxHead } from "../../saved-state";

const HEAD_KEY = "fluxiq.outbox";
const ENTRY_KEY_PREFIX = "fluxiq.outbox.entry.";

export function extensionOutboxStore(
  area: ClientGatewayStorageArea,
  options: { onRepaired?: (fields: string[]) => void } = {}
): ClientGatewayOutboxStore {
  return {
    async head() {
      const reading = readSavedOutboxHead((await area.get([HEAD_KEY]))[HEAD_KEY]);
      if (reading.repaired.length > 0) {
        options.onRepaired?.(reading.repaired);
        await area.set({ [HEAD_KEY]: reading.value });
      }
      return reading.value;
    },
    async entry(sequence) {
      const key = entryKey(sequence);
      const stored = (await area.get([key]))[key];
      if (stored === undefined) return undefined;
      const reading = readSavedOutboxEntry(stored);
      if (reading.value === undefined) {
        options.onRepaired?.(reading.repaired);
        await area.remove(key);
      }
      return reading.value;
    },
    async entries() {
      const found: ClientGatewayOutboxNumbered[] = [];
      const unreadable: string[] = [];
      for (const [key, stored] of Object.entries(await area.get(null))) {
        const sequence = entrySequence(key);
        if (sequence === undefined) continue;
        const entry = readSavedOutboxEntry(stored).value;
        if (entry === undefined) unreadable.push(key);
        else found.push({ sequence, entry });
      }
      if (unreadable.length > 0) {
        options.onRepaired?.(["outbox.entries"]);
        await area.remove(unreadable);
      }
      return found.sort((left, right) => left.sequence - right.sequence);
    },
    async write(head, added) {
      await area.set(added ? { [HEAD_KEY]: head, [entryKey(added.sequence)]: added.entry } : { [HEAD_KEY]: head });
    },
    async remove(sequences) {
      if (sequences.length > 0) await area.remove(sequences.map(entryKey));
    }
  };
}

function entryKey(sequence: number): string {
  return ENTRY_KEY_PREFIX + sequence;
}

/** The number an entry key was written under; `undefined` for any other key, the head's included. */
function entrySequence(key: string): number | undefined {
  if (!key.startsWith(ENTRY_KEY_PREFIX)) return undefined;
  const digits = key.slice(ENTRY_KEY_PREFIX.length);
  return /^\d+$/.test(digits) && Number.isSafeInteger(Number(digits)) ? Number(digits) : undefined;
}
