// Whether the page is still working.
//
// A snapshot taken mid-flight looks exactly like a snapshot of a page that has
// settled, and the difference decides whether a missing element is a failure or
// a race. Four independent signals answer it, and they are kept separate rather
// than collapsed into one boolean because they fail differently: the document's
// own `readyState`, the regions the author marked `aria-busy`, the progress
// bars and spinners on screen, and a live region whose words say it is loading.
//
// The spinner heuristic is a heuristic, so it is bounded on both sides: an
// element qualifies only if its own class, id or test id names it as one *and*
// it is actually painted, which keeps the permanently-present-but-empty
// progress container of a fixture or a real page out of the evidence. That is
// a rule about what counts as a loading signal, not a bound on the page: every
// element, painted or not, is in the snapshot's element list.
//
// Every indicator and every busy region is reported, in composed document
// order, open shadow roots included (t200): there was a cap of eight of each,
// and a label cut to 120 characters. The words of a live region -- asked
// whether they say it is loading, and read as an indicator's label -- are read
// through `textOutsideSensitiveControls` (`../sensitive-text.ts`), so a status
// message holding a sensitive control's contents does not quote them.
//
// What counts as painted (`painted.ts`) and as a busy region (`busy-region.ts`)
// are their own modules, because the in-place effect watch asks the same
// busy-region question of a link click and the two must not drift apart.

import { selectorFor } from "../selector";
import { accessibleNameFor, normalizedText } from "../identity";
import { pageChangeCounter } from "../page-changes";
import { textOutsideSensitiveControls } from "../sensitive-text";
import { queryComposedInOrder } from "../shadow-dom";
import { present } from "../../shared/present";
import { isBusyRegion } from "./busy-region";
import { isPainted, isVisuallyPaintedInViewport } from "./painted";
import type { LoadingEvidence, LoadingIndicator } from "./types";

const QUIET_MUTATION_MS = 400;

/** Every element that could be a busy region; `isBusyRegion` decides which are. */
const BUSY_CANDIDATES = "[aria-busy]";
const PROGRESS_SELECTOR = "progress,[role='progressbar']";
const EXPLICIT_LOADING_MARKER_SELECTOR = [
  "[data-skeleton]:not([data-skeleton='false'])",
  "[data-loading]:not([data-loading='false'])",
  "[data-busy='true']",
  "[data-state='loading']"
].join(",");
const HEURISTIC_SPINNER_SELECTOR = [
  "[class*='spinner']",
  "[class*='loader']",
  "[class*='loading']",
  "[class*='skeleton']",
  "[id*='spinner']",
  "[id*='loading']",
  "[data-testid*='spinner']",
  "[data-testid*='loading']",
  "[data-testid*='skeleton']"
].join(",");
const SPINNER_SELECTOR = `${EXPLICIT_LOADING_MARKER_SELECTOR},${HEURISTIC_SPINNER_SELECTOR}`;
const STATUS_SELECTOR = "[role='status'],[role='alert'],[aria-live='polite'],[aria-live='assertive']";
const LOADING_WORDS = /\b(loading|saving|submitting|processing|uploading|refreshing|updating|working|please wait)\b/iu;
const LOADING_TOKEN = /^(?:spinner|loader|loading|skeleton)$/u;
const NEGATED_OR_IDLE_TOKEN = /^(?:not|non|no|done|loaded|complete|completed|finished|stopped|idle|inactive|lazy|ready|preloaded)$/u;
const CONTENT_HOST_TAGS = new Set([
  "a", "button", "input", "select", "textarea", "h1", "h2", "h3", "h4", "h5", "h6",
  "nav", "header", "footer", "main", "article", "section", "table", "ul", "ol", "li", "p", "label", "form"
]);
const INTERACTIVE_OR_HEADING_SELECTOR = "a[href],button,input,select,textarea,h1,h2,h3,h4,h5,h6";
const LOADING_PHRASE_ONLY = /^(?:(?:please|wait|loading|saving|submitting|processing|uploading|refreshing|updating|working|data|results|content|page|more|items|now|still|is|are|in|progress|video|player|for|a|moment)\b[\s.,…!:/-]*)+$/iu;

export function loadingEvidence(): LoadingEvidence {
  const documentState = document.readyState;
  const busyRegions = queryComposedInOrder(BUSY_CANDIDATES).filter(isBusyRegion).map((element) => selectorFor(element));
  const indicators = loadingIndicators();
  const pendingNavigation = (documentState !== "complete" && !isQuietPaintedDocument(documentState))
    || isUnhydratedSpaShell(document);
  return present<LoadingEvidence>({
    documentState,
    busy: pendingNavigation || busyRegions.length > 0 || indicators.length > 0,
    busyRegions,
    indicators,
    pendingNavigation
  });
}

const SKIP_SHELL_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "META", "LINK"]);
const SHELL_INTERACTIVE_TAGS = new Set(["INPUT", "SELECT", "TEXTAREA", "BUTTON", "IMG", "VIDEO", "AUDIO", "CANVAS"]);
const SHELL_TEXT_TAGS = new Set(["A", "H1", "H2", "H3", "H4", "H5", "H6", "P", "LI", "ARTICLE", "TABLE", "TD", "TH", "BLOCKQUOTE"]);

