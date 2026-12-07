import { elementDrawing } from "./identity";
import { isVolatileIdentifier, siblingPosition, type LookupRoot } from "./selector";

export type ElementFingerprint = {
  selector?: string;
  xpath?: string;
  id?: string;
  classNames?: string[];
  visibleText?: string;
  tagName?: string;
  name?: string;
  attributes?: Record<string, string>;
  /** What a wordless control drew (`identity/drawing.ts`): a set of controls, as a class set is. */
  drawing?: string;
};

/**
 * What the stable half of a fingerprint matched in one root, and whether the
 * strategy that answered names a set of elements rather than one (t436).
 *
 * A selector, an xpath, an id, a test id and an authored name each name one
 * control. A class set does not: every option chip of a picker carries the same
 * one, so the first in document order was a guess, and on the crossborder item
 * page it was always the first chip whatever the recording named. The veto then
 * rightly refused it, and because something had answered, the words that would
 * have found the recorded chip were never asked (`reports/r4a-4-saved-chip-
 * not-found.md`). So the class set answers with every element carrying it, up
 * to `MAX_CLASS_SET_MATCHES`, and says it is `shared`: the resolver adds what
 * the recording's words match and lets scoring choose.
 *
 * A drawing (`identity/drawing.ts`, lane 4 t567) is a set the same way: every
 * row draws its save icon alike. So it answers as the class set does, `shared`,
 * with every element of the recorded tag that draws the same -- first, beside
 * the class set's matches, or alone when the page renamed the class. It only
 * ever adds candidates: the record gate and scoring after it choose among
 * them, so an icon in another row, or a picture that changed, is never acted on
 * because of it.
 */
export type StableFingerprintMatches = { matches: Element[]; shared: boolean };

/** Class-set matches handed on. The scorer is given no more than this (`identity/candidates.ts`), so more cannot change which one wins. */
const MAX_CLASS_SET_MATCHES = 60;

/** Elements of the recorded tag read for their drawing. A resolution runs on every action's critical path. */
const MAX_DRAWING_SCAN = 2_000;

/**
 * Resolves the most stable available part of an element fingerprint, looking
 * in `root`: the document, or the shadow root a recorded target's host chain
 * reached (`selector/shadow/scope.ts`). A recorded xpath is written from the
 * top of the element's own tree, so it is evaluated only against a document --
 * the xpath of an element inside a shadow root names nothing XPath can walk to.
 * The first match of the stable strategies, then the first element whose words
 * are the recorded words.
 */
export function findClosestFingerprint(fingerprint: ElementFingerprint, root: LookupRoot = document): Element | null {
  const stable = stableFingerprintMatches(fingerprint, root).matches[0];
  if (stable) return stable;
  if (fingerprint.visibleText) {
    const normalized = normalizeText(fingerprint.visibleText);
    return [...root.querySelectorAll(fingerprint.tagName || "*")].find((element) => normalizeText(element.textContent ?? "") === normalized) ?? null;
  }
  return null;
}

