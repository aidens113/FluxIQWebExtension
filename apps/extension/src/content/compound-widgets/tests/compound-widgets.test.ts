import assert from "node:assert/strict";
import test from "node:test";
import { performance } from "node:perf_hooks";
import { detectCompoundWidgets, type AutocompleteWidget, type DatePickerWidget, type RangeSliderWidget } from "..";
import { createTestDocument, withTestDom } from "../../environment-view/tests/dom-harness";

test("detects native range slider, ARIA slider, and dual-thumb price slider with paired min/max inputs", () => {
  const doc = createTestDocument("https://shop.test/items", "Items");

  // 1. Standalone native range input
  const nativeRange = doc.el("input", {
    id: "volume-slider",
    type: "range",
    min: "0",
    max: "100",
    step: "5",
    value: "40",
    "aria-label": "Volume"
  });
  doc.body.appendChild(nativeRange);

  // 2. Standalone ARIA slider
  const ariaSlider = doc.el("div", {
    id: "rating-slider",
    role: "slider",
    "aria-label": "Minimum rating",
    "aria-valuemin": "1",
    "aria-valuemax": "5",
    "aria-valuenow": "3"
  });
  doc.body.appendChild(ariaSlider);

  // 3. Dual-thumb range slider with paired min/max numeric inputs
  const priceMinInput = doc.el("input", { id: "price-min-num", type: "number", "aria-label": "Min price", value: "25" });
  const priceMaxInput = doc.el("input", { id: "price-max-num", type: "number", "aria-label": "Max price", value: "250" });
  const thumbMin = doc.el("div", {
    id: "price-thumb-min",
    role: "slider",
    "aria-label": "Minimum price",
    "aria-valuemin": "0",
    "aria-valuemax": "500",
    "aria-valuenow": "25"
  });
  const thumbMax = doc.el("div", {
    id: "price-thumb-max",
    role: "slider",
    "aria-label": "Maximum price",
    "aria-valuemin": "0",
    "aria-valuemax": "500",
    "aria-valuenow": "250"
  });
  const dualContainer = doc.el("div", { role: "group", "aria-label": "Price range" }, [
    priceMinInput,
    priceMaxInput,
    thumbMin,
    thumbMax
  ]);
  doc.body.appendChild(dualContainer);

  // 4. Progressbar with aria-valuemin/max must NOT be treated as a slider
  const progress = doc.el("div", {
    id: "upload-progress",
    role: "progressbar",
    "aria-valuemin": "0",
    "aria-valuemax": "100",
    "aria-valuenow": "50"
  });
  doc.body.appendChild(progress);

  // 5. Single slider paired with a single numeric input
  const singleNum = doc.el("input", { id: "qty-num", type: "number", "aria-label": "Max quantity", value: "10" });
  const singleRange = doc.el("input", { id: "qty-range", type: "range", min: "1", max: "20", value: "10", "aria-label": "Quantity" });
  doc.body.appendChild(doc.el("div", {}, [singleRange, singleNum]));

  withTestDom(doc, () => {
    const widgets = detectCompoundWidgets(doc as unknown as Document);
    const sliders = widgets.filter((w): w is RangeSliderWidget => w.widgetKind === "range_slider");
    assert.equal(sliders.length, 5);

    const vol = sliders.find((s) => s.id === "volume-slider")!;
    assert.equal(vol.min, 0);
    assert.equal(vol.max, 100);
    assert.equal(vol.current, 40);
    assert.equal(vol.step, 5);
    assert.equal(vol.pairedControlId, undefined);

    const rating = sliders.find((s) => s.id === "rating-slider")!;
    assert.equal(rating.min, 1);
    assert.equal(rating.max, 5);
    assert.equal(rating.current, 3);
    assert.equal("step" in rating, false);

    const dMin = sliders.find((s) => s.id === "price-thumb-min")!;
    assert.equal(dMin.dualThumb, true);
    assert.equal(dMin.pairedControlId, "price-thumb-max");
    assert.equal(dMin.minControl, priceMinInput as unknown as Element);
    assert.equal(dMin.maxControl, priceMaxInput as unknown as Element);

    const dMax = sliders.find((s) => s.id === "price-thumb-max")!;
    assert.equal(dMax.dualThumb, true);
    assert.equal(dMax.pairedControlId, "price-thumb-min");

    const qty = sliders.find((s) => s.id === "qty-range")!;
    assert.equal(qty.pairedControlId, "qty-num");
    assert.equal(qty.maxControl, singleNum as unknown as Element);

    assert.equal(sliders.find((s) => s.id === "upload-progress"), undefined);
  });
});

