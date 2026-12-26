// Whether what is on screen asks for something only a person can give.
//
// "Needs a person" means exactly three things here, and they are the line
// `blocking-dialog.ts` and `results.ts` draw between a page condition recovery
// may deal with and one it must never try to get past:
//
// - `captcha`: a robot check -- a vendor widget, or a "type the characters you
//   see" image. Answering it is the check's whole point.
// - `credential`: a password, or a one-time or second-factor code. Only the
//   person holds it.
// - `payment`: card details, or a request to confirm a payment. The person
//   decides whether money moves.
//
// Each is read from what the page declares -- a control's `type` or
// `autocomplete`, a vendor widget's frame or container, an image's accessible
// name -- and, failing that, from the words of the headings and labels that
// explain the challenge. Nothing here reads a field's value, and nothing read
// here leaves this module: the answer is one closed word.
//
// A dialog is small and wholly on screen, so all of its text is read. A page
// is not: an ordinary page may mention a captcha or have a card field on its
// checkout form without being a challenge, so a page is read only for a robot
// check or a code prompt, and only in its headings and labels -- unless the
// whole page is small enough to be nothing but an interstitial, when all of its
// painted text is read, as a dialog's is. A traffic screen is often a bare
// document with its words in paragraphs: the crossborder marketplace's has no
// heading at all, only "please confirm you are not a robot" and a box reading
// "I'm not a robot", and live runs 15 and 17 navigated onto it eleven times
// without anything seeing it. A reCAPTCHA v3 badge, which sits on every page of
// the sites that use it and asks nothing of anyone, is not a robot check.
//
// Every read enters the open shadow roots beneath the root. The interference
// defence now finds a way out inside a widget's shadow root, and it may press
// one only because this said the widget asks for nothing of the person's -- so
// a robot check drawn inside a shadow root has to be seen here first, or the
// defence would close it. A closed root cannot be read, here or anywhere.
//
// A robot check is also read for **who clears it** (`robotCheckIn`), because
// FluxIQ never presses, types into, solves or reloads one, so what it does
// next depends on whether the check goes away without anyone:
//
// - `self_clearing`: the page says it is checking and will let the visitor on
//   by itself -- "Checking your browser before you continue", "Checking you
//   are human...", "we'll check your browser again automatically in 8
//   seconds", or a disabled button reading "Checking..." on a page about
//   robots, humans or the browser. The automation waits it out.
// - `person_only`: the page asks the visitor to prove something -- an "I'm
//   not a robot" box, "Confirm you are human", a press-and-hold with no
//   countdown, characters in a picture. Only a person may answer it.
//
// Characters in a picture, or a security image, are always the person's: no
// countdown answers them. Otherwise a check that says it is checking by itself
// is self-clearing even when it also offers a box or a hold, because waiting
// is then an honest way through; one that does not clear in time is handed to
// the person by whoever waited (`runtime/landed-check-wait.ts`,
// `robot-check/robot-check-watch.ts`). The line is drawn from the wording and
// structure a visitor reads, never from a site's name.
//
// Beyond its headings and a whole interstitial, a page is read in the regions
// it draws a notice or a check into over its own content: a dialog, an alert
// or status region, a live region, each read in full as a dialog is. A search
// feed covered by "Checking your browser" in a `role="alert"`, or a quote form
// whose modal turns into "Confirm you are human", is a long page whose check
// is in neither its headings nor a small document.

import { composedParent, openRootsWithin } from "../shadow-dom";

export type ChallengeKind = "captcha" | "credential" | "payment";

/** Who clears a robot check: the page by itself, given time, or only a person. */
export type RobotCheckKind = "self_clearing" | "person_only";

