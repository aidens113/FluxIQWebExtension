// Reads and validates Chrome Enterprise managed policy (`chrome.storage.managed`)
// without failing in browsers or contexts where managed storage is absent.

export const MANAGED_POLICY_KEYS = [
  "gatewayUrl",
  "coreApiUrl",
  "enrolmentTicket",
  "clientId",
  "autoReconnect"
] as const;

export type ManagedPolicy = {
  readonly gatewayUrl: string;
  readonly coreApiUrl: string;
  readonly enrolmentTicket: string;
  readonly clientId?: string | undefined;
  readonly autoReconnect: boolean;
};

export type ManagedStorageArea = {
  readonly get: (keys: string[]) => Promise<Record<string, unknown>>;
};

export type ManagedPolicyReadResult =
  | { readonly status: "unavailable"; readonly reason: string }
  | { readonly status: "empty_or_invalid" }
  | { readonly status: "ready"; readonly policy: ManagedPolicy };

const GATEWAY_PROTOCOLS = ["ws:", "wss:"] as const;
const CORE_API_PROTOCOLS = ["http:", "https:"] as const;

/** Returns `chrome.storage.managed` when exposed by the browser, otherwise `undefined`. */
export function browserManagedStorage(): ManagedStorageArea | undefined {
  const storage = (globalThis as { chrome?: { storage?: { managed?: unknown } } }).chrome?.storage?.managed;
  if (!storage || typeof storage !== "object") return undefined;
  const candidate = storage as { get?: unknown };
  if (typeof candidate.get !== "function") return undefined;
  return candidate as ManagedStorageArea;
}

/** Parses and validates a raw managed-policy record; returns `undefined` if required fields are absent or invalid. */
export function parseManagedPolicy(raw: unknown): ManagedPolicy | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const record = raw as Record<string, unknown>;
  const gatewayUrl = validAddress(record.gatewayUrl, GATEWAY_PROTOCOLS);
  const coreApiUrl = validAddress(record.coreApiUrl, CORE_API_PROTOCOLS);
  const enrolmentTicket = nonEmptyString(record.enrolmentTicket);
  if (!gatewayUrl || !coreApiUrl || !enrolmentTicket) return undefined;
  if (record.clientId !== undefined && typeof record.clientId !== "string") return undefined;
  if (record.autoReconnect !== undefined && typeof record.autoReconnect !== "boolean") return undefined;
  const clientId = typeof record.clientId === "string" ? nonEmptyString(record.clientId) : undefined;
  const autoReconnect = record.autoReconnect ?? true;
  return {
    gatewayUrl,
    coreApiUrl,
    enrolmentTicket,
    autoReconnect,
    ...(clientId !== undefined ? { clientId } : {})
  };
}

/** Reads managed policy defensively, turning absent, throwing, or malformed managed storage into a non-fatal status. */
export async function readManagedPolicy(
  area: ManagedStorageArea | undefined = browserManagedStorage()
): Promise<ManagedPolicyReadResult> {
  if (!area?.get) return { status: "unavailable", reason: "managed_storage_unavailable" };
  let raw: unknown;
  try {
    raw = await area.get([...MANAGED_POLICY_KEYS]);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { status: "unavailable", reason: reason || "managed_storage_error" };
  }
  const policy = parseManagedPolicy(raw);
  if (!policy) return { status: "empty_or_invalid" };
  return { status: "ready", policy };
}

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function validAddress(value: unknown, protocols: readonly string[]): string | undefined {
  const trimmed = nonEmptyString(value);
  if (!trimmed) return undefined;
  return isAddressWithProtocol(trimmed, protocols) ? trimmed : undefined;
}

function isAddressWithProtocol(value: string, protocols: readonly string[]): boolean {
  try {
    const parsed = new URL(value);
    if (!protocols.includes(parsed.protocol) || parsed.hostname.length === 0) return false;
    const prefix = `${parsed.protocol}//`;
    return value.startsWith(prefix) && !value.slice(prefix.length).startsWith("/");
  } catch (error) {
    if (error instanceof TypeError) return false;
    throw error;
  }
}