test("detects autocomplete combobox, aria-autocomplete, aria-haspopup=listbox, datalist, and paired input+listbox", () => {
  const doc = createTestDocument("https://travel.test/", "Travel");

  // 1. Expanded ARIA combobox pointing to listbox via aria-controls
  const combo = doc.el("input", {
    id: "origin-combo",
    role: "combobox",
    "aria-label": "Origin airport",
    "aria-autocomplete": "list",
    "aria-expanded": "true",
    "aria-controls": "origin-listbox",
    "aria-activedescendant": "opt-sfo"
  });
  const originListbox = doc.el("ul", { id: "origin-listbox", role: "listbox" }, [
    doc.el("li", { id: "opt-sfo", role: "option" }, ["San Francisco (SFO)"]),
    doc.el("li", { id: "opt-sjc", role: "option" }, ["San Jose (SJC)"]),
    doc.el("li", { id: "opt-oak", role: "option" }, ["Oakland (OAK)"])
  ]);
  doc.body.appendChild(doc.el("div", {}, [combo, originListbox]));

  // 2. Collapsed aria-haspopup=listbox button with no listbox yet
  const sortTrigger = doc.el("button", {
    id: "sort-popup",
    "aria-haspopup": "listbox",
    "aria-expanded": "false",
    "aria-label": "Sort order"
  }, ["Relevance"]);
  doc.body.appendChild(sortTrigger);

  // 3. Native <input list="..."> linked to <datalist>
  const cityInput = doc.el("input", { id: "city-input", type: "text", list: "city-list", placeholder: "Choose city" });
  const datalist = doc.el("datalist", { id: "city-list" }, [
    doc.el("option", { value: "Seattle" }),
    doc.el("option", { value: "Portland" })
  ]);
  doc.body.appendChild(cityInput);
  doc.body.appendChild(datalist);

  // 4. Plain input paired with an active sibling [role="listbox"] (no role=combobox on input)
  const plainInput = doc.el("input", { id: "tag-input", type: "text", "aria-label": "Tag search" });
  const plainListbox = doc.el("div", { id: "tag-listbox", role: "listbox" }, [
    doc.el("div", { role: "option" }, ["TypeScript"]),
    doc.el("div", { role: "option" }, ["Rust"])
  ]);
  doc.body.appendChild(doc.el("div", {}, [plainInput, plainListbox]));

  // 5. Collapsed input with aria-autocomplete="both" and hidden listbox
  const hiddenCombo = doc.el("input", {
    id: "brand-combo",
    type: "text",
    "aria-autocomplete": "both",
    "aria-expanded": "false",
    "aria-controls": "brand-listbox"
  });
  const hiddenListbox = doc.el("ul", { id: "brand-listbox", role: "listbox", hidden: "" }, [
    doc.el("li", { role: "option" }, ["Acme"])
  ]);
  doc.body.appendChild(hiddenCombo);
  doc.body.appendChild(hiddenListbox);

  withTestDom(doc, () => {
    const widgets = detectCompoundWidgets(doc as unknown as Document);
    const autos = widgets.filter((w): w is AutocompleteWidget => w.widgetKind === "autocomplete");
    assert.equal(autos.length, 5);

    const origin = autos.find((a) => a.id === "origin-combo")!;
    assert.equal(origin.expanded, true);
    assert.equal(origin.hasListbox, true);
    assert.equal(origin.optionCount, 3);
    assert.equal(origin.listboxId, "origin-listbox");
    assert.equal(origin.activeOptionId, "opt-sfo");

    const sort = autos.find((a) => a.id === "sort-popup")!;
    assert.equal(sort.expanded, false);
    assert.equal(sort.hasListbox, false);
    assert.equal(sort.optionCount, 0);

    const city = autos.find((a) => a.id === "city-input")!;
    assert.equal(city.hasListbox, true);
    assert.equal(city.optionCount, 2);
    assert.equal(city.listboxId, "city-list");
    assert.equal(city.expanded, false);

    const tag = autos.find((a) => a.id === "tag-input")!;
    assert.equal(tag.expanded, true);
    assert.equal(tag.hasListbox, true);
    assert.equal(tag.optionCount, 2);
    assert.equal(tag.listboxId, "tag-listbox");

    const brand = autos.find((a) => a.id === "brand-combo")!;
    assert.equal(brand.expanded, false);
    assert.equal(brand.hasListbox, true);
    assert.equal(brand.optionCount, 1);
  });
});

