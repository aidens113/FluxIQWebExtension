import assert from "node:assert/strict";
import test from "node:test";
import { cleanClassFieldStep } from "../../clean-class-label";
import { compactPathLabel, wordMarkBadgeLabel } from "../field-label";

test("compactPathLabel strips outer structural wrapper steps on 5+ step paths while keeping short paths verbatim", () => {
  assert.equal(
    compactPathLabel(["a.title", "div", "span"]),
    "a.title > div > span"
  );
  assert.equal(
    compactPathLabel(["div.ResultRow", "div.SearchResults", "div.prc-Stack", "a.prc-Link"]),
    "div.ResultRow > div.SearchResults > div.prc-Stack > a.prc-Link"
  );
  assert.equal(
    compactPathLabel(["div.resultRow", "div.resultContent", "h3.header", "div.headerRow", "div.search-title.title", "a.Link"]),
    "div.search-title.title > a.Link"
  );
  assert.equal(
    compactPathLabel(["div.resultRow", "div.resultContent", "ul.footer", "li:2", "a.Link.stargazersLink", "span"]),
    "ul.footer > li:2 > a.Link.stargazersLink > span"
  );
});

test("wordMarkBadgeLabel promotes short standalone chrome tags only on opaque positional leaves", () => {
  assert.equal(wordMarkBadgeLabel("Sponsored", "div:1"), "Sponsored");
  assert.equal(wordMarkBadgeLabel("Best seller", "span:1"), "Best seller");
  assert.equal(wordMarkBadgeLabel("Rollback", "div.tile > span:2"), "Rollback");
  assert.equal(wordMarkBadgeLabel("Breaking", "a.headline > div > span.flag"), undefined);
  assert.equal(wordMarkBadgeLabel("Price:", "span:1"), undefined);
  assert.equal(wordMarkBadgeLabel("Free shipping on orders over thirty five dollars today", "div:1"), undefined);
  assert.equal(wordMarkBadgeLabel(undefined, "div:1"), undefined);
});

test("cleanClassFieldStep strips hyphenated Primer component hash suffixes like prc-Button-ButtonBase-9n-Xk", () => {
  const button = { tagName: "BUTTON", parentElement: null } as unknown as Element;
  const cleaned = cleanClassFieldStep(button, "button", ".prc-Button-ButtonBase-9n-Xk", ["prc-Button-ButtonBase-9n-Xk"]);
  assert.equal(cleaned.selector, "button.prc-Button-ButtonBase-9n-Xk");
  assert.equal(cleaned.label, "button.Button-ButtonBase");
});