/** Every element the first stable strategy that answers matches in `root`; see `StableFingerprintMatches`. */
export function stableFingerprintMatches(fingerprint: ElementFingerprint, root: LookupRoot = document): StableFingerprintMatches {
  const single = (element: Element): StableFingerprintMatches => ({ matches: [element], shared: false });
  const bySelector = query(root, fingerprint.selector);
  if (bySelector) return single(bySelector);
  // Checked before it is handed over, because an expression XPath cannot parse
  // makes `document.evaluate` *throw* rather than match nothing -- and a throw
  // here leaves `resolveTarget` altogether and fails the step, where a strategy
  // that found nothing would have let the ones below it run.
  if (fingerprint.xpath && !isShadowRoot(root) && isReadableXpath(fingerprint.xpath)) {
    const result = document.evaluate(fingerprint.xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
    if (result instanceof Element) return single(result);
  }
  if (fingerprint.id) {
    const byId = root.getElementById(fingerprint.id);
    if (byId) return single(byId);
  }
  const tag = fingerprint.tagName || "*";
  const testId = fingerprint.attributes?.["data-testid"];
  if (testId) {
    const byTestId = query(root, `[data-testid="${cssString(testId)}"]`);
    if (byTestId) return single(byTestId);
  }
  if (fingerprint.name) {
    const byName = query(root, `${tag}[aria-label="${cssString(fingerprint.name)}"], ${tag}[name="${cssString(fingerprint.name)}"]`);
    if (byName) return single(byName);
  }
  const drawn = fingerprint.drawing ? sameDrawing(root, tag, fingerprint.drawing) : [];
  if (fingerprint.classNames?.length) {
    const classSet = `${tag}${fingerprint.classNames.map((className) => `.${CSS.escape(className)}`).join("")}`;
    // `query` has parsed it, so asking for every match cannot throw.
    if (query(root, classSet)) {
      const classed = [...root.querySelectorAll(classSet)];
      return { matches: [...new Set([...drawn, ...classed])].slice(0, MAX_CLASS_SET_MATCHES), shared: true };
    }
  }
  if (drawn.length) return { matches: drawn.slice(0, MAX_CLASS_SET_MATCHES), shared: true };
  return { matches: [], shared: false };
}

/** The elements of `tag` in `root` that draw `drawing`, in document order, reading at most `MAX_DRAWING_SCAN` of them. */
function sameDrawing(root: LookupRoot, tag: string, drawing: string): Element[] {
  const found: Element[] = [];
  let scanned = 0;
  for (const element of root.querySelectorAll(tag)) {
    scanned += 1;
    if (scanned > MAX_DRAWING_SCAN) break;
    if (elementDrawing(element) === drawing) found.push(element);
  }
  return found;
}

/**
 * A path that resolves to `element` on a later load of the same page.
 *
 * The walk stops at the first id it meets, because an id is unique and the
 * steps above one only add ways to stop matching. That anchor is a *descendant*
 * step, `//*[@id="x"]`: written with one slash it is an absolute step instead,
 * which XPath reads as "the document element, if its id is x", so every path
 * anchored that way resolved to nothing and `findClosestFingerprint`'s xpath
 * fallback silently never answered for an element carrying an id or sitting
 * under one. With no id anywhere the path is absolute from the root, and there
 * the single slash is correct.
 *
 * An id a rendering generated is walked past rather than anchored on, by the
 * same rule `element-anchors.ts` applies and for the same reason: a path
 * anchored on `:r13b8o:` names nothing on the next rendering, and the steps it
 * skipped were the only part of it that would still have been true.
 */
export function xpathFor(element: Element): string {
  const parts: string[] = [];
  let current: Element | null = element;
  let anchored = false;
  while (current) {
    if (current.id && !isVolatileIdentifier(current.id)) {
      parts.unshift(`*[@id=${xpathString(current.id)}]`);
      anchored = true;
      break;
    }
    // Among same-`tagName` siblings, which is what XPath's name test matches; a table lookup inside a capture (`selector/sibling-position.ts`).
    const { index } = siblingPosition(current, current.parentElement, "tag-name");
    parts.unshift(`${current.tagName.toLowerCase()}[${index}]`);
    current = current.parentElement;
  }
  return `${anchored ? "//" : "/"}${parts.join("/")}`;
}

/**
 * Whether a stored xpath is one XPath can read at all.
 *
 * Until the fix above, `xpathString` escaped a quote inside a string literal as
 * `\"`. XPath 1.0 literals have no escape sequence, so that is not a mis-quoted
 * string but a syntax error, and recordings made before the fix still carry it:
 * an id with a double quote in it was stored as `/*[@id="say\"hi"]`. Handing one
 * of those to `document.evaluate` throws, and the throw propagates out of this
 * function, out of `resolveTarget`, and fails the action -- strictly worse than
 * the strategy finding nothing, because the id, test id, name and class-set
 * lookups below never get their turn. Recognising the shape here turns it back
 * into "this strategy has nothing to offer".
 *
 * It is not a validator. It answers one question -- does a literal try to escape
 * its own delimiter -- by walking the expression the way XPath lexes one: a
 * literal runs from a quote to the next matching quote, with no escape
 * processing in between. That matters because a backslash is an ordinary
 * character in an id: the writer above emits `//*[@id='a\"b']` for an id
 * holding both, and a cruder test for `\"` anywhere would refuse that perfectly
 * readable path.
 */
function isReadableXpath(xpath: string): boolean {
  let delimiter: string | undefined;
  for (let index = 0; index < xpath.length; index += 1) {
    const character = xpath[index];
    if (delimiter === undefined) {
      if (character === `"` || character === `'`) delimiter = character;
      continue;
    }
    if (character === "\\" && xpath[index + 1] === delimiter) return false;
    if (character === delimiter) delimiter = undefined;
  }
  // A literal left open is the same defect seen from the other end: the escape's
  // closing quote was read as the opening one of a literal that never ends.
  return delimiter === undefined;
}

function query(root: LookupRoot, selector: string | undefined): Element | null {
  if (!selector) return null;
  try { return root.querySelector(selector); } catch { return null; }
}

/** A shadow root, told apart by its host: a document has none. */
function isShadowRoot(root: LookupRoot): root is ShadowRoot {
  return "host" in root;
}

function normalizeText(value: string): string { return value.replace(/\s+/g, " ").trim(); }
function cssString(value: string): string { return value.replace(/\\/gu, "\\\\").replace(/"/gu, '\\"'); }
/**
 * `value` as an XPath 1.0 string literal.
 *
 * XPath 1.0 literals have no escape sequence at all, so a quote is carried by
 * choosing the delimiter the value does not contain, and by `concat()` when it
 * contains both. Escaping it as `\"` produced a syntax error rather than a
 * mis-quoted string, and `document.evaluate` throws on one of those.
 */
function xpathString(value: string): string {
  if (!value.includes(`"`)) return `"${value}"`;
  if (!value.includes(`'`)) return `'${value}'`;
  // Split on the double quotes: no fragment can then contain one, so each is
  // double-quoted, and the separators are contributed as single-quoted literals.
  return `concat(${value.split(`"`).map((fragment) => `"${fragment}"`).join(`, '"', `)})`;
}
