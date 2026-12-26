// Deterministic, zero-LLM, <0.2ms SVG topology and glyph icon decoder (Moonshot #17A).

export type IconMeaning =
  | "search"
  | "close"
  | "menu"
  | "filter"
  | "cart"
  | "chevron_next"
  | "chevron_prev"
  | "star_rating";

export type DecodedIcon = {
  readonly meaning: IconMeaning;
  readonly confidence: number;
  readonly source: "topology" | "glyph_token";
  readonly fillRatio?: number;
};

export const ICON_CONFIDENCE_THRESHOLD = 0.85;

type Pt = { readonly x: number; readonly y: number };
type Seg = { readonly a: Pt; readonly b: Pt; readonly len: number; readonly dx: number; readonly dy: number };
type Subpath = {
  readonly pts: readonly Pt[];
  readonly closed: boolean;
  readonly curved: boolean;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
};
type Geom = {
  circles: Array<{ cx: number; cy: number; rx: number; ry: number }>;
  rects: Array<{ x: number; y: number; w: number; h: number }>;
  segs: Seg[];
  paths: Subpath[];
  stars: number;
  filled: number;
  unfilled: number;
  shapes: number;
};

const SKIP_TAGS = new Set(["style", "script", "metadata", "defs", "clippath", "mask", "lineargradient", "radialgradient"]);
const PREFIX_RE = /^(?:fa|icon|lucide|bi|hi|heroicon|md|mdi|ri|tb|si|ph|feather)$/u;
const WORD_RE = /[\p{L}\p{N}]/u;
const NUM_RE = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/iu;
const PATH_RE = /[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gu;
const NUMS_RE = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/giu;
const NO_SEARCH = new Set(["clear", "reset", "erase", "remove"]);
const NO_CLOSE = new Set(["delete", "trash", "remove", "erase", "clear"]);
const USE_SINGLE = new Set(["search", "close", "times", "xmark", "dismiss", "menu", "bars", "hamburger", "filter", "sliders", "funnel", "cart", "bag", "basket"]);
const GLYPH_MAP: Readonly<Record<string, IconMeaning>> = {
  search: "search",
  "magnifying-glass": "search",
  magnifier: "search",
  "search-icon": "search",
  close: "close",
  times: "close",
  xmark: "close",
  "x-mark": "close",
  dismiss: "close",
  "×": "close",
  "✕": "close",
  "✖": "close",
  menu: "menu",
  bars: "menu",
  hamburger: "menu",
  "hamburger-menu": "menu",
  filter: "filter",
  filters: "filter",
  sliders: "filter",
  "sliders-horizontal": "filter",
  funnel: "filter",
  cart: "cart",
  "shopping-cart": "cart",
  bag: "cart",
  "shopping-bag": "cart",
  basket: "cart",
  "shopping-basket": "cart",
  "chevron-right": "chevron_next",
  "arrow-right": "chevron_next",
  "caret-right": "chevron_next",
  "angle-right": "chevron_next",
  next: "chevron_next",
  "chevron-left": "chevron_prev",
  "arrow-left": "chevron_prev",
  "caret-left": "chevron_prev",
  "angle-left": "chevron_prev",
  prev: "chevron_prev",
  previous: "chevron_prev"
};

/** Decodes an icon element (`<svg>` or wrapper) when topology or glyph confidence >= 0.85. */
export function decodeSvgIcon(element: Element): DecodedIcon | undefined {
  const collected = collectIconNodes(element);
  if (!collected) return undefined;
  const star = collected.svgs.length >= 3 && collected.svgs.length <= 5 ? decodeStarRow(collected.svgs) : undefined;
  if (star && star.confidence >= ICON_CONFIDENCE_THRESHOLD) return star;
  const glyph = decodeGlyphTokens(collected.explicit, collected.plain);
  if (glyph && glyph.confidence >= ICON_CONFIDENCE_THRESHOLD) return glyph;
  const topo = collected.svgs.length === 1 ? decodeSingleTopology(collected.svgs[0]!) : undefined;
  return topo && topo.confidence >= ICON_CONFIDENCE_THRESHOLD ? topo : undefined;
}

/** True when `element` lacks clear accessible text and is eligible for automatic `iconMeaning`. */
export function isUnlabeledIconElement(element: Element): boolean {
  for (const attr of ["aria-label", "title", "alt"] as const) {
    const val = element.getAttribute(attr)?.trim();
    if (val && WORD_RE.test(val)) return false;
  }
  const labelledBy = element.getAttribute("aria-labelledby")?.trim();
  if (labelledBy && element.ownerDocument?.getElementById) {
    for (const id of labelledBy.split(/\s+/u)) {
      const target = id ? element.ownerDocument.getElementById(id) : null;
      if (target && WORD_RE.test((target.textContent ?? "").trim())) return false;
    }
  }
  return !hasWordOutsideSvg(element, 0);
}

function hasWordOutsideSvg(node: Node, depth: number): boolean {
  if (depth > 5 || !node.childNodes) return false;
  for (let i = 0; i < node.childNodes.length; i += 1) {
    const ch = node.childNodes[i]!;
    if (ch.nodeType === 3) {
      if (WORD_RE.test((ch.nodeValue ?? "").trim())) return true;
    } else if (ch.nodeType === 1) {
      const tag = tagOf(ch as Element);
      if (tag !== "svg" && tag !== "style" && tag !== "script" && tag !== "title" && tag !== "desc" && hasWordOutsideSvg(ch, depth + 1)) {
        return true;
      }
    }
  }
  return false;
}

function collectIconNodes(root: Element): { svgs: Element[]; explicit: string[]; plain: string[] } | undefined {
  const svgs: Element[] = [];
  const explicit: string[] = [];
  const plain: string[] = [];
  let visited = 0;
  const visit = (el: Element, depth: number, inSvg: boolean): boolean => {
    visited += 1;
    if (visited > 48 || depth > 4) return true;
    const tag = tagOf(el);
    if (SKIP_TAGS.has(tag)) return true;
    if (tag === "svg") {
      if (svgs.length >= 6) return false;
      svgs.push(el);
      pushAttrs(el, explicit, plain);
      for (const ch of el.children) {
        if (!visit(ch, depth + 1, true)) return false;
      }
      return true;
    }
    if (inSvg) {
      if (tag === "title" || tag === "desc") {
        const text = (el.textContent ?? "").trim().toLowerCase();
        if (text && text.length <= 32) explicit.push(`title:${text}`);
        return true;
      }
      if (tag === "use") {
        const href = el.getAttribute("href") ?? el.getAttribute("xlink:href") ?? "";
        const frag = href.includes("#") ? href.slice(href.indexOf("#") + 1) : href;
        pushPrefixed(frag, explicit);
        const parts = tokenize(frag);
        for (let i = 0; i < parts.length; i += 1) {
          const part = parts[i]!;
          if (USE_SINGLE.has(part)) explicit.push(part);
          if ((part === "chevron" || part === "arrow" || part === "caret" || part === "angle")
            && (parts[i + 1] === "right" || parts[i + 1] === "left")) {
            explicit.push(`${part}-${parts[i + 1]!}`);
          }
        }
      }
      pushAttrs(el, explicit, plain);
      for (const ch of el.children) {
        if (!visit(ch, depth + 1, true)) return false;
      }
      return true;
    }
    if (tag === "i" || tag === "span" || el === root) pushAttrs(el, explicit, plain);
    for (const ch of el.children) {
      if (!visit(ch, depth + 1, false)) return false;
    }
    return true;
  };
  return visit(root, 0, false) ? { svgs, explicit, plain } : undefined;
}

function pushAttrs(el: Element, explicit: string[], plain: string[]): void {
  const cls = el.getAttribute("class") ?? "";
  if (cls) {
    for (const raw of cls.split(/\s+/u)) {
      if (!raw) continue;
      const parts = tokenize(raw);
      if (parts.length >= 2 && PREFIX_RE.test(parts[0]!)) explicit.push(parts.slice(1).join("-"));
      else plain.push(...parts);
    }
  }
  for (const attr of ["data-icon", "data-name", "data-lucide"] as const) {
    const val = el.getAttribute(attr);
    if (val) pushPrefixed(val, explicit);
  }
}

function pushPrefixed(raw: string, out: string[]): void {
  const parts = tokenize(raw);
  if (parts.length === 0) return;
  out.push(parts.join("-"));
  if (parts.length >= 2 && PREFIX_RE.test(parts[0]!)) out.push(parts.slice(1).join("-"));
}

function decodeGlyphTokens(explicit: readonly string[], plain: readonly string[]): DecodedIcon | undefined {
  const all = new Set([...explicit.flatMap(tokenize), ...plain]);
  const match = (list: readonly string[], allowX: boolean): IconMeaning | "__conflict__" | undefined => {
    const hits = new Set<IconMeaning>();
    for (const raw of list) {
      const key = tokenize(raw.startsWith("title:") ? raw.slice(6) : raw).join("-");
      const meaning = GLYPH_MAP[key] ?? (allowX && (key === "x" || key === "x-lg" || key === "x-circle") ? "close" : undefined);
      if (!meaning) continue;
      if (meaning === "search" && hasAny(all, NO_SEARCH)) continue;
      if (meaning === "close" && hasAny(all, NO_CLOSE)) continue;
      if ((meaning === "chevron_next" && (all.has("slide") || all.has("play"))) || (meaning === "chevron_prev" && all.has("slide"))) continue;
      hits.add(meaning);
    }
    return hits.size === 1 ? [...hits][0] : (hits.size > 1 ? "__conflict__" : undefined);
  };
  const ex = match(explicit, true);
  if (ex) return ex === "__conflict__" ? undefined : { meaning: ex, confidence: 0.92, source: "glyph_token" };
  const pl = match(plain, false);
  return pl && pl !== "__conflict__" ? { meaning: pl, confidence: 0.88, source: "glyph_token" } : undefined;
}

function starResult(filled: number, unfilled: number, total: number): DecodedIcon {
  return filled + unfilled === total
    ? { meaning: "star_rating", confidence: 0.92, source: "topology", fillRatio: Math.round((filled / total) * 100) / 100 }
    : { meaning: "star_rating", confidence: 0.92, source: "topology" };
}

function decodeStarRow(svgs: readonly Element[]): DecodedIcon | undefined {
  let filled = 0;
  let unfilled = 0;
  for (const svg of svgs) {
    const useHref = [...svg.children]
      .filter((c) => tagOf(c) === "use")
      .map((c) => c.getAttribute("href") ?? c.getAttribute("xlink:href") ?? "")
      .join(" ");
    const toks = new Set(tokenize(`${svg.getAttribute("class") ?? ""} ${useHref}`));
    const geom = parseGeom(svg);
    if (!toks.has("star") && !(geom && geom.stars === 1)) return undefined;
    if (toks.has("empty") || toks.has("outline") || toks.has("unfilled") || toks.has("inactive") || toks.has("off") || (geom && geom.unfilled > 0 && geom.filled === 0)) {
      unfilled += 1;
    } else if (toks.has("full") || toks.has("filled") || toks.has("solid") || toks.has("active") || toks.has("on") || (geom && geom.filled > 0 && geom.unfilled === 0)) {
      filled += 1;
    }
  }
  return starResult(filled, unfilled, svgs.length);
}

function decodeSingleTopology(svg: Element): DecodedIcon | undefined {
  const g = parseGeom(svg);
  if (!g || g.shapes === 0) return undefined;
  if (g.stars >= 3 && g.stars <= 5 && g.shapes === g.stars) return starResult(g.filled, g.unfilled, g.stars);
  return detectSearch(g) ?? detectClose(g) ?? detectMenu(g) ?? detectFilter(g) ?? detectChevron(g);
}

function detectSearch(g: Geom): DecodedIcon | undefined {
  if (g.shapes > 3) return undefined;
  if (g.circles.length === 1 && g.segs.length >= 1 && g.rects.length === 0) {
    const c = g.circles[0]!;
    const r = (c.rx + c.ry) / 2;
    const ratio = c.ry > 0 ? c.rx / c.ry : 0;
    if (ratio >= 0.75 && ratio <= 1.35 && r >= 0.15 && r <= 0.40 && c.cx >= 0.25 && c.cx <= 0.65 && c.cy >= 0.25 && c.cy <= 0.65
      && g.segs.some((s) => isHandle(s, c.cx, c.cy, r))) {
      return { meaning: "search", confidence: 0.94, source: "topology" };
    }
  }
  if (g.circles.length === 0 && g.rects.length === 0 && g.paths.length === 2) {
    const [a, b] = g.paths as [Subpath, Subpath];
    return loopHandle(a, b) ?? loopHandle(b, a) ?? silhouetteHole(a, b) ?? silhouetteHole(b, a);
  }
  return undefined;
}

function isHandle(s: Seg, cx: number, cy: number, r: number): boolean {
  if (s.len < 0.12 || s.len > 0.52 || Math.abs(s.dx) < 0.04 || Math.abs(s.dy) < 0.04) return false;
  const slope = Math.abs(s.dx) / Math.abs(s.dy);
  const dA = Math.hypot(s.a.x - cx, s.a.y - cy);
  const dB = Math.hypot(s.b.x - cx, s.b.y - cy);
  const near = Math.min(dA, dB);
  return slope >= 0.35 && slope <= 2.8 && near >= r * 0.65 && near <= r * 1.45 && Math.max(dA, dB) > near + 0.08;
}

function loopHandle(loop: Subpath, handle: Subpath): DecodedIcon | undefined {
  const lw = loop.maxX - loop.minX;
  const lh = loop.maxY - loop.minY;
  return loop.closed && (loop.curved || loop.pts.length >= 6) && lw >= 0.28 && lw <= 0.80 && lh >= 0.28 && lh <= 0.80
    && lw / lh >= 0.70 && lw / lh <= 1.40
    && handle.pts.length === 2 && isHandle(mkSeg(handle.pts[0]!, handle.pts[1]!), (loop.minX + loop.maxX) / 2, (loop.minY + loop.maxY) / 2, (lw + lh) / 4)
    ? { meaning: "search", confidence: 0.90, source: "topology" }
    : undefined;
}

function silhouetteHole(o: Subpath, h: Subpath): DecodedIcon | undefined {
  const ow = o.maxX - o.minX;
  const oh = o.maxY - o.minY;
  const iw = h.maxX - h.minX;
  const ih = h.maxY - h.minY;
  if (!o.closed || !h.closed || ow < 0.50 || oh < 0.50 || iw < 0.22 || iw > 0.62 || ih < 0.22 || ih > 0.62 || iw / ih < 0.75 || iw / ih > 1.35) {
    return undefined;
  }
  if (h.minX <= o.minX || h.maxX >= o.maxX || h.minY <= o.minY || h.maxY >= o.maxY) return undefined;
  return Math.abs((h.minX + h.maxX) - (o.minX + o.maxX)) / 2 >= 0.06
    && Math.abs((h.minY + h.maxY) - (o.minY + o.maxY)) / 2 >= 0.06
    && Math.max(o.maxX - h.maxX, h.minX - o.minX) > iw * 0.45
    && o.maxY - h.maxY > ih * 0.45
    ? { meaning: "search", confidence: 0.87, source: "topology" }
    : undefined;
}

function detectClose(g: Geom): DecodedIcon | undefined {
  if (g.circles.length > 0 || g.rects.length > 0 || g.segs.length !== 2 || g.shapes > 2) return undefined;
  const [s1, s2] = g.segs as [Seg, Seg];
  const r1 = Math.abs(s1.dy) > 0.01 ? Math.abs(s1.dx) / Math.abs(s1.dy) : 0;
  const r2 = Math.abs(s2.dy) > 0.01 ? Math.abs(s2.dx) / Math.abs(s2.dy) : 0;
  if (s1.len < 0.30 || s1.len > 1.35 || s2.len < 0.30 || s2.len > 1.35 || r1 < 0.55 || r1 > 1.8 || r2 < 0.55 || r2 > 1.8 || s1.dx * s1.dy * (s2.dx * s2.dy) >= 0) {
    return undefined;
  }
  const mx1 = (s1.a.x + s1.b.x) / 2;
  const my1 = (s1.a.y + s1.b.y) / 2;
  const mx2 = (s2.a.x + s2.b.x) / 2;
  const my2 = (s2.a.y + s2.b.y) / 2;
  return Math.abs((s1.dx * s2.dx + s1.dy * s2.dy) / (s1.len * s2.len)) <= 0.30
    && Math.hypot(mx1 - mx2, my1 - my2) <= 0.18
    && Math.hypot((mx1 + mx2) / 2 - 0.5, (my1 + my2) / 2 - 0.5) <= 0.25
    ? { meaning: "close", confidence: 0.95, source: "topology" }
    : undefined;
}

function detectMenu(g: Geom): DecodedIcon | undefined {
  if (g.circles.length > 0 || g.shapes > 3) return undefined;
  const bars = [
    ...g.segs.filter((s) => s.len >= 0.40 && Math.abs(s.dy) <= 0.10 * Math.abs(s.dx)).map((s) => ({ cx: (s.a.x + s.b.x) / 2, cy: (s.a.y + s.b.y) / 2, w: Math.abs(s.dx) })),
    ...g.rects.filter((r) => r.w >= 0.40 && r.h <= 0.18 && r.w >= r.h * 3).map((r) => ({ cx: r.x + r.w / 2, cy: r.y + r.h / 2, w: r.w }))
  ].sort((a, b) => a.cy - b.cy);
  if (bars.length !== 3 || bars.length !== g.segs.length + g.rects.length) return undefined;
  const ws = bars.map((b) => b.w);
  const g1 = bars[1]!.cy - bars[0]!.cy;
  const g2 = bars[2]!.cy - bars[1]!.cy;
  const span = bars[2]!.cy - bars[0]!.cy;
  return Math.min(...ws) >= Math.max(...ws) * 0.65
    && Math.abs(bars[0]!.cx - bars[1]!.cx) <= 0.15
    && Math.abs(bars[1]!.cx - bars[2]!.cx) <= 0.15
    && g1 > 0.06
    && g2 > 0.06
    && span >= 0.25
    && span <= 0.85
    && Math.max(g1, g2) <= Math.min(g1, g2) * 1.8
    ? { meaning: "menu", confidence: 0.94, source: "topology" }
    : undefined;
}

function detectFilter(g: Geom): DecodedIcon | undefined {
  const knobs: Pt[] = [
    ...g.circles.filter((c) => Math.max(c.rx, c.ry) <= 0.18).map((c) => ({ x: c.cx, y: c.cy })),
    ...g.rects.filter((r) => r.w <= 0.25 && r.h <= 0.25 && r.h > 0 && r.w / r.h >= 0.5 && r.w / r.h <= 2).map((r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 }))
  ];
  const hBars = g.segs.filter((s) => s.len >= 0.30 && Math.abs(s.dy) <= 0.10 * Math.abs(s.dx));
  if (knobs.length >= 2 && knobs.length <= 3 && hBars.length >= 2
    && knobs.every((k) => hBars.some((b) => Math.abs(k.y - (b.a.y + b.b.y) / 2) <= 0.10))) {
    return { meaning: "filter", confidence: 0.91, source: "topology" };
  }
  if (g.circles.length !== 0 || g.rects.length !== 0 || g.paths.length !== 1) return undefined;
  const sp = g.paths[0]!;
  const w = sp.maxX - sp.minX;
  const h = sp.maxY - sp.minY;
  if (!sp.closed || sp.pts.length < 5 || sp.pts.length > 10 || w < 0.45 || h < 0.45) return undefined;
  const top = sp.pts.filter((p) => p.y <= sp.minY + h * 0.18).map((p) => p.x);
  const bot = sp.pts.filter((p) => p.y >= sp.maxY - h * 0.20).map((p) => p.x);
  if (top.length < 2 || bot.length < 1) return undefined;
  const tMin = Math.min(...top);
  const tMax = Math.max(...top);
  const bMin = Math.min(...bot);
  const bMax = Math.max(...bot);
  return tMax - tMin >= w * 0.65 && bMax - bMin <= w * 0.45 && Math.abs((tMin + tMax) - (bMin + bMax)) / 2 <= w * 0.20
    ? { meaning: "filter", confidence: 0.90, source: "topology" }
    : undefined;
}