/** What the root, painted, asks for that only a person can give; `undefined` when it asks for none of it. */
export function challengeIn(root: Element, scope: "dialog" | "page"): ChallengeKind | undefined {
  // In a dialog every robot check is `captcha`, a self-clearing one included:
  // the interference defence reads this to know which layers it must never
  // press through. On a page only one a person must answer is, because the
  // gate that reads a page (`results.ts`) hands it to the person; a
  // self-clearing check there is waited out instead -- by the navigation or
  // click that met it, or by the retry a missing target is given.
  const robotCheck = robotCheckIn(root, scope);
  if (robotCheck === "person_only" || (robotCheck === "self_clearing" && scope === "dialog")) return "captcha";
  if (renderedMatch(root, CODE_SELECTOR)) return "credential";
  if (scope === "dialog") {
    if (renderedMatch(root, PASSWORD_SELECTOR)) return "credential";
    if (renderedMatch(root, CARD_SELECTOR)) return "payment";
  }
  const text = scopeText(root, scope);
  if (CODE_WORDS.test(text)) return "credential";
  if (scope === "dialog" && PAYMENT_WORDS.test(text)) return "payment";
  return undefined;
}

/** Whether the root, painted, shows a robot check, and who clears it; `undefined` when it shows none. */
export function robotCheckIn(root: Element, scope: "dialog" | "page"): RobotCheckKind | undefined {
  if (scope === "dialog") {
    const text = scopeText(root, "dialog");
    if (renderedMatch(root, PICTURE_CHECK_SELECTOR) || PICTURE_WORDS.test(text)) return "person_only";
    if (SELF_CLEARING_WORDS.test(text) || checkingControlIn(root, text) || retriesByItselfIn(root, text)) return "self_clearing";
    if (renderedWidgetMatch(root, NON_WIDGET_CAPTCHA_SELECTOR, false) || hasVisibleRecaptchaChallengeFrame(root, false) || PERSON_WORDS.test(text)) {
      return "person_only";
    }
    return undefined;
  }

  if (isContentRichPage(root)) {
    for (const region of visibleRegionElements(root)) {
      const regionCheck = robotCheckIn(region, "dialog");
      if (regionCheck !== undefined) return regionCheck;
    }
    if (renderedWidgetMatch(root, CAPTCHA_WIDGET_SELECTOR, true)) return "person_only";
    if (hasVisibleRecaptchaChallengeFrame(root, true)) return "person_only";
    return undefined;
  }

  const text = scopeText(root, "page");
  if (renderedMatch(root, PICTURE_CHECK_SELECTOR) || PICTURE_WORDS.test(text)) return "person_only";
  if (SELF_CLEARING_WORDS.test(text) || checkingControlIn(root, text) || retriesByItselfIn(root, text)) return "self_clearing";
  if (renderedWidgetMatch(root, NON_WIDGET_CAPTCHA_SELECTOR, false) || hasVisibleRecaptchaChallengeFrame(root, false) || PERSON_WORDS.test(text)) {
    return "person_only";
  }
  return undefined;
}

/** The words a scope is read in: all of a dialog's; a page's headings, a whole interstitial, and its check regions. */
function scopeText(root: Element, scope: "dialog" | "page"): string {
  if (scope === "dialog") return renderedText(root);
  return `${headingText(root)} ${interstitialText(root)} ${regionText(root)}`;
}

const CAPTCHA_WIDGET_SELECTOR = [
  'iframe[src*="recaptcha" i]:not([src*="size=invisible" i])',
  'iframe[src*="hcaptcha" i]:not([src*="size=invisible" i])',
  'iframe[src*="turnstile" i]',
  'iframe[src*="challenges.cloudflare.com" i]',
  'iframe[src*="awswaf" i]',
  'iframe[src*="captcha.awswaf" i]',
  'iframe[src*="captcha" i]:not([src*="size=invisible" i])',
  'iframe[title*="captcha" i]:not([src*="size=invisible" i])',
  'iframe[aria-label*="captcha" i]:not([src*="size=invisible" i])',
  "aws-waf-captcha",
  ".g-recaptcha:not([data-size=\"invisible\"])",
  ".h-captcha:not([data-size=\"invisible\"])",
  ".cf-turnstile:not([data-size=\"invisible\"])",
  '[role="checkbox"][aria-label*="not a robot" i]',
  '[role="checkbox"][aria-label*="human" i]',
  '[role="checkbox"][aria-label*="captcha" i]',
  'input[aria-label*="captcha" i]'
].join(", ");

const RECAPTCHA_BFRAME_SELECTOR = 'iframe[src*="recaptcha" i][src*="/bframe" i]';

