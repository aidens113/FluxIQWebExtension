import type { EnvironmentView } from "../../../shared/protocol";
import { FRAME_SNAPSHOT_WAIT_MS, type TabSnapshotTransport } from "../dom-snapshot";
import { mergeFrameEnvironmentViews } from "./merge";

const TOP_FRAME_ID = 0;

const pendingFrameCapturesByTransport = new WeakMap<TabSnapshotTransport, Map<number, Set<Promise<unknown>>>>();

export type EnvironmentViewCaptureOptions = {
  readonly waitMs?: number | undefined;
  readonly includeHidden?: boolean | undefined;
  readonly onLateView?: ((view: EnvironmentView) => void) | undefined;
};

const TIMED_OUT = Symbol("TIMED_OUT");

type FrameRaceOutcome =
  | { readonly timedOut: false; readonly view: EnvironmentView | undefined }
  | { readonly timedOut: true };

type FrameCaptureRace = {
  readonly pending: Promise<unknown>;
  readonly settled: Promise<FrameRaceOutcome>;
};

/** Whether any `captureEnvironmentView` IPC for `tabId` is still waiting on the content script to reply. */
export function hasPendingEnvironmentViewCapture(transport: TabSnapshotTransport, tabId: number): boolean {
  return (pendingFrameCapturesByTransport.get(transport)?.get(tabId)?.size ?? 0) > 0;
}

/** Resolves once all currently active `captureEnvironmentView` content-script IPC calls for `tabId` have replied or failed. */
export async function waitForPendingEnvironmentViewCaptures(transport: TabSnapshotTransport, tabId: number): Promise<void> {
  for (;;) {
    const active = pendingFrameCapturesByTransport.get(transport)?.get(tabId);
    if (!active || active.size === 0) return;
    await Promise.allSettled([...active]);
  }
}

function trackFrameCapture(transport: TabSnapshotTransport, tabId: number, request: Promise<unknown>): Promise<unknown> {
  let byTab = pendingFrameCapturesByTransport.get(transport);
  if (!byTab) {
    byTab = new Map<number, Set<Promise<unknown>>>();
    pendingFrameCapturesByTransport.set(transport, byTab);
  }
  let active = byTab.get(tabId);
  if (!active) {
    active = new Set<Promise<unknown>>();
    byTab.set(tabId, active);
  }
  const tracked = request.finally(() => {
    active.delete(tracked);
    if (active.size === 0) byTab.delete(tabId);
  });
  active.add(tracked);
  return tracked;
}

/**
 * Captures and merges every frame's `EnvironmentView` for `tabId` by asking
 * each frame `{ type: "captureEnvironmentView", frameId, includeHidden? }`.
 * Returns `undefined` when the top frame does not answer a valid view.
 */
export async function captureMergedEnvironmentView(
  transport: TabSnapshotTransport,
  tabId: number,
  options: EnvironmentViewCaptureOptions = {}
): Promise<EnvironmentView | undefined> {
  const waitMs = options.waitMs ?? FRAME_SNAPSHOT_WAIT_MS;
  const includeHidden = options.includeHidden === true;
  const listed = await withTimeout(transport.allTabFrames(tabId), waitMs, undefined);
  const childIds = childFrameIds(listed);
  const topRace = startFrameCapture(transport, tabId, TOP_FRAME_ID, waitMs, includeHidden);
  const childRaces = childIds.map((frameId) => startFrameCapture(transport, tabId, frameId, waitMs, includeHidden));
  const [topAnswer, ...childAnswers] = await Promise.all([
    topRace.settled,
    ...childRaces.map((entry) => entry.settled)
  ]);
  if (topAnswer.timedOut) {
    if (options.onLateView !== undefined) {
      void settleLateMergedView(topRace.pending, childRaces, waitMs, options.onLateView);
    }
    return undefined;
  }
  if (topAnswer.view === undefined) return undefined;
  const childViews = childAnswers
    .filter((answer): answer is Extract<FrameRaceOutcome, { timedOut: false }> => !answer.timedOut)
    .map((answer) => answer.view)
    .filter((view): view is EnvironmentView => view !== undefined);
  return mergeFrameEnvironmentViews(topAnswer.view, childViews);
}

function startFrameCapture(
  transport: TabSnapshotTransport,
  tabId: number,
  frameId: number,
  waitMs: number,
  includeHidden: boolean
): FrameCaptureRace {
  const message = includeHidden
    ? { type: "captureEnvironmentView", frameId, includeHidden: true }
    : { type: "captureEnvironmentView", frameId };
  const pending = trackFrameCapture(transport, tabId, transport.sendToTab(tabId, message, frameId));
  const settled = withTimeout<unknown>(pending, waitMs, TIMED_OUT).then(
    (response): FrameRaceOutcome =>
      response === TIMED_OUT
        ? { timedOut: true }
        : { timedOut: false, view: readEnvironmentViewResponse(response) }
  );
  return { pending, settled };
}

async function settleLateMergedView(
  pendingTop: Promise<unknown>,
  childRaces: readonly FrameCaptureRace[],
  waitMs: number,
  onLateView: (view: EnvironmentView) => void
): Promise<void> {
  try {
    const rawTop = await pendingTop;
    const lateTop = readEnvironmentViewResponse(rawTop);
    if (lateTop === undefined) return;
    const childViews: EnvironmentView[] = [];
    const settledChildren = await Promise.allSettled(
      childRaces.map((entry) => withTimeout<unknown>(entry.pending, waitMs, undefined))
    );
    for (const outcome of settledChildren) {
      if (outcome.status !== "fulfilled") continue;
      const view = readEnvironmentViewResponse(outcome.value);
      if (view !== undefined) childViews.push(view);
    }
    onLateView(mergeFrameEnvironmentViews(lateTop, childViews));
  } catch {
    // best-effort: late frame reply could not be read or delivered
  }
}

function readEnvironmentViewResponse(value: unknown): EnvironmentView | undefined {
  if (!isObjectRecord(value)) return undefined;
  if (value.ok === true && isEnvironmentView(value.view)) return value.view;
  return undefined;
}

function isEnvironmentView(value: unknown): value is EnvironmentView {
  return isObjectRecord(value) && Array.isArray(value.nodes) && typeof value.settled === "boolean";
}

function childFrameIds(listed: chrome.webNavigation.GetAllFrameResultDetails[] | undefined): number[] {
  if (!Array.isArray(listed)) return [];
  const seen = new Set<number>();
  const ids: number[] = [];
  for (const frame of listed) {
    const id = frame?.frameId;
    if (typeof id === "number" && Number.isSafeInteger(id) && id > TOP_FRAME_ID && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }
  return ids;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), timeoutMs);
    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch(/* best-effort: an unreachable frame answers no view rather than breaking the tab merge */ () => {
        clearTimeout(timer);
        resolve(fallback);
      });
  });
}
