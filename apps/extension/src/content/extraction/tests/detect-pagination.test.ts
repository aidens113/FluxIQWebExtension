// T1 coverage of which control a label names, the pure half of pagination
// detection. Where the controls are looked for, and that a card's own link is
// never one, needs a document and is proven on real fixtures by
// `e2e/content/tests/extraction/inference.spec.ts`.

import assert from "node:assert/strict";
import test from "node:test";
import { analyzeListPagination, createPaginationScanCache, detectPagination, nextControlOnPage, paginationControls, PROPOSED_MAX_PAGES, paginationKindForLabel } from "../detect-pagination";
import { querySelectorDeep } from "../shadow-query";
import { fakeShadowDom } from "./fake-shadow-dom";
import { el as pageEl, asElements as pageElements, page, type PageElement } from "./selector-page";
import { FakeElement } from "./store-pager";

test("a control labelled Next follows the list, however the page cases or decorates it", () => {
  for (const label of ["Next", "next", " Next \n", "Next page", "NEXT PAGE", "Go to next page", "Next →"]) {
    assert.equal(paginationKindForLabel(label, undefined), "next", label);
  }
});

test("rel=next says so even when the label does not", () => {
  assert.equal(paginationKindForLabel("›", "next"), "next");
  assert.equal(paginationKindForLabel("›", "nofollow next"), "next");
  assert.equal(paginationKindForLabel("›", "nextish"), undefined);
});

test("Load more and Show more append to the list rather than replacing it", () => {
  for (const label of ["Load more", "Show more", "Load More Products", "View more results"]) {
    assert.equal(paginationKindForLabel(label, undefined), "loadMore", label);
  }
});

test("a control that says nothing about pagination is not one", () => {
  for (const label of ["", "   ", "Previous", "1", "Add to cart", "More about us"]) {
    assert.equal(paginationKindForLabel(label, undefined), undefined, JSON.stringify(label));
  }
});

// A proposal says how a list continues. How much of it to take is what the
// instruction says, and a detector that answers it too turns "the first page"
// into "every page" without anyone choosing. On 2026-09-24 that cost two of the
// three live runs that completed: each built a single `web.dom.extract_list`
// carrying this proposal, walked all three catalog pages, and returned 23
// records where the expectation held 8 -- with every in-scope record matching
// field for field, so nothing else was wrong. A read that wants more pages now
// has to say so, and one stopped by this bound reports `truncated` rather than
// quietly answering short.
test("a proposal asks for the page in front of it, never for every page the pager shows", () => {
  assert.equal(PROPOSED_MAX_PAGES, 1);
});

// And which control a `next` read follows on the page it is on
// (`nextControlOnPage`): the authored one unless it names nothing or plainly
// another page's control, then the pager's own. The store-shaped pager and
// the page advance it drives are in `pagination.test.ts`; these are the rules
// on their own, on small trees.

/** Runs `body` with the one browser name the label reader asks about defined. */
function withElementNames<T>(body: () => T): T {
  const saved = (globalThis as Record<string, unknown>).HTMLInputElement;
  (globalThis as Record<string, unknown>).HTMLInputElement = class {};
  try {
    return body();
  } finally {
    (globalThis as Record<string, unknown>).HTMLInputElement = saved;
  }
}

const el = (tag: string, attributes: Record<string, string> = {}, text = "", children: FakeElement[] = []) => new FakeElement(tag, attributes, text, children);
const asElements = (items: FakeElement[]) => items as unknown as Element[];

test("an authored control whose label says nothing a pager says -- an icon -- is the author's choice and is followed", () => withElementNames(() => {
  const icon = el("button", {}, "›");
  const items = [el("li", {}, "one"), el("li", {}, "two")];
  el("div", {}, "", [el("ul", {}, "", items), el("div", {}, "", [icon, el("a", { href: "/p/2", "aria-label": "Next page" }, "Next")])]);
  assert.deepEqual(nextControlOnPage(icon as unknown as Element, asElements(items)), { control: icon, by: "selector" });
}));

