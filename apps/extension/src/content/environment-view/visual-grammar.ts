// Zero-LLM visual-typography & saliency grammar pass (Moonshot #8).
// Runs strictly on kept visible EnvironmentNodes, reusing cached `style-memo` and `rects`.

import type { EnvironmentNode } from "@fluxiq/contracts/environment-nodes";
import { elementIconMeaning } from "../identity";
import { composedParent } from "../shadow-dom";
import { writtenRole } from "./roles";
import { getCachedComputedStyle } from "./style-memo";

export type VisualRole = "price_old" | "price_sale" | "heading" | "cta";

export type VisualGrammarInput = {
  readonly nodes: readonly EnvironmentNode[];
  readonly elementsByNode: WeakMap<EnvironmentNode, Element>;
  readonly doc: Document;
  readonly rects: WeakMap<Element, DOMRect>;
};

type Rgb = {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a: number;
};

type VisualEntry = {
  readonly node: EnvironmentNode;
  readonly element: Element;
  readonly tag: string;
  readonly text: string | undefined;
  readonly parent: VisualEntry | undefined;
  readonly children: VisualEntry[];
  readonly style: CSSStyleDeclaration | undefined;
  readonly rect: DOMRect | undefined;
  readonly isPrice: boolean;
  readonly struck: boolean;
  readonly fontSize: number;
  readonly fontWeight: number;
  fgColor: Rgb | undefined;
};

const STRIKE_TAGS = new Set(["del", "s", "strike"]);
const HEADING_TAGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);
const CTA_KINDS = new Set(["button", "link", "clickable"]);
const NON_HEADING_KINDS = new Set(["button", "link", "input", "select", "textarea", "field", "field[search]"]);
const NON_PROP_DISPLAY = new Set(["inline-block", "inline-flex", "inline-grid", "inline-table"]);
const PAIR_BOUNDARY_TAGS = new Set(["body", "html", "main", "section", "ul", "ol", "table", "tbody", "form", "nav"]);
const PAIR_CARD_TAGS = new Set(["article", "li", "tr"]);
const CURRENCY_RE = /(?:(?:US|CA|AU|NZ|HK|SG)?[$€£¥₹]|R\$|CHF|USD|EUR|GBP|CAD|AUD)\s*\d[\d.,]*|\d[\d.,]*\s*(?:[$€£¥₹]|USD|EUR|GBP|CAD|AUD|CHF|kr)\b/iu;
const DISCOUNT_RE = /\b(?:save|off|cashback|coupon|discount)\b/iu;
const PRICE_HINT_RE = /[$€£¥₹]|R\$|CHF|USD|EUR|GBP|CAD|AUD|\bkr\b/iu;
const RGB_RE = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)$/iu;
const HEX_RE = /^#([0-9a-f]{3,8})$/iu;
const WHITE: Rgb = { r: 255, g: 255, b: 255, a: 1 };
const NAMED: Readonly<Record<string, Rgb>> = {
  transparent: { r: 0, g: 0, b: 0, a: 0 },
  white: WHITE,
  black: { r: 0, g: 0, b: 0, a: 1 },
  red: { r: 255, g: 0, b: 0, a: 1 },
  green: { r: 0, g: 128, b: 0, a: 1 },
  blue: { r: 0, g: 0, b: 255, a: 1 },
  gray: { r: 128, g: 128, b: 128, a: 1 },
  grey: { r: 128, g: 128, b: 128, a: 1 }
};

