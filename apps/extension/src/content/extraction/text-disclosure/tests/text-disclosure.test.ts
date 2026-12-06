import assert from "node:assert/strict";
import test from "node:test";
import { assertTextDisclosed } from "..";
import { fakeShadowDom } from "../../tests/fake-shadow-dom";

const dom = fakeShadowDom();

test("positive in-field expansion controls refuse partial text with generic repair feedback that narrows the read, without clicking", () => {
  for (const caption of ["See more", "Read more", "Show more text", "View full description"]) {
    const field = dom.el("p", {}, "A partial description… ", dom.el("div", { role: "button" }, caption));
    assert.throws(() => assertTextDisclosed(field, "description"), (error: unknown) => {
      const failure = (error as { failure: { code: string; retryable: boolean; actual: string } }).failure;
      assert.equal(failure.code, "web.validation.text_incomplete");
      assert.equal(failure.retryable, false);
      assert.match(failure.actual, /^incomplete_text: field description contains unexpanded text/u);
      // The read presses a kept row's own control by default (t752 C2), so a refusal
      // means that press could not open it: the repair is narrowing the read, never
      // a second Flow shape around it or a parameter that is already the default.
      assert.match(failure.actual, /presses each kept row's own disclosure control itself/u);
      assert.match(failure.actual, /leave this field out, or narrow the conditions so this row is not kept/u);
      assert.doesNotMatch(failure.actual, /discloseText: true/u);
      assert.doesNotMatch(failure.actual, /row-context|For Each|registered row-bound click/u);
      assert.doesNotMatch(failure.actual, /partial description/u);
      return true;
    });
  }
});

test("expanded, hidden and unrelated controls and ordinary prose do not refuse a text read", () => {
  const cases = [
    dom.el("p", {}, "See more about this topic in our book."),
    dom.el("p", {}, dom.el("span", {}, "See more")),
    dom.el("p", {}, dom.el("button", { "aria-expanded": "true" }, "See more")),
    dom.el("p", {}, dom.el("button", { hidden: "" }, "Read more")),
    dom.el("p", {}, dom.el("div", { "aria-hidden": "true" }, dom.el("button", {}, "See more"))),
    dom.el("p", {}, dom.el("button", { "aria-expanded": "false" }, "Actions")),
    dom.el("p", {}, dom.el("button", {}, "Show more comments"))
  ];
  for (const field of cases) assert.doesNotThrow(() => assertTextDisclosed(field, "description"));
  const text = dom.el("p", {}, "Whole description.");
  dom.el("article", {}, text, dom.el("button", {}, "See more"));
  assert.doesNotThrow(() => assertTextDisclosed(text, "description"));
});

test("incomplete_text refusal includes accessible disclosure control target and item context without quoting field prose", () => {
  const row1 = dom.el("article", {},
    dom.el("h3", {}, "First Author"),
    dom.el("p", {}, "Short summary.")
  );
  const body2 = dom.el("div", { class: "post_body" },
    dom.el("p", {}, "Partial description here… "),
    dom.el("div", { role: "button", "aria-label": "See more" }, "See more")
  );
  const row2 = dom.el("article", {},
    dom.el("h3", {}, "Hannah Okafor"),
    body2
  );
  dom.el("div", { role: "feed" }, row1, row2);

  for (const explicitActions of [false, true]) {
    assert.throws(() => assertTextDisclosed(body2, "body", explicitActions), (error: unknown) => {
      const failure = (error as { failure: { code: string; retryable: boolean; actual: string } }).failure;
      assert.equal(failure.code, "web.validation.text_incomplete");
      assert.equal(failure.retryable, false);
      assert.match(failure.actual, /button "See more" in item #2 \("Hannah Okafor"\)/u);
      assert.doesNotMatch(failure.actual, /Partial description/u);
      if (explicitActions) {
        assert.match(failure.actual, /^incomplete_text: field body requires source-changing disclosure/u);
      } else {
        assert.match(failure.actual, /^incomplete_text: field body contains unexpanded text/u);
      }
      return true;
    });
  }
});