test("a list's own item links are never its Next, and only a label that is the pager's Next replaces the author's choice", () => withElementNames(() => {
  const items = [el("li", {}, "", [el("a", { href: "/p/next" }, "Next")]), el("li", {}, "", [el("a", { href: "/deliver" }, "Next day delivery")])];
  const list = el("ul", {}, "", items);
  const slide = el("button", {}, "Next slide");
  const next = el("a", { href: "/list?page=2" }, "Next ›");
  el("section", {}, "", [list, el("div", {}, "", [slide]), el("nav", {}, "", [next])]);
  assert.deepEqual(nextControlOnPage(null, asElements(items)), { control: next, by: "label" });
}));

test("rel=next is the pager's Next whatever it reads", () => withElementNames(() => {
  const items = [el("li", {}, "one")];
  const next = el("a", { href: "/list?page=2", rel: "next" }, "»");
  el("div", {}, "", [el("ul", {}, "", items), el("nav", {}, "", [next])]);
  assert.deepEqual(nextControlOnPage(null, asElements(items)), { control: next, by: "label" });
}));

test("a pager that labels no Next is followed by the page number after the one marked current", () => withElementNames(() => {
  const items = [el("li", {}, "one"), el("li", {}, "two")];
  const three = el("a", { href: "/list?page=3" }, "3");
  const drifted = el("a", { href: "/list?page=1" }, "1");
  el("div", {}, "", [el("ul", {}, "", items), el("nav", {}, "", [drifted, el("span", { "aria-current": "page" }, "2"), three])]);
  // The authored selector drifted onto page one's number: plainly another page.
  assert.deepEqual(nextControlOnPage(drifted as unknown as Element, asElements(items)), { control: three, by: "number" });
}));

test("an authored control that names another page, where the pager offers no way on, is no way on", () => withElementNames(() => {
  const items = [el("li", {}, "one")];
  const previous = el("a", { href: "/list?page=4", "aria-label": "Go to previous page, page 4" }, "Previous");
  el("div", {}, "", [el("ul", {}, "", items), el("nav", {}, "", [previous, el("span", { "aria-current": "page" }, "5")])]);
  assert.equal(nextControlOnPage(previous as unknown as Element, asElements(items)), undefined);
}));

// And what detection proposes for a numbered pager, on small pages with a real
// selector matcher (`selector-page.ts`). Both t194 fixtures drew pagers it
// proposed as no pagination at all: the current page carries one class more
// than the others, and the links sit in a pager element of their own beside the
// list, below the level where the walk outward first meets them (G2, G4).

/** Four result cards in a list, each with its own link, which is never a pager's. */
function results(): { list: PageElement; cards: PageElement[] } {
  const cards = [1, 2, 3, 4].map((index) => pageEl("li", { class: "card" }, [pageEl("a", { href: `/item/${index}` }, `Item ${index}`)]));
  return { list: pageEl("ul", { class: "results" }, cards), cards };
}

/** What `selector` names on the page standing now. */
function named(selector: string): unknown[] {
  return (document.querySelectorAll(selector) as unknown as unknown[]).slice();
}

function proposedOn(cards: PageElement[], list: PageElement): ReturnType<typeof detectPagination> {
  return detectPagination(pageElements(cards), list as unknown as Element);
}