/** Annotates kept visible `EnvironmentNode`s with `struck`, `prominence`, `visualRole`, and `iconMeaning`. */
export function applyVisualGrammar(input: VisualGrammarInput): void {
  const { nodes, elementsByNode, doc, rects } = input;
  if (nodes.length === 0) return;

  const flat: VisualEntry[] = [];
  const roots: VisualEntry[] = [];
  const struckMemo = new WeakMap<Element, boolean>();
  const bgMemo = new WeakMap<Element, Rgb>();
  const colorCache = new Map<string, Rgb | null>();
  const cachedColor = (raw: unknown): Rgb | undefined => {
    if (typeof raw !== "string" || !raw) return undefined;
    const hit = colorCache.get(raw);
    if (hit !== undefined) return hit ?? undefined;
    const parsed = parseColor(raw);
    colorCache.set(raw, parsed ?? null);
    return parsed;
  };
  const view = doc.defaultView as (Window & { innerWidth?: number }) | null;
  const viewportWidth = view?.innerWidth ?? (typeof window !== "undefined" ? window.innerWidth : 0) ?? 0;
  const pageBg = doc.body ? effectiveBackground(doc.body, bgMemo, cachedColor) : WHITE;

  const collect = (list: readonly EnvironmentNode[], parent: VisualEntry | undefined): void => {
    for (let i = 0; i < list.length; i += 1) {
      const node = list[i]!;
      if (node.hidden === true) continue;
      const element = elementsByNode.get(node);
      if (!element) {
        if (node.children) collect(node.children, parent);
        continue;
      }
      const tag = element.tagName.toLowerCase();
      const rawText = node.attributes.text;
      const text = typeof rawText === "string" ? rawText.trim() : undefined;
      const style = getCachedComputedStyle(element);
      const isPrice = text !== undefined && text.length > 0 && text.length <= 40
        && PRICE_HINT_RE.test(text) && !DISCOUNT_RE.test(text) && CURRENCY_RE.test(text);
      const struck = text !== undefined && text.length > 0 && isElementStruck(element, style, struckMemo);
      const entry: VisualEntry = {
        node,
        element,
        tag,
        text,
        parent,
        children: [],
        style,
        rect: rects.get(element),
        isPrice,
        struck,
        fontSize: parsePx(style?.fontSize),
        fontWeight: parseFontWeight(style?.fontWeight),
        fgColor: undefined
      };
      if (struck) node.attributes.struck = true;
      if (node.attributes.iconMeaning === undefined && (element.children.length > 0 || tag === "svg" || tag === "i")) {
        const icon = elementIconMeaning(element);
        if (icon) node.attributes.iconMeaning = icon.meaning;
      }
      flat.push(entry);
      if (parent) parent.children.push(entry);
      else roots.push(entry);
      if (node.children) collect(node.children, entry);
    }
  };
  collect(nodes, undefined);

  const baseFontSize = resolveBaseFontSize(doc, flat);
  const oldSet = new Set<VisualEntry>();

  // Pass 1: price_old + primary prominence / cta.
  for (let i = 0; i < flat.length; i += 1) {
    const entry = flat[i]!;
    if (entry.isPrice && entry.struck) {
      entry.fgColor = cachedColor(entry.style?.color);
      entry.node.attributes.visualRole = "price_old";
      oldSet.add(entry);
    }
    if (isPrimaryProminence(entry, pageBg, bgMemo, viewportWidth, cachedColor)) {
      entry.node.attributes.prominence = "primary";
      if (isCtaTarget(entry) && entry.node.attributes.visualRole === undefined) {
        entry.node.attributes.visualRole = "cta";
      }
    }
  }

  // Pass 2: price_sale for emphasized non-struck prices adjacent to a price_old pair.
  if (oldSet.size > 0) {
    for (let i = 0; i < flat.length; i += 1) {
      const entry = flat[i]!;
      if (!entry.isPrice || entry.struck || entry.node.attributes.visualRole !== undefined) continue;
      const old = findAdjacentOldPrice(entry, oldSet, roots);
      if (!old) continue;
      entry.fgColor = cachedColor(entry.style?.color);
      if (isEmphasizedSalePrice(entry, old, baseFontSize)) {
        entry.node.attributes.visualRole = "price_sale";
      }
    }
  }

  // Pass 3: visual heading for non-h1..h6 large bold text.
  const headingThreshold = baseFontSize * 1.35;
  for (let i = 0; i < flat.length; i += 1) {
    const entry = flat[i]!;
    if (entry.node.attributes.visualRole !== undefined || entry.fontSize < headingThreshold || entry.fontWeight < 600) continue;
    if (!entry.text || entry.text.length < 2 || entry.text.length > 160) continue;
    if (entry.isPrice || HEADING_TAGS.has(entry.tag) || writtenRole(entry.element) === "heading") continue;
    const kind = typeof entry.node.attributes.kind === "string" ? entry.node.attributes.kind : undefined;
    if (kind && (HEADING_TAGS.has(kind) || kind === "heading" || NON_HEADING_KINDS.has(kind))) continue;
    if (CTA_KINDS.has(entry.tag) || entry.tag === "button" || entry.tag === "input" || writtenRole(entry.element) === "button") continue;
    entry.node.attributes.visualRole = "heading";
  }
}

function fastParent(el: Element): Element | null {
  return el.parentElement ?? composedParent(el);
}

function hasLineThrough(style: CSSStyleDeclaration | undefined): boolean {
  if (!style) return false;
  const td1 = style.textDecorationLine;
  if (td1 && td1 !== "none" && td1.toLowerCase().includes("line-through")) return true;
  const td2 = style.textDecoration;
  return Boolean(td2 && td2 !== "none" && td2.toLowerCase().includes("line-through"));
}