function detectChevron(g: Geom): DecodedIcon | undefined {
  if (g.circles.length > 0 || g.rects.length > 0 || g.shapes > 2) return undefined;
  if (g.paths.length === 1 && !g.paths[0]!.closed && g.paths[0]!.pts.length === 3) {
    return chevronTriple(g.paths[0]!.pts[0]!, g.paths[0]!.pts[1]!, g.paths[0]!.pts[2]!, 0.91);
  }
  if (g.paths.length !== 2) return undefined;
  const line = g.paths.find((p) => !p.closed && p.pts.length === 2);
  const chev = g.paths.find((p) => !p.closed && p.pts.length === 3);
  if (!line || !chev) return undefined;
  const seg = mkSeg(line.pts[0]!, line.pts[1]!);
  const apex = chev.pts[1]!;
  return seg.len >= 0.35 && Math.abs(seg.dy) <= 0.08
    && (Math.hypot(apex.x - seg.a.x, apex.y - seg.a.y) <= 0.16 || Math.hypot(apex.x - seg.b.x, apex.y - seg.b.y) <= 0.16)
    ? chevronTriple(chev.pts[0]!, apex, chev.pts[2]!, 0.90)
    : undefined;
}

function chevronTriple(p0: Pt, p1: Pt, p2: Pt, confidence: number): DecodedIcon | undefined {
  const dx = p1.x - (p0.x + p2.x) / 2;
  return (p0.y - p1.y) * (p2.y - p1.y) < 0
    && Math.abs(p0.x - p2.x) <= 0.18
    && Math.abs(p2.y - p0.y) >= 0.25
    && Math.abs(dx) >= 0.15
    && Math.abs(dx) <= 0.65
    ? { meaning: dx > 0 ? "chevron_next" : "chevron_prev", confidence, source: "topology" }
    : undefined;
}

