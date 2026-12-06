import assert from "node:assert/strict";
import test from "node:test";
import type { WebAutomationExtractField } from "@fluxiq-web-extension/domain/client";
import { normalizeExtractField, readField } from "../../field";
import { inferFields } from "../../infer-fields";
import { fakeShadowDom } from "../../tests/fake-shadow-dom";

const dom = fakeShadowDom();

function read(item: Element, field: { key: string; spec: Exclude<WebAutomationExtractField, string> }): string | null | undefined {
  const reader = normalizeExtractField(field.key, { ...field.spec, required: false });
  return reader === undefined ? undefined : readField(item, field.key, reader);
}

test("section items carrying <dl><dt><dd> with nested <dl> emit a lines column instead of leaving definition sections empty", () => {
  const sections = [
    dom.el("section", {},
      dom.el("h3", {}, "Parameters"),
      dom.el("div", { class: "section-content" },
        dom.el("dl", {},
          dom.el("dt", {}, "callbackFn"),
          dom.el("dd", {},
            dom.el("p", {}, "Executes for each element."),
            dom.el("dl", {},
              dom.el("dt", {}, "accumulator"),
              dom.el("dd", {}, dom.el("p", {}, "Previous return value.")))),
          dom.el("dt", {}, "initialValue"),
          dom.el("dd", {}, dom.el("p", {}, "Initial accumulator seed."))))),
    dom.el("section", {},
      dom.el("h3", {}, "Return value"),
      dom.el("div", { class: "section-content" }, dom.el("p", {}, "Final reduced result."))),
    dom.el("section", {},
      dom.el("h3", {}, "Exceptions"),
      dom.el("div", { class: "section-content" },
        dom.el("dl", {},
          dom.el("dt", {}, "TypeError"),
          dom.el("dd", {}, dom.el("p", {}, "Thrown on empty array with no initialValue.")))))
  ];

  const fields = inferFields(sections[0]!, sections);
  const dlField = fields.find((field) => field.spec.lines === true && field.spec.selector?.includes("dl"));
  assert.ok(dlField, `expected section <dl> column, got ${JSON.stringify(fields.map((f) => [f.key, f.spec]))}`);
  const paramsRead = read(sections[0]!, dlField);
  assert.match(String(paramsRead), /callbackFn/u);
  assert.match(String(paramsRead), /accumulator/u);
  assert.match(String(paramsRead), /Previous return value\./u);
  assert.match(String(paramsRead), /initialValue/u);
  const exceptionsRead = read(sections[2]!, dlField);
  assert.match(String(exceptionsRead), /TypeError/u);
});

test("homogeneous <dl> spec-table rows keep semantic definition fields instead of collapsing to lines", () => {
  const specRow = (entries: ReadonlyArray<readonly [string, string]>) =>
    dom.el("article", {}, dom.el("dl", {}, ...entries.map(([term, value]) =>
      dom.el("div", { class: "pair" }, dom.el("dt", {}, term), dom.el("dd", {}, dom.el("span", {}, value))))));
  const run = [
    specRow([["Paper", "Cream"], ["Print size", "A5"]]),
    specRow([["Print size", "A4"], ["Paper", "White"]])
  ];
  const fields = inferFields(run[0]!, run);
  assert.ok(fields.every((field) => field.spec.definition !== undefined && field.spec.lines !== true));
});