function isElementStruck(el: Element, ownStyle: CSSStyleDeclaration | undefined, memo: WeakMap<Element, boolean>): boolean {
  const cached = memo.get(el);
  if (cached !== undefined) return cached;
  let result = false;
  let cur: Element | null = el;
  for (let depth = 0; cur && depth <= 4; depth += 1) {
    if (depth > 0) {
      const anc = memo.get(cur);
      if (anc !== undefined) {
        result = anc;
        break;
      }
    }
    const tag = cur.tagName.toLowerCase();
    if (tag === "html" || tag === "body") break;
    if (STRIKE_TAGS.has(tag)) {
      result = true;
      break;
    }
    const style = depth === 0 ? ownStyle : getCachedComputedStyle(cur);
    if (hasLineThrough(style)) {
      result = true;
      break;
    }
    const pos = style?.position;
    const display = style?.display;
    // Out-of-flow and inline-block/flex/grid/table elements do NOT inherit ancestor text-decoration.
    if (pos === "absolute" || pos === "fixed" || (display !== undefined && NON_PROP_DISPLAY.has(display))) break;
    cur = fastParent(cur);
  }
  memo.set(el, result);
  return result;
}

function isPrimaryProminence(
  entry: VisualEntry,
  pageBg: Rgb,
  bgMemo: WeakMap<Element, Rgb>,
  vw: number,
  cachedColor: (raw: unknown) => Rgb | undefined
): boolean {
  if (entry.node.attributes.disabled === true) return false;
  const kind = typeof entry.node.attributes.kind === "string" ? entry.node.attributes.kind : undefined;
  const isSubmit = entry.tag === "input" && (entry.element.getAttribute("type") ?? "").toLowerCase() === "submit";
  if (!((kind !== undefined && CTA_KINDS.has(kind)) || entry.tag === "button" || isSubmit || writtenRole(entry.element) === "button")) return false;
  if (entry.rect && entry.rect.width > 0 && entry.rect.height > 0) {
    if (entry.rect.width < 48 || entry.rect.height < 24 || entry.rect.width * entry.rect.height < 1600 || entry.rect.height > 120) return false;
    if (vw > 0 && entry.rect.width > vw * 0.85) return false;
  } else if (entry.tag !== "button" && !isSubmit) return false;

  const bg = cachedColor(entry.style?.backgroundColor);
  if (!bg || bg.a < 0.85) return false;
  const parentEl = fastParent(entry.element);
  const parentBg = parentEl ? effectiveBackground(parentEl, bgMemo, cachedColor) : pageBg;
  if (!isDistinctBg(bg, parentBg) || !isDistinctBg(bg, pageBg)) return false;
  const fg = cachedColor(entry.style?.color);
  return !(fg && fg.a >= 0.5 && contrastRatio(fg, bg) < 2.5);
}

function isDistinctBg(bg: Rgb, ref: Rgb): boolean {
  return contrastRatio(bg, ref) >= 1.8 || rgbDistance(bg, ref) >= 100;
}

function isCtaTarget(entry: VisualEntry): boolean {
  return entry.node.attributes.kind === "button"
    || entry.tag === "button"
    || writtenRole(entry.element) === "button"
    || (entry.tag === "input" && (entry.element.getAttribute("type") ?? "").toLowerCase() === "submit");
}

function findAdjacentOldPrice(entry: VisualEntry, oldSet: ReadonlySet<VisualEntry>, roots: readonly VisualEntry[]): VisualEntry | undefined {
  const siblings = entry.parent ? entry.parent.children : roots;
  const idx = siblings.indexOf(entry);
  for (let i = Math.max(0, idx - 3); i <= Math.min(siblings.length - 1, idx + 3); i += 1) {
    if (i !== idx && oldSet.has(siblings[i]!) && shareTightContainer(entry.element, siblings[i]!.element)) return siblings[i];
  }
  const parent = entry.parent;
  if (parent && parent.children.length <= 3 && parent.parent && parent.parent.children.length <= 4) {
    for (const uncle of parent.parent.children) {
      if (uncle === parent) continue;
      if (oldSet.has(uncle) && shareTightContainer(entry.element, uncle.element)) return uncle;
      if (uncle.children.length <= 2) {
        const hit = uncle.children.find((c) => oldSet.has(c) && shareTightContainer(entry.element, c.element));
        if (hit) return hit;
      }
    }
  }
  return undefined;
}