function parseGeom(svg: Element): Geom | undefined {
  const vb = parseViewBox(svg);
  const norm = (x: number, y: number): Pt => ({ x: (x - vb.x) / vb.w, y: (y - vb.y) / vb.h });
  const g: Geom = { circles: [], rects: [], segs: [], paths: [], stars: 0, filled: 0, unfilled: 0, shapes: 0 };
  const addStarFill = (el: Element) => {
    const f = ((el.getAttribute("fill") ?? "").trim() || (svg.getAttribute("fill") ?? "").trim()).toLowerCase();
    if (f === "none" || f === "transparent") g.unfilled += 1;
    else if (f) g.filled += 1;
  };
  const walk = (el: Element): boolean => {
    const t = tagOf(el);
    if (SKIP_TAGS.has(t)) return true;
    if (t === "circle" || t === "ellipse") {
      const rx = numAttr(el, t === "circle" ? "r" : "rx");
      const ry = numAttr(el, t === "circle" ? "r" : "ry");
      if (rx > 0 && ry > 0) {
        const c = norm(numAttr(el, "cx"), numAttr(el, "cy"));
        g.circles.push({ cx: c.x, cy: c.y, rx: rx / vb.w, ry: ry / vb.h });
        g.shapes += 1;
      }
    } else if (t === "rect") {
      const w = numAttr(el, "width");
      const h = numAttr(el, "height");
      if (w > 0 && h > 0) {
        const p = norm(numAttr(el, "x"), numAttr(el, "y"));
        g.rects.push({ x: p.x, y: p.y, w: w / vb.w, h: h / vb.h });
        g.shapes += 1;
      }
    } else if (t === "line") {
      g.segs.push(mkSeg(norm(numAttr(el, "x1"), numAttr(el, "y1")), norm(numAttr(el, "x2"), numAttr(el, "y2"))));
      g.shapes += 1;
    } else if (t === "polygon" || t === "polyline") {
      const nums = ((el.getAttribute("points") ?? "").match(NUMS_RE) ?? []).map(Number);
      const pts: Pt[] = [];
      for (let i = 0; i + 1 < nums.length; i += 2) pts.push(norm(nums[i]!, nums[i + 1]!));
      if (pts.length >= 2) {
        const sp = mkSubpath(pts, t === "polygon", false);
        g.paths.push(sp);
        if (t === "polygon" && isStar(sp.pts)) {
          g.stars += 1;
          addStarFill(el);
        }
        g.shapes += 1;
      }
    } else if (t === "path") {
      const d = el.getAttribute("d") ?? "";
      if (d.length > 1024) return false;
      const parsed = parsePath(d, norm);
      if (!parsed) return false;
      for (const sp of parsed) {
        g.paths.push(sp);
        if (sp.pts.length === 2 && !sp.curved && !sp.closed) {
          g.segs.push(mkSeg(sp.pts[0]!, sp.pts[1]!));
        } else if (sp.closed && isStar(sp.pts)) {
          g.stars += 1;
          addStarFill(el);
        }
      }
      g.shapes += parsed.length;
    }
    if (g.shapes > 24) return false;
    for (const ch of el.children) {
      if (!walk(ch)) return false;
    }
    return true;
  };
  for (const ch of svg.children) {
    if (!walk(ch)) return undefined;
  }
  return g;
}

