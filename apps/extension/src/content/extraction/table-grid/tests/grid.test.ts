import assert from "node:assert/strict";
import test from "node:test";
import { inferFields } from "../../infer-fields";
import { readField } from "../../field";
import { fakeShadowDom } from "../../tests/fake-shadow-dom";
import { buildTableGrid } from "../grid";

const dom = fakeShadowDom();

test("buildTableGrid preserves headers when a header row contains an empty corner td cell", () => {
  const r0 = dom.el("tr", {},
    dom.el("td", {}, ""),
    dom.el("th", {}, "Name"),
    dom.el("th", {}, "Points")
  );
  const r1 = dom.el("tr", {},
    dom.el("td", {}, "1"),
    dom.el("td", {}, "Apollo 11"),
    dom.el("td", {}, "42")
  );
  const table = dom.el("table", {}, dom.el("tbody", {}, r0, r1));
  const grid = buildTableGrid(table);
  assert.deepEqual(grid.columnHeaders, ["", "Name", "Points"]);
  assert.equal(grid.columns.length, 2);
  assert.equal(grid.columnHeaderForCell(r1.children[1]!), "Name");
  assert.equal(grid.columnHeaderForCell(r1.children[2]!), "Points");
});

test("buildTableGrid honors colspan and rowspan occupancy so inferFields and readField never shift columns", () => {
  const headerTop = dom.el("tr", {},
    dom.el("th", { rowspan: "2" }, "Mission"),
    dom.el("th", { colspan: "2" }, "Dates"),
    dom.el("th", { rowspan: "2" }, "Crew")
  );
  const headerSub = dom.el("tr", {},
    dom.el("th", {}, "Launch"),
    dom.el("th", {}, "Return")
  );
  const row1 = dom.el("tr", {},
    dom.el("td", { rowspan: "2" }, "Apollo Program"),
    dom.el("td", {}, "1969-07-16"),
    dom.el("td", {}, "1969-07-24"),
    dom.el("td", {}, "3")
  );
  const row2 = dom.el("tr", {},
    dom.el("td", {}, "1969-11-14"),
    dom.el("td", {}, "1969-11-24"),
    dom.el("td", {}, "3")
  );
  const table = dom.el("table", {},
    dom.el("thead", {}, headerTop, headerSub),
    dom.el("tbody", {}, row1, row2)
  );

  const grid = buildTableGrid(table);
  assert.deepEqual(grid.columnHeaders, ["Mission", "Dates / Launch", "Dates / Return", "Crew"]);
  assert.equal(grid.cellForHeader(row2, "Mission")?.textContent, "Apollo Program");
  assert.equal(grid.cellForHeader(row2, "Dates / Launch")?.textContent, "1969-11-14");
  assert.equal(grid.cellForHeader(row2, "Dates / Return")?.textContent, "1969-11-24");
  assert.equal(grid.cellForHeader(row2, "Crew")?.textContent, "3");

  const fields = inferFields(row1, [row1, row2]);
  assert.deepEqual(fields.map((f) => f.spec.header), ["Mission", "Dates / Launch", "Dates / Return", "Crew"]);
  assert.equal(readField(row2, "mission", { kind: "column", header: "Mission", required: true }), "Apollo Program");
  assert.equal(readField(row2, "launch", { kind: "column", header: "Dates / Launch", required: true }), "1969-11-14");
  assert.equal(readField(row2, "return", { kind: "column", header: "Dates / Return", required: true }), "1969-11-24");
  assert.equal(readField(row2, "crew", { kind: "column", header: "Crew", required: true }), "3");
});

test("buildTableGrid supports rowspan=0 within tbody and rejects 2-column key-value infoboxes", () => {
  const infobox = dom.el("table", {},
    dom.el("tbody", {},
      dom.el("tr", {}, dom.el("th", {}, "Born"), dom.el("td", {}, "1969")),
      dom.el("tr", {}, dom.el("th", {}, "Agency"), dom.el("td", {}, "NASA"))
    )
  );
  assert.equal(buildTableGrid(infobox).columns.length, 0);

  const r1 = dom.el("tr", {}, dom.el("td", { rowspan: "0" }, "Shared"), dom.el("td", {}, "A"));
  const r2 = dom.el("tr", {}, dom.el("td", {}, "B"));
  const spanZeroTable = dom.el("table", {},
    dom.el("thead", {}, dom.el("tr", {}, dom.el("th", {}, "Group"), dom.el("th", {}, "Item"))),
    dom.el("tbody", {}, r1, r2)
  );
  const grid = buildTableGrid(spanZeroTable);
  assert.equal(grid.cellForHeader(r2, "Group")?.textContent, "Shared");
  assert.equal(grid.cellForHeader(r2, "Item")?.textContent, "B");
});
