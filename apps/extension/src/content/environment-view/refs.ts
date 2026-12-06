export type ParsedEnvironmentRef = {
  readonly frameId: number;
  readonly token: string;
};

type FrameTokenState = {
  readonly tokens: WeakMap<Element, number>;
  nextToken: number;
};

const frameStates = new Map<number, FrameTokenState>();
const frameRegistry = new Map<number, Map<string, WeakRef<Element>>>();

function stateForFrame(frameId: number): FrameTokenState {
  const existing = frameStates.get(frameId);
  if (existing) return existing;
  const created: FrameTokenState = { tokens: new WeakMap<Element, number>(), nextToken: 0 };
  frameStates.set(frameId, created);
  return created;
}

function registryForFrame(frameId: number): Map<string, WeakRef<Element>> {
  const existing = frameRegistry.get(frameId);
  if (existing) return existing;
  const created = new Map<string, WeakRef<Element>>();
  frameRegistry.set(frameId, created);
  return created;
}

/**
 * Parses `<frameId>:<token>` into its frame number and token string.
 * Rejects malformed strings, negative or non-integer frame ids, and empty tokens.
 */
export function parseEnvironmentRef(ref: string): ParsedEnvironmentRef | undefined {
  if (typeof ref !== "string") return undefined;
  const separator = ref.indexOf(":");
  if (separator <= 0 || separator >= ref.length - 1) return undefined;
  const rawFrame = ref.slice(0, separator);
  const token = ref.slice(separator + 1);
  if (!/^(?:0|[1-9]\d*)$/u.test(rawFrame) || token.length === 0) return undefined;
  const frameId = Number(rawFrame);
  if (!Number.isSafeInteger(frameId) || frameId < 0) return undefined;
  return { frameId, token };
}

/** Assigns a stable-per-document token for `element` within `frameId` and records its live WeakRef. */
export function mintElementRef(element: Element, frameId = 0): string {
  const normalizedFrame = normalizeFrameId(frameId);
  const state = stateForFrame(normalizedFrame);
  let token = state.tokens.get(element);
  if (token === undefined) {
    state.nextToken += 1;
    token = state.nextToken;
    state.tokens.set(element, token);
  }
  const ref = `${normalizedFrame}:${token}`;
  registerEnvironmentRef(ref, element);
  return ref;
}

/** Stores a WeakRef for `ref` in the per-frame registry. */
export function registerEnvironmentRef(ref: string, element: Element): void {
  const parsed = parseEnvironmentRef(ref);
  if (!parsed) return;
  registryForFrame(parsed.frameId).set(ref, new WeakRef(element));
}

/** Prunes disconnected or collected entries in `frameId` before populating fresh capture refs. */
export function pruneFrameRegistry(frameId = 0): void {
  const registry = frameRegistry.get(normalizeFrameId(frameId));
  if (!registry) return;
  for (const [ref, weak] of registry) {
    const element = weak.deref();
    if (!element || !isElementConnected(element)) registry.delete(ref);
  }
}

/** Returns the live, connected `Element` previously recorded for `ref`, or `undefined`. */
export function resolveEnvironmentRef(ref: string): Element | undefined {
  const parsed = parseEnvironmentRef(ref);
  if (!parsed) return undefined;
  const registry = frameRegistry.get(parsed.frameId);
  if (!registry) return undefined;
  const weak = registry.get(ref);
  if (!weak) return undefined;
  const element = weak.deref();
  if (!element || !isElementConnected(element)) {
    registry.delete(ref);
    return undefined;
  }
  return element;
}

function normalizeFrameId(frameId: number): number {
  return Number.isSafeInteger(frameId) && frameId >= 0 ? frameId : 0;
}

function isElementConnected(element: Element): boolean {
  const connected = (element as Element & { isConnected?: unknown }).isConnected;
  if (typeof connected === "boolean") return connected;
  return true;
}
