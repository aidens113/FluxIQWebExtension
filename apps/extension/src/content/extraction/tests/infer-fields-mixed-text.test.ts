import assert from "node:assert/strict";
import test from "node:test";
import { cleanClassFieldStep, isUtilityCssClass } from "../clean-class-label";
import { selectorWithinItem } from "../field-naming";
import { readField } from "../field";
import { inferFields } from "../infer-fields";
import { fakeShadowDom } from "./fake-shadow-dom";

const dom = fakeShadowDom();

test("inferFields keeps mixed inline data text nodes beside child sr-only/label spans", () => {
  const makeCard = (name: string, downloads: string) =>
    dom.el("li", { class: "crate-row" },
      dom.el("a", { href: `/crates/${name}` }, name),
      dom.el("ul", { class: "stats" },
        dom.el("li", { class: "downloads" },
          dom.el("span", { class: "stat-val" },
            dom.el("span", {}, "All-Time", dom.el("span", { class: "sr-only" }, "Downloads"), ": "),
            ` ${downloads}`
          )
        )
      )
    );
  const run = [
    makeCard("once_cell", "1,803,858,622"),
    makeCard("mio", "1,400,000,000"),
    makeCard("tokio", "900,000,000")
  ];
  dom.el("ol", {}, ...run);

  const fields = inferFields(run[0]!, run);
  const values = fields.map((f) => {
    if (f.spec.kind !== "text") return null;
    return readField(run[0]!, f.key, { kind: "text", selector: f.spec.selector, required: false });
  });
  assert.equal(values.some((v) => typeof v === "string" && v.includes("1,803,858,622")), true, JSON.stringify(values));
});

test("inferFields proposes icon-only img alt th header columns", () => {
  const thName = dom.el("th", {}, "Name");
  const thPoints = dom.el("th", {},
    dom.el("span", {}, dom.el("a", { href: "/points", title: "Quest points" }, dom.el("img", { alt: "Quest points", src: "/qp.png" })))
  );
  const row1 = dom.el("tr", {}, dom.el("td", {}, "Druidic Ritual"), dom.el("td", {}, "4"));
  const row2 = dom.el("tr", {}, dom.el("td", {}, "Cook's Assistant"), dom.el("td", {}, "1"));
  dom.el("table", {}, dom.el("tbody", {}, dom.el("tr", {}, thName, thPoints), row1, row2));

  const fields = inferFields(row1, [row1, row2]);
  assert.deepEqual(fields.map((f) => f.label), ["Name", "Quest points"]);
});

test("utility CSS classes and Vue/Svelte scoped attributes are stripped from inferred field labels while semantic tokens remain", () => {
  const utilities = [
    "flex", "grid", "block", "inline", "hidden", "relative", "absolute", "fixed", "sticky",
    "overflow-hidden", "items-center", "justify-between", "content-center", "self-end", "place-items-center",
    "gap-4", "space-y-2", "w-full", "h-full", "min-w-0", "min-h-screen", "max-w-md", "max-h-96",
    "p-4", "px-2", "py-3", "pt-1", "pb-1", "pl-2", "pr-2",
    "m-4", "mx-auto", "my-2", "mt-1", "mb-1", "ml-2", "mr-2", "-mt-2",
    "text-sm", "text-gray-500", "font-bold", "leading-tight", "tracking-wide",
    "bg-white", "border-b", "rounded-lg", "shadow-sm", "opacity-50", "z-20",
    "transition-all", "duration-200", "cursor-pointer", "select-none", "sr-only",
    "col-span-2", "row-span-1", "sm:flex", "md:hidden", "lg:grid", "xl:p-4",
    "hover:bg-blue-500", "focus:outline-none", "group", "peer", "flex-col", "flex-row"
  ];
  for (const cls of utilities) assert.equal(isUtilityCssClass(cls), true, `expected utility class: ${cls}`);

  const semantic = [
    "title", "name", "price", "rating", "review", "brand", "sku", "stock", "availability",
    "url", "href", "image", "desc", "spec", "author", "date", "category",
    "product-title", "text-price", "card", "product-box", "box-minimal"
  ];
  for (const cls of semantic) assert.equal(isUtilityCssClass(cls), false, `expected semantic class preserved: ${cls}`);

  const card = dom.el(
    "article",
    { class: "flex flex-col h-full hidden card", "data-v-5f75dfaf": "", "data-svelte-abc123": "", "data-v-app": "", "data-sku": "SKU-1" },
    dom.el("a", { class: "h-full hidden flex flex-col items-center justify-between product-title", href: "/p/1" }, "Widget"),
    dom.el("span", { class: "text-sm font-bold text-gray-500 p-4 rounded-lg price" }, "$19.99"),
    dom.el("div", { class: "flex flex-col h-full hidden" }, "In stock")
  );
  const namedLink = selectorWithinItem(card, card.children[0]!, [card], { maxPathSteps: 12, maxStepClasses: 3 });
  assert.ok(namedLink);
  assert.ok(namedLink.label.includes("product-title"), `expected product-title kept in label, got ${namedLink.label}`);
  assert.doesNotMatch(namedLink.label, /h-full|flex-col|hidden|items-center|justify-between/u);

  const fields = inferFields(card, [card]);
  const attrs = fields.filter((f) => f.spec.kind === "attribute").map((f) => f.spec.attribute);
  assert.ok(attrs.includes("data-sku"), `expected data-sku preserved, got ${JSON.stringify(attrs)}`);
  assert.equal(attrs.includes("data-v-5f75dfaf"), false);
  assert.equal(attrs.includes("data-svelte-abc123"), false);
  assert.equal(attrs.includes("data-v-app"), false);

  for (const field of fields) {
    assert.doesNotMatch(field.key, /(?:^|_)(?:h-full|flex-col|flex|hidden|items-center|justify-between|text-sm|font-bold|rounded-lg|p-4)(?:_|$)/u, field.key);
    assert.doesNotMatch(field.label, /data-v-5f75dfaf|data-svelte-abc123|data-v-app/u, field.label);
  }
  const cleanOnly = cleanClassFieldStep(card.children[2]!, "div", ".flex.flex-col.h-full", ["flex", "flex-col", "h-full"]);
  assert.equal(cleanOnly.selector, "div.flex.flex-col.h-full");
  assert.equal(cleanOnly.label, "div");
});
