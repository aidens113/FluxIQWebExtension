// SHA-256 digest helper and local storage persistence for consumed managed
// enrolment tickets so raw one-time tickets are never persisted to disk.

import { STORAGE_KEYS } from "../../shared/constants";

export type ManagedDigestStorage = {
  readonly read: () => Promise<string | undefined>;
  readonly write: (digest: string) => Promise<void>;
};

/** Computes the lowercase hex SHA-256 digest of a managed enrolment ticket using Web Crypto. */
export async function computeTicketDigest(ticket: string): Promise<string> {
  const encoded = new Uint8Array(new TextEncoder().encode(ticket));
  const hash = await crypto.subtle.digest("SHA-256", encoded);
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Reads and writes `fluxiq.managedTicketDigest` in `chrome.storage.local`. */
export function chromeManagedDigestStorage(): ManagedDigestStorage {
  return {
    read: async () => {
      const stored = await chrome.storage.local.get(STORAGE_KEYS.managedTicketDigest);
      const value = stored[STORAGE_KEYS.managedTicketDigest];
      return typeof value === "string" && value.length > 0 ? value : undefined;
    },
    write: async (digest) => {
      await chrome.storage.local.set({ [STORAGE_KEYS.managedTicketDigest]: digest });
    }
  };
}
