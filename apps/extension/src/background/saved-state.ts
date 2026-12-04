// Reading what the extension saved, when what it saved may be wrong.
//
// `chrome.storage.local`, and the session storage the offline queue lives in,
// hold whatever was last written: by this build, by an older one with a
// different shape, by a person poking at it in DevTools, or a write cut short. Read as a cast, a settings object whose `coreApiUrl` is not
// a string threw inside `readSettings`, every message to the background failed
// with the same TypeError, and nothing but reinstalling recovered.
//
// Each reader here takes the stored value as `unknown`, keeps each field that
// is well formed, puts the default in place of each that is not, and names what
// it replaced in `repaired`. The caller writes the repaired value back, so the
// next read is clean, and notes the repair where a problem report finds it. A
// stored pairing token that is not a string is dropped rather than repaired:
// there is no default token, and the browser pairs again.
//
// The direct-requests choice is read as the person stored it, like every other
// switch: it is read before Core's recording-capture policy is known, so
// clamping it here would overwrite a choice a later policy allows. Core's policy
// is applied where settings are used (`capture-policy/effective-settings.ts`),
// which keeps direct requests off under Core's default.

import {
  CLIENT_GATEWAY_OUTBOX_LOSS_REASONS,
  clientGatewayOutboxLossMerge,
  type ClientGatewayOutboxEntry,
  type ClientGatewayOutboxHead,
  type ClientGatewayOutboxHeld,
  type ClientGatewayOutboxLoss,
  type ClientGatewayOutboxLossReason
} from "@fluxiq/client-gateway-websocket";
import type { ClientGatewayClientMessage, FluxIQSession, FluxIQSettings } from "../shared/protocol";

export type SavedReading<T> = { value: T; repaired: string[] };

const SETTINGS_FLAGS = ["autoReconnect", "captureMutations", "captureInputValues", "captureSnapshots", "requestsEnabled"] as const;

export function readSavedSettings(stored: unknown, defaults: FluxIQSettings): SavedReading<FluxIQSettings> {
  if (stored === undefined) return { value: { ...defaults }, repaired: [] };
  if (!isRecord(stored)) return { value: { ...defaults }, repaired: ["settings"] };
  const repaired: string[] = [];
  const value: FluxIQSettings = { ...defaults };
  const gatewayUrl = stored.gatewayUrl;
  if (gatewayUrl !== undefined) {
    if (isAddress(gatewayUrl, ["ws:", "wss:"])) value.gatewayUrl = gatewayUrl;
    else repaired.push("gatewayUrl");
  }
  const coreApiUrl = stored.coreApiUrl;
  if (coreApiUrl !== undefined) {
    if (isAddress(coreApiUrl, ["http:", "https:"])) value.coreApiUrl = coreApiUrl;
    else repaired.push("coreApiUrl");
  }
  for (const flag of SETTINGS_FLAGS) {
    const storedFlag = stored[flag];
    if (storedFlag === undefined) continue;
    if (typeof storedFlag === "boolean") value[flag] = storedFlag;
    else repaired.push(flag);
  }
  // An old stored `humanness` is ignored: Core owns the person's starting humanness.
  return { value, repaired };
}

export function readSavedSession(stored: unknown, clientId: string): SavedReading<FluxIQSession | null> {
  if (stored === undefined || stored === null) return { value: null, repaired: [] };
  if (!isRecord(stored)) return { value: null, repaired: ["session"] };
  const repaired: string[] = [];
  const value: FluxIQSession = { clientId };
  if (stored.clientId !== undefined && typeof stored.clientId !== "string") repaired.push("session.clientId");
  else if (typeof stored.clientId === "string") value.clientId = stored.clientId;
  optionalString(stored, "token", repaired, (text) => { value.token = text; });
  optionalString(stored, "sessionId", repaired, (text) => { value.sessionId = text; });
  optionalString(stored, "serverUrl", repaired, (text) => { value.serverUrl = text; });
  if (stored.projectId === null) value.projectId = null;
  else optionalString(stored, "projectId", repaired, (text) => { value.projectId = text; });
  if (stored.connectedAt !== undefined) {
    if (typeof stored.connectedAt === "number" && Number.isFinite(stored.connectedAt)) value.connectedAt = stored.connectedAt;
    else repaired.push("session.connectedAt");
  }
  return { value, repaired };
}

