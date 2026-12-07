// T1 coverage of the place a read of one page was at, as its pager says it, on small
// made-up pages (a cinema's listings, a timetable) with the real selector matcher.

import assert from "node:assert/strict";
import test from "node:test";
import { activeFilterPlaceValue, grewByAppending, readPlace } from "../index";
import { asElements, el, page, PageElement } from "../../tests/selector-page";

// The made-up page has no `:disabled`, which the pager reading asks of a following control; none of these controls is disabled.
const matches = PageElement.prototype.matches;
PageElement.prototype.matches = function (this: PageElement, selector: string): boolean {
  return selector === ":disabled" ? false : matches.call(this, selector);
};

const BASE = "http://page.test/results";

function listings(count = 4): { list: PageElement; rows: PageElement[] } {
  const rows = Array.from({ length: count }, (_, index) => el("li", { class: "showing" }, `Showing ${index + 1}`));
  return { list: el("ul", { class: "showings" }, rows), rows };
}

function placeOn(body: PageElement, rows: PageElement[], url: string, extra: { appended?: boolean; firstReturned?: number; noncontinuing?: boolean; whole?: boolean } = {}) {
  const stood = page(body);
  stood.document.URL = url;
  try {
    return readPlace({ item: "li.showing", run: asElements(rows), listContinues: extra.noncontinuing ? undefined : "load_more", itemsAtStart: extra.appended ? asElements(rows.slice(0, 2)) : asElements(rows), whole: extra.whole ?? true, firstReturned: extra.firstReturned });
  } finally {
    stood.restore();
  }
}

const numbered = (current: number) => el("nav", { class: "pages" }, [1, 2, 3, 4].map((number) => number === current
  ? el("span", { class: "pageLink", "aria-current": "page" }, String(number))
  : el("a", { class: "pageLink", href: `${BASE}?page=${number}` }, String(number))));

test("a numbered pager's current page is the place", () => {
  const { list, rows } = listings();
  assert.deepEqual(placeOn(el("body", {}, [el("main", {}, [list, numbered(3)])]), rows, `${BASE}?page=3`), { kind: "page", value: 3 });
});

test("a next-link pager with a page parameter says the page from the address", () => {
  const { list, rows } = listings();
  const body = el("body", {}, [el("main", {}, [list, el("nav", {}, [el("a", { href: `${BASE}?page=3`, rel: "next" }, "Next")])])]);
  assert.deepEqual(placeOn(body, rows, `${BASE}?page=2`), { kind: "page", value: 2 });
});

test("a next-link pager with a cursor parameter says the cursor from the address", () => {
  const { list, rows } = listings();
  const body = el("body", {}, [el("main", {}, [list, el("nav", {}, [el("a", { href: `${BASE}?cursor=zz9`, rel: "next" }, "Next")])])]);
  assert.deepEqual(placeOn(body, rows, `${BASE}?cursor=abc_12`), { kind: "cursor", value: "abc_12" });
});

test("a Load more list that grew by appending says the offset of the first item returned", () => {
  const { list, rows } = listings(6);
  const body = el("body", {}, [el("main", {}, [list, el("button", { class: "more" }, "Load more")])]);
  assert.deepEqual(placeOn(body, rows, BASE, { appended: true, firstReturned: 2 }), { kind: "offset", value: 2 });
});

test("a Load more list that did not grow by appending says nothing", () => {
  const { list, rows } = listings(6);
  const body = el("body", {}, [el("main", {}, [list, el("button", { class: "more" }, "Load more")])]);
  assert.equal(placeOn(body, rows, BASE, { appended: false, firstReturned: 0 }), undefined);
});

test("a pager that says nothing sends no place, and an address parameter no pager control uses is not one", () => {
  const { list, rows } = listings();
  assert.equal(placeOn(el("body", {}, [el("main", {}, [list])]), rows, `${BASE}?page=4`), undefined);
  const next = el("body", {}, [el("main", {}, [list, el("nav", {}, [el("a", { href: `${BASE}?screen=2`, rel: "next" }, "Next")])])]);
  assert.equal(placeOn(next, rows, `${BASE}?page=4&screen=2`), undefined);
});

test("a value that is not a clean page, offset or cursor is not sent", () => {
  const next = (name: string, value: string) => {
    const { list, rows } = listings();
    const body = el("body", {}, [el("main", {}, [list, el("nav", {}, [el("a", { href: `${BASE}?${name}=9`, rel: "next" }, "Next")])])]);
    return placeOn(body, rows, `${BASE}?${name}=${encodeURIComponent(value)}`);
  };
  assert.equal(next("page", "0"), undefined);
  assert.equal(next("page", "2 of 9"), undefined);
  assert.equal(next("page", "-1"), undefined);
  assert.equal(next("cursor", "two words"), undefined);
  assert.equal(next("cursor", "x".repeat(200)), undefined);
  assert.equal(next("offset", "1e3"), undefined);
  assert.deepEqual(next("offset", "40"), { kind: "offset", value: 40 });
});

