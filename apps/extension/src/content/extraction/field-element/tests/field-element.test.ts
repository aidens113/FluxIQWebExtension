import assert from "node:assert/strict";
import test from "node:test";
import { readField } from "../../field";
import { el, page } from "../../tests/selector-page";
import { fieldElement, fieldElements } from "../index";

test("fieldElement and fieldElements resolve :scope + tr companion hops while querySelector returns null", () => {
  const docPage = page(el("body", {}, [
    el("table", { id: "hnmain" }, [
      el("tbody", {}, [
        el("tr", { class: "athing", id: "story-1" }, [
          el("td", { class: "title" }, [
            el("span", { class: "titleline" }, [el("a", { href: "https://example.org/story-1" }, "Story 1")])
          ])
        ]),
        el("tr", {}, [
          el("td", { class: "subtext" }, [
            el("span", { class: "subline" }, [
              el("span", { class: "score" }, "152 points"),
              el("a", { href: "user?id=alice" }, "alice"),
              el("a", { href: "item?id=1" }, "42 comments")
            ])
          ])
        ]),
        el("tr", { class: "spacer" }, [])
      ])
    ])
  ]));
  try {
    const primary = document.querySelector("#story-1")!;
    const scoreSelector = ":scope + tr > td.subtext > span.subline > span.score";
    const commentsSelector = ":scope + tr > td.subtext > span.subline > a:nth-of-type(2)";

    // Mirrors real Chromium DOM: Element.querySelector never walks siblings via `:scope + ...`.
    assert.equal(primary.querySelector(scoreSelector), null);
    assert.equal(fieldElement(primary, scoreSelector)?.textContent, "152 points");
    assert.equal(fieldElement(primary, commentsSelector)?.textContent, "42 comments");
    assert.equal(fieldElements(primary, ":scope + tr + tr").length, 1);
    assert.equal(readField(primary, "points", { kind: "text", selector: scoreSelector, required: false }), "152 points");
    assert.equal(readField(primary, "comments", { kind: "text", selector: commentsSelector, required: false }), "42 comments");
    assert.equal(fieldElement(primary, ":scope + li > span"), null);
  } finally {
    docPage.restore();
  }
});
