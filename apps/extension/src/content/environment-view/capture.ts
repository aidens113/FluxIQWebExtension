import type { EnvironmentNode, EnvironmentNodeAttributeMap, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { isOffscreenOrClipped } from "../document-layers";
import { loadingEvidence } from "../evidence";
import { withSelectorMemo } from "../selector";
import { composedClosest, composedParent } from "../shadow-dom";
import { addressAttributes } from "./address";
import { collectBoundedRenderedElements, isTableHeaderRow } from "./bounded-walk";
import { buildViewContext, collectTextLines } from "./context";
import { hasExplicitHoverHandler, hoverRevealTargets } from "./hover-targets";
import { identityAttributes, withIdentityCaptureCache } from "./identity-readers";
import { createFrontLayerPredicate, isModalDialog, isOpenDialogElement, layerAttributeFor, layerFlagsFor, layerOriginFor, scanDocumentLayers, summarizeCovering, summarizeDialogs } from "./layers";
import { applyLayoutPriors } from "./layout-priors";
import { analyzeLists, isRecordNode } from "./lists";
import { mintElementRef, pruneFrameRegistry } from "./refs";
import { elementActions, isControl, writtenRole } from "./roles";
import { secretAttributeNames } from "./secrets";
import { computeWordCarriers, isMissingForLabel, shownAttributesFor } from "./shown";
import { deepestActiveElement, isUnavailableFrame, readPageHref, sanitizeNodeSecrets } from "./state";
import { withEnvironmentViewStyleMemo } from "./style-memo";
import { applyVisualGrammar } from "./visual-grammar";

/** Maximum item/row subtrees captured into `EnvironmentView.nodes` inside any single extractable (`read_list`) container. */
export const MAX_CAPTURED_LIST_ITEM_CHILDREN = 40;

/** Maximum read-only non-interactive leaf/text nodes emitted in a single captured `EnvironmentView`. */
export const MAX_CAPTURED_READONLY_NODES = 1800;

export type CaptureEnvironmentViewOptions = {
  readonly frameId?: number | undefined;
  readonly includeHidden?: boolean | undefined;
  readonly settled?: boolean | undefined;
  readonly document?: Document | undefined;
};

export type DescribeElementAsEnvironmentNodeOptions = {
  readonly frameId?: number | undefined;
};

const SHOWN_ATTRIBUTE_NAMES = new Set([
  "kind", "text", "name", "title", "description", "placeholder", "value", "options",
  "checked", "unchecked", "open", "closed", "selected", "pressed", "current", "marked",
  "disabled", "required", "readonly", "invalid", "focused",
  "column", "datetime", "link", "group", "layer", "modal", "covered", "coveredBy", "covers", "unavailable", "frame",
  "zone", "listRole", "aboveList", "regionRole", "controlShape", "origin",
  "struck", "prominence", "visualRole", "iconMeaning", "entityType"
]);

const RECORD_TAG_KINDS = new Set(["li", "tr", "article"]);
const SEMANTIC_CONTAINER_TAGS = new Set([
  "table", "thead", "tbody", "nav", "main", "form", "ul", "ol",
  "header", "footer", "aside", "search"
]);
const LANDMARK_ONLY_ROLES = new Set(["banner", "contentinfo", "complementary", "search", "toolbar"]);
const EXPLICIT_RECORD_ROLES = new Set(["listitem", "row", "option", "article"]);

/** Captures the live `Document` as a conforming `webEnvironment` `EnvironmentView` and populates the live ref registry. */
export function captureEnvironmentView(options: CaptureEnvironmentViewOptions = {}): EnvironmentView {
  const frameId = normalizeFrameId(options.frameId);
  const doc = options.document ?? document;
  const includeHidden = options.includeHidden === true;

  return withDocumentGlobal(doc, () => {
    return withEnvironmentViewStyleMemo(doc, () => withSelectorMemo(() => {
      pruneFrameRegistry(frameId);
      const rects = new WeakMap<Element, DOMRect>();

      const walk = collectBoundedRenderedElements(doc, includeHidden, MAX_CAPTURED_LIST_ITEM_CHILDREN, rects);
      const hiddenSet = walk.hidden ?? new Set<Element>();
      const allListedSet = new Set(walk.elements);
      const renderedOnly = includeHidden
        ? walk.elements.filter((el) => !hiddenSet.has(el))
        : walk.elements;

      const { children: childrenAll, parents: parentOf } = buildTreeMaps(walk.elements, allListedSet);
      const renderedSet = new Set(renderedOnly);
      const { children: childrenRendered, parents: renderedParentOf } = includeHidden
        ? buildTreeMaps(renderedOnly, renderedSet)
        : { children: childrenAll, parents: parentOf };
      const pageRoot = doc.body ?? doc.documentElement;
      if (pageRoot) {
        childrenAll.set(pageRoot, walk.elements.filter((el) => !parentOf.has(el)));
        childrenRendered.set(pageRoot, renderedOnly.filter((el) => !renderedParentOf.has(el)));
      }

      const childGetterAll = (el: Element): readonly Element[] => childrenAll.get(el) ?? [];
      const childGetterRendered = (el: Element): readonly Element[] => childrenRendered.get(el) ?? [];

      return withIdentityCaptureCache(doc, walk.elements, () => {
        const controlMemo = new WeakMap<Element, boolean>();
        const isControlCached = (el: Element): boolean => {
          const cached = controlMemo.get(el);
          if (cached !== undefined) return cached;
          const result = isControl(el);
          controlMemo.set(el, result);
          return result;
        };

        const listInfo = analyzeLists(pageRoot, childGetterRendered);
        const carriers = computeWordCarriers(renderedOnly, childGetterRendered, doc, isControlCached);
        const hoverTargets = hoverRevealTargets(doc, renderedOnly);

        const rawLayers = scanDocumentLayers(renderedOnly, isControlCached, doc, rects);
        const frontLayer = createFrontLayerPredicate();
        const elementsByNode = new WeakMap<EnvironmentNode, Element>();
        const blockerByVictim = new Map<Element, Element>();
        const victimsByBlocker = new Map<Element, Element[]>();
        for (const [victim, blocker] of rawLayers.blockerByVictim) {
          if (!renderedSet.has(blocker)) continue;
          blockerByVictim.set(victim, blocker);
          const list = victimsByBlocker.get(blocker) ?? [];
          list.push(victim);
          victimsByBlocker.set(blocker, list);
        }

        const nextPageAncestors = new Set<Element>();
        for (const pager of listInfo.nextPageControls) {
          for (let anc = parentOf.get(pager); anc; anc = parentOf.get(anc)) {
            nextPageAncestors.add(anc);
          }
        }

        const pageUrl = readPageHref(doc);
        const activeEl = deepestActiveElement(doc);
        const loading = safeLoadingSummary(doc);
        const settled = options.settled ?? !loading.busy;
        let readonlyNodesEmitted = 0;

        const buildNode = (element: Element, inheritedListTracker?: { emitted: number }): EnvironmentNode[] => {
          const isHidden = hiddenSet.has(element);
          const tag = element.tagName.toLowerCase();
          const isList = !isHidden && listInfo.lists.has(element);
          const nextPageControl = !isHidden && listInfo.nextPageControls.has(element);
          const listTracker = isList
            ? { emitted: 0 }
            : (inheritedListTracker && isRowGroupWrapper(element, tag) ? inheritedListTracker : undefined);

          const childElements = tag === "select" ? [] : childGetterAll(element);
          const emittedChildren: EnvironmentNode[] = [];
          for (const child of childElements) {
            if (listInfo.groupedCompanions.has(child)) continue;
            if (listTracker) {
              const childIsPager = listInfo.nextPageControls.has(child) || nextPageAncestors.has(child);
              if (!childIsPager) {
                if (listInfo.records.has(child)) {
                  if (listTracker.emitted >= MAX_CAPTURED_LIST_ITEM_CHILDREN) continue;
                  listTracker.emitted += 1;
                } else if (
                  listTracker.emitted >= MAX_CAPTURED_LIST_ITEM_CHILDREN
                  && isTrailingListItemCandidate(child)
                ) {
                  continue;
                }
              }
              const childTag = child.tagName.toLowerCase();
              const forwardTracker = isRowGroupWrapper(child, childTag) && !listInfo.lists.has(child)
                ? listTracker
                : undefined;
              emittedChildren.push(...buildNode(child, forwardTracker));
            } else {
              emittedChildren.push(...buildNode(child));
            }
          }
          const companions = !isHidden ? listInfo.rowGroups.get(element) : undefined;
          if (companions) {
            for (const companion of companions) emittedChildren.push(...buildNode(companion));
          }

          if (isHidden && emittedChildren.some((child) => child.hidden !== true)) {
            return emittedChildren;
          }

          const control = !isHidden && isControlCached(element);
          const hiddenControl = isHidden && isControl(element, { allowOwnCursor: false });
          const effectiveControl = control || hiddenControl;
          const pressesField = !isHidden && isMissingForLabel(element, carriers.listedIds);
          const hasNextPage = isList && listInfo.paginatedLists.has(element);
          const dialogLayer = !isHidden && isOpenDialogElement(element);
          const victims = !isHidden ? victimsByBlocker.get(element) : undefined;
          const isBlocker = victims !== undefined && victims.length > 0;
          const unavailable = isUnavailableFrame(element, doc);
          const isProtected =
            effectiveControl
            || pressesField
            || isList
            || nextPageControl
            || isTopLevelHeading(element, tag)
            || dialogLayer
            || isBlocker
            || unavailable;

          if (!isProtected && readonlyNodesEmitted >= MAX_CAPTURED_READONLY_NODES) {
            if (emittedChildren.length === 0 || isHidden || !SEMANTIC_CONTAINER_TAGS.has(tag)) {
              return emittedChildren;
            }
          }

          const actions = elementActions(element, {
            control: effectiveControl,
            list: isList,
            pressesField,
            hasNextPage,
            nextPageControl,
            hoverReveal: !isHidden && hoverTargets.has(element)
          });

          const carriedLabelWords = !isHidden && (tag === "input" || tag === "select" || tag === "textarea")
            ? carriers.text.get(element)
            : undefined;
          const secret = secretAttributeNames(
            element,
            carriedLabelWords !== undefined ? [carriedLabelWords] : undefined
          );
          const sensitive = secret !== undefined;

          const shown = shownAttributesFor(element, parentOf.get(element), {
            carriers,
            columns: listInfo.tableColumns,
            control: effectiveControl,
            list: isList,
            pressesField,
            sensitive,
            unavailable,
            frameId,
            isHidden,
            activeElement: activeEl,
            childrenOf: isHidden ? childGetterAll : childGetterRendered
          });

          const address = !isHidden && !sensitive ? addressAttributes(element, pageUrl) : {};
          if (address.link !== undefined) shown.link = address.link;

          const blockerLayerKind = !isHidden ? layerAttributeFor(element, isBlocker) : undefined;
          if (blockerLayerKind) {
            shown.layer = blockerLayerKind;
            if (!shown.kind && (dialogLayer || isBlocker)) {
              shown.kind = dialogLayer ? "dialog" : "layer";
            }
          }
          if (dialogLayer && isModalDialog(element)) shown.modal = true;

          const coveringBlocker = !isHidden ? blockerByVictim.get(element) : undefined;
          if (coveringBlocker) {
            shown.covered = true;
            shown.coveredBy = mintElementRef(coveringBlocker, frameId);
          }
          if (isBlocker) shown.covers = victims.length;
          const origin = !isHidden ? layerOriginFor(element) : undefined;
          if (origin) shown.origin = origin;

          const hasLine = hasShownContent(shown, actions, secret);
          if (hasLine && emittedChildren.length === 0 && actions.length === 0 && !secret?.length && isEmptyLandmarkOnly(shown)) {
            return emittedChildren;
          }
          const isRecord = !hasLine && isRecordNode(element, emittedChildren.length, listInfo.records, isHidden);
          const isSemanticContainer = !hasLine && !isRecord && !isHidden && SEMANTIC_CONTAINER_TAGS.has(tag) && emittedChildren.length > 0;
          if (!hasLine && !isRecord && !isSemanticContainer) return emittedChildren;
          if (!isProtected && hasLine && readonlyNodesEmitted >= MAX_CAPTURED_READONLY_NODES) {
            return emittedChildren;
          }
          // Exclude visually-hidden / off-screen / sr-only controls (e.g. skip links) from visible nodes.
          if (!isHidden && isOffscreenOrClipped(element, doc, rects)) {
            return emittedChildren;
          }
          if (isRecord && !shown.kind) shown.kind = RECORD_TAG_KINDS.has(tag) ? tag : "item";
          if (isSemanticContainer && !shown.kind) shown.kind = tag;

          const matched = identityAttributes(element, {
            href: address.href,
            labelOverride: carriedLabelWords,
            sensitive,
            shownText: typeof shown.text === "string" ? shown.text : undefined,
            isList
          });

          const layerFlags = !isHidden ? layerFlagsFor(element, effectiveControl, victimsByBlocker, frontLayer) : undefined;
          const attributes: EnvironmentNodeAttributeMap = {
            ...matched,
            ...shown,
            ...(layerFlags?.wayOut === true ? { wayOut: true } : {}),
            ...(layerFlags?.offer === true ? { offer: true } : {})
          };
          sanitizeNodeSecrets(attributes, secret);

          if (!isProtected && hasLine) {
            readonlyNodesEmitted += 1;
          }

          const node: EnvironmentNode = { ref: mintElementRef(element, frameId), attributes };
          if (secret && secret.length > 0) node.secret = secret;
          if (actions.length > 0) node.actions = actions;
          if (isHidden) node.hidden = true;
          if (emittedChildren.length > 0) node.children = emittedChildren;
          elementsByNode.set(node, element);
          return [node];
        };

        const topRoots = walk.elements.filter((el) => !parentOf.has(el) && !listInfo.groupedCompanions.has(el));
        const nodes = topRoots.flatMap((root) => buildNode(root));
        disambiguateListNodes(nodes);
        applyLayoutPriors({ nodes, elementsByNode, doc, rects });
        applyVisualGrammar({ nodes, elementsByNode, doc, rects });
        const framesUnavailable = countUnavailableFrames(nodes);
        const context = buildViewContext(doc, {
          loadingSummary: loading.summary,
          framesSummary: framesUnavailable > 0 ? `${framesUnavailable} unreachable` : undefined,
          coveringSummary: summarizeCovering(victimsByBlocker),
          dialogSummary: summarizeDialogs(rawLayers.dialogs),
          resultCountTextNodes: collectTextLines(nodes)
        });

        return context ? { nodes, settled, context } : { nodes, settled };
      });
    }));
  });
}

/** Describes a single live `Element` as a conforming `EnvironmentNode` and registers its `ref`. */
export function describeElementAsEnvironmentNode(
  element: Element,
  options: DescribeElementAsEnvironmentNodeOptions = {}
): EnvironmentNode {
  const frameId = normalizeFrameId(options.frameId);
  const doc = element.ownerDocument ?? document;

  return withDocumentGlobal(doc, () => {
    return withEnvironmentViewStyleMemo(doc, () => withSelectorMemo(() => {
      const control = isControl(element);
      const secret = secretAttributeNames(element);
      const sensitive = secret !== undefined;
      const unavailable = isUnavailableFrame(element, doc);
      const hidden = isSingleElementHidden(element);

      const shown = shownAttributesFor(element, element.parentElement ?? undefined, {
        carriers: { carrier: new Map(), text: new Map(), listedIds: new Set() },
        columns: new Map(),
        control,
        list: false,
        pressesField: false,
        sensitive,
        unavailable,
        frameId,
        isHidden: hidden,
        activeElement: deepestActiveElement(doc),
        childrenOf: (el: Element) => [...el.children]
      });

      const pageUrl = readPageHref(doc);
      const address = !sensitive ? addressAttributes(element, pageUrl) : {};
      if (address.link !== undefined) shown.link = address.link;

      const dialogLayer = isOpenDialogElement(element);
      const layerKindAttr = layerAttributeFor(element, false);
      if (layerKindAttr) {
        shown.layer = layerKindAttr;
        if (!shown.kind && dialogLayer) shown.kind = "dialog";
      }
      if (dialogLayer && isModalDialog(element)) shown.modal = true;
      const origin = !hidden ? layerOriginFor(element) : undefined;
      if (origin) shown.origin = origin;

      const matched = identityAttributes(element, {
        href: address.href,
        sensitive,
        shownText: typeof shown.text === "string" ? shown.text : undefined
      });
      const layerFlags = layerFlagsFor(element, control, new Map());
      const attributes: EnvironmentNodeAttributeMap = {
        ...matched,
        ...shown,
        ...(layerFlags?.wayOut === true ? { wayOut: true } : {}),
        ...(layerFlags?.offer === true ? { offer: true } : {})
      };
      sanitizeNodeSecrets(attributes, secret);

      const actions = elementActions(element, {
        control,
        list: false,
        pressesField: false,
        hoverReveal: hasExplicitHoverHandler(element)
      });
      const node: EnvironmentNode = { ref: mintElementRef(element, frameId), attributes };
      if (secret && secret.length > 0) node.secret = secret;
      if (actions.length > 0) node.actions = actions;
      if (hidden) node.hidden = true;
      else applyVisualGrammar({ nodes: [node], elementsByNode: new WeakMap([[node, element]]), doc, rects: new WeakMap() });
      return node;
    }));
  });
}

function buildTreeMaps(
  elements: readonly Element[],
  listedSet: ReadonlySet<Element>
): { children: Map<Element, Element[]>; parents: Map<Element, Element> } {
  const children = new Map<Element, Element[]>();
  const parents = new Map<Element, Element>();
  for (const element of elements) {
    const parent = nearestListedAncestor(element, listedSet);
    if (!parent) continue;
    parents.set(element, parent);
    const bucket = children.get(parent) ?? [];
    bucket.push(element);
    children.set(parent, bucket);
  }
  return { children, parents };
}

function nearestListedAncestor(element: Element, listedSet: ReadonlySet<Element>): Element | undefined {
  for (let current = composedParent(element); current; current = composedParent(current)) {
    if (listedSet.has(current)) return current;
  }
  return undefined;
}

function hasShownContent(
  shown: EnvironmentNodeAttributeMap,
  actions: readonly string[],
  secret: readonly string[] | undefined
): boolean {
  if (actions.length > 0 || (secret !== undefined && secret.length > 0)) return true;
  for (const [name, value] of Object.entries(shown)) {
    if (name === "frame" || value === undefined) continue;
    if (SHOWN_ATTRIBUTE_NAMES.has(name)) return true;
  }
  return false;
}

function isEmptyLandmarkOnly(shown: EnvironmentNodeAttributeMap): boolean {
  if (typeof shown.kind !== "string" || !LANDMARK_ONLY_ROLES.has(shown.kind)) return false;
  for (const [name, value] of Object.entries(shown)) {
    if (name === "kind" || name === "frame" || value === undefined) continue;
    if (SHOWN_ATTRIBUTE_NAMES.has(name)) return false;
  }
  return true;
}

function isSingleElementHidden(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag === "input" && element.getAttribute("type")?.trim().toLowerCase() === "hidden") return true;
  if (composedClosest(element, "[inert]") !== null) return true;
  if (typeof getComputedStyle === "function") {
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") return true;
    const opacity = typeof style.opacity === "string" ? style.opacity.trim() : "";
    if (opacity !== "" && Number(opacity) === 0) return true;
  }
  if (tag !== "option" && tag !== "optgroup" && tag !== "area" && hasDocumentLayout(element.ownerDocument)) {
    const rect = element.getBoundingClientRect?.();
    if (rect && (rect.width <= 0 || rect.height <= 0)) return true;
  }
  return typeof element.checkVisibility === "function"
    && !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, contentVisibilityAuto: true });
}

