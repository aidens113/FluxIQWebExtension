import assert from "node:assert/strict";
import test from "node:test";
import { webAutomationItemSignature } from "@fluxiq-web-extension/domain/client";
import { inferFields } from "../../infer-fields";
import { readField } from "../../field";
import { fakeShadowDom } from "../../tests/fake-shadow-dom";
import { detectTableRowStride } from "../stride";

const dom = fakeShadowDom();

function signatureOf(element: Element): string {
  return webAutomationItemSignature({
    tagName: element.tagName,
    role: element.getAttribute("role"),
    testId: undefined,
    classes: element.classList
  });
}

test("hn-style multi-row sibling stride groups story row + subtext row across spacers while excluding trailing More", () => {
  const rows: Element[] = [];
  for (let index = 1; index <= 5; index += 1) {
    rows.push(
      dom.el("tr", { class: "athing submission" },
        dom.el("td", { class: "title" }, dom.el("span", { class: "rank" }, `${index}.`)),
        dom.el("td", { class: "votelinks" }, dom.el("a", { href: `vote?id=${index}` }, "▲")),
        dom.el("td", { class: "title" }, dom.el("span", { class: "titleline" }, dom.el("a", { href: `https://site-${index}.example/post/${index}` }, `Story ${index}`)))),
      dom.el("tr", {},
        dom.el("td", { colspan: "2" }),
        dom.el("td", { class: "subtext" },
          dom.el("span", { class: "subline" },
            dom.el("span", { class: "score" }, `${index * 10} points`),
            " by ",
            dom.el("a", { class: "hnuser", href: `user?id=u${index}` }, `author${index}`),
            " | ",
            dom.el("a", { class: "comments", href: `item?id=${index}` }, `${index * 3} comments`)))),
      dom.el("tr", { class: "spacer", style: "height:5px" })
    );
  }
  rows.push(
    dom.el("tr", { class: "morespace", style: "height:10px" }),
    dom.el("tr", {}, dom.el("td", { colspan: "2" }), dom.el("td", { class: "title" }, dom.el("a", { class: "morelink", href: "?p=2" }, "More")))
  );
  const tbody = dom.el("tbody", {}, ...rows);

  const fromTbody = detectTableRowStride(tbody, undefined, signatureOf);
  assert.ok(fromTbody);
  assert.equal(fromTbody.primary.length, 5);
  assert.deepEqual(fromTbody.companionOffsets, [1]);

  const fromSubtext = detectTableRowStride(tbody, rows[1]!, signatureOf);
  assert.deepEqual(fromSubtext?.primary, fromTbody.primary);
  assert.equal(detectTableRowStride(tbody, rows.at(-1)!, signatureOf), undefined);

  const fields = inferFields(fromTbody.primary[0]!, fromTbody.primary, fromTbody.companionOffsets);
  const score = fields.find((field) => field.spec.selector?.includes("span.score"));
  const author = fields.find((field) => field.spec.selector?.includes("a.hnuser"));
  const title = fields.find((field) => field.spec.kind === "text" && field.spec.selector?.includes("span.titleline"));
  assert.ok(score && author && title, JSON.stringify(fields.map((field) => [field.label, field.spec.selector])));
  assert.equal(score.spec.selector, ":scope + tr span.score");
  assert.equal(readField(fromTbody.primary[2]!, score.key, { kind: "text", selector: score.spec.selector!, required: true }), "30 points");
  assert.equal(readField(fromTbody.primary[2]!, author.key, { kind: "text", selector: author.spec.selector!, required: true }), "author3");
  assert.equal(readField(fromTbody.primary[2]!, title.key, { kind: "text", selector: title.spec.selector!, required: true }), "Story 3");
});

test("zebra-striped peer rows with identical cell schemas stay separate single-row records", () => {
  const tbody = dom.el("tbody", {},
    dom.el("tr", { class: "even" }, dom.el("td", { class: "item" }, "A"), dom.el("td", { class: "price" }, "$10")),
    dom.el("tr", { class: "odd" }, dom.el("td", { class: "item" }, "B"), dom.el("td", { class: "price" }, "$20")),
    dom.el("tr", { class: "even" }, dom.el("td", { class: "item" }, "C"), dom.el("td", { class: "price" }, "$30")),
    dom.el("tr", { class: "odd" }, dom.el("td", { class: "item" }, "D"), dom.el("td", { class: "price" }, "$40"))
  );
  assert.equal(detectTableRowStride(tbody, undefined, signatureOf), undefined);
});

test("HN page 5 multi-row stride keeps YC job row lacking votelinks and subline in the 2-row stride", () => {
  const rows: Element[] = [];
  for (let index = 1; index <= 29; index += 1) {
    rows.push(
      dom.el("tr", { class: "athing submission" },
        dom.el("td", { class: "title" }, dom.el("span", { class: "rank" }, `${index}.`)),
        dom.el("td", { class: "votelinks" }, dom.el("a", { href: `vote?id=${index}` }, "▲")),
        dom.el("td", { class: "title" }, dom.el("span", { class: "titleline" }, dom.el("a", { href: `https://story-${index}.example` }, `HN Story ${index}`)))),
      dom.el("tr", {},
        dom.el("td", { colspan: "2" }),
        dom.el("td", { class: "subtext" },
          dom.el("span", { class: "subline" },
            dom.el("span", { class: "score" }, `${index + 10} points`),
            dom.el("a", { class: "hnuser", href: `user?id=u${index}` }, `user${index}`)))),
      dom.el("tr", { class: "spacer", style: "height:5px" })
    );
  }
  // Single YC job row lacking td.votelinks (2 tds instead of 3) and lacking .subline.
  rows.push(
    dom.el("tr", { class: "athing submission" },
      dom.el("td", { class: "title" }),
      dom.el("td", { class: "title" }, dom.el("span", { class: "titleline" }, dom.el("a", { href: "item?id=999" }, "YC Company Is Hiring Engineers")))),
    dom.el("tr", {},
      dom.el("td", { colspan: "1" }),
      dom.el("td", { class: "subtext" }, dom.el("span", { class: "age" }, dom.el("a", { href: "item?id=999" }, "3 hours ago")))),
    dom.el("tr", { class: "spacer", style: "height:5px" }),
    dom.el("tr", { class: "morespace", style: "height:10px" }),
    dom.el("tr", {}, dom.el("td", { colspan: "2" }), dom.el("td", { class: "title" }, dom.el("a", { class: "morelink", href: "?p=6" }, "More")))
  );
  const tbody = dom.el("tbody", {}, ...rows);
  const stride = detectTableRowStride(tbody, undefined, signatureOf);
  assert.ok(stride);
  assert.equal(stride.primary.length, 30);
  assert.deepEqual(stride.companionOffsets, [1]);
  const fields = inferFields(stride.primary[0]!, stride.primary, stride.companionOffsets);
  const title = fields.find((f) => f.spec.kind === "text" && f.spec.selector?.includes("titleline"));
  const score = fields.find((f) => f.spec.selector?.includes("span.score"));
  assert.ok(title && score);
  assert.equal(readField(stride.primary[29]!, title.key, { kind: "text", selector: title.spec.selector!, required: true }), "YC Company Is Hiring Engineers");
  assert.equal(readField(stride.primary[0]!, score.key, { kind: "text", selector: score.spec.selector!, required: false }), "11 points");
  assert.equal(readField(stride.primary[29]!, score.key, { kind: "text", selector: score.spec.selector!, required: false }), null);
});