const NON_WIDGET_CAPTCHA_SELECTOR = [
  CAPTCHA_WIDGET_SELECTOR,
  '[aria-label*="captcha" i]:not(a)',
  'img[alt*="captcha" i]'
].join(", ");

/** A picture the visitor must read back, which only a person can. */
const PICTURE_CHECK_SELECTOR = '[aria-label*="security image" i]:not(a), img[alt*="security image" i]';

const CODE_SELECTOR = 'input[autocomplete="one-time-code"]';
const PASSWORD_SELECTOR = 'input[type="password"], input[autocomplete="current-password"]';
const CARD_SELECTOR = 'input[autocomplete^="cc-"]';

/** A check that asks the visitor to read something back from a picture. */
const PICTURE_WORDS = /\bcharacters (?:you see|shown|in the (?:image|picture))\b|\btype the (?:characters|text|letters) (?:you see|in the (?:image|picture))\b/iu;

/**
 * A check that asks the visitor to prove something: tick a box, confirm they
 * are human, say whether they are a robot. "Press and hold" alone is not here:
 * a voice-message button says it too.
 */
const PERSON_WORDS = /\bcaptcha\b|\bnot an? (?:robot|bot)\b|\b(?:verify|confirm|prove) (?:that )?you(?:['’]re| are) (?:a )?human\b|\bare you (?:a )?(?:human|robot)\b|\brobot or (?:a )?human\b|\bhuman or (?:a )?robot\b/iu;

/**
 * A check that says it is looking at the visitor now and will let them on by
 * itself: it is checking the browser or the visitor, or it will check again
 * automatically. A bare countdown ("redirected in 5 seconds") is not here: a
 * page after a form says that too.
 */
const SELF_CLEARING_WORDS = /\bchecking (?:that |if |whether )?your browser\b|\b(?:checking|verifying) (?:that |if |whether )?you(?:['’]re| are) (?:a )?human\b|\bcheck (?:your browser |you )?again automatically\b/iu;

/**
 * A page that says it will try again by itself (t903): a verb of trying again -- try, retry,
 * check, verify, reload, refresh, continue, redirect -- in the same sentence as "automatically",
 * "by itself" or "on its own". professional-network's check says "I'm not a robot ... Or wait a
 * few seconds and we'll try again automatically", and only "check ... again automatically" was
 * known, so the check was handed to a person and the read stopped at 10 of 23 people. The page's
 * own promise is the signal, not one phrase of it.
 *
 * Read only inside a robot check's context (`retriesByItselfIn`): "Trying again in 2 seconds" on
 * a team page loading its people is no check at all. And it never outranks a picture check, which
 * only a person can read. A check that says it will clear and does not is still handed to the
 * person once its wait is spent (`robot-check/robot-check-watch.ts`): a real person check is
 * never waited out.
 */
const RETRIES_BY_ITSELF_WORDS = /\b(?:try|trying|tries|retry|retrying|retries|check|checking|verify|verifying|reload|reloading|refresh|refreshing|continue|continuing|redirect|redirecting)\b[^.!?\n]*\b(?:automatically|by itself|on its own)\b/iu;

/** A control's own words that a check is still running. */
const CHECKING_CONTROL_WORDS = /\b(?:checking|verifying)\b/iu;

/** Words that make a disabled "Checking..." control a robot check's, rather than a stock or address check's. */
const CHECK_CONTEXT_WORDS = /\b(?:robots?|human|your browser|unusual (?:traffic|activity)|security check|bots?)\b/iu;

const CODE_WORDS = /\bone[- ]time (?:pass)?code\b|\bverification code\b|\btwo[- ]factor\b|\b2-step verification\b|\bauthentication code\b|\bauthenticator app\b/iu;
const PAYMENT_WORDS = /\bconfirm (?:your |this )?(?:payment|purchase)\b|\bauthori[sz]e (?:this |the )?payment\b|\b3-?d ?secure\b|\bverify (?:your |this )?(?:payment|card)\b/iu;

/** At most this much text is read from one dialog or from one page's headings. */
const TEXT_LIMIT = 4_000;

/**
 * At most this much painted text, whitespace collapsed, makes a page an
 * interstitial whose every word is read. The crossborder marketplace's traffic
 * screen is about 170 characters; a page of ordinary content, even an empty
 * basket with its header and footer, is well past this, and an article that
 * explains robot checks is prose far longer than any check.
 */
const INTERSTITIAL_TEXT_LIMIT = 1_000;

/** The headings and labels that say what a page is asking for. */
const HEADING_SELECTOR = 'h1, h2, h3, h4, h5, h6, [role="heading"], label, legend';

/** The regions a page draws a notice or a check into over its own content. */
const REGION_SELECTOR = 'dialog[open], [role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="alert"], [role="status"], [aria-live="assertive"], [aria-live="polite"]';

/** A control a page disables while something it started is still running. */
const DISABLED_CONTROL_SELECTOR = 'button:disabled, input[type="button"]:disabled, input[type="submit"]:disabled, [role="button"][aria-disabled="true"], button[aria-disabled="true"]';

/** Whether anything under the root, or the root itself, matches and is painted on screen. An unsupported selector is no answer. */
function renderedMatch(root: Element, selector: string): boolean {
  try {
    if (root.matches(selector) && isElementPainted(root, root)) return true;
    for (const scope of [root, ...openRootsWithin(root)]) {
      for (const element of scope.querySelectorAll(selector)) {
        if (isElementPainted(element, root)) return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Matches interactive CAPTCHA widgets while ignoring passive/background embeds:
 * `.grecaptcha-badge` containers, `data-size="invisible"` wrappers, hidden/zero-opacity/
 * offscreen/tiny frames (such as parked reCAPTCHA `bframe` popups), and non-blocking
 * form widgets placed inside a content-rich page's `<footer>`.
 */
function renderedWidgetMatch(root: Element, selector: string, excludeRichPageFooter: boolean): boolean {
  try {
    if (root.matches(selector) && isActiveCaptchaWidget(root, root, excludeRichPageFooter)) return true;
    for (const scope of [root, ...openRootsWithin(root)]) {
      for (const element of scope.querySelectorAll(selector)) {
        if (isActiveCaptchaWidget(element, root, excludeRichPageFooter)) return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Detects an actively displayed reCAPTCHA `bframe` challenge popup even when its `src`
 * carries `size=invisible` (reCAPTCHA v2 Invisible upgrades low-score requests to a visible
 * image challenge frame). Passive parked `bframe`s are hidden/offscreen and ignored.
 */
function hasVisibleRecaptchaChallengeFrame(root: Element, excludeRichPageFooter: boolean): boolean {
  if (!hasDocumentLayout(root)) return false;
  try {
    for (const scope of [root, ...openRootsWithin(root)]) {
      for (const element of scope.querySelectorAll(RECAPTCHA_BFRAME_SELECTOR)) {
        if (!isActiveCaptchaWidget(element, root, excludeRichPageFooter)) continue;
        const rect = element.getBoundingClientRect();
        if (rect.width >= 100 && rect.height >= 100) return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

function isActiveCaptchaWidget(element: Element, root: Element, excludeRichPageFooter: boolean): boolean {
  if (!isElementPainted(element, root)) return false;
  if (isPassiveRecaptchaOrInvisibleWidget(element)) return false;
  if (excludeRichPageFooter && isPassiveFooterWidget(element)) return false;
  if (isTinyOrOffscreenWidget(element, root)) return false;
  return true;
}

function isElementPainted(element: Element, _root: Element, memo?: WeakMap<Element, boolean>): boolean {
  if (element.getClientRects().length === 0) return false;
  return areComputedStylesVisible(element, memo);
}

function areComputedStylesVisible(element: Element, memo?: WeakMap<Element, boolean>): boolean {
  const cached = memo?.get(element);
  if (cached !== undefined) return cached;
  const style = computedStyleOf(element);
  if (style) {
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") {
      memo?.set(element, false);
      return false;
    }
    const opacity = typeof style.opacity === "string" ? style.opacity.trim() : "";
    if (opacity !== "" && Number(opacity) === 0) {
      memo?.set(element, false);
      return false;
    }
  }
  const parent = parentElementOf(element);
  const visible = parent ? areComputedStylesVisible(parent, memo) : true;
  memo?.set(element, visible);
  return visible;
}

function isPassiveRecaptchaOrInvisibleWidget(element: Element): boolean {
  for (let cur: Element | null = element; cur; cur = parentElementOf(cur)) {
    const cls = cur.getAttribute?.("class") ?? "";
    if (/\bgrecaptcha-badge\b/iu.test(cls)) return true;
    const dataSize = cur.getAttribute?.("data-size")?.trim().toLowerCase();
    if (dataSize === "invisible") return true;
  }
  return false;
}

function isPassiveFooterWidget(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  const cls = element.getAttribute?.("class") ?? "";
  const src = element.getAttribute?.("src") ?? "";
  const isBlockingWallVendor = tag === "aws-waf-captcha"
    || /\bcf-turnstile\b/iu.test(cls)
    || /(?:challenges\.cloudflare\.com|turnstile|awswaf)/iu.test(src);
  if (isBlockingWallVendor) return false;
  for (let cur: Element | null = element; cur; cur = parentElementOf(cur)) {
    const ancTag = cur.tagName?.toLowerCase?.();
    if (ancTag === "footer") return true;
    const role = cur.getAttribute?.("role")?.trim().toLowerCase().split(/\s+/u)[0];
    if (role === "contentinfo") return true;
  }
  return false;
}

function isTinyOrOffscreenWidget(element: Element, root: Element): boolean {
  if (typeof element.getBoundingClientRect !== "function" || !hasDocumentLayout(root)) return false;
  const rect = element.getBoundingClientRect();
  if (rect.width <= 1 && rect.height <= 1) return true;
  if (rect.right <= 0 || rect.bottom <= 0) return true;
  const view = root.ownerDocument?.defaultView ?? (typeof window !== "undefined" ? window : undefined);
  if (view && view.innerWidth > 0 && view.innerHeight > 0 && isWithinFixedLayer(element)) {
    if (rect.left >= view.innerWidth || rect.top >= view.innerHeight) return true;
  }
  return false;
}

function isWithinFixedLayer(element: Element): boolean {
  for (let cur: Element | null = element; cur; cur = parentElementOf(cur)) {
    if (computedStyleOf(cur)?.position === "fixed") return true;
  }
  return false;
}

function hasDocumentLayout(root: Element): boolean {
  const docEl = root.ownerDocument?.documentElement;
  for (const el of [root, docEl]) {
    if (el && typeof el.getBoundingClientRect === "function") {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return true;
    }
  }
  return false;
}

function parentElementOf(element: Element): Element | null {
  if ("parentNode" in element) {
    return composedParent(element);
  }
  return (element as { parentElement?: Element | null }).parentElement ?? null;
}

function computedStyleOf(element: Element): CSSStyleDeclaration | undefined {
  const view = element.ownerDocument?.defaultView ?? (typeof window !== "undefined" ? window : undefined);
  const readStyle = typeof view?.getComputedStyle === "function"
    ? view.getComputedStyle.bind(view)
    : (typeof getComputedStyle === "function" ? getComputedStyle : undefined);
  if (!readStyle) return undefined;
  return readStyle(element);
}

/** The root's text as a reader sees it, bounded. `innerText` skips what is not rendered; `textContent` is the fallback where there is no layout. */
function renderedText(root: Element, limit = TEXT_LIMIT): string {
  // `innerText` does not read into a shadow root, so each open root's own
  // top-level elements are read after the root's text.
  let text = elementText(root);
  for (const shadow of openRootsWithin(root)) {
    for (const child of shadow.children) {
      if (text.length >= limit) return text.slice(0, limit);
      text += ` ${elementText(child)}`;
    }
  }
  return text.slice(0, limit);
}

function elementText(element: Element): string {
  return element instanceof HTMLElement && typeof element.innerText === "string" ? element.innerText : element.textContent ?? "";
}

/** All of the root's painted text when there is little enough of it to be an interstitial; otherwise nothing. */
function interstitialText(root: Element): string {
  // Measured after collapsing, over the whole text: a bound taken first would
  // let a long page whose opening is mostly blank lines pass as a short one.
  const text = renderedText(root, Number.POSITIVE_INFINITY).replace(/\s+/gu, " ").trim();
  return text.length <= INTERSTITIAL_TEXT_LIMIT ? text : "";
}

/** The painted check regions under the root, each read in full, all together bounded. */
function regionText(root: Element): string {
  let text = "";
  for (const element of visibleRegionElements(root)) {
    text += ` ${renderedText(element)}`;
    if (text.length >= TEXT_LIMIT) return text.slice(0, TEXT_LIMIT);
  }
  return text;
}

function visibleRegionElements(root: Element): Element[] {
  return renderedMatches(root, REGION_SELECTOR).filter((element) => !isVisuallyTinyAnnouncement(element));
}

function isVisuallyTinyAnnouncement(element: Element): boolean {
  const classes = (element as { classList?: DOMTokenList }).classList;
  const classAttr = element.getAttribute?.("class") ?? "";
  if (classes?.contains?.("sr-only") || classes?.contains?.("visually-hidden") || /\bsr-only\b|\bvisually-hidden\b/u.test(classAttr)) {
    return true;
  }
  if (typeof element.getBoundingClientRect === "function") {
    const rect = element.getBoundingClientRect();
    if (rect.width <= 2 && rect.height <= 2) return true;
  }
  return false;
}

/**
 * Whether `root` is a content-rich ordinary page (e.g. repository, article, docs, catalog)
 * rather than a small challenge interstitial or single-purpose verification screen.
 */
function isContentRichPage(root: Element): boolean {
  const collapsed = renderedText(root, Number.POSITIVE_INFINITY).replace(/\s+/gu, " ").trim();
  if (collapsed.length <= INTERSTITIAL_TEXT_LIMIT) return false;
  if (renderedMatches(root, "a[href]").length >= 10) return true;
  return renderedMatches(root, HEADING_SELECTOR).length >= 4 && collapsed.length > 1_500;
}

/**
 * Whether a painted, disabled control says a check is still running, on a
 * scope whose words are about robots, humans or the browser: a check that is
 * still deciding, which a visitor can only wait for.
 */
function checkingControlIn(root: Element, text: string): boolean {
  if (!CHECK_CONTEXT_WORDS.test(text)) return false;
  return renderedMatches(root, DISABLED_CONTROL_SELECTOR).some((control) => CHECKING_CONTROL_WORDS.test(control.textContent ?? ""));
}

/**
 * Whether the page promises to try again by itself (`RETRIES_BY_ITSELF_WORDS`), inside a robot
 * check's context: it asks whether the visitor is human or a robot, names a security check or the
 * browser, or draws a captcha. Outside that context the words are any page's.
 */
function retriesByItselfIn(root: Element, text: string): boolean {
  if (!RETRIES_BY_ITSELF_WORDS.test(text)) return false;
  return PERSON_WORDS.test(text) || CHECK_CONTEXT_WORDS.test(text) || renderedMatch(root, NON_WIDGET_CAPTCHA_SELECTOR);
}

/** Every painted element under the root, open shadow roots included, that matches. An unsupported selector matches nothing. */
function renderedMatches(root: Element, selector: string): Element[] {
  const found: Element[] = [];
  const memo = new WeakMap<Element, boolean>();
  try {
    for (const scope of [root, ...openRootsWithin(root)]) {
      for (const element of scope.querySelectorAll(selector)) {
        if (isElementPainted(element, root, memo)) found.push(element);
      }
    }
  } catch (error) {
    if (!(error instanceof Error && error.name === "SyntaxError")) throw error;
  }
  return found;
}

/** The painted headings and labels under the root, joined and bounded. */
function headingText(root: Element): string {
  let text = "";
  for (const scope of [root, ...openRootsWithin(root)]) {
    for (const element of scope.querySelectorAll(HEADING_SELECTOR)) {
      if (element.getClientRects().length === 0) continue;
      text += ` ${element.textContent ?? ""}`;
      if (text.length >= TEXT_LIMIT) return text.slice(0, TEXT_LIMIT);
    }
  }
  return text.slice(0, TEXT_LIMIT);
}