test("a numbered pager in its own nav, its current page styled apart and Next an arrow labelled otherwise, is proposed as numbered pages naming every number", () => {
  const { list, cards } = results();
  const numbers = [
    pageEl("a", { class: "pageLink pageCurrent", href: "?_pgn=1", "aria-current": "page" }, "1"),
    pageEl("a", { class: "pageLink", href: "?_pgn=2" }, "2"),
    pageEl("a", { class: "pageLink", href: "?_pgn=3" }, "3")
  ];
  const nav = pageEl("nav", { class: "pagination", "aria-label": "Results pagination" }, [
    pageEl("span", { class: "pageArrow", "aria-disabled": "true" }, "‹"),
    ...numbers,
    pageEl("a", { class: "pageArrow", href: "?_pgn=2", "aria-label": "Go to next search page" }, "›"),
    pageEl("label", {}, [pageEl("select", { "aria-label": "Items per page" })])
  ]);
  const body = pageEl("body", {}, [pageEl("main", {}, [pageEl("section", {}, [list]), nav])]);
  const stood = page(body);
  try {
    const proposal = proposedOn(cards, list);
    assert.equal(proposal?.mode, "numbered", JSON.stringify(proposal));
    const pages = (proposal as { pages: string }).pages;
    assert.equal(pages, "main > nav > a.pageLink");
    assert.deepEqual(named(pages), numbers, "every number, the current page included, and neither arrow");
    assert.equal(proposal?.maxPages, PROPOSED_MAX_PAGES);
  } finally {
    stood.restore();
  }
});

test("a pager whose Next is a plain div and whose numbers carry no aria-current is named by the class the numbers share", () => {
  const { list, cards } = results();
  const numbers = [
    pageEl("a", { class: "pagerItem pagerCurrent", href: "/search?page=1" }, "1"),
    pageEl("a", { class: "pagerItem", href: "/search?page=2" }, "2"),
    pageEl("a", { class: "pagerItem", href: "/search?page=3" }, "3")
  ];
  const pager = pageEl("div", { class: "pager" }, [
    pageEl("div", { class: "pagerItem pagerDisabled" }, "‹ Previous"),
    ...numbers,
    pageEl("div", { class: "pagerItem" }, "Next ›"),
    pageEl("span", { class: "pagerJump" }, [pageEl("input", { class: "priceInput" }), pageEl("span", { class: "btn" }, "Go")])
  ]);
  const sidebar = pageEl("aside", { class: "sidebar" }, [pageEl("a", { href: "/search?cat=hubs" }, "USB hubs")]);
  const body = pageEl("body", {}, [pageEl("div", { class: "layout" }, [sidebar, pageEl("div", { class: "content" }, [pageEl("div", { class: "grid" }, [list]), pager])])]);
  const stood = page(body);
  try {
    const proposal = proposedOn(cards, list);
    assert.equal(proposal?.mode, "numbered", JSON.stringify(proposal));
    assert.deepEqual(named((proposal as { pages: string }).pages), numbers);
  } finally {
    stood.restore();
  }
});

// Run `run-mw0jw263-0251c104`: Next pinned on page two, where Previous is a link and Next the only
// div, is `... > div`, which on page one names the disabled Previous. This pager's Next is a plain div
// no control selector finds, and it marks its page only by a class, so the step said the list had no
// next page while the pager showed two more.
test("an authored control that names Previous, on a pager marking its page by style alone, is followed by the next number", () => {
  const { list, cards } = results();
  const numbers = [
    pageEl("a", { class: "pagerItem pagerCurrent", href: "/search?page=1" }, "1"),
    pageEl("a", { class: "pagerItem", href: "/search?page=2" }, "2"),
    pageEl("a", { class: "pagerItem", href: "/search?page=3" }, "3")
  ];
  const previous = pageEl("div", { class: "pagerItem pagerDisabled" }, "‹ Previous");
  const pager = pageEl("div", { class: "pager" }, [previous, ...numbers, pageEl("div", { class: "pagerItem" }, "Next ›")]);
  const stood = page(pageEl("body", {}, [pageEl("div", { class: "content" }, [list, pager])]));
  try {
    const found = nextControlOnPage(previous as unknown as Element, pageElements(cards));
    assert.equal(found?.by, "number");
    assert.equal(found?.control, numbers[1]);
  } finally {
    stood.restore();
  }
});

