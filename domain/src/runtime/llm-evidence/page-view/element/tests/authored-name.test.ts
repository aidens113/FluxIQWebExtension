// t1122: the name a page wrote on an element is said; a name made of other elements' words is not said again.

import assert from "node:assert/strict";
import test from "node:test";
import type { WebLlmEvidenceElement } from "../../../elements";
import { webLlmAuthoredName, type WebLlmLabelsShown } from "../authored-name";

const element = (fields: Partial<WebLlmEvidenceElement>): WebLlmEvidenceElement => ({ target: "t1", tag: "span", ...fields });
const labels = (shown: WebLlmLabelsShown) => (): WebLlmLabelsShown => shown;

test("an aria-label, a title or an alt the page wrote on the element is its name to say", () => {
  for (const attribute of ["aria-label", "title", "alt"]) {
    assert.equal(webLlmAuthoredName(element({ name: "Rated 4 out of 5", attributes: [[attribute, "Rated 4 out of 5"]] }), labels("absent")), "Rated 4 out of 5", attribute);
  }
  assert.equal(webLlmAuthoredName(element({ tag: "svg", name: "Checked by the seller" }), labels("absent")), "Checked by the seller", "an svg's name never comes from its content");
});

test("a name from the element's own content, or from labels that print their own lines, is not said again", () => {
  assert.equal(webLlmAuthoredName(element({ tag: "li", name: "Brass lantern" }), labels("absent")), undefined);
  const labelled = element({ name: "Delivery options", attributes: [["aria-labelledby", "delivery-heading"]] });
  assert.equal(webLlmAuthoredName(labelled, labels("printed")), undefined);
  assert.equal(webLlmAuthoredName(labelled, labels("not_printed")), "Delivery options", "labels the view does not print leave the name as the only place its words are");
  assert.equal(webLlmAuthoredName(element({ name: "Delivery options", attributes: [["aria-labelledby", "gone"], ["aria-label", "Delivery options"]] }), labels("absent")), "Delivery options", "labels missing from the capture leave the aria-label as the name");
});

test("a named ARIA group is left to the group names, which say it once", () => {
  assert.equal(webLlmAuthoredName(element({ tag: "div", role: "group", name: "Access needs", attributes: [["aria-label", "Access needs"]] }), labels("absent")), undefined);
  assert.equal(webLlmAuthoredName(element({ tag: "div", role: "radiogroup", name: "Seating area", attributes: [["aria-label", "Seating area"]] }), labels("absent")), undefined);
});

test("a name with no letter, digit or symbol in it says nothing", () => {
  assert.equal(webLlmAuthoredName(element({ name: " - ", attributes: [["aria-label", " - "]] }), labels("absent")), undefined);
  assert.equal(webLlmAuthoredName(element({ attributes: [["title", "Ships within a week"]] }), labels("absent")), undefined, "the name is what the capture computed; an attribute alone is not a name");
});
