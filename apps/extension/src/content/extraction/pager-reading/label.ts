import { parsedUrl } from "../../../shared/parsed-url";
import { textOutsideSensitiveControls } from "../../sensitive-text";

/** What a control offers, when its label says. */
export type PaginationControlKind = "next" | "loadMore";

const NEXT_LABEL = /^next\b|\bnext\s+page\b/u;
const LOAD_MORE_LABEL = /\b(?:load|show|view)\s+more\b/u;
/** A control that moves a dated list on: `Later`, `Older`, with at most one word after it and an arrow. */
export const FORWARD_LABEL = /^(?:later|older)(?:\s+\p{L}+)?[^\p{L}\p{N}]*$/u;
/** Forward numbered page labels such as `"Page 2 >>"` or `"Page 2 »"`. */
const PAGE_NUMBER_FORWARD_ARROW = /^page\s+(\d+)\s*(?:>>|»|›|→|>)$/iu;
/** Bare numbered page labels such as `"Page 2"`, disambiguated against current/sibling page numbers. */
const PAGE_NUMBER_BARE = /^page\s+(\d+)$/iu;
const SYMBOL_ONLY_TEXT = /^[^\p{L}\p{N}]+$/u;
const MORE_PAGE_PATH = /\/page\/\d+(?:[/?#]|$)/iu;
/** A form step's way back, which a pager never says: it says Previous. */
export const STEP_BACK_LABEL = /^back\b[^\p{L}\p{N}]*$/u;
/** Strict label for replacing an authored Next control on pagination navs. */
export const PAGER_NEXT_LABEL = /\bnext\s+(?:(?:\p{L}+\s+){0,2})?page\b|^next\b[^\p{L}\p{N}]*$/u;
const MORE_PAGE_PARAMS = new Set(["page", "pg", "pagenum", "pagenumber", "paged", "p", "offset", "start", "skip", "cursor", "after", "page_token", "pagetoken"]);

/** What a control labelled this way offers, or `undefined` when its label says nothing about pagination. */
export function paginationKindForLabel(label: string, rel: string | undefined): PaginationControlKind | undefined {
  if (rel !== undefined && rel.trim().toLowerCase().split(/\s+/u).includes("next")) return "next";
  const text = label.replace(/\s+/gu, " ").trim().toLowerCase();
  if (!text) return undefined;
  if (NEXT_LABEL.test(text) || FORWARD_LABEL.test(text)) return "next";
  const pageArrow = PAGE_NUMBER_FORWARD_ARROW.exec(text);
  if (pageArrow && Number(pageArrow[1]) >= 2) return "next";
  if (LOAD_MORE_LABEL.test(text)) return "loadMore";
  return undefined;
}

/** True when a lowercased label is `"page N >>"` (or similar forward arrow) with `N >= 2`. */
export function isPageNumberArrow(lowerLabel: string): boolean {
  const match = PAGE_NUMBER_FORWARD_ARROW.exec(lowerLabel);
  return match !== null && Number(match[1]) >= 2;
}

/** Reads `aria-label`, then visible text, falling back to `title` when text is empty or symbol-only. */
export function controlLabelSource(control: Element, readText: (el: Element) => string = textOutsideSensitiveControls): string {
  const aria = control.getAttribute("aria-label")?.trim();
  if (aria) return aria;
  const text = readText(control).replace(/\s+/gu, " ").trim();
  const title = control.getAttribute("title")?.trim();
  if (text && !(title && SYMBOL_ONLY_TEXT.test(text))) return text;
  if (title) return title;
  return text;
}

/** True when `element` is marked as the current pagination item (`aria-current` other than `"false"`). */
export function isMarkedCurrentControl(element: Element): boolean {
  const current = element.getAttribute("aria-current");
  return current !== null && current !== "false";
}

/** True for bare `"More"` anchors targeting a paginated URL query parameter or `/page/<N>` path. */
export function isMorePageLink(control: Element, label: string): boolean {
  if (control.tagName.toLowerCase() !== "a") return false;
  if (label !== "more") return false;
  const href = control.getAttribute("href")?.trim();
  if (!href || href.startsWith("#")) return false;
  const base = (control as { baseURI?: string }).baseURI || (typeof document !== "undefined" ? document.URL : "");
  const url = parsedUrl(href, base || undefined);
  if (!url || (url.protocol !== "http:" && url.protocol !== "https:")) return false;
  if (MORE_PAGE_PATH.test(url.pathname)) return true;
  for (const [name] of url.searchParams) {
    if (MORE_PAGE_PARAMS.has(name.toLowerCase())) return true;
  }
  return false;
}

/** True for bare `"Page N"` controls advancing past `aria-current`, or when no lower `"Page M"` sibling exists. */
export function isBarePageForward(
  control: Element,
  peerControls: readonly Element[],
  labelOfControl: (el: Element) => string
): boolean {
  const match = PAGE_NUMBER_BARE.exec(labelOfControl(control));
  if (!match) return false;
  const targetPage = Number(match[1]);
  if (!Number.isSafeInteger(targetPage) || targetPage < 2) return false;
  const current = peerControls.find(isMarkedCurrentControl);
  if (current) {
    const currentText = labelOfControl(current);
    const currentNum = /^\d+$/u.test(currentText)
      ? Number(currentText)
      : Number(PAGE_NUMBER_BARE.exec(currentText)?.[1]);
    return Number.isSafeInteger(currentNum) && targetPage === currentNum + 1;
  }
  return !peerControls.some((peer) => {
    if (peer === control) return false;
    const other = PAGE_NUMBER_BARE.exec(labelOfControl(peer));
    return other !== null && Number(other[1]) < targetPage;
  });
}

/** Fast label pre-filter for page-drawn pagination controls without invoking style/hidden walks. */
export function hasFastDrawnPagerLabel(element: Element, maxDrawnLabel: number): boolean {
  const aria = element.getAttribute("aria-label")?.trim();
  const title = element.getAttribute("title")?.trim();
  const raw = aria || (element.textContent?.trim() ?? "");
  const label = (raw && !(title && SYMBOL_ONLY_TEXT.test(raw))) ? raw : (title ?? raw);
  if (!label || label.length > maxDrawnLabel) return false;
  const lower = label.replace(/\s+/gu, " ").trim().toLowerCase();
  return paginationKindForLabel(lower, undefined) !== undefined || PAGER_NEXT_LABEL.test(lower) || FORWARD_LABEL.test(lower) || isPageNumberArrow(lower);
}