test("numbers that each sit alone in a list item are named through the item", () => {
  const { list, cards } = results();
  const numbers = [
    pageEl("a", { class: "page active", href: "?p=1", "aria-current": "page" }, "1"),
    pageEl("a", { class: "page", href: "?p=2" }, "2"),
    pageEl("a", { class: "page", href: "?p=3" }, "3")
  ];
  const pager = pageEl("ul", { class: "pagination" }, [...numbers.map((number) => pageEl("li", {}, [number])), pageEl("li", {}, [pageEl("span", {}, "…")])]);
  const body = pageEl("body", {}, [pageEl("main", {}, [list, pageEl("div", { class: "footer" }, [pager])])]);
  const stood = page(body);
  try {
    const proposal = proposedOn(cards, list);
    assert.equal(proposal?.mode, "numbered", JSON.stringify(proposal));
    const pages = (proposal as { pages: string }).pages;
    assert.match(pages, / > li > a\.page$/u);
    assert.deepEqual(named(pages), numbers);
  } finally {
    stood.restore();
  }
});

test("a list with a pager above it and one below is named by the one above, never by both at once", () => {
  const { list, cards } = results();
  const pagerOf = () => pageEl("nav", {}, [
    pageEl("a", { class: "num current", href: "?p=1", "aria-current": "page" }, "1"),
    pageEl("a", { class: "num", href: "?p=2" }, "2"),
    pageEl("a", { class: "num", href: "?p=3" }, "3")
  ]);
  const top = pagerOf();
  const body = pageEl("body", {}, [pageEl("main", {}, [top, list, pagerOf()])]);
  const stood = page(body);
  try {
    const proposal = proposedOn(cards, list);
    assert.equal(proposal?.mode, "numbered", JSON.stringify(proposal));
    assert.deepEqual(named((proposal as { pages: string }).pages), top.children);
  } finally {
    stood.restore();
  }
});

// Where the page offers a Next as well as numbers, Next is what reads every
// page: the numbers a pager draws are a window, and a Next leading back to its
// own page is already read through the pager's following number
// (`pagination.ts`). This guards the choice; it held before t194 too.
test("a pager offering a labelled Next beside its numbers is proposed as Next", () => {
  const { list, cards } = results();
  const next = pageEl("a", { class: "pageLink", href: "?p=2", rel: "next" }, "Next");
  const nav = pageEl("nav", {}, [
    pageEl("a", { class: "pageLink current", href: "?p=1", "aria-current": "page" }, "1"),
    pageEl("a", { class: "pageLink", href: "?p=2" }, "2"),
    pageEl("a", { class: "pageLink", href: "?p=3" }, "3"),
    next
  ]);
  const body = pageEl("body", {}, [pageEl("main", {}, [list, nav])]);
  const stood = page(body);
  try {
    const proposal = proposedOn(cards, list);
    assert.equal(proposal?.mode, "next", JSON.stringify(proposal));
    assert.deepEqual(named((proposal as { next: string }).next), [next]);
  } finally {
    stood.restore();
  }
});