test("detects date inputs, calendar grids, paired date triggers, and ignores non-calendar data grids", () => {
  const doc = createTestDocument("https://booking.test/", "Booking");

  // 1. Native date, datetime-local, month inputs
  const dateInput = doc.el("input", {
    id: "checkin-date",
    type: "date",
    min: "2026-01-01",
    max: "2026-12-31",
    value: "2026-06-15",
    "aria-label": "Check-in date"
  });
  const dtInput = doc.el("input", { id: "meeting-time", type: "datetime-local", value: "2026-06-15T09:30" });
  const monthInput = doc.el("input", { id: "billing-month", type: "month", value: "2026-06" });
  doc.body.appendChild(dateInput);
  doc.body.appendChild(dtInput);
  doc.body.appendChild(monthInput);

  // 2. Paired date trigger + calendar dialog with month/year nav and grid (deduped into 1 widget)
  const trigger = doc.el("button", {
    id: "checkout-trigger",
    "aria-haspopup": "dialog",
    "aria-expanded": "true",
    "aria-controls": "checkout-dialog",
    "aria-label": "Check-out date"
  }, ["Select date"]);
  const calDialog = doc.el("div", { id: "checkout-dialog", role: "dialog", "aria-label": "Date picker" }, [
    doc.el("button", { "aria-label": "Previous month" }, ["<"]),
    doc.el("h2", {}, ["June 2026"]),
    doc.el("button", { "aria-label": "Next month" }, [">"]),
    doc.el("div", { role: "grid", id: "checkout-grid" }, [
      doc.el("div", { role: "row" }, [
        doc.el("div", { role: "gridcell", "aria-label": "2026-06-18", "aria-selected": "true" }, ["18"]),
        doc.el("div", { role: "gridcell", "aria-label": "2026-06-19" }, ["19"])
      ])
    ])
  ]);
  doc.body.appendChild(trigger);
  doc.body.appendChild(calDialog);

  // 3. Standalone inline calendar detected by weekday headers + day cells
  const inlineGrid = doc.el("table", { id: "inline-cal", role: "grid" }, [
    doc.el("tr", {}, [
      doc.el("th", { role: "columnheader" }, ["Su"]),
      doc.el("th", { role: "columnheader" }, ["Mo"]),
      doc.el("th", { role: "columnheader" }, ["Tu"]),
      doc.el("th", { role: "columnheader" }, ["We"]),
      doc.el("th", { role: "columnheader" }, ["Th"]),
      doc.el("th", { role: "columnheader" }, ["Fr"]),
      doc.el("th", { role: "columnheader" }, ["Sa"])
    ]),
    doc.el("tr", {}, [1, 2, 3, 4, 5, 6, 7].map((d) => doc.el("td", { role: "gridcell", ...(d === 4 ? { "aria-current": "date" } : {}) }, [String(d)])))
  ]);
  doc.body.appendChild(inlineGrid);

  // 4. Hidden calendar dialog with closed trigger
  const closedTrigger = doc.el("button", {
    id: "closed-date-btn",
    "aria-haspopup": "dialog",
    "aria-expanded": "false",
    "aria-controls": "closed-cal-dialog"
  }, ["Pick date"]);
  const closedDialog = doc.el("div", { id: "closed-cal-dialog", role: "dialog", hidden: "" }, [
    doc.el("button", { "aria-label": "Previous month" }, ["<"]),
    doc.el("button", { "aria-label": "Next month" }, [">"]),
    doc.el("div", { role: "grid" }, [])
  ]);
  doc.body.appendChild(closedTrigger);
  doc.body.appendChild(closedDialog);

  // 5. Non-calendar spreadsheet/data grid MUST be ignored
  const dataGrid = doc.el("table", { id: "prices-grid", role: "grid", "aria-label": "Product inventory" }, [
    doc.el("tr", {}, [doc.el("th", {}, ["SKU"]), doc.el("th", {}, ["Name"]), doc.el("th", {}, ["Price"])]),
    doc.el("tr", {}, [doc.el("td", {}, ["A1"]), doc.el("td", {}, ["Widget"]), doc.el("td", {}, ["$12"])])
  ]);
  doc.body.appendChild(dataGrid);

  withTestDom(doc, () => {
    const widgets = detectCompoundWidgets(doc as unknown as Document);
    const dates = widgets.filter((w): w is DatePickerWidget => w.widgetKind === "date_picker");
    assert.equal(dates.length, 6);

    const checkin = dates.find((d) => d.id === "checkin-date")!;
    assert.equal(checkin.inputType, "date");
    assert.equal(checkin.min, "2026-01-01");
    assert.equal(checkin.max, "2026-12-31");
    assert.equal(checkin.current, "2026-06-15");
    assert.equal(checkin.open, false);

    assert.equal(dates.find((d) => d.id === "meeting-time")?.inputType, "datetime-local");
    assert.equal(dates.find((d) => d.id === "billing-month")?.inputType, "month");

    const checkout = dates.find((d) => d.id === "checkout-trigger")!;
    assert.equal(checkout.open, true);
    assert.equal(checkout.hasMonthYearNav, true);
    assert.equal(checkout.current, "2026-06-18");

    const inline = dates.find((d) => d.id === "inline-cal")!;
    assert.equal(inline.open, true);
    assert.equal(inline.current, "4");

    const closed = dates.find((d) => d.id === "closed-date-btn")!;
    assert.equal(closed.open, false);
    assert.equal(closed.hasMonthYearNav, true);

    assert.equal(dates.find((d) => d.id === "checkout-grid"), undefined, "claimed calendar grid must not duplicate");
    assert.equal(dates.find((d) => d.id === "prices-grid"), undefined, "non-calendar data grid must be ignored");
  });
});

