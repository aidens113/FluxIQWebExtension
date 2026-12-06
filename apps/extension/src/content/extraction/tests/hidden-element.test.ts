// Coverage for `hidden-element.ts` and CSS-hidden single-char decoy spans
// paired with mixed currency prices (Auction Marketplace regression).

import assert from "node:assert/strict";
import test from "node:test";
import type { WebAutomationExtractField } from "@fluxiq-web-extension/domain/client";
import { fakeShadowDom } from "./fake-shadow-dom";
import { isExtractionHidden } from "../hidden-element";
import { inferFields } from "../infer-fields";
import { normalizeExtractField, readField } from "../field";

const dom = fakeShadowDom({ layout: true });

test("isExtractionHidden skips CSS-hidden decoys while preserving offscreen and paired value copies", () => {
  const host = dom.el("div", {},
    dom.el("span", { style: "display: none" }, "a"),
    dom.el("span", { style: "visibility: hidden" }, "b"),
    dom.el("span", { style: "opacity: 0" }, "c"),
    dom.el("span", { style: "font-size: 0px" }, "d"),
    dom.el("span", { style: "width: 0px; height: 0px; overflow: hidden" }, "e"),
    dom.el("span", { "aria-hidden": "true" }, "f"),
    dom.el("span", { style: "width: 1px; height: 1px; overflow: hidden" }, "g"),
    dom.el("span", {}, "h")
  );
  const children = Array.from(host.children);
  assert.equal(isExtractionHidden(children[0]!), true);
  assert.equal(isExtractionHidden(children[1]!), true);
  assert.equal(isExtractionHidden(children[2]!), true);
  assert.equal(isExtractionHidden(children[3]!), true);
  assert.equal(isExtractionHidden(children[4]!), true);
  assert.equal(isExtractionHidden(children[5]!), true);
  assert.equal(isExtractionHidden(children[6]!), false);
  assert.equal(isExtractionHidden(children[7]!), false);

  const paired = dom.el("span", { class: "price" },
    dom.el("span", { "aria-hidden": "true" }, "$12"),
    dom.el("span", { style: "width: 1px; height: 1px; overflow: hidden" }, "$12.00")
  );
  assert.equal(isExtractionHidden(paired.children[0]!), false);
  assert.equal(isExtractionHidden(paired.children[1]!), false);
});

test("Auction Marketplace CSS-hidden single-char decoy spans collapse to one Sponsored badge and mixed currencies label as (price)", () => {
  const prices = ["£96.00", "EUR 109,00", "US $189.00", "£45.00 to £79.99"];
  const decoyStyles = [
    { style: "display: none" },
    { style: "visibility: hidden" },
    { style: "opacity: 0" },
    { style: "font-size: 0px" },
    { style: "width: 0px; height: 0px; overflow: hidden" },
    { "aria-hidden": "true" }
  ];
  const decoys = ["1", "p", "Y", "o", "5", "n", "X", "q", "9", "Z"];
  const sponsoredChars = [..."Sponsored"];

  const cards = Array.from({ length: 12 }, (_, index) => {
    const lines = [
      dom.el("a", { class: "cardTitle", href: `/itm/${1000 + index}` },
        dom.el("h3", {}, dom.el("span", {}, `Rangefinder Camera ${index + 1}`))),
      dom.el("div", { class: "line" },
        dom.el("span", { class: "val" }, prices[index % prices.length]!)),
      dom.el("div", { class: "line" },
        dom.el("span", { class: "ship" }, "+£3.50 postage")),
      dom.el("div", { class: "line" },
        dom.el("span", { class: "approx" }, "approx. £94.60"))
    ];
    if (index === 2 || index === 9) {
      const mixedSpans: Element[] = [];
      for (let i = 0; i < Math.max(sponsoredChars.length, decoys.length); i += 1) {
        if (i < decoys.length) {
          mixedSpans.push(dom.el("span", { class: "adGhost", ...decoyStyles[i % decoyStyles.length]! }, decoys[i]!));
        }
        if (i < sponsoredChars.length) {
          mixedSpans.push(dom.el("span", {}, sponsoredChars[i]!));
        }
      }
      lines.push(dom.el("div", { class: "line" }, dom.el("span", { class: "css-1adlbl" }, ...mixedSpans)));
    }
    return dom.el("li", { class: "card" }, ...lines);
  });

  const fields = inferFields(cards[0]!, cards);
  const badgeFields = fields.filter((field) => field.spec.mark === "badge");
  assert.equal(badgeFields.length, 1, JSON.stringify(fields.map((f) => [f.key, f.label, f.spec])));
  assert.equal(badgeFields[0]!.key, "sponsored");
  assert.equal(badgeFields[0]!.label, "Sponsored");
  const singleCharBadgeCols = fields.filter((field) => /number/u.test(field.key) || field.label.length === 1);
  assert.equal(singleCharBadgeCols.length, 0, JSON.stringify(fields.map((f) => [f.key, f.label])));

  const readBadge = normalizeExtractField(badgeFields[0]!.key, badgeFields[0]!.spec as WebAutomationExtractField);
  assert.ok(readBadge);
  assert.equal(readField(cards[2]!, badgeFields[0]!.key, readBadge), "Sponsored");
  assert.equal(readField(cards[0]!, badgeFields[0]!.key, readBadge), null);

  const priceField = fields.find((field) => {
    if (field.spec.kind !== "text") return false;
    const reader = normalizeExtractField(field.key, field.spec as WebAutomationExtractField);
    return reader !== undefined && readField(cards[0]!, field.key, reader) === "£96.00";
  });
  assert.ok(priceField, JSON.stringify(fields.map((f) => [f.key, f.label])));
  assert.match(priceField.label, /\(price\)$/u);
  assert.match(priceField.key, /price/u);

  const shipField = fields.find((field) => {
    if (field.spec.kind !== "text") return false;
    const reader = normalizeExtractField(field.key, field.spec as WebAutomationExtractField);
    return reader !== undefined && readField(cards[0]!, field.key, reader) === "+£3.50 postage";
  });
  assert.ok(shipField);
  assert.doesNotMatch(shipField.label, /\(price\)/u);
});