test("growth by appending needs the earlier items kept in place with more after them", () => {
  const { list, rows } = listings(4);
  const stood = page(el("body", {}, [el("main", {}, [list])]));
  try {
    const before = asElements(rows.slice(0, 2));
    assert.equal(grewByAppending(before, asElements(rows)), true);
    assert.equal(grewByAppending(before, before), false);
    assert.equal(grewByAppending(before, asElements([rows[1]!, rows[0]!, rows[2]!])), false);
    assert.equal(grewByAppending([], asElements(rows)), false);
  } finally {
    stood.restore();
  }
});

test("a whole static list declares its observed origin, even when the conditions kept no row", () => {
  const { list, rows } = listings();
  const body = el("body", {}, [el("main", {}, [list])]);
  assert.deepEqual(placeOn(body, rows, BASE, { noncontinuing: true, firstReturned: 2 }), { kind: "offset", value: 0 });
  assert.deepEqual(placeOn(body, rows, BASE, { noncontinuing: true }), { kind: "offset", value: 0 });
  assert.equal(placeOn(el("body", {}, []), [], BASE, { noncontinuing: true }), undefined);
});

test("a partial or growing window cannot claim the static list origin", () => {
  const { list, rows } = listings();
  const body = el("body", {}, [el("main", {}, [list])]);
  assert.equal(placeOn(body, rows, BASE, { noncontinuing: true, whole: false }), undefined);
  assert.equal(placeOn(body, rows, BASE), undefined);
});

test("a declared feed or virtual grid cannot claim an origin merely because it stopped growing", () => {
  for (const attributes of [{ role: "feed" }, { role: "grid", "aria-rowcount": "240" }]) {
    const rows = Array.from({ length: 3 }, (_, index) => el("li", { class: "showing" }, `Showing ${index + 1}`));
    const list = el("ul", attributes, rows);
    assert.equal(placeOn(el("body", {}, [list]), rows, BASE, { noncontinuing: true }), undefined);
  }
});

test("declared set size and row positions distinguish a mounted window from the whole list", () => {
  for (const attributes of [{ "aria-setsize": "240" }, { "aria-posinset": "41" }, { "aria-rowindex": "41" }, { "aria-setsize": "-1" }]) {
    const rows = [el("li", { class: "showing", ...attributes }, "One mounted row")];
    const list = el("ul", {}, rows);
    assert.equal(placeOn(el("body", {}, [list]), rows, BASE, { noncontinuing: true }), undefined);
  }
});

test("an unnumbered pager's final page cannot claim a static origin when only Earlier remains", () => {
  for (const control of [el("button", {}, "‹ Earlier"), el("div", { onclick: "previous()" }, "‹ Earlier"), el("a", { href: "/previous", rel: "prev" }, "‹")]) {
    const { list, rows } = listings();
    const body = el("body", {}, [el("main", {}, [list, el("nav", {}, [control])])]);
    assert.equal(placeOn(body, rows, BASE, { noncontinuing: true }), undefined);
  }
});

test("row-owned Earlier controls and a form's Back/Next do not turn a whole static list into a pager", () => {
  const rows = [el("li", { class: "showing" }, [el("span", {}, "Showing"), el("button", {}, "Earlier")])];
  const list = el("ul", {}, rows);
  const stepper = el("div", {}, [el("button", {}, "Back"), el("button", {}, "Next")]);
  const body = el("body", {}, [el("main", {}, [list, stepper])]);
  assert.deepEqual(placeOn(body, rows, BASE, { noncontinuing: true }), { kind: "offset", value: 0 });
});

function hnReadPlace(url: string, moreHref: string) {
  const rows = Array.from({ length: 3 }, (_, index) => el("tr", { class: "athing" }, [el("td", {}, `${index + 1}.`)]));
  const more = el("a", { class: "morelink", href: moreHref, rel: "next" }, "More");
  const body = el("body", {}, [el("table", {}, [el("tbody", {}, [...rows, el("tr", {}, [el("td", {}, [more])])])])]);
  const stood = page(body);
  stood.document.URL = url;
  Object.defineProperty(more, "baseURI", { value: url, configurable: true });
  try {
    return readPlace({ item: "tr.athing", run: asElements(rows), listContinues: "next_page", itemsAtStart: asElements(rows), whole: true, firstReturned: undefined });
  } finally {
    stood.restore();
  }
}