/**
 * Whether a `complete` document with client-side hydrating scripts still holds only an unhydrated
 * SPA shell (`0` or fewer than 3 painted content/interactive nodes and sparse rendered body text).
 */
export function isUnhydratedSpaShell(doc: Document = document): boolean {
  if (doc.readyState !== "complete") return false;
  if (!hasHydratingScripts(doc)) return false;
  const root = doc.body ?? doc.documentElement;
  if (!root) return false;
  const visibleText = visibleShellText(root).replace(/\s+/gu, " ").trim();
  if (visibleText.length >= 80) return false;
  return countRenderedShellNodes(root, 0) < 3;
}

function hasHydratingScripts(doc: Document): boolean {
  if (typeof doc.querySelectorAll === "function") {
    for (const script of doc.querySelectorAll("script")) {
      if (script.hasAttribute("src") || script.getAttribute("type")?.toLowerCase() === "module") return true;
    }
    for (const link of doc.querySelectorAll("link")) {
      if (link.getAttribute("rel")?.toLowerCase() === "modulepreload") return true;
    }
  }
  return Array.isArray((doc as { scripts?: unknown }).scripts) && ((doc as { scripts?: ArrayLike<unknown> }).scripts?.length ?? 0) > 0;
}

function isHiddenShellElement(element: Element): boolean {
  if (element.hasAttribute("hidden") || element.getAttribute("aria-hidden") === "true") return true;
  if (typeof getComputedStyle === "function") {
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return true;
  }
  return false;
}

function visibleShellText(element: Element): string {
  if (SKIP_SHELL_TAGS.has(element.tagName) || isHiddenShellElement(element)) return "";
  const children = Array.from(element.children ?? []);
  if (children.length === 0) return element.textContent ?? "";
  let collected = "";
  for (const child of Array.from(element.childNodes ?? [])) {
    if (child.nodeType === 3) {
      collected += ` ${child.textContent ?? ""}`;
    } else if (child.nodeType === 1) {
      collected += ` ${visibleShellText(child as Element)}`;
    }
  }
  return collected || children.map((child) => visibleShellText(child)).join(" ");
}

function countRenderedShellNodes(element: Element, found: number): number {
  if (found >= 3) return found;
  let total = found;
  for (const child of Array.from(element.children ?? [])) {
    if (SKIP_SHELL_TAGS.has(child.tagName) || isHiddenShellElement(child)) continue;
    const role = child.getAttribute("role")?.trim().toLowerCase();
    const text = (child.textContent ?? "").trim();
    const isInteractive = SHELL_INTERACTIVE_TAGS.has(child.tagName) || role === "button" || role === "link" || role === "textbox";
    const isContent = SHELL_TEXT_TAGS.has(child.tagName) && text.length > 0 && isPainted(child);
    if ((isInteractive && isPainted(child)) || isContent) {
      total += 1;
      if (total >= 3) return total;
    }
    total = countRenderedShellNodes(child, total);
    if (total >= 3) return total;
  }
  return total;
}

/**
 * When the DOM already holds real painted content and DOM mutations have gone
 * quiet, a slow subresource holding `readyState` at `"interactive"` (or even
 * `"loading"` once quiet) is no longer a pending navigation; active spinners or
 * `aria-busy` regions still keep `busy: true`.
 */
function isQuietPaintedDocument(documentState: DocumentReadyState): boolean {
  if (!hasPaintedDocumentContent()) return false;
  const quietMs = pageChangeCounter.quietForMs();
  if (documentState === "interactive") {
    return quietMs === undefined || quietMs >= QUIET_MUTATION_MS;
  }
  return documentState === "loading" && quietMs !== undefined && quietMs >= QUIET_MUTATION_MS;
}

function hasPaintedDocumentContent(): boolean {
  const root = document.body ?? document.documentElement;
  if (!root) return false;
  if (typeof getComputedStyle === "function") {
    const style = getComputedStyle(root);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return false;
  }
  const children = Array.from(root.children ?? []);
  if (children.some((child) => isPainted(child))) return true;
  return (root.textContent ?? "").trim().length > 0;
}

/** Every painted indicator, in document order, each named by the first kind that claims it. */
function loadingIndicators(): LoadingIndicator[] {
  const indicators: LoadingIndicator[] = [];
  for (const element of queryComposedInOrder(`${PROGRESS_SELECTOR},${STATUS_SELECTOR},${SPINNER_SELECTOR}`)) {
    const kind = indicatorKind(element);
    if (kind) indicators.push(indicator(element, kind));
  }
  return indicators;
}

/**
 * A progress bar is one by markup. A live region whose words say it is loading
 * is the author telling a reader directly, so it is asked before the class-name
 * heuristic can call the same element a spinner; a live region that says
 * nothing of the kind may still be one. Decorative spinners and skeletons
 * routinely carry `aria-hidden="true"`, so they use `isVisuallyPainted`.
 */