function shareTightContainer(a: Element, b: Element): boolean {
  const anc = new Set<Element>();
  let cur = fastParent(a);
  for (let d = 0; cur && d < 3; d += 1, cur = fastParent(cur)) {
    const t = cur.tagName.toLowerCase();
    if (PAIR_BOUNDARY_TAGS.has(t)) break;
    anc.add(cur);
    if (PAIR_CARD_TAGS.has(t)) break;
  }
  if (anc.size === 0) return false;
  cur = fastParent(b);
  for (let d = 0; cur && d < 3; d += 1, cur = fastParent(cur)) {
    const t = cur.tagName.toLowerCase();
    if (PAIR_BOUNDARY_TAGS.has(t)) break;
    if (anc.has(cur)) return true;
    if (PAIR_CARD_TAGS.has(t)) break;
  }
  return false;
}

function isEmphasizedSalePrice(sale: VisualEntry, old: VisualEntry, baseFontSize: number): boolean {
  if (sale.fontSize > 0 && old.fontSize > 0 && sale.fontSize > old.fontSize + 0.5) return true;
  if (sale.fontWeight >= 600 || sale.fontSize >= baseFontSize * 1.15) return true;
  return sale.fgColor !== undefined && old.fgColor !== undefined && rgbDistance(sale.fgColor, old.fgColor) >= 50;
}

function resolveBaseFontSize(doc: Document, flat: readonly VisualEntry[]): number {
  const bodySize = doc.body ? parsePx(getCachedComputedStyle(doc.body)?.fontSize) : 0;
  if (bodySize >= 11 && bodySize <= 24) return bodySize;
  const htmlSize = doc.documentElement ? parsePx(getCachedComputedStyle(doc.documentElement)?.fontSize) : 0;
  if (htmlSize >= 11 && htmlSize <= 24) return htmlSize;
  const samples: number[] = [];
  for (const entry of flat) {
    if (entry.fontSize >= 11 && entry.fontSize <= 24 && (entry.tag === "p" || entry.tag === "span" || entry.tag === "a" || entry.tag === "li")) {
      samples.push(entry.fontSize);
      if (samples.length >= 25) break;
    }
  }
  return samples.length === 0 ? 16 : samples.sort((a, b) => a - b)[Math.floor(samples.length / 2)]!;
}

function effectiveBackground(el: Element, memo: WeakMap<Element, Rgb>, cachedColor: (raw: unknown) => Rgb | undefined): Rgb {
  const cached = memo.get(el);
  if (cached !== undefined) return cached;
  const bg = cachedColor(getCachedComputedStyle(el)?.backgroundColor);
  let resolved: Rgb;
  if (bg && bg.a >= 0.5) {
    resolved = bg;
  } else {
    const parent = fastParent(el);
    resolved = parent ? effectiveBackground(parent, memo, cachedColor) : WHITE;
  }
  memo.set(el, resolved);
  return resolved;
}

function parseColor(raw: unknown): Rgb | undefined {
  if (typeof raw !== "string" || !raw) return undefined;
  const t = raw.trim().toLowerCase();
  if (NAMED[t]) return NAMED[t];
  const rgb = RGB_RE.exec(t);
  if (rgb) {
    const aRaw = rgb[4];
    const a = aRaw === undefined ? 1 : (aRaw.endsWith("%") ? Number(aRaw.slice(0, -1)) / 100 : Number(aRaw));
    return {
      r: byte(Number(rgb[1])),
      g: byte(Number(rgb[2])),
      b: byte(Number(rgb[3])),
      a: Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 1
    };
  }
  const hex = HEX_RE.exec(t);
  if (!hex) return undefined;
  const h = hex[1]!;
  if (h.length === 3 || h.length === 4) {
    return {
      r: parseInt(h[0]! + h[0]!, 16),
      g: parseInt(h[1]! + h[1]!, 16),
      b: parseInt(h[2]! + h[2]!, 16),
      a: h.length === 4 ? parseInt(h[3]! + h[3]!, 16) / 255 : 1
    };
  }
  return (h.length === 6 || h.length === 8)
    ? {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
        a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1
      }
    : undefined;
}

function luminance(c: Rgb): number {
  const ch = (v: number): number => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
}

function contrastRatio(a: Rgb, b: Rgb): number {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function rgbDistance(a: Rgb, b: Rgb): number {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

function byte(n: number): number {
  return Number.isFinite(n) ? Math.max(0, Math.min(255, n)) : 0;
}

function parsePx(raw: unknown): number {
  if (typeof raw !== "string") return 0;
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) ? n : 0;
}

function parseFontWeight(raw: unknown): number {
  if (typeof raw === "number") return raw;
  if (typeof raw !== "string") return 400;
  const s = raw.trim().toLowerCase();
  return s === "bold" || s === "bolder"
    ? 700
    : s === "normal" || s === "lighter" || s === ""
      ? 400
      : (Number.parseInt(s, 10) || 400);
}