function isStar(pts: readonly Pt[]): boolean {
  const u = pts.length === 11 && Math.hypot(pts[0]!.x - pts[10]!.x, pts[0]!.y - pts[10]!.y) < 0.02 ? pts.slice(0, 10) : pts;
  if (u.length !== 10) return false;
  const cx = u.reduce((s, p) => s + p.x, 0) / 10;
  const cy = u.reduce((s, p) => s + p.y, 0) / 10;
  const r = u.map((p) => Math.hypot(p.x - cx, p.y - cy));
  const e = r.filter((_, i) => i % 2 === 0);
  const o = r.filter((_, i) => i % 2 === 1);
  const ae = e.reduce((a, b) => a + b, 0) / 5;
  const ao = o.reduce((a, b) => a + b, 0) / 5;
  const outer = Math.max(ae, ao);
  const inner = Math.min(ae, ao);
  return outer >= 0.05 && inner / outer >= 0.28 && inner / outer <= 0.62
    && (ae >= ao ? e : o).every((v) => Math.abs(v - outer) <= outer * 0.25)
    && (ae >= ao ? o : e).every((v) => Math.abs(v - inner) <= inner * 0.28);
}

function parsePath(d: string, norm: (x: number, y: number) => Pt): Subpath[] | undefined {
  const toks = d.match(PATH_RE);
  if (!toks || toks.length > 120) return undefined;
  const out: Subpath[] = [];
  let i = 0;
  let cmd = "";
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let pts: Pt[] = [];
  let closed = false;
  let curved = false;
  const flush = () => {
    if (pts.length >= 2) out.push(mkSubpath(pts, closed, curved));
    pts = [];
    closed = false;
    curved = false;
  };
  const next = () => (i < toks.length && NUM_RE.test(toks[i]!) ? Number(toks[i++]!) : NaN);
  while (i < toks.length) {
    if (/^[a-zA-Z]$/u.test(toks[i]!)) cmd = toks[i++]!;
    if (!cmd) return undefined;
    const rel = cmd === cmd.toLowerCase();
    const u = cmd.toUpperCase();
    if (u === "Z") {
      closed = true;
      cx = sx;
      cy = sy;
      cmd = "";
      continue;
    }
    if (u === "M" || u === "L") {
      if (u === "M") flush();
      const x = next();
      const y = next();
      if (!Number.isFinite(x) || !Number.isFinite(y)) break;
      cx = rel ? cx + x : x;
      cy = rel ? cy + y : y;
      if (u === "M") {
        sx = cx;
        sy = cy;
        cmd = rel ? "l" : "L";
      }
      pts.push(norm(cx, cy));
    } else if (u === "H" || u === "V") {
      const v = next();
      if (!Number.isFinite(v)) break;
      if (u === "H") cx = rel ? cx + v : v;
      else cy = rel ? cy + v : v;
      pts.push(norm(cx, cy));
    } else if (u === "C" || u === "S" || u === "Q" || u === "T" || u === "A") {
      curved = true;
      if (u === "A") {
        for (let k = 0; k < 5; k += 1) next();
        const x = next();
        const y = next();
        if (!Number.isFinite(x) || !Number.isFinite(y)) break;
        cx = rel ? cx + x : x;
        cy = rel ? cy + y : y;
      } else {
        const cnt = u === "C" ? 6 : u === "T" ? 2 : 4;
        let ex = cx;
        let ey = cy;
        for (let k = 0; k < cnt; k += 2) {
          const x = next();
          const y = next();
          if (!Number.isFinite(x) || !Number.isFinite(y)) {
            ex = NaN;
            break;
          }
          ex = rel ? cx + x : x;
          ey = rel ? cy + y : y;
        }
        if (!Number.isFinite(ex)) break;
        cx = ex;
        cy = ey;
      }
      pts.push(norm(cx, cy));
    } else {
      break;
    }
  }
  flush();
  return out;
}