function hasDocumentLayout(doc: Document | null | undefined): boolean {
  if (!doc) return false;
  for (const el of [doc.documentElement, doc.body]) {
    if (el && typeof el.getBoundingClientRect === "function") {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return true;
    }
  }
  return false;
}

function disambiguateListNodes(roots: readonly EnvironmentNode[]): void {
  const listNodes: EnvironmentNode[] = [];
  const collect = (nodes: readonly EnvironmentNode[]): void => {
    for (const node of nodes) {
      if (node.hidden !== true && node.actions?.includes("read_list")) {
        listNodes.push(node);
      }
      if (node.children) collect(node.children);
    }
  };
  collect(roots);
  if (listNodes.length < 2) return;

  const idCounts = new Map<string, number>();
  const testIdCounts = new Map<string, number>();
  for (const node of listNodes) {
    const eid = typeof node.attributes.elementId === "string" ? node.attributes.elementId : undefined;
    if (eid) idCounts.set(eid, (idCounts.get(eid) ?? 0) + 1);
    const tid = typeof node.attributes.testId === "string" ? node.attributes.testId : undefined;
    if (tid) testIdCounts.set(tid, (testIdCounts.get(tid) ?? 0) + 1);
  }
  const hasUniqueAnchor = (node: EnvironmentNode): boolean => {
    const eid = typeof node.attributes.elementId === "string" ? node.attributes.elementId : undefined;
    if (eid && idCounts.get(eid) === 1) return true;
    const tid = typeof node.attributes.testId === "string" ? node.attributes.testId : undefined;
    return Boolean(tid && testIdCounts.get(tid) === 1);
  };

  const parent = listNodes.map((_, idx) => idx);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]!]!;
      i = parent[i]!;
    }
    return i;
  };
  const union = (a: number, b: number): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  const labelTokens = listNodes.map((node) => normalizedTokenSet(node.attributes.label));
  const normLabels = listNodes.map((node) => normalizedString(node.attributes.label));
  const normNames = listNodes.map((node) => normalizedString(node.attributes.accessibleName));

  for (let i = 0; i < listNodes.length; i += 1) {
    const a = listNodes[i]!;
    const aUnique = hasUniqueAnchor(a);
    for (let j = i + 1; j < listNodes.length; j += 1) {
      const b = listNodes[j]!;
      const bUnique = hasUniqueAnchor(b);
      if (aUnique && bUnique) continue;
      if (normLabels[i] === normLabels[j]) {
        union(i, j);
        continue;
      }
      if (a.attributes.tag !== b.attributes.tag || a.attributes.role !== b.attributes.role) continue;
      if (normNames[i] !== "" && normNames[i] === normNames[j]) {
        union(i, j);
        continue;
      }
      if (hasHighTokenOverlap(labelTokens[i]!, labelTokens[j]!)) {
        union(i, j);
      }
    }
  }

  const groups = new Map<number, number[]>();
  for (let i = 0; i < listNodes.length; i += 1) {
    const root = find(i);
    const members = groups.get(root) ?? [];
    members.push(i);
    groups.set(root, members);
  }

  for (const members of groups.values()) {
    if (members.length < 2) continue;
    for (let ordinal = 0; ordinal < members.length; ordinal += 1) {
      const node = listNodes[members[ordinal]!]!;
      const compactPath = compactStructuralToken(node.attributes.xpath ?? node.attributes.selector);
      const token = `list${ordinal + 1}`;
      node.attributes.label = compactPath ? `${compactPath} ${token}` : token;
    }
  }
}

