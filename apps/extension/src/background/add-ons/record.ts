import type { AddOnCapability } from "./capability";

export type AddOnStatus = "pending" | "active" | "revoked";

/** One add-on's consent record, kept under `fluxiq.addOns` in `chrome.storage.local`. */
export type AddOnRecord = {
  addOnId: string;
  name: string;
  publisher: string;
  version: string;
  apiVersion: number;
  requested: AddOnCapability[];
  granted: AddOnCapability[];
  status: AddOnStatus;
  /** Lower first when offers go out. */
  order: number;
  /** How long this add-on has to answer an offer. */
  deadlineMs: number;
  firstSeenAt: number;
  decidedAt: number | null;
};