function indicatorKind(element: Element): LoadingIndicator["kind"] | undefined {
  if (element.matches(PROGRESS_SELECTOR) && isPainted(element)) return isIndeterminateProgressbar(element) ? "progressbar" : undefined;
  if (element.matches(STATUS_SELECTOR) && isPainted(element) && LOADING_WORDS.test(textOutsideSensitiveControls(element))) return "status";
  if (element.matches(EXPLICIT_LOADING_MARKER_SELECTOR) && isVisuallyPaintedInViewport(element)) return "spinner";
  return element.matches(HEURISTIC_SPINNER_SELECTOR) && isGenuineHeuristicSpinner(element) ? "spinner" : undefined;
}

function isGenuineHeuristicSpinner(element: Element): boolean {
  if (!isVisuallyPaintedInViewport(element)) return false;
  const tag = element.tagName.toLowerCase();
  if (CONTENT_HOST_TAGS.has(tag)) return false;
  const tokenMatch = classifyLoadingTokens(element);
  if (tokenMatch === "none") return false;
  if (hasInteractiveOrHeadingDescendant(element)) return false;

  const text = normalizedText(textOutsideSensitiveControls(element)) ?? "";
  if (text.length > 0 && (!LOADING_WORDS.test(text) || !LOADING_PHRASE_ONLY.test(text))) {
    return false;
  }

  // In real browsers where `animationName` is exposed, require active animation (or explicit
  // loading words) for spinner/loader/loading heuristics so static icons never stall `settled`.
  if (tokenMatch === "animated" && typeof getComputedStyle === "function") {
    const style = getComputedStyle(element) as CSSStyleDeclaration & { animationName?: string; animationPlayState?: string };
    if (typeof style.animationName === "string" && text.length === 0 && !hasActiveSpinnerAnimation(element)) {
      return false;
    }
  }
  return true;
}

function classifyLoadingTokens(element: Element): "none" | "skeleton" | "animated" {
  const sources = [
    element.getAttribute("class") ?? "",
    element.getAttribute("id") ?? "",
    element.getAttribute("data-testid") ?? ""
  ];
  let matchedAnimated = false;
  let matchedSkeleton = false;
  for (const raw of sources) {
    if (!raw) continue;
    for (const part of raw.trim().split(/\s+/u)) {
      if (!part) continue;
      const tokens = part
        .replace(/([a-z0-9])([A-Z])/gu, "$1-$2")
        .toLowerCase()
        .split(/[^a-z0-9]+/u)
        .filter(Boolean);
      if (tokens.some((tok) => NEGATED_OR_IDLE_TOKEN.test(tok))) continue;
      if (tokens.some((tok) => tok === "skeleton")) matchedSkeleton = true;
      else if (tokens.some((tok) => LOADING_TOKEN.test(tok))) matchedAnimated = true;
    }
  }
  if (matchedSkeleton) return "skeleton";
  return matchedAnimated ? "animated" : "none";
}

function hasInteractiveOrHeadingDescendant(element: Element): boolean {
  if (typeof element.querySelector === "function") {
    return element.querySelector(INTERACTIVE_OR_HEADING_SELECTOR) !== null;
  }
  if (typeof element.querySelectorAll === "function") {
    return element.querySelectorAll(INTERACTIVE_OR_HEADING_SELECTOR).length > 0;
  }
  return false;
}

function hasActiveSpinnerAnimation(element: Element): boolean {
  const isAnimating = (el: Element): boolean => {
    const style = getComputedStyle(el) as CSSStyleDeclaration & { animationName?: string; animationPlayState?: string };
    return typeof style.animationName === "string"
      && style.animationName !== ""
      && style.animationName !== "none"
      && style.animationPlayState !== "paused";
  };
  if (isAnimating(element)) return true;
  if (typeof element.querySelector === "function" && element.querySelector("animate,animateTransform") !== null) {
    return true;
  }
  const stack: Element[] = Array.from(element.children ?? []);
  let inspected = 0;
  while (stack.length > 0 && inspected < 12) {
    const child = stack.pop()!;
    inspected += 1;
    const tag = child.tagName.toLowerCase();
    if (tag === "animate" || tag === "animatetransform") return true;
    if (isAnimating(child)) return true;
    for (const next of Array.from(child.children ?? [])) stack.push(next);
  }
  return false;
}

/** Determinate progress bars (finite `aria-valuenow` or `value`) show completed progress, not loading. */
function isIndeterminateProgressbar(element: Element): boolean {
  const ariaValueNow = element.getAttribute("aria-valuenow")?.trim();
  if (ariaValueNow !== undefined && ariaValueNow !== "" && Number.isFinite(Number(ariaValueNow))) return false;
  const valueAttr = element.getAttribute("value")?.trim();
  if (valueAttr !== undefined && valueAttr !== "" && Number.isFinite(Number(valueAttr))) return false;
  return true;
}

function indicator(element: Element, kind: LoadingIndicator["kind"]): LoadingIndicator {
  const label = accessibleNameFor(element) ?? normalizedText(textOutsideSensitiveControls(element));
  return present<LoadingIndicator>({ selector: selectorFor(element), kind, label: label || undefined });
}
