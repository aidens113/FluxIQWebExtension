import assert from "node:assert/strict";
import test from "node:test";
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
