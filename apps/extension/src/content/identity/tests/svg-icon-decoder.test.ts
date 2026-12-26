import assert from "node:assert/strict";
import test from "node:test";
import { elementIconMeaning } from "../drawing";
import { decodeSvgIcon, ICON_CONFIDENCE_THRESHOLD } from "../svg-icon-decoder";
import { el, installStubDocument, stubDocument, type StubElement } from "../../tests/stub-dom";

function decode(node: StubElement) {
  return decodeSvgIcon(node as unknown as Element);
}

function meaningOf(node: StubElement) {
  return elementIconMeaning(node as unknown as Element);
}

const STAR_PATH = "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z";
const MATERIAL_SEARCH_PATH = "M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z";

test("decodes search magnifying-glass topologies across Lucide, line+circle, and Material cutout paths", (t) => {
  installStubDocument(t, stubDocument());
  const lucide = decode(el("button", {}, el("svg", { viewBox: "0 0 24 24" },
    el("circle", { cx: "11", cy: "11", r: "8" }),
    el("path", { d: "m21 21-4.3-4.3" }))));
  assert.equal(lucide?.meaning, "search");
  assert.ok((lucide?.confidence ?? 0) >= ICON_CONFIDENCE_THRESHOLD);

  const circleLine = decode(el("svg", { viewBox: "0 0 16 16" },
    el("circle", { cx: "7", cy: "7", r: "4.5" }),
    el("line", { x1: "10.5", y1: "10.5", x2: "14", y2: "14" })));
  assert.equal(circleLine?.meaning, "search");
  assert.equal(circleLine?.source, "topology");

  const material = decode(el("svg", { viewBox: "0 0 24 24" }, el("path", { d: MATERIAL_SEARCH_PATH })));
  assert.equal(material?.meaning, "search");
  assert.ok((material?.confidence ?? 0) >= ICON_CONFIDENCE_THRESHOLD);
});

test("decodes close (X), menu (hamburger), filter (funnel and sliders), and chevron/arrow topologies", (t) => {
  installStubDocument(t, stubDocument());
  assert.equal(decode(el("svg", { viewBox: "0 0 24 24" },
    el("line", { x1: "18", y1: "6", x2: "6", y2: "18" }),
    el("line", { x1: "6", y1: "6", x2: "18", y2: "18" })))?.meaning, "close");
  assert.equal(decode(el("svg", { viewBox: "0 0 24 24" },
    el("path", { d: "M18 6L6 18M6 6l12 12" })))?.meaning, "close");

  assert.equal(decode(el("svg", { viewBox: "0 0 24 24" },
    el("path", { d: "M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" })))?.meaning, "menu");
  assert.equal(decode(el("svg", { viewBox: "0 0 24 24" },
    el("rect", { x: "3", y: "5", width: "18", height: "2" }),
    el("rect", { x: "3", y: "11", width: "18", height: "2" }),
    el("rect", { x: "3", y: "17", width: "18", height: "2" })))?.meaning, "menu");

  assert.equal(decode(el("svg", { viewBox: "0 0 24 24" },
    el("polygon", { points: "22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" })))?.meaning, "filter");
  assert.equal(decode(el("svg", { viewBox: "0 0 24 24" },
    el("line", { x1: "4", y1: "6", x2: "20", y2: "6" }),
    el("circle", { cx: "9", cy: "6", r: "2" }),
    el("line", { x1: "4", y1: "12", x2: "20", y2: "12" }),
    el("circle", { cx: "15", cy: "12", r: "2" }),
    el("line", { x1: "4", y1: "18", x2: "20", y2: "18" }),
    el("circle", { cx: "11", cy: "18", r: "2" })))?.meaning, "filter");

  assert.equal(decode(el("svg", { viewBox: "0 0 24 24" }, el("path", { d: "m9 18 6-6-6-6" })))?.meaning, "chevron_next");
  assert.equal(decode(el("svg", { viewBox: "0 0 24 24" }, el("path", { d: "m15 18-6-6 6-6" })))?.meaning, "chevron_prev");
  assert.equal(decode(el("svg", { viewBox: "0 0 24 24" },
    el("path", { d: "M5 12h14" }),
    el("path", { d: "m12 5 7 7-7 7" })))?.meaning, "chevron_next");
});

