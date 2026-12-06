import type { EnvironmentNode, EnvironmentNodeAttributeMap, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import type { PageEvidence } from "../evidence";
import type { DomElementDescriptor, DomSnapshot } from "../types";
import { screenContextUrl } from "./address";
import { collectTextLines, detectResultCount } from "./context";
import { normalizedText } from "./identity-readers";
import {
  actionsForDescriptor,
  isRecordDescriptor,
  matchedFromDescriptor,
  secretNamesForDescriptor,
  shownFromDescriptor
} from "./snapshot-attributes";
import { sanitizeNodeSecrets } from "./state";

export type BuildEnvironmentViewFromSnapshotOptions = {
  readonly frameId?: number | undefined;
  readonly settled?: boolean | undefined;
};

const RECORD_TAGS = new Set(["li", "tr", "article"]);

/**
 * Converts a serialized `DomSnapshot` (from background/tab snapshot capture) into a conforming
 * `webEnvironment` `EnvironmentView` with frame-qualified refs (`<frameId>:<token>`).
 */
export function buildEnvironmentViewFromSnapshot(
  snapshot: DomSnapshot,
  options: BuildEnvironmentViewFromSnapshotOptions = {}
): EnvironmentView {
  const frameId = normalizeFrameId(options.frameId);
  const descriptors = snapshot.interactiveElements;

  const refByIndex = new Map<number, string>();
  const usedRefs = new Set<string>();
  for (let index = 0; index < descriptors.length; index += 1) {
    const desc = descriptors[index]!;
    const base = desc.nodeToken !== undefined ? `${frameId}:${desc.nodeToken}` : `${frameId}:s${index + 1}`;
    let candidate = base;
    let suffix = 2;
    while (usedRefs.has(candidate)) {
      candidate = `${base}_${suffix}`;
      suffix += 1;
    }
    usedRefs.add(candidate);
    refByIndex.set(index, candidate);
  }

  const indexBySelector = new Map<string, number>();
  for (let index = 0; index < descriptors.length; index += 1) {
    const desc = descriptors[index]!;
    if (desc.selector && !indexBySelector.has(desc.selector)) indexBySelector.set(desc.selector, index);
  }

  const childrenMap = new Map<number, number[]>();
  const roots: number[] = [];
  for (let index = 0; index < descriptors.length; index += 1) {
    const parentIdx = descriptors[index]?.parent;
    if (parentIdx !== undefined && parentIdx >= 0 && parentIdx < descriptors.length && parentIdx !== index) {
      const list = childrenMap.get(parentIdx) ?? [];
      list.push(index);
      childrenMap.set(parentIdx, list);
    } else {
      roots.push(index);
    }
  }

  const overlayMaps = buildOverlayMaps(snapshot.evidence, indexBySelector, refByIndex);
  const dialogByIndex = buildDialogMap(snapshot.evidence, indexBySelector);
  const focusedRef = resolveFocusedRef(snapshot.focusedElement, indexBySelector, refByIndex);

  const emitIndex = (index: number): EnvironmentNode[] => {
    const desc = descriptors[index]!;
    const ref = refByIndex.get(index)!;
    const isHidden = desc.hidden === true;
    const childIndexes = desc.tagName.toLowerCase() === "select" ? [] : (childrenMap.get(index) ?? []);
    const emittedChildren = childIndexes.flatMap((childIdx) => emitIndex(childIdx));

    if (isHidden && emittedChildren.some((child) => child.hidden !== true)) {
      return emittedChildren;
    }

    const actions = !isHidden ? actionsForDescriptor(desc) : [];
    const secret = secretNamesForDescriptor(desc);
    const sensitive = secret !== undefined;
    const shown = shownFromDescriptor(desc, {
      frameId,
      sensitive,
      focused: ref === focusedRef,
      pageUrl: snapshot.url,
      dialog: dialogByIndex.get(index),
      coveredByRef: overlayMaps.coveredByRef.get(index),
      coversCount: overlayMaps.coversCount.get(index)
    });

    const hasLine = actions.length > 0 || (secret !== undefined && secret.length > 0) || hasShownKeys(shown);
    const isRecord = !hasLine && !isHidden && isRecordDescriptor(desc, emittedChildren.length);
    if (!hasLine && !isRecord) return emittedChildren;

    if (isRecord && !shown.kind) {
      const tag = desc.tagName.toLowerCase();
      shown.kind = RECORD_TAGS.has(tag) ? tag : "item";
    }

    const matched = matchedFromDescriptor(desc, snapshot.url, sensitive);
    const attributes: EnvironmentNodeAttributeMap = { ...matched, ...shown };
    sanitizeNodeSecrets(attributes, secret);

    const node: EnvironmentNode = { ref, attributes };
    if (secret && secret.length > 0) node.secret = secret;
    if (actions.length > 0) node.actions = actions;
    if (isHidden) node.hidden = true;
    if (emittedChildren.length > 0) node.children = emittedChildren;
    return [node];
  };

  const nodes = roots.flatMap((rootIdx) => emitIndex(rootIdx));
  const settled = options.settled ?? !(snapshot.evidence?.loading?.busy === true);
  const context = buildSnapshotContext(snapshot, nodes);
  return context ? { nodes, settled, context } : { nodes, settled };
}

function hasShownKeys(shown: EnvironmentNodeAttributeMap): boolean {
  for (const [key, val] of Object.entries(shown)) {
    if (key !== "frame" && val !== undefined) return true;
  }
  return false;
}

function buildOverlayMaps(
  evidence: PageEvidence | undefined,
  indexBySelector: ReadonlyMap<string, number>,
  refByIndex: ReadonlyMap<number, string>
): { coveredByRef: Map<number, string>; coversCount: Map<number, number> } {
  const coveredByRef = new Map<number, string>();
  const coversCount = new Map<number, number>();
  for (const blocker of evidence?.overlays?.blockers ?? []) {
    const blockerIdx = indexBySelector.get(blocker.selector);
    const blockerRef = blockerIdx !== undefined ? refByIndex.get(blockerIdx) : undefined;
    if (blockerIdx === undefined || !blockerRef) continue;
    coversCount.set(blockerIdx, blocker.blocks);
    for (const victimSel of blocker.blocked) {
      const victimIdx = indexBySelector.get(victimSel);
      if (victimIdx !== undefined && !coveredByRef.has(victimIdx)) {
        coveredByRef.set(victimIdx, blockerRef);
      }
    }
  }
  return { coveredByRef, coversCount };
}

function buildDialogMap(
  evidence: PageEvidence | undefined,
  indexBySelector: ReadonlyMap<string, number>
): Map<number, { label?: string | undefined; modal: boolean; kind?: string | undefined }> {
  const map = new Map<number, { label?: string | undefined; modal: boolean; kind?: string | undefined }>();
  for (const dlg of evidence?.dialogs?.open ?? []) {
    const idx = indexBySelector.get(dlg.selector);
    if (idx !== undefined) map.set(idx, { label: dlg.label, modal: dlg.modal, kind: dlg.kind });
  }
  return map;
}

function resolveFocusedRef(
  focused: DomElementDescriptor | undefined,
  indexBySelector: ReadonlyMap<string, number>,
  refByIndex: ReadonlyMap<number, string>
): string | undefined {
  if (!focused?.selector) return undefined;
  const idx = indexBySelector.get(focused.selector);
  return idx !== undefined ? refByIndex.get(idx) : undefined;
}

function buildSnapshotContext(snapshot: DomSnapshot, nodes: readonly EnvironmentNode[]): Record<string, string> | undefined {
  const out: Record<string, string> = {};
  const title = normalizedText(snapshot.title);
  if (title) out.title = title;

  const url = screenContextUrl(snapshot.url);
  if (url) out.url = url;

  const ev = snapshot.evidence;
  if (ev?.loading?.busy || ev?.loading?.pendingNavigation) {
    const parts: string[] = [];
    if (ev.loading.documentState && ev.loading.documentState !== "complete") parts.push(ev.loading.documentState);
    if (ev.loading.busyRegions.length > 0) parts.push(`${ev.loading.busyRegions.length} busy`);
    for (const ind of ev.loading.indicators) {
      parts.push(ind.label ? `${ind.kind} ${JSON.stringify(ind.label)}` : ind.kind);
    }
    out.loading = parts.join(" · ") || "loading";
  }

  const unanswered = ev?.unansweredFrameIds ?? [];
  if (unanswered.length > 0) out.frames = `${unanswered.join(",")} did not answer`;

  if (ev?.overlays && ev.overlays.blockers.length > 0) {
    out.covering = `${ev.overlays.blockers.length} layer(s) covering ${ev.overlays.blockedCount} control(s)`;
  }

  if (ev?.dialogs && ev.dialogs.open.length > 0) {
    out.dialog = ev.dialogs.open
      .map((d) => [d.label ? JSON.stringify(d.label) : "dialog", d.modal ? "modal" : undefined, d.kind].filter(Boolean).join(" "))
      .join(" · ");
  }

  if (snapshot.selectedText && snapshot.selectedText.trim()) {
    out.selected = snapshot.selectedText.replace(/\s+/gu, " ").trim();
  }

  const resultCount = detectResultCount(collectTextLines(nodes));
  if (resultCount !== undefined) out.resultCount = String(resultCount);

  return Object.keys(out).length > 0 ? out : undefined;
}

function normalizeFrameId(frameId: number | undefined): number {
  return frameId !== undefined && Number.isSafeInteger(frameId) && frameId >= 0 ? frameId : 0;
}