function mkSubpath(pts: readonly Pt[], closed: boolean, curved: boolean): Subpath {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { pts, closed, curved, minX, maxX, minY, maxY };
}

function parseViewBox(svg: Element): { x: number; y: number; w: number; h: number } {
  const nums = ((svg.getAttribute("viewBox") ?? svg.getAttribute("viewbox") ?? "").match(NUMS_RE) ?? []).map(Number);
  if (nums.length === 4 && nums[2]! > 0 && nums[3]! > 0) {
    return { x: nums[0]!, y: nums[1]!, w: nums[2]!, h: nums[3]! };
  }
  const w = numAttr(svg, "width");
  const h = numAttr(svg, "height");
  return w > 0 && h > 0 ? { x: 0, y: 0, w, h } : { x: 0, y: 0, w: 24, h: 24 };
}

function mkSeg(a: Pt, b: Pt): Seg {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return { a, b, dx, dy, len: Math.hypot(dx, dy) };
}

function numAttr(el: Element, name: string): number {
  const v = Number.parseFloat(el.getAttribute(name) ?? "");
  return Number.isFinite(v) ? v : 0;
}

function tokenize(raw: string): string[] {
  return raw.replace(/([a-z])([A-Z])/gu, "$1 $2").toLowerCase().split(/[^a-z0-9×✕✖]+/u).filter(Boolean);
}

function hasAny(set: ReadonlySet<string>, ex: ReadonlySet<string>): boolean {
  for (const t of ex) {
    if (set.has(t)) return true;
  }
  return false;
}

function tagOf(el: Element): string {
  return (el.localName || el.tagName || "").toLowerCase();
}