/**
 * The offline queue's head (`connection/outbox/`): its lineage when that is a
 * non-blank string, the record of entries already lost, and the count of what
 * the queue holds. The loss record keeps each count under a reason Core names,
 * so the next flush still reports it. A count that is not four whole numbers
 * in order is dropped, and Core's outbox then counts the stored entries again.
 */
export function readSavedOutboxHead(stored: unknown): SavedReading<ClientGatewayOutboxHead> {
  if (stored === undefined) return { value: {}, repaired: [] };
  if (!isRecord(stored)) return { value: {}, repaired: ["outbox"] };
  const repaired: string[] = [];
  const value: ClientGatewayOutboxHead = {};
  if (typeof stored.lineage === "string" && stored.lineage.trim()) value.lineage = stored.lineage;
  else if (stored.lineage !== undefined) repaired.push("outbox.lineage");
  if (stored.lost !== undefined) {
    const lost = readableLoss(stored.lost);
    if (lost) value.lost = lost;
    if (!lost || !isSameLoss(lost, stored.lost)) repaired.push("outbox.lost");
  }
  if (stored.held !== undefined) {
    const held = readableHeld(stored.held);
    if (held) value.held = held;
    else repaired.push("outbox.held");
  }
  return { value, repaired };
}

/**
 * One entry of the offline queue: kept when its binding is whole (a lineage
 * string, a project and a recording that are each a string or `null`) and its
 * message still names its type. An entry missing either cannot be judged by a
 * flush, so it reads as `undefined` and is removed rather than sent under a
 * guessed owner; a recorded size that is not a byte count is dropped and
 * measured again.
 */
export function readSavedOutboxEntry(stored: unknown): SavedReading<ClientGatewayOutboxEntry | undefined> {
  return isOutboxEntry(stored) ? { value: withReadableBytes(stored), repaired: [] } : { value: undefined, repaired: ["outbox.entries"] };
}

export function readSavedClientId(stored: unknown): string | undefined {
  return typeof stored === "string" && stored.trim() ? stored : undefined;
}

function optionalString(stored: Record<string, unknown>, key: keyof FluxIQSession, repaired: string[], keep: (text: string) => void): void {
  const value = stored[key];
  if (value === undefined) return;
  if (typeof value === "string") keep(value);
  else repaired.push(`session.${key}`);
}

function isAddress(value: unknown, protocols: readonly string[]): value is string {
  if (typeof value !== "string") return false;
  try {
    return protocols.includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function isOutboxEntry(entry: unknown): entry is ClientGatewayOutboxEntry {
  if (!isRecord(entry) || !isRecord(entry.binding) || !isRecord(entry.message)) return false;
  const { session, projectId, recordingId } = entry.binding;
  return typeof session === "string"
    && (projectId === null || typeof projectId === "string")
    && (recordingId === null || typeof recordingId === "string")
    && typeof entry.message.type === "string";
}

/** An entry as stored, without a recorded size that is not a whole, non-negative byte count. */
function withReadableBytes(entry: ClientGatewayOutboxEntry): ClientGatewayOutboxEntry {
  if (entry.bytes === undefined || (Number.isSafeInteger(entry.bytes) && entry.bytes >= 0)) return entry;
  const { bytes: _bytes, ...rest } = entry;
  return rest;
}

/** The loss record's counts under the reasons Core names, recounted; `undefined` when none is readable. */
function readableLoss(stored: unknown): ClientGatewayOutboxLoss | undefined {
  if (!isRecord(stored) || !isRecord(stored.byReason)) return undefined;
  const byReason: Partial<Record<ClientGatewayOutboxLossReason, number>> = {};
  for (const reason of CLIENT_GATEWAY_OUTBOX_LOSS_REASONS) {
    const count = stored.byReason[reason];
    if (typeof count === "number" && Number.isSafeInteger(count) && count > 0) byReason[reason] = count;
  }
  return clientGatewayOutboxLossMerge({ count: 0, byReason });
}

/** The head's count when it is four whole, non-negative numbers with `first` no later than `next`. */
function readableHeld(stored: unknown): ClientGatewayOutboxHeld | undefined {
  if (!isRecord(stored)) return undefined;
  const { first, next, count, bytes } = stored;
  const whole = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
  return whole(first) && whole(next) && whole(count) && whole(bytes) && first <= next ? { first, next, count, bytes } : undefined;
}

function isSameLoss(lost: ClientGatewayOutboxLoss, stored: unknown): boolean {
  return isRecord(stored) && stored.count === lost.count && isRecord(stored.byReason) && Object.keys(stored.byReason).length === Object.keys(lost.byReason).length;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