// Live run `run-muwansvz-a2b4a987` (lane C, round 2): the repair round looked at
// the page its build test left, the store's last results page, and detection
// there proposed no pagination -- its Next is plain text marked disabled, and
// its numbers share the Previous link's tag and class, so no selector names the
// numbers alone. The handle that look minted carried no pagination, and every
// rerun of the read with `paginate: {...}` over it was refused as malformed for
// the rest of the build. A pager drawing its Next disabled on its last page is
// the list ending, not no pager (`PAGER_CONTROL_SELECTOR` says so for a read),
// and a read from page one follows that pager's Next by its label.
test("run muwansvz: the store's last results page, its Next drawn as disabled text, is proposed as a list paged by Next", () => withElementNames(() => {
  const { list, cards } = results();
  const link = (label: string, href: string, text: string) => pageEl("a", { class: "pageLink", href, "aria-label": label }, text);
  const next = pageEl("span", { class: "pageDisabled", "aria-disabled": "true" }, "Next");
  const nav = pageEl("nav", { class: "pagination", role: "navigation", "aria-label": "pagination" }, [
    link("Go to previous page, page 4", "?k=e&page=4", "Previous"),
    link("Go to page 1", "?k=e", "1"),
    link("Go to page 2", "?k=e&page=2", "2"),
    link("Go to page 3", "?k=e&page=3", "3"),
    link("Go to page 4", "?k=e&page=4", "4"),
    pageEl("span", { class: "pageCurrent", "aria-current": "page", "aria-label": "Current page, page 5" }, "5"),
    next
  ]);
  const body = pageEl("body", {}, [pageEl("main", {}, [pageEl("div", {}, [list, nav])])]);
  const stood = page(body);
  let proposed = "";
  try {
    const proposal = proposedOn(cards, list);
    assert.equal(proposal?.mode, "next", JSON.stringify(proposal));
    proposed = (proposal as { next: string }).next;
    assert.deepEqual(named(proposed), [next]);
    assert.equal(proposal?.maxPages, PROPOSED_MAX_PAGES);
  } finally {
    stood.restore();
  }
  // Page one of the same pager: Previous is the disabled text and Next a link.
  // A read starting there with the proposal finds that live Next by its label.
  const first = results();
  const live = link("Go to next page, page 2", "?k=e&page=2", "Next");
  const firstNav = pageEl("nav", { class: "pagination", role: "navigation", "aria-label": "pagination" }, [
    pageEl("span", { class: "pageDisabled", "aria-disabled": "true" }, "Previous"),
    pageEl("span", { class: "pageCurrent", "aria-current": "page", "aria-label": "Current page, page 1" }, "1"),
    link("Go to page 2", "?k=e&page=2", "2"),
    link("Go to page 3", "?k=e&page=3", "3"),
    link("Go to page 5", "?k=e&page=5", "5"),
    live
  ]);
  const pageOne = page(pageEl("body", {}, [pageEl("main", {}, [pageEl("div", {}, [first.list, firstNav])])]));
  try {
    const authored = (named(proposed)[0] ?? null) as Element | null;
    assert.equal(nextControlOnPage(authored, pageElements(first.cards))?.control, live as unknown as Element);
  } finally {
    pageOne.restore();
  }
}));

// t885, R4: a booking widget pages its calendar with a drawn `<div>Later ›</div>`
// and steps its form with Back and Next buttons under the calendar; detection
// proposed the form's Next as the calendar's pager. Here a cinema's showtimes
// per day stand inside a checkout-style stepper.

/** Three days of showtimes in a stepper: a range line with Earlier or Later where they exist, and the stepper's Back and Next. */
function showtimes(nav: { earlier: boolean; later: boolean }): { body: PageElement; days: PageElement[]; later: PageElement | undefined; earlier: PageElement | undefined } {
  const days = ["Mon", "Tue", "Wed"].map((day) => pageEl("div", { class: "day" }, [
    pageEl("div", { class: "head" }, day),
    pageEl("button", { class: "time" }, "18:00"),
    pageEl("button", { class: "time" }, "20:30")
  ]));
  const earlier = nav.earlier ? pageEl("div", { onclick: "week(-1)" }, "‹ Earlier") : undefined;
  const later = nav.later ? pageEl("div", { onclick: "week(1)" }, "Later ›") : undefined;
  const range = pageEl("div", { class: "range" }, [earlier ?? pageEl("span", {}), pageEl("span", {}, "Mon to Wed"), later ?? pageEl("span", {})]);
  const actions = pageEl("div", { class: "actions" }, [pageEl("button", { type: "button" }, "Back"), pageEl("button", { type: "button" }, "Next")]);
  const stepper = pageEl("div", { class: "stepper" }, [pageEl("h2", {}, "Pick a showing"), range, pageEl("div", { class: "days" }, days), pageEl("p", {}, "Pick a showing."), actions]);
  return { body: pageEl("body", {}, [pageEl("main", {}, [stepper])]), days, later, earlier };
}

