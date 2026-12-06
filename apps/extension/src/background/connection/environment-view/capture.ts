import type { EnvironmentView } from "../../../shared/protocol";
import { FRAME_SNAPSHOT_WAIT_MS, type TabSnapshotTransport } from "../dom-snapshot";
import { mergeFrameEnvironmentViews } from "./merge";

const TOP_FRAME_ID = 0;

export type EnvironmentViewCaptureOptions = {
  readonly waitMs?: number | undefined;
  readonly includeHidden?: boolean | undefined;
};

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
  const [topView, ...childAnswers] = await Promise.all([
    captureSingleFrameEnvironmentView(transport, tabId, TOP_FRAME_ID, waitMs, includeHidden),
    ...childIds.map((frameId) => captureSingleFrameEnvironmentView(transport, tabId, frameId, waitMs, includeHidden))
  ]);
  if (topView === undefined) return undefined;
  const childViews = childAnswers.filter((view): view is EnvironmentView => view !== undefined);
  return mergeFrameEnvironmentViews(topView, childViews);
}

async function captureSingleFrameEnvironmentView(
  transport: TabSnapshotTransport,
  tabId: number,
  frameId: number,
  waitMs: number,
  includeHidden: boolean
): Promise<EnvironmentView | undefined> {
  const message = includeHidden
    ? { type: "captureEnvironmentView", frameId, includeHidden: true }
    : { type: "captureEnvironmentView", frameId };
  const response = await withTimeout(transport.sendToTab(tabId, message, frameId), waitMs, undefined);
  return readEnvironmentViewResponse(response);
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
