import type { EnvironmentNode } from "@fluxiq/contracts/environment-nodes";
import { ensureNoticeObserver, readActionUrlDiff, readRecentNotices } from "../page-changes";
import { screenContextUrl } from "./address";
import { normalizedText } from "./identity-readers";
import { isElementSensitive } from "./secrets";
import { extractVerifiedSideChannel } from "./side-channel";

const RESULT_COUNT_PATTERN = /(?:^|[^\p{L}\p{N}.,])(\d{1,3}(?:,\d{3})+|\d+)\s+(?:results?|items?|matches|products|listings)\b/giu;
const SENSITIVE_SELECTOR = "input, textarea, select, [autocomplete], [data-sensitive]";

export type ContextBuildFacts = {
  readonly loadingSummary?: string | undefined;
  readonly framesSummary?: string | undefined;
  readonly coveringSummary?: string | undefined;
  readonly dialogSummary?: string | undefined;
  readonly resultCountTextNodes: readonly string[];
};

/**
 * Assembles `view.context` header lines (`title`, `url`, `loading`, `frames`, `covering`,
 * `dialog`, `selected`, `resultCount`, `notices`, `urlDiff`), omitting empty keys.
 */
export function buildViewContext(
  doc: Document,
  facts: ContextBuildFacts
): Record<string, string> | undefined {
  const out: Record<string, string> = {};

  const title = normalizedText(doc.title);
  if (title) out.title = title;

  const docHref = readDocumentHref(doc);
  const url = screenContextUrl(docHref);
  if (url) out.url = url;

  if (facts.loadingSummary) out.loading = facts.loadingSummary;
  if (facts.framesSummary) out.frames = facts.framesSummary;
  if (facts.coveringSummary) out.covering = facts.coveringSummary;
  if (facts.dialogSummary) out.dialog = facts.dialogSummary;

  const selected = readSafeSelection(doc);
  if (selected) out.selected = selected;

  const resultCount = detectResultCount(facts.resultCountTextNodes);
  if (resultCount !== undefined) out.resultCount = String(resultCount);

  ensureNoticeObserver(doc);
  const recentNotices = readRecentNotices();
  if (recentNotices.length > 0) out.notices = recentNotices.join("; ");

  const urlDiff = readActionUrlDiff(docHref);
  if (urlDiff) out.urlDiff = urlDiff;

  const sideChannel = extractVerifiedSideChannel(doc);
  if (sideChannel.pageEntityType) out.entityType = sideChannel.pageEntityType;
  if (sideChannel.nextUrl) out.nextUrl = sideChannel.nextUrl;
  if (sideChannel.pageProduct) {
    const product = sideChannel.pageProduct;
    if (product.price) {
      out.productPrice = product.currency && !product.price.toUpperCase().includes(product.currency)
        ? `${product.price} ${product.currency}`
        : product.price;
    }
    if (product.brand) out.productBrand = product.brand;
    if (product.availability) out.productAvailability = product.availability;
    if (product.rating) {
      out.productRating = product.reviewCount ? `${product.rating} (${product.reviewCount})` : product.rating;
    }
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

/** Finds a single unambiguous result count stated in standalone text lines. */
export function detectResultCount(textLines: readonly string[]): number | undefined {
  const found = new Set<number>();
  for (const line of textLines) {
    RESULT_COUNT_PATTERN.lastIndex = 0;
    for (const match of line.matchAll(RESULT_COUNT_PATTERN)) {
      const digits = match[1];
      if (!digits) continue;
      const parsed = Number(digits.replace(/,/gu, ""));
      if (Number.isSafeInteger(parsed)) found.add(parsed);
    }
  }
  return found.size === 1 ? [...found][0] : undefined;
}

/** Collects text strings from emitted non-control text nodes for result-count inspection. */
export function collectTextLines(nodes: readonly EnvironmentNode[]): string[] {
  const lines: string[] = [];
  const visit = (node: EnvironmentNode): void => {
    if (node.hidden) return;
    const hasActions = (node.actions?.length ?? 0) > 0;
    const text = node.attributes.text;
    if (!hasActions && typeof text === "string" && text.length > 0) lines.push(text);
    if (node.children) {
      for (const child of node.children) visit(child);
    }
  };
  for (const node of nodes) visit(node);
  return lines;
}

function readDocumentHref(doc: Document): string | undefined {
  const ownHref = doc.location?.href;
  if (typeof ownHref === "string" && ownHref.length > 0) return ownHref;
  const fallbackUrl = (doc as Document & { URL?: unknown }).URL;
  if (typeof fallbackUrl === "string" && fallbackUrl.length > 0) return fallbackUrl;
  return typeof location !== "undefined" ? location.href : undefined;
}

function readSafeSelection(doc: Document): string | undefined {
  const defaultView = doc.defaultView as (Window & { getSelection?: () => Selection | null }) | null;
  const selection = typeof defaultView?.getSelection === "function"
    ? defaultView.getSelection()
    : typeof window !== "undefined" && typeof window.getSelection === "function"
      ? window.getSelection()
      : null;
  if (!selection) return undefined;
  const text = selection.toString();
  if (!text || !text.trim()) return undefined;
  if (selectionTouchesSensitive(selection, doc)) return undefined;
  return text.replace(/\s+/gu, " ").trim();
}

function selectionTouchesSensitive(selection: Selection, doc: Document): boolean {
  if (nodeInSensitiveControl(doc.activeElement)) return true;
  if (nodeInSensitiveControl(selection.anchorNode) || nodeInSensitiveControl(selection.focusNode)) return true;
  if (typeof doc.querySelectorAll !== "function") return false;
  const ranges: Range[] = [];
  for (let i = 0; i < selection.rangeCount; i += 1) ranges.push(selection.getRangeAt(i));
  for (const candidate of doc.querySelectorAll(SENSITIVE_SELECTOR)) {
    if (!isElementSensitive(candidate)) continue;
    if (ranges.some((range) => typeof range.intersectsNode === "function" && range.intersectsNode(candidate))) {
      return true;
    }
  }
  return false;
}

function nodeInSensitiveControl(node: Node | null | undefined): boolean {
  if (!node) return false;
  const element = (node as Node & { tagName?: string }).tagName !== undefined
    ? (node as Element)
    : node.parentElement;
  return element ? isElementSensitive(element) : false;
}