test("a list paged by a drawn Later inside a stepper proposes Later, never the stepper's Next", () => withElementNames(() => {
  const { body, days, later } = showtimes({ earlier: false, later: true });
  const stood = page(body);
  try {
    const proposal = proposedOn(days, days[0]!.parentElement!);
    assert.equal(proposal?.mode, "next", JSON.stringify(proposal));
    assert.deepEqual(named((proposal as { next: string }).next), [later]);
  } finally {
    stood.restore();
  }
}));

test("the same stepper with no way on proposes no pagination, never the step's Next", () => withElementNames(() => {
  const { body, days } = showtimes({ earlier: true, later: false });
  const stood = page(body);
  try {
    assert.equal(proposedOn(days, days[0]!.parentElement!), undefined);
    assert.equal(nextControlOnPage(null, pageElements(days)), undefined, "a next-page step finds no way on: the list has ended");
  } finally {
    stood.restore();
  }
}));

test("a next-page step finds the drawn Later by its label, and an authored selector that now names Earlier is not followed", () => withElementNames(() => {
  const { body, days, later, earlier } = showtimes({ earlier: true, later: true });
  const stood = page(body);
  try {
    assert.deepEqual(nextControlOnPage(null, pageElements(days)), { control: later, by: "label" });
    assert.deepEqual(nextControlOnPage(earlier as unknown as Element, pageElements(days)), { control: later, by: "label" });
  } finally {
    stood.restore();
  }
}));

test("Later and Older move a dated list on; Earlier, Newer and Back do not", () => {
  for (const label of ["Later", "Later ›", "Older posts", "older"]) assert.equal(paginationKindForLabel(label, undefined), "next", label);
  for (const label of ["Earlier", "‹ Newer", "Back", "Later today, maybe tomorrow"]) assert.equal(paginationKindForLabel(label, undefined), undefined, label);
});

test("nextControlOnPage and standalone detectPagination recognize Go to next search page and arrow › inside pagination nav", () => {
  const { list, cards } = results();
  const nextArrow = pageEl("a", { class: "pageArrow", href: "?_pgn=2", "aria-label": "Go to next search page" }, "›");
  const nav = pageEl("nav", { class: "pagination", "aria-label": "Results pagination" }, [
    pageEl("span", { "aria-disabled": "true" }, "‹"),
    nextArrow
  ]);
  const stood = page(pageEl("body", {}, [pageEl("main", {}, [list, nav])]));
  try {
    const proposal = proposedOn(cards, list);
    assert.equal(proposal?.mode, "next", JSON.stringify(proposal));
    const chosen = nextControlOnPage(null, pageElements(cards));
    assert.equal(chosen?.control, nextArrow as unknown as Element);
  } finally {
    stood.restore();
  }
});

test("hidden Show more button (company-website/team) is excluded from analyzeListPagination, detectPagination, and paginationControls", () => withElementNames(() => {
  const cards = [1, 2, 3].map((i) => pageEl("article", { class: "person-card" }, [
    pageEl("h3", {}, `Engineer ${i}`),
    pageEl("p", {}, "Eastmoor branch")
  ]));
  const grid = pageEl("div", { class: "grid" }, cards);
  const more = pageEl("button", { type: "button", class: "load-more", hidden: "" }, "Show more people");
  const section = pageEl("section", { "aria-label": "Our people" }, [grid, pageEl("p", { role: "status" }, "That is everyone."), more]);
  const stood = page(pageEl("body", {}, [pageEl("main", {}, [section])]));
  try {
    const cardsEl = pageElements(cards);
    const gridEl = grid as unknown as Element;
    assert.equal(detectPagination(cardsEl, gridEl), undefined);
    assert.deepEqual(paginationControls(cardsEl, gridEl), []);
    assert.deepEqual(analyzeListPagination(cardsEl, gridEl, createPaginationScanCache()), { paginated: false, controls: [] });
  } finally {
    stood.restore();
  }
}));

