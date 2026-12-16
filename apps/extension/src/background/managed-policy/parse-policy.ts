// Reads and validates Chrome Enterprise managed policy (`chrome.storage.managed`)
// without failing in browsers or contexts where managed storage is absent.

export const MANAGED_POLICY_KEYS = [
  "gatewayUrl",
  "coreApiUrl",
  "enrolmentTicket",
  "clientId",
  "autoReconnect",
  "disablePageWorldHooks"
] as const;

export type ManagedPolicy = {
  readonly gatewayUrl: string;
  readonly coreApiUrl: string;
  readonly enrolmentTicket: string;
  readonly clientId?: string | undefined;
  readonly autoReconnect: boolean;
  readonly disablePageWorldHooks: boolean;
};

export type ManagedStorageArea = {
  readonly get: (keys: string[]) => Promise<Record<string, unknown>>;
};

export type ManagedPolicyReadResult =
  | { readonly status: "unavailable"; readonly reason: string }
  | { readonly status: "empty_or_invalid" }
  | { readonly status: "ready"; readonly policy: ManagedPolicy };

export type ManagedPageWorldPolicyResult =
  | { readonly status: "unavailable"; readonly reason: string }
  | { readonly status: "ready"; readonly disablePageWorldHooks: boolean };

export type ManagedStorageReadOptions = {
  readonly timeoutMs?: number | undefined;
  readonly onLateSettle?: (() => void) | undefined;
};

/**
 * Maximum time startup waits for Chromium's `chrome.storage.managed.get()` to
 * settle before proceeding as unavailable. In unmanaged Chromium profiles where
 * `storage.managed_schema` is declared without pushed enterprise policies,
 * Chromium's ManagedValueStoreCache can leave `get()` pending indefinitely.
 * If the promise settles later with policy keys, `onLateSettle` triggers sync.
 */
export const MANAGED_STORAGE_READ_TIMEOUT_MS = 500;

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
  if (record.disablePageWorldHooks !== undefined && typeof record.disablePageWorldHooks !== "boolean") return undefined;
  const clientId = typeof record.clientId === "string" ? nonEmptyString(record.clientId) : undefined;
  const autoReconnect = record.autoReconnect ?? true;
  const disablePageWorldHooks = record.disablePageWorldHooks ?? false;
  return {
    gatewayUrl,
    coreApiUrl,
    enrolmentTicket,
    autoReconnect,
    disablePageWorldHooks,
    ...(clientId !== undefined ? { clientId } : {})
  };
}

/**
 * Parses `disablePageWorldHooks` from a raw managed-policy object without
 * requiring auto-enrolment fields (`gatewayUrl`, `coreApiUrl`, `enrolmentTicket`).
 */
export function parseDisablePageWorldHooks(raw: unknown): boolean {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  return (raw as Record<string, unknown>).disablePageWorldHooks === true;
}

/**
 * Reads only `disablePageWorldHooks` from `chrome.storage.managed` so managed
 * suppression applies even when auto-enrolment fields are absent or invalid.
 */
export async function readManagedPageWorldPolicy(
  area: ManagedStorageArea | undefined = browserManagedStorage(),
  options?: ManagedStorageReadOptions
): Promise<ManagedPageWorldPolicyResult> {
  const fetched = await readManagedStorageKeys(area, ["disablePageWorldHooks"], options);
  if (!fetched.ok) return { status: "unavailable", reason: fetched.reason };
  return { status: "ready", disablePageWorldHooks: parseDisablePageWorldHooks(fetched.raw) };
}

/** Reads managed policy defensively, turning absent, throwing, unresponsive, or malformed managed storage into a non-fatal status. */
export async function readManagedPolicy(
  area: ManagedStorageArea | undefined = browserManagedStorage(),
  options?: ManagedStorageReadOptions
): Promise<ManagedPolicyReadResult> {
  const fetched = await readManagedStorageKeys(area, [...MANAGED_POLICY_KEYS], options);
  if (!fetched.ok) return { status: "unavailable", reason: fetched.reason };
  const policy = parseManagedPolicy(fetched.raw);
  if (!policy) return { status: "empty_or_invalid" };
  return { status: "ready", policy };
}

async function readManagedStorageKeys(
  area: ManagedStorageArea | undefined,
  keys: readonly string[],
  options?: ManagedStorageReadOptions
): Promise<{ readonly ok: true; readonly raw: unknown } | { readonly ok: false; readonly reason: string }> {
  if (!area?.get) return { ok: false, reason: "managed_storage_unavailable" };
  let pending: Promise<Record<string, unknown>>;
  try {
    pending = Promise.resolve(area.get([...keys]));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, reason: reason || "managed_storage_error" };
  }

  const timeoutMs = options?.timeoutMs ?? MANAGED_STORAGE_READ_TIMEOUT_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;

  const outcome = await new Promise<{ readonly ok: true; readonly raw: unknown } | { readonly ok: false; readonly reason: string }>((resolve) => {
    timer = setTimeout(() => {
      timedOut = true;
      resolve({ ok: false, reason: "managed_storage_unresponsive" });
    }, timeoutMs);

    pending.then(
      (raw) => {
        if (timer !== undefined) clearTimeout(timer);
        if (!timedOut) {
          resolve({ ok: true, raw });
          return;
        }
        if (raw && typeof raw === "object" && Object.keys(raw).length > 0) {
          options?.onLateSettle?.();
        }
      },
      (error) => {
        if (timer !== undefined) clearTimeout(timer);
        if (!timedOut) {
          const reason = error instanceof Error ? error.message : String(error);
          resolve({ ok: false, reason: reason || "managed_storage_error" });
        }
      }
    );
  });

  return outcome;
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
