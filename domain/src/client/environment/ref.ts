/** Parsed client-side environment node ref (`"<frameId>:<token>"`). */
export type ParsedEnvironmentRef = { readonly frameId: number; readonly token: string };

const FRAME_ID_PATTERN = /^(0|[1-9]\d*)$/u;

/**
 * Parses an environment node ref (`"<frameId>:<token>"`) into its non-negative
 * integer frame id and opaque frame-local token. Returns `undefined` for any
 * malformed ref rather than guessing frame 0.
 */
export function parseEnvironmentRef(ref: unknown): ParsedEnvironmentRef | undefined {
  if (typeof ref !== "string") return undefined;
  const colon = ref.indexOf(":");
  if (colon <= 0 || colon === ref.length - 1) return undefined;
  const rawFrame = ref.slice(0, colon);
  if (!FRAME_ID_PATTERN.test(rawFrame)) return undefined;
  const frameId = Number(rawFrame);
  if (!Number.isSafeInteger(frameId) || frameId < 0) return undefined;
  const token = ref.slice(colon + 1);
  return token.length > 0 ? { frameId, token } : undefined;
}
