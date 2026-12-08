// Where add-on consent is kept: its own key in `chrome.storage.local`, not the settings object,
// whose readers drop unknown keys. Validated on every read; a damaged value reads as no add-ons.

import type { AddOnRecord } from "./record";
import { isAddOnRecords } from "./is-add-on-records";

const STORAGE_KEY = "fluxiq.addOns";

/** Writes run one after another, so two messages never overwrite each other's change. */
let queue: Promise<unknown> = Promise.resolve();

async function readNow(): Promise<AddOnRecord[]> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const value: unknown = stored[STORAGE_KEY];
  return isAddOnRecords(value) ? value : [];
}

export const addOnStorage = {
  read: readNow,
  /** Read, change and write the records as one step, and return what `change` returns. */
  update<T>(change: (records: AddOnRecord[]) => T): Promise<T> {
    const run = queue.then(async () => {
      const records = await readNow();
      const result = change(records);
      await chrome.storage.local.set({ [STORAGE_KEY]: records });
      return result;
    });
    queue = run.then(() => undefined, () => undefined);
    return run;
  }
};