test("disabled-only last-page pager does not mark analyzeListPagination paginated: true for environment-view", () => withElementNames(() => {
  const { list, cards } = results();
  const nav = pageEl("nav", { class: "pagination", "aria-label": "Results pagination" }, [
    pageEl("span", { "aria-disabled": "true" }, "Next page")
  ]);
  const stood = page(pageEl("body", {}, [pageEl("main", {}, [list, nav])]));
  try {
    const summary = analyzeListPagination(pageElements(cards), list as unknown as Element, createPaginationScanCache());
    assert.deepEqual(summary, { paginated: false, controls: [] });
  } finally {
    stood.restore();
  }
}));

test("detectPagination and analyzeListPagination recognize Page 2 >>, bare Page 2, title=Next page, deep ancestors, and pageDrawnControls", () => withElementNames(() => {
  assert.equal(paginationKindForLabel("Page 2 >>", undefined), "next");
  assert.equal(paginationKindForLabel("Page 3 »", undefined), "next");
  assert.equal(paginationKindForLabel("Page 1 >>", undefined), undefined);

  // Nested 8 levels deep inside <main>, with Lobste.rs-style "Page 2 >>" and title="Next page"
  const { list, cards } = results();
  let wrapped: PageElement = list;
  for (let i = 0; i < 8; i += 1) wrapped = pageEl("div", {}, [wrapped]);
  const nextTitle = pageEl("a", { href: "?page=2", title: "Next page" }, "›");
  const stoodTitle = page(pageEl("body", {}, [pageEl("main", {}, [wrapped, nextTitle])]));
  try {
    assert.equal(detectPagination(pageElements(cards), list as unknown as Element)?.mode, "next");
    assert.deepEqual(analyzeListPagination(pageElements(cards), list as unknown as Element, createPaginationScanCache()), {
      paginated: true,
      controls: [nextTitle as unknown as Element]
    });
  } finally {
    stoodTitle.restore();
  }

  // Bare "Page 2" link with no lower "Page 1" link
  const list2 = results();
  const pageTwoLink = pageEl("a", { href: "/newest/page/2" }, "Page 2");
  const stoodBare = page(pageEl("body", {}, [pageEl("main", {}, [list2.list, pageTwoLink])]));
  try {
    assert.equal(detectPagination(pageElements(list2.cards), list2.list as unknown as Element)?.mode, "next");
    assert.equal(paginationControls(pageElements(list2.cards), list2.list as unknown as Element).length, 1);
  } finally {
    stoodBare.restore();
  }

  // pageDrawnControls recognized in analyzeListPagination too
  const list3 = results();
  const drawnNext = pageEl("div", { onclick: "goNext()" }, "Next ›");
  const stoodDrawn = page(pageEl("body", {}, [pageEl("main", {}, [list3.list, drawnNext])]));
  try {
    const summary = analyzeListPagination(pageElements(list3.cards), list3.list as unknown as Element, createPaginationScanCache());
    assert.equal(summary.paginated, true);
    assert.deepEqual(summary.controls, [drawnNext as unknown as Element]);
  } finally {
    stoodDrawn.restore();
  }
}));