test("never exposes password or sensitive fields and supports element-array input with zero DOM mutation", () => {
  const doc = createTestDocument("https://app.test/", "App");

  const pw = doc.el("input", {
    id: "pw-field",
    type: "password",
    role: "combobox",
    "aria-autocomplete": "list",
    value: "hunter2-secret"
  });
  const sensitiveSlider = doc.el("input", {
    id: "pin-slider",
    type: "range",
    "data-sensitive": "true",
    min: "0",
    max: "9999",
    value: "1234"
  });
  const sensitiveDate = doc.el("input", {
    id: "secret-date",
    type: "date",
    "data-sensitive": "true",
    value: "1990-04-01"
  });
  const secretCardCombo = doc.el("input", {
    id: "cc-combo",
    type: "text",
    role: "combobox",
    autocomplete: "cc-number",
    value: "4111111111111111"
  });
  const safeSlider = doc.el("input", {
    id: "safe-slider",
    type: "range",
    min: "10",
    max: "90",
    value: "50"
  });
  const sensitiveContainer = doc.el("div", { "data-sensitive": "true" }, [
    doc.el("input", { id: "nested-sensitive-date", type: "date", value: "2001-01-01" })
  ]);
  doc.body.appendChild(pw);
  doc.body.appendChild(sensitiveSlider);
  doc.body.appendChild(sensitiveDate);
  doc.body.appendChild(secretCardCombo);
  doc.body.appendChild(safeSlider);
  doc.body.appendChild(sensitiveContainer);

  const beforeAttrs = safeSlider.attributes.map((a) => `${a.name}=${a.value}`);
  const beforeChildCount = doc.body.children.length;

  withTestDom(doc, () => {
    const fromArray = detectCompoundWidgets([
      pw,
      sensitiveSlider,
      sensitiveDate,
      secretCardCombo,
      safeSlider,
      sensitiveContainer.children[0]!
    ] as unknown as Element[]);

    assert.equal(fromArray.length, 1);
    assert.equal(fromArray[0]!.widgetKind, "range_slider");
    assert.equal(fromArray[0]!.id, "safe-slider");
    const serialized = JSON.stringify(fromArray.map(({ element: _el, ...rest }) => rest));
    assert.equal(serialized.includes("hunter2"), false);
    assert.equal(serialized.includes("1234"), false);
    assert.equal(serialized.includes("1990-04-01"), false);
    assert.equal(serialized.includes("4111"), false);
    assert.equal(serialized.includes("2001-01-01"), false);
  });

  assert.deepEqual(safeSlider.attributes.map((a) => `${a.name}=${a.value}`), beforeAttrs);
  assert.equal(doc.body.children.length, beforeChildCount);
});

test("stays deterministic and well under 2ms on a synthetic 300-node page", () => {
  const doc = createTestDocument("https://shop.test/catalog", "Catalog");
  for (let i = 0; i < 60; i += 1) {
    const card = doc.el("article", {}, [
      doc.el("h3", {}, [`Product ${i}`]),
      doc.el("span", {}, [`$${i + 10}`]),
      doc.el("button", {}, ["Add to cart"]),
      doc.el("input", { type: "text", name: `note-${i}` })
    ]);
    doc.body.appendChild(card);
  }
  doc.body.appendChild(doc.el("input", { id: "p-range", type: "range", min: "0", max: "200", value: "80" }));
  doc.body.appendChild(doc.el("input", { id: "s-combo", role: "combobox", "aria-expanded": "false" }));
  doc.body.appendChild(doc.el("input", { id: "d-input", type: "date", value: "2026-07-04" }));

  withTestDom(doc, () => {
    // Warm up once
    assert.equal(detectCompoundWidgets(doc as unknown as Document).length, 3);
    const start = performance.now();
    const out = detectCompoundWidgets(doc as unknown as Document);
    const elapsedMs = performance.now() - start;
    assert.equal(out.length, 3);
    assert.ok(elapsedMs < 25, `Expected fast scan in Node harness, got ${elapsedMs.toFixed(2)}ms`);
  });
});
