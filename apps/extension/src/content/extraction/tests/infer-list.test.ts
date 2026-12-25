// T1 coverage of the one rule that decides a level is not the record: a table
// cell is a column of a record, never the record itself, which is what makes
// picking a price cell propose the table's rows rather than its four columns.
// The walk itself needs a document and is proven by
// `e2e/content/tests/extraction/inference.spec.ts`.

import assert from "node:assert/strict";
import test from "node:test";
import { detectStructure } from "../detect-structure";
import { normalizeExtractField, readField } from "../field";
import { compatibleTemplateRuns, directListProposal, inferListFromElement, inwardListProposal, isRecordItemTag, outranksProposal } from "../infer-list";
import { largestRunsFirst } from "../largest-runs";
import { extractList } from "../list-reader";
import type { WebReadCapture } from "../read-capture";
import { el, page } from "./selector-page";

test("a table cell is never a record: it is a column of one", () => {
  for (const tagName of ["TD", "TH", "td", "th"]) assert.equal(isRecordItemTag(tagName), false, tagName);
});

test("everything a page repeats a record with can be one", () => {
  for (const tagName of ["LI", "TR", "ARTICLE", "DIV", "SECTION", "tr"]) assert.equal(isRecordItemTag(tagName), true, tagName);
});

test("hn-style tbody target extracts inner multi-row story+subtext strides instead of enclosing #hnmain layout table", () => {
  const storyRows = [];
  for (let index = 1; index <= 5; index += 1) {
    storyRows.push(
      el("tr", { class: "athing submission" }, [
        el("td", { class: "title" }, [el("span", { class: "rank" }, `${index}.`)]),
        el("td", { class: "votelinks" }, [el("a", { href: `vote?id=${index}` }, "▲")]),
        el("td", { class: "title" }, [el("span", { class: "titleline" }, [el("a", { href: `https://host-${index}.org/item/${index}` }, `HN Story ${index}`)])])
      ]),
      el("tr", {}, [
        el("td", { colspan: "2" }, []),
        el("td", { class: "subtext" }, [
          el("span", { class: "score" }, `${index * 15} points`),
          el("a", { class: "hnuser", href: `user?id=u${index}` }, `user${index}`),
          el("a", { class: "comments", href: `item?id=${index}` }, `${index * 4} comments`)
        ])
      ]),
      el("tr", { class: "spacer" }, [])
    );
  }
  storyRows.push(
    el("tr", { class: "morespace" }, []),
    el("tr", {}, [el("td", { colspan: "2" }, []), el("td", { class: "title" }, [el("a", { class: "morelink", href: "?p=2" }, "More")])])
  );
  const itemTbody = el("tbody", { id: "itemlist-body" }, storyRows);
  const outerRows = [
    el("tr", {}, [el("td", {}, "Header")]),
    el("tr", { id: "bigbox" }, [el("td", {}, "")]),
    el("tr", {}, [el("td", {}, [el("table", { class: "itemlist" }, [itemTbody])])]),
    el("tr", {}, [el("td", {}, "Footer")])
  ];
  const stood = page(el("body", {}, [el("table", { id: "hnmain" }, [el("tbody", {}, outerRows)])]));
  try {
    const fromTbody = detectStructure({ selector: "#itemlist-body" });
    assert.equal(fromTbody.ok, true);
    if (!fromTbody.ok) return;
    assert.equal(fromTbody.proposal.itemCount, 5);
    assert.match(fromTbody.proposal.item, /#itemlist-body > tr\.athing/u);
    assert.equal(fromTbody.record, undefined);
    const titleLinks = fromTbody.proposal.fields.filter((field) => field.spec.kind === "link" && field.spec.selector?.includes("titleline"));
    const score = fromTbody.proposal.fields.find((field) => field.spec.selector?.includes("span.score"));
    assert.equal(titleLinks.length, 1, "external story URLs must not explode per row");
    assert.ok(score && score.spec.selector?.startsWith(":scope + tr"), JSON.stringify(score));

    // Targeting either a story cell or a companion subtext score yields the exact same logical record list.
    const firstScore = storyRows[1]!.querySelector("span.score")! as unknown as Element;
    const fromSubtext = inferListFromElement(firstScore);
    assert.equal(fromSubtext?.item, fromTbody.proposal.item);
    assert.equal(fromSubtext?.itemCount, 5);
  } finally {
    stood.restore();
  }
});

test("youtube-style outer section wrappers with empty shells and svg icons unwrap to video cards", () => {
  const icons = Array.from({ length: 5_500 }, () => el("svg", {}, [el("path", {}, "")]));
  const videos = [1, 2, 3, 4].map((index) => el("ytd-video-renderer", { class: "style-scope ytd-item-section-renderer" }, [
    el("a", { class: "video-title", href: `/watch?v=vid-${index}` }, [el("span", {}, `TypeScript Video ${index}`)]),
    el("span", { class: "channel" }, `Channel ${index}`),
    el("span", { class: "views" }, `${index}0K views`)
  ]));
  const ad = el("ytd-ad-slot-renderer", {}, [el("span", {}, "Sponsored"), el("a", { href: "https://ad.test" }, "Ad")]);
  const emptySection = () => el("ytd-item-section-renderer", { class: "style-scope ytd-section-list-renderer" }, [el("div", { id: "contents" }, [])]);
  const populated = el("ytd-item-section-renderer", { class: "style-scope ytd-section-list-renderer" }, [
    el("div", { id: "contents" }, [ad, ...videos])
  ]);
  const sectionContents = el("div", { id: "section-contents" }, [emptySection(), emptySection(), populated, emptySection()]);
  const stood = page(el("body", {}, [
    el("div", { class: "icon-defs" }, icons),
    el("ytd-section-list-renderer", {}, [sectionContents])
  ]));
  try {
    const targeted = detectStructure({ selector: "#section-contents" });
    assert.equal(targeted.ok, true, JSON.stringify(targeted));
    if (!targeted.ok) return;
    assert.equal(targeted.proposal.itemCount, 4);
    assert.match(targeted.proposal.item, /ytd-video-renderer/u);
    assert.equal(targeted.record, undefined);

    const pageWide = detectStructure({});
    assert.equal(pageWide.ok, true, JSON.stringify(pageWide));
    if (!pageWide.ok) return;
    assert.equal(pageWide.proposal.itemCount, 4);
    assert.match(pageWide.proposal.item, /ytd-video-renderer/u);
    assert.ok(largestRunsFirst().includes(videos[0] as unknown as Element));
  } finally {
    stood.restore();
  }
});

test("amazon-style AdHolder sponsored cards merge with organic search cards while keeping widgets and header rows out", () => {
  const productCard = (index: number, sponsored: boolean) => el("div", {
    class: sponsored
      ? "sg-col-20-of-24 s-result-item s-asin AdHolder sg-col s-widget-spacing-small"
      : "sg-col-20-of-24 s-result-item s-asin sg-col s-widget-spacing-small",
    role: "listitem"
  }, [
    ...(sponsored ? [el("span", { class: "puis-sponsored-label-text" }, "Sponsored")] : []),
    el("a", { class: "a-link-normal", href: sponsored ? `/sspa/click?id=${index}` : `/Steel-Kettle-${index}/dp/B00${index}` }, [
      el("span", { class: "a-text-normal" }, `Electric Kettle ${index}`)
    ]),
    el("div", { "data-cy": "price-recipe" }, [
      "Price, product page ",
      el("span", { class: "a-price" }, [
        el("span", { class: "a-offscreen" }, `CAD ${50 + index}.42`),
        el("span", { "aria-hidden": "true" }, [
          el("span", {}, "CAD"),
          el("span", {}, `${50 + index}`),
          el("span", {}, "."),
          el("span", {}, "42")
        ])
      ])
    ])
  ]);
  const widget = el("div", { class: "sg-col-20-of-24 sg-col s-widget s-widget-spacing-small" }, [
    el("h2", {}, "Popular Shopping Ideas"),
    el("a", { href: "/ideas" }, "Explore")
  ]);
  const cards = [productCard(1, true), productCard(2, true), productCard(3, false), productCard(4, false), productCard(5, false), productCard(6, false)];
  const slot = el("div", { class: "s-main-slot", id: "search-slot" }, [cards[0]!, widget, ...cards.slice(1)]);
  const stood = page(el("body", {}, [el("div", { id: "search" }, [slot])]));
  try {
    const proposal = inferListFromElement(cards[0] as unknown as Element);
    assert.ok(proposal);
    assert.equal(proposal.itemCount, 6);
    const titleLinks = proposal.fields.filter((field) => field.spec.kind === "link" && field.spec.selector?.includes("a-link-normal"));
    assert.equal(titleLinks.length, 1);
    const sponsoredField = proposal.fields.find((field) => field.spec.selector?.includes("puis-sponsored-label-text"));
    assert.ok(sponsoredField);
    assert.equal(sponsoredField.coverage, 0.33);
    assert.equal(sponsoredField.spec.required, false);
    const priceRecipe = proposal.fields.find((field) => field.label === "price-recipe");
    assert.ok(priceRecipe);
    assert.equal(
      readField(cards[2] as unknown as Element, priceRecipe.key, { kind: "text", selector: priceRecipe.spec.selector!, required: false }),
      "Price, product page CAD 53.42"
    );

    // Header singleton with a modifier class over plain text columns does NOT merge into a data list.
    const rows = [
      el("div", { class: "row header" }, [el("span", {}, "Name"), el("span", {}, "Price")]),
      ...[1, 2, 3].map((index) => el("div", { class: "row" }, [
        el("a", { class: "name", href: `/item/${index}` }, `Item ${index}`),
        el("span", { class: "cost" }, `$${index}0`)
      ]))
    ];
    const tableDiv = el("div", { class: "grid" }, rows);
    const groups = compatibleTemplateRuns(tableDiv as unknown as Element);
    assert.equal(groups.length, 2);
    assert.equal(groups[0]!.length, 1);
    assert.equal(groups[1]!.length, 3);
  } finally {
    stood.restore();
  }
});

test("youtube-style heterogeneous #contents with 5 ytd-ad-slot-renderer starting at #0 and 20 ytd-video-renderer picks the 20 organic videos", () => {
  const ads = Array.from({ length: 5 }, (_, index) => el("ytd-ad-slot-renderer", {}, [
    el("span", { class: "badge" }, "Sponsored"),
    el("a", { class: "ad-link", href: `https://ads.example/${index}` }, `Ad slot ${index}`)
  ]));
  const videos = Array.from({ length: 20 }, (_, index) => el("ytd-video-renderer", {}, [
    el("a", { id: "video-title", href: `/watch?v=organic-${index}` }, `Organic Video ${index + 1}`),
    el("span", { class: "channel" }, `Channel ${index + 1}`),
    el("span", { class: "views" }, `${index + 1}0K views`)
  ]));
  const contents = el("div", { id: "contents" }, [
    ads[0]!, videos[0]!, videos[1]!, ads[1]!, videos[2]!, videos[3]!, ads[2]!,
    ...videos.slice(4, 10), ads[3]!, ...videos.slice(10, 15), ads[4]!, ...videos.slice(15)
  ]);
  const stood = page(el("body", {}, [el("ytd-section-list-renderer", {}, [contents])]));
  try {
    const adProposal = inferListFromElement(ads[0] as unknown as Element);
    const inward = inwardListProposal(contents as unknown as Element);
    assert.ok(adProposal);
    assert.ok(inward);
    assert.equal(adProposal.itemCount, 5);
    assert.equal(inward.itemCount, 20);
    assert.match(inward.item, /ytd-video-renderer/u);
    assert.equal(outranksProposal(inward, adProposal), true);
  } finally {
    stood.restore();
  }
});

test("youtube-style heterogeneous #contents with modifier classes and a hidden video sibling merges all visible videos instead of falling back to ads", () => {
  const ads = Array.from({ length: 4 }, (_, index) => el("ytd-ad-slot-renderer", { class: "style-scope ytd-item-section-renderer" }, [
    el("span", { class: "ad-badge" }, "Sponsored"),
    el("a", { href: `https://ads.example/${index}` }, `Ad slot ${index}`)
  ]));
  const makeVideo = (index: number, modifier: string, hidden = false) => el("ytd-video-renderer", {
    class: `style-scope ytd-item-section-renderer ${modifier}`,
    ...(hidden ? { hidden: "" } : {})
  }, [
    el("a", { id: "video-title", href: `/watch?v=v-${index}` }, `TypeScript Course ${index}`),
    el("span", { class: "channel" }, `Author ${index}`),
    el("span", { class: "views" }, `${index}K views`)
  ]);
  const videos = Array.from({ length: 20 }, (_, i) => makeVideo(i + 1, i % 3 === 0 ? "inline-playback" : i % 3 === 1 ? "watched" : "lockup"));
  const hiddenPlaceholder = makeVideo(99, "template", true);
  const contents = el("div", { id: "contents" }, [
    ads[0]!, videos[0]!, videos[1]!, ads[1]!, videos[2]!, videos[3]!, hiddenPlaceholder, ads[2]!,
    ...videos.slice(4, 15), ads[3]!, ...videos.slice(15)
  ]);
  const stood = page(el("body", {}, [el("ytd-section-list-renderer", {}, [contents])]));
  try {
    const proposal = inwardListProposal(contents as unknown as Element);
    assert.ok(proposal);
    assert.equal(proposal.itemCount, 20);
    assert.match(proposal.item, /ytd-video-renderer/u);
    assert.doesNotMatch(proposal.item, /ytd-ad-slot-renderer/u);
  } finally {
    stood.restore();
  }
});

test("auto-inferred list proposals keep fields optional so sparse rows yield null instead of failing read_list", () => {
  const cards = [
    el("li", { class: "entry" }, [
      el("a", { class: "title", href: "/item/1" }, "Item 1"),
      el("span", { class: "metric" }, "120")
    ]),
    el("li", { class: "entry" }, [
      el("a", { class: "title", href: "/item/2" }, "Item 2"),
      el("span", { class: "metric" }, "85")
    ]),
    el("li", { class: "entry" }, [
      el("a", { class: "title", href: "/item/3" }, "Item 3"),
      el("span", { class: "metric" }, "40")
    ])
  ];
  const sparseCard = el("li", { class: "entry" }, [
    el("a", { class: "title", href: "/item/4" }, "Item 4")
  ]);
  const list = el("ul", { id: "entries" }, [...cards, sparseCard]);
  const stood = page(el("body", {}, [list]));
  try {
    const proposal = directListProposal(list as unknown as Element) ?? inferListFromElement(cards[0] as unknown as Element);
    assert.ok(proposal);
    assert.ok(proposal.fields.length > 0);
    for (const field of proposal.fields) {
      assert.equal(field.spec.required, false, `auto-inferred field ${field.key} must not be required`);
    }
    const metricField = proposal.fields.find((f) => f.spec.selector?.includes("metric"));
    assert.ok(metricField, JSON.stringify(proposal.fields));
    const reader = normalizeExtractField(metricField.key, metricField.spec);
    assert.ok(reader);
    assert.equal(reader.required, false);
    assert.equal(readField(sparseCard as unknown as Element, metricField.key, reader), null);
  } finally {
    stood.restore();
  }
});

test("tbody with leading th header row, footnotes, links, and rowspans maps clean column keys, skips header row, and extracts < 500ms on a 4,000+ node DOM", async () => {
  const headerRow = el("tr", {}, [
    el("th", {}, "Mission"),
    el("th", {}, "Date"),
    el("th", {}, "Crew"),
    el("th", {}, "Summary")
  ]);
  const dataRows = [];
  for (let i = 1; i <= 20; i += 1) {
    const sharedCrewStart = i % 2 === 1;
    const cells = [
      el("th", { scope: "row" }, [
        el("a", { href: `/missions/flight-${i}` }, `Flight ${i}`),
        el("sup", { class: "ref" }, [el("a", { href: `#note-${i}` }, `[${i}]`)])
      ]),
      el("td", {}, `196${i % 10}-0${(i % 9) + 1}-1${i % 9}`),
      ...(sharedCrewStart
        ? [el("td", { rowspan: "2" }, [el("a", { href: `/crew/team-${Math.ceil(i / 2)}` }, `Team ${Math.ceil(i / 2)}`)])]
        : []),
      el("td", {}, [
        "Completed ",
        el("i", {}, `orbital objective ${i}`),
        " with ",
        el("a", { href: `/logs/${i}` }, `telemetry ${i}`),
        el("sup", { class: "ref" }, [el("a", { href: `#cite-${i}` }, `[a${i}]`)])
      ])
    ];
    dataRows.push(el("tr", {}, cells));
  }
  const tbody = el("tbody", { id: "mission-tbody" }, [headerRow, ...dataRows]);
  const table = el("table", { class: "data-grid" }, [tbody]);

  // Surround table with 4,000+ nodes of classed prose, links, and references to catch O(N^2) pagination/filter scans.
  const proseBlocks = Array.from({ length: 350 }, (_, idx) =>
    el("p", { class: "article-para" }, [
      el("span", { class: "lead-seg" }, `Narrative sentence ${idx} referencing `),
      el("a", { class: "inline-ref", href: `/ref/${idx}` }, `Reference ${idx}`),
      el("sup", { class: "note-marker" }, [el("a", { class: "note-link", href: `#fn-${idx}` }, `[${idx}]`)]),
      el("span", { class: "tail-seg" }, ` and follow-up details ${idx}.`),
      el("i", { class: "term-emph" }, `Term ${idx}`),
      el("span", { class: "meta-chip" }, `Tag ${idx}`)
    ])
  );
  const refsList = el("ol", { class: "footnotes" }, Array.from({ length: 120 }, (_, idx) =>
    el("li", { id: `fn-${idx}`, class: idx === 0 ? "footnote-item highlight" : "footnote-item" }, [
      el("span", { class: "fn-text" }, `Citation entry ${idx} `),
      el("a", { class: "ext-link", href: `https://archive.example/${idx}` }, `Source ${idx}`)
    ])
  ));
  const section = el("section", { id: "missions-section" }, [table, ...proseBlocks, refsList]);
  const stood = page(el("body", {}, [el("main", {}, [section])]));
  let styleCalls = 0;
  const fakeView = {
    getComputedStyle: () => {
      styleCalls += 1;
      return {
        display: "block",
        visibility: "visible",
        opacity: "1",
        cursor: "auto",
        fontSize: "14px",
        marginLeft: "0px",
        marginRight: "0px",
        borderLeftWidth: "0px",
        borderRightWidth: "0px",
        paddingLeft: "0px",
        paddingRight: "0px"
      };
    }
  };
  Object.defineProperty(stood.document, "defaultView", { value: fakeView, configurable: true });
  const attachDoc = (node: ReturnType<typeof el>): void => {
    Object.defineProperty(node, "ownerDocument", { value: stood.document, configurable: true });
    for (const child of node.children) attachDoc(child);
  };
  attachDoc(stood.document.body as ReturnType<typeof el>);

  const scope = globalThis as unknown as Record<string, unknown>;
  const prevObserver = scope.MutationObserver;
  scope.MutationObserver = class {
    observe(): void {}
    disconnect(): void {}
    takeRecords(): unknown[] { return []; }
  };
  const stubReceipt = {
    version: 1 as const,
    captureId: "capture.test",
    datasetId: "dataset.test",
    state: "complete" as const,
    recordCount: 0,
    byteCount: 0,
    chunkCount: 0,
    digest: "0".repeat(64),
    exclusions: { count: 0, reasons: [] },
    issues: []
  };
  const readCapture: WebReadCapture = {
    watch: () => ({ check: () => undefined, close: () => undefined, excluded: () => false, attributeBlocked: () => false, stateBlocked: () => false }),
    hierarchy: async () => stubReceipt,
    records: async (rows, check) => {
      check();
      return { ...stubReceipt, recordCount: rows.length };
    }
  };

  try {
    const startMs = performance.now();
    const proposal = directListProposal(tbody as unknown as Element);
    assert.ok(proposal, "expected proposal for tbody with leading th header row");
    assert.equal(proposal.itemCount, 20, "header row must be excluded from itemCount");
    assert.deepEqual(
      proposal.fields.map((field) => field.key),
      ["mission", "date", "crew", "summary"],
      `expected clean header keys, got ${JSON.stringify(proposal.fields.map((f) => [f.key, f.spec]))}`
    );
    assert.ok(proposal.fields.every((field) => field.spec.kind === "column"));

    const fields = Object.fromEntries(proposal.fields.map((field) => [field.key, field.spec]));
    const outcome = await extractList({ item: proposal.item, fields, minItems: 1 }, { readCapture });
    const elapsedMs = performance.now() - startMs;

    assert.equal(outcome.records.length, 20, "extracted records must exclude header row");
    assert.equal(outcome.records[0]?.mission, "Flight 1 [1]");
    assert.equal(outcome.records[0]?.crew, "Team 1");
    assert.equal(outcome.records[1]?.mission, "Flight 2 [2]");
    assert.equal(outcome.records[1]?.crew, "Team 1", "rowspan=2 crew cell must propagate to second row");
    assert.match(outcome.records[19]?.summary ?? "", /orbital objective 20/u);
    assert.ok(elapsedMs < 500, `expected 20-row table extraction on 4,000+ node DOM < 500ms, took ${elapsedMs.toFixed(1)}ms (styleCalls=${styleCalls})`);
  } finally {
    if (prevObserver === undefined) delete scope.MutationObserver;
    else scope.MutationObserver = prevObserver;
    stood.restore();
  }
});