function normalizedString(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/gu, " ").trim().toLowerCase() : "";
}

function normalizedTokenSet(value: unknown): ReadonlySet<string> {
  const norm = normalizedString(value);
  if (!norm) return new Set();
  return new Set(norm.split(/[^a-z0-9]+/u).filter(Boolean));
}

function hasHighTokenOverlap(left: ReadonlySet<string>, right: ReadonlySet<string>): boolean {
  const maxSize = Math.max(left.size, right.size);
  if (maxSize === 0) return false;
  let shared = 0;
  for (const token of left) {
    if (right.has(token)) shared += 1;
  }
  return shared >= 2 && shared * 3 >= maxSize * 2;
}

function compactStructuralToken(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.replace(/^\/html\/body\/?/iu, "").replace(/^\/\/\*\[@id=["']?/iu, "");
  return trimmed.toLowerCase().replace(/[^a-z0-9]/gu, "");
}

function countUnavailableFrames(nodes: readonly EnvironmentNode[]): number {
  let count = 0;
  const visit = (node: EnvironmentNode): void => {
    if (node.attributes.kind === "frame" && node.attributes.unavailable === true) count += 1;
    if (node.children) {
      for (const child of node.children) visit(child);
    }
  };
  for (const node of nodes) visit(node);
  return count;
}

function safeLoadingSummary(_doc: Document): { busy: boolean; summary?: string | undefined } {
  const ev = loadingEvidence();
  if (!ev.busy && !ev.pendingNavigation && ev.busyRegions.length === 0 && ev.indicators.length === 0) {
    return { busy: false };
  }
  const parts: string[] = [];
  if (ev.documentState && ev.documentState !== "complete") parts.push(ev.documentState);
  if (ev.busyRegions.length > 0) parts.push(`${ev.busyRegions.length} busy`);
  for (const indicator of ev.indicators) {
    parts.push(indicator.label ? `${indicator.kind} ${JSON.stringify(indicator.label)}` : indicator.kind);
  }
  if (ev.pendingNavigation && parts.length === 0) parts.push("pending-navigation");
  return { busy: true, summary: parts.join(" · ") || "loading" };
}

function normalizeFrameId(frameId: number | undefined): number {
  return frameId !== undefined && Number.isSafeInteger(frameId) && frameId >= 0 ? frameId : 0;
}

function withDocumentGlobal<T>(doc: Document, fn: () => T): T {
  const globals = globalThis as unknown as Record<string, unknown>;
  if (globals.document === doc) return fn();
  const prevDoc = Object.getOwnPropertyDescriptor(globals, "document");
  if (prevDoc && prevDoc.configurable === false) return fn();
  const prevWin = Object.getOwnPropertyDescriptor(globals, "window");
  const prevStyle = Object.getOwnPropertyDescriptor(globals, "getComputedStyle");
  const docView = doc.defaultView as (Window & { getComputedStyle?: typeof getComputedStyle }) | null;
  try {
    Object.defineProperty(globals, "document", { configurable: true, writable: true, value: doc });
    if (docView && (!prevWin || prevWin.configurable !== false)) {
      Object.defineProperty(globals, "window", { configurable: true, writable: true, value: docView });
    }
    if (docView?.getComputedStyle && (!prevStyle || prevStyle.configurable !== false)) {
      Object.defineProperty(globals, "getComputedStyle", {
        configurable: true,
        writable: true,
        value: docView.getComputedStyle.bind(docView)
      });
    }
    return fn();
  } finally {
    restoreGlobal(globals, "document", prevDoc);
    if (docView && (!prevWin || prevWin.configurable !== false)) restoreGlobal(globals, "window", prevWin);
    if (docView?.getComputedStyle && (!prevStyle || prevStyle.configurable !== false)) {
      restoreGlobal(globals, "getComputedStyle", prevStyle);
    }
  }
}

function restoreGlobal(
  globals: Record<string, unknown>,
  key: string,
  descriptor: PropertyDescriptor | undefined
): void {
  if (descriptor) Object.defineProperty(globals, key, descriptor);
  else Reflect.deleteProperty(globals, key);
}

function isRowGroupWrapper(element: Element, tag: string): boolean {
  return tag === "tbody" || writtenRole(element) === "rowgroup";
}

function isTrailingListItemCandidate(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag === "tr") return !isTableHeaderRow(element);
  if (tag === "li" || tag === "dt" || tag === "dd" || tag === "article") return true;
  const role = writtenRole(element);
  return role !== undefined && EXPLICIT_RECORD_ROLES.has(role);
}

function isTopLevelHeading(element: Element, tag: string): boolean {
  if (tag === "h1" || tag === "h2") return true;
  if (writtenRole(element) !== "heading") return false;
  const level = element.getAttribute("aria-level")?.trim();
  return level === undefined || level === "" || level === "1" || level === "2";
}