test("Hacker News Page 1 without a query parameter infers page=1 when its next link advances to ?p=2", () => {
  assert.deepEqual(hnReadPlace("https://news.ycombinator.com/", "news?p=2"), { kind: "page", value: 1 });
  assert.deepEqual(hnReadPlace("https://news.ycombinator.com/news?p=2", "news?p=3"), { kind: "page", value: 2 });
  // An invalid explicit ?p=0 on the current URL must not fall back to page=1 even if next points to ?p=2.
  assert.equal(hnReadPlace("https://news.ycombinator.com/news?p=0", "news?p=2"), undefined);
  // An omitted ?p= whose next link skips straight to ?p=3 or goes cross-origin is not assumed page=1.
  assert.equal(hnReadPlace("https://news.ycombinator.com/", "news?p=3"), undefined);
  assert.equal(hnReadPlace("https://news.ycombinator.com/", "https://other.example/news?p=2"), undefined);
});

test("activeFilterPlaceValue reads visible [role=tab][aria-selected=true] and [aria-pressed=true] outside list items and ignores menu/row toggles", () => {
  const rows = [
    el("li", { class: "showing" }, ["Showing 1", el("button", { "aria-pressed": "true" }, "Favorite")]),
    el("li", { class: "showing" }, "Showing 2")
  ];
  const list = el("ul", { class: "showings" }, rows);
  const body = el("body", {}, [
    el("div", { role: "tablist" }, [
      el("button", { role: "tab", "aria-selected": "true" }, "Hollins Cross"),
      el("button", { role: "tab", "aria-selected": "false" }, "Eastmoor")
    ]),
    el("button", { "aria-pressed": "true" }, "Engineering"),
    el("button", { "aria-pressed": "true", "aria-haspopup": "menu" }, "Navigation Menu"),
    el("button", { role: "tab", "aria-selected": "true", hidden: "" }, "Hidden Tab"),
    el("main", {}, [list])
  ]);
  const stood = page(body);
  try {
    assert.equal(activeFilterPlaceValue(asElements(rows)), "Hollins_Cross.Engineering");
  } finally {
    stood.restore();
  }

  const longBody = el("body", {}, [
    el("button", { role: "tab", "aria-selected": "true" }, `Übersicht_${"filter_".repeat(25)}all`),
    el("main", {}, [list])
  ]);
  const longStood = page(longBody);
  try {
    const longValue = activeFilterPlaceValue(asElements(rows));
    assert.match(longValue ?? "", /^t~[0-9a-f]{32}$/u);
  } finally {
    longStood.restore();
  }
});

test("activeFilterPlaceValue detects CSS-marked filter chips like Company Website /team and excludes site nav links", () => {
  const rows = [
    el("li", { class: "showing" }, "Person 1"),
    el("li", { class: "showing" }, "Person 2")
  ];
  const teamGrid = el("ul", { class: "showings" }, rows);
  const chipFilters = (activeName: string) =>
    el("div", { class: "filters" }, [
      el("div", { class: activeName === "Everyone" ? "chip chipActive" : "chip", "data-filter": "all" }, "Everyone"),
      el("div", { class: activeName === "Eastmoor" ? "chip chipActive" : "chip", "data-filter": "Eastmoor" }, "Eastmoor"),
      el("div", { class: activeName === "Hollins Cross" ? "chip chipActive" : "chip", "data-filter": "Hollins Cross" }, "Hollins Cross")
    ]);
  const siteNav = el("header", {}, [
    el("nav", {}, [
      el("a", { class: "navLink navCurrent", href: "/team" }, "Our Team"),
      el("a", { class: "navLink", href: "/services" }, "Services"),
      el("a", { class: "navLink", href: "/contact" }, "Contact")
    ])
  ]);

  const eastmoorBody = el("body", {}, [siteNav, el("main", {}, [chipFilters("Eastmoor"), teamGrid])]);
  const eastmoorStood = page(eastmoorBody);
  try {
    assert.equal(activeFilterPlaceValue(asElements(rows)), "Eastmoor");
  } finally {
    eastmoorStood.restore();
  }

  const hollinsBody = el("body", {}, [siteNav, el("main", {}, [chipFilters("Hollins Cross"), teamGrid])]);
  const hollinsStood = page(hollinsBody);
  try {
    assert.equal(activeFilterPlaceValue(asElements(rows)), "Hollins_Cross");
  } finally {
    hollinsStood.restore();
  }

  // Also test aria-current="true" chip outside <nav> while ignoring aria-current="page" in pager.
  const ariaCurrentBody = el("body", {}, [
    siteNav,
    el("div", { class: "chips" }, [
      el("button", { class: "pill" }, "Everyone"),
      el("button", { class: "pill", "aria-current": "true" }, "Northgate")
    ]),
    el("main", {}, [teamGrid, numbered(2)])
  ]);
  const ariaStood = page(ariaCurrentBody);
  try {
    assert.equal(activeFilterPlaceValue(asElements(rows)), "Northgate");
  } finally {
    ariaStood.restore();
  }
});