test("decodes star_rating rows with fillRatio and ignores a lone star icon", (t) => {
  installStubDocument(t, stubDocument());
  const starRow = el("div", {},
    el("svg", { viewBox: "0 0 24 24", fill: "#f59e0b" }, el("path", { d: STAR_PATH })),
    el("svg", { viewBox: "0 0 24 24", fill: "#f59e0b" }, el("path", { d: STAR_PATH })),
    el("svg", { viewBox: "0 0 24 24", fill: "#f59e0b" }, el("path", { d: STAR_PATH })),
    el("svg", { viewBox: "0 0 24 24", fill: "#f59e0b" }, el("path", { d: STAR_PATH })),
    el("svg", { viewBox: "0 0 24 24", fill: "none" }, el("path", { d: STAR_PATH })));
  const res = meaningOf(starRow);
  assert.equal(res?.meaning, "star_rating");
  assert.equal(res?.fillRatio, 0.8);

  const loneStar = el("button", {}, el("svg", { viewBox: "0 0 24 24", fill: "none" }, el("path", { d: STAR_PATH })));
  assert.equal(decode(loneStar), undefined);
});

test("decodes glyph tokens from <use>, icon classes, <title>, and <desc>", (t) => {
  installStubDocument(t, stubDocument());
  assert.equal(decode(el("svg", {}, el("use", { href: "#spr-search-24" })))?.meaning, "search");
  assert.equal(decode(el("i", { class: "fa fa-search" }))?.meaning, "search");
  assert.equal(decode(el("svg", { class: "lucide lucide-search" }))?.meaning, "search");
  assert.equal(decode(el("i", { class: "bi-search" }))?.meaning, "search");
  assert.equal(decode(el("svg", {}, el("title", {}, "Search")))?.meaning, "search");
  assert.equal(decode(el("svg", {}, el("desc", {}, "close")))?.meaning, "close");
  assert.equal(decode(el("i", { class: "fa-times" }))?.meaning, "close");
  assert.equal(decode(el("svg", {}, el("use", { href: "#icon-xmark" })))?.meaning, "close");
  assert.equal(decode(el("svg", { class: "icon-menu" }))?.meaning, "menu");
  assert.equal(decode(el("i", { class: "fa-bars" }))?.meaning, "menu");
  assert.equal(decode(el("svg", { class: "lucide-sliders" }))?.meaning, "filter");
  assert.equal(decode(el("svg", {}, el("use", { href: "#shopping-cart" })))?.meaning, "cart");
  assert.equal(decode(el("i", { class: "fa-shopping-bag" }))?.meaning, "cart");
  assert.equal(decode(el("svg", { class: "icon-basket" }))?.meaning, "cart");
  assert.equal(decode(el("svg", { class: "lucide-chevron-right" }))?.meaning, "chevron_next");
  assert.equal(decode(el("svg", { class: "lucide-chevron-left" }))?.meaning, "chevron_prev");
});

test("refuses false positives, conflicting tokens, and labeled/text controls", (t) => {
  installStubDocument(t, stubDocument());
  assert.equal(decode(el("svg", { class: "icon-clear-search" })), undefined);
  assert.equal(decode(el("svg", { class: "icon-delete-close" })), undefined);
  assert.equal(decode(el("svg", { class: "icon-search icon-close" })), undefined);
  assert.equal(decode(el("svg", { viewBox: "0 0 24 24" }, el("rect", { x: "4", y: "4", width: "16", height: "16" }))), undefined);
  assert.equal(decode(el("svg", { viewBox: "0 0 24 24" }, el("circle", { cx: "12", cy: "12", r: "8" }))), undefined);

  // Too many shapes -> logo / illustration, refused.
  const many = el("svg", { viewBox: "0 0 24 24" }, ...Array.from({ length: 26 }, (_, i) => el("circle", { cx: String(i), cy: "5", r: "1" })));
  assert.equal(decode(many), undefined);

  // elementIconMeaning rejects labeled controls and text buttons, accepts punctuation-only aria-label.
  const xSvg = () => el("svg", { viewBox: "0 0 24 24" }, el("line", { x1: "18", y1: "6", x2: "6", y2: "18" }), el("line", { x1: "6", y1: "6", x2: "18", y2: "18" }));
  assert.equal(meaningOf(el("button", { "aria-label": "Delete row" }, xSvg())), undefined);
  assert.equal(meaningOf(el("button", {}, xSvg(), "Cancel")), undefined);
  assert.equal(meaningOf(el("button", { "aria-label": "×" }, xSvg()))?.meaning, "close");
});

test("decodes SVG icons well under 0.2ms per icon", (t) => {
  installStubDocument(t, stubDocument());
  const sample = el("button", {}, el("svg", { viewBox: "0 0 24 24" },
    el("circle", { cx: "11", cy: "11", r: "8" }),
    el("path", { d: "m21 21-4.3-4.3" })));
  const start = performance.now();
  for (let i = 0; i < 200; i += 1) {
    assert.equal(decode(sample)?.meaning, "search");
  }
  const avgMs = (performance.now() - start) / 200;
  assert.ok(avgMs < 0.2, `expected avg decode < 0.2ms, got ${avgMs.toFixed(4)}ms`);
});