test("shadow DOM pagination controls inside a custom element open shadow root are detected and resolved via >> selectors", () => withElementNames(() => {
  const { el: shadowEl, shadow } = fakeShadowDom();
  const cards = [1, 2, 3].map((i) => shadowEl("li", { class: "book" }, shadowEl("a", { href: `/book/${i}` }, `Book ${i}`)));
  const list = shadowEl("ul", { class: "list-books" }, ...cards);
  const nextLink = shadowEl("a", { href: "?page=2" }, "Go to next page");
  const nav = shadowEl("nav", {}, shadowEl("a", { href: "?page=1", "aria-current": "page" }, "1"), nextLink);
  const pagerHost = shadow(shadowEl("my-pager", {}), nav);
  const wrapper = shadowEl("div", { class: "pager-wrapper" }, pagerHost);
  const root = shadowEl("main", { id: "searchResults" }, list, wrapper);

  // Wire minimal selector-resolution hooks (`isConnected`, `getRootNode`, `localName`, `namespaceURI`, `document`)
  // so `selectorWithShadowHosts` emits `... >> ...` and `querySelectorDeep` resolves it end-to-end.
  const queryWithCombinators = (scope: { children: Element[]; querySelectorAll(s: string): Element[] }, sel: string): Element[] => {
    const steps = sel.split(/\s*>\s*/u).map((s) => s.trim()).filter(Boolean);
    if (steps.length <= 1) {
      if (steps[0] === ":root") return [root];
      return scope.querySelectorAll(sel);
    }
    let current: Element[] = steps[0] === ":root" ? [root] : scope.querySelectorAll(steps[0]!);
    for (let i = 1; i < steps.length; i += 1) {
      const step = steps[i]!;
      current = current.flatMap((el) => Array.from(el.children).filter((ch) => ch.matches(step)));
    }
    return current;
  };
  const fakeDoc = {
    nodeType: 9,
    documentElement: root,
    querySelectorAll: (sel: string) => queryWithCombinators(root as unknown as { children: Element[]; querySelectorAll(s: string): Element[] }, sel),
    querySelector: (sel: string) => queryWithCombinators(root as unknown as { children: Element[]; querySelectorAll(s: string): Element[] }, sel)[0] ?? null
  };
  const annotate = (node: Element, rootNode: unknown): void => {
    const rec = node as unknown as Record<string, unknown>;
    rec.isConnected = true;
    rec.localName = node.tagName.toLowerCase();
    rec.namespaceURI = "http://www.w3.org/1999/xhtml";
    rec.getRootNode = () => rootNode;
    const rawMatches = node.matches.bind(node);
    rec.matches = (sel: string) => sel.split(",").some((part) => rawMatches(part.trim()));
    for (const child of Array.from(node.children)) annotate(child, rootNode);
    const sr = node.shadowRoot;
    if (sr) {
      const srRec = sr as unknown as Record<string, unknown>;
      const rawSrQsa = sr.querySelectorAll.bind(sr);
      srRec.querySelectorAll = (sel: string) => queryWithCombinators({ children: Array.from(sr.children), querySelectorAll: rawSrQsa }, sel);
      for (const child of Array.from(sr.children)) annotate(child, sr);
    }
  };
  annotate(root, fakeDoc);

  const savedDoc = (globalThis as Record<string, unknown>).document;
  const savedCss = (globalThis as Record<string, unknown>).CSS;
  (globalThis as Record<string, unknown>).document = fakeDoc;
  (globalThis as Record<string, unknown>).CSS = { escape: (s: string) => s };
  try {
    assert.equal(paginationKindForLabel("Go to next page", undefined), "next");

    const proposal = detectPagination(cards, list);
    assert.equal(proposal?.mode, "next", JSON.stringify(proposal));
    const nextSelector = (proposal as { next: string }).next;
    assert.ok(nextSelector.includes(">>"), `Expected shadow-piercing >> selector, got ${nextSelector}`);
    assert.equal(querySelectorDeep(nextSelector, fakeDoc as unknown as Document), nextLink);

    const foundNext = nextControlOnPage(null, cards);
    assert.equal(foundNext?.control, nextLink);
    assert.equal(foundNext?.by, "label");

    const controls = paginationControls(cards, list);
    assert.deepEqual(controls, [nextLink]);

    const summary = analyzeListPagination(cards, list, createPaginationScanCache());
    assert.equal(summary.paginated, true);
    assert.deepEqual(summary.controls, [nextLink]);
  } finally {
    (globalThis as Record<string, unknown>).document = savedDoc;
    (globalThis as Record<string, unknown>).CSS = savedCss;
  }
}));
