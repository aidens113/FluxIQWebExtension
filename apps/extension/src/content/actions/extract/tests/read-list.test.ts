import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { environmentDataResultSchema } from "@fluxiq/contracts/environment-nodes";
import { captureEnvironmentView, describeElementAsEnvironmentNode, mintElementRef } from "../../../environment-view";
import { resolveTargetByRef, type ActionResultEvidence } from "../../../action-runtime";
import { extractList, type ListExtractionOutcome } from "../../../extraction";
import { el as strictEl, page as strictPage } from "../../../extraction/tests/selector-page";
import { el, installStubDocument, stubDocument, type StubElement } from "../../../tests/stub-dom";
import type { BrowserActionCommand, BrowserActionResult, BrowserActionValidation } from "../../../types";
import type { ContentActionDependencies } from "../../types";
import { extractListAction } from "../list";
import { actionReadCapture } from "./read-capture";

function wireStubDom(t: TestContext, doc: ReturnType<typeof stubDocument>): void {
  const scope = globalThis as unknown as Record<string, unknown>;
  const prevNode = scope.Node;
  scope.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
  t.after(() => {
    if (prevNode === undefined) delete scope.Node;
    else scope.Node = prevNode;
  });
  const original = doc.querySelectorAll.bind(doc);
  doc.querySelectorAll = ((selector: string) =>
    selector.includes("*=") ? [] : original(selector)) as typeof doc.querySelectorAll;
  const attach = (node: StubElement): void => {
    Object.defineProperty(node, "ownerDocument", { value: doc, configurable: true });
    const rawMatches = node.matches.bind(node);
    node.matches = ((selector: string) => rawMatches(selector.replace(/~=/gu, "="))) as typeof node.matches;
    for (const child of node.children) attach(child);
  };
  for (const child of doc.children) attach(child);
}

type Recorded = { builder: "success" | "timedOut"; validation: BrowserActionValidation; evidence: ActionResultEvidence | undefined };

function createDeps(outcome: ListExtractionOutcome, withCapture: boolean): { deps: ContentActionDependencies; calls: Recorded[] } {
  const capture = actionReadCapture();
  const calls: Recorded[] = [];
  const built = (status: BrowserActionResult["status"]): BrowserActionResult => ({
    commandId: "cmd-env-read-list",
    actionType: "web-automation.read_list",
    status,
    validation: { status: "none", reason: "evidence-only" },
    startedAt: 1,
    finishedAt: 2
  });
  const provided: Partial<ContentActionDependencies> = {
    ...(withCapture ? { readCapture: capture.port } : {}),
    resolveRef: (ref, frameId) => resolveTargetByRef(ref, frameId),
    extractList: async () => ({
      ...outcome,
      sourceRecords: outcome.sourceRecords ?? outcome.records,
      ...(withCapture ? { sourceWatch: capture.port.watch([]), datasetCaptures: [capture.original] } : {})
    }),
    captureSnapshot: () => ({
      url: "https://example.test/",
      title: "Example",
      viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0 },
      interactiveElements: []
    }),
    success: (_action, _startedAt, _message, validation, evidence) => {
      calls.push({ builder: "success", validation, evidence });
      return built("succeeded");
    },
    timedOut: (_action, _startedAt, _message, validation, evidence) => {
      calls.push({ builder: "timedOut", validation, evidence });
      return built("timed_out");
    }
  };
  const deps = new Proxy(provided as ContentActionDependencies, {
    get(target, property: string | symbol) {
      const found = (target as unknown as Record<string | symbol, unknown>)[property];
      if (found !== undefined || typeof property === "symbol" || property === "readCapture" || property === "resolveRef") return found;
      return () => {
        throw new Error(`unexpected dependency ${String(property)}`);
      };
    }
  });
  return { deps, calls };
}

test("web-automation.read_list resolves parameters.list ref without readCapture and returns whole EnvironmentDataResult rows", async (t) => {
  const doc = stubDocument();
  const list = el(
    "ul",
    { id: "catalog" },
    el("li", {}, el("span", { class: "title" }, "Widget"), el("span", { class: "cost" }, "$10")),
    el("li", {}, el("span", { class: "title" }, "Gadget"), el("span", { class: "cost" }, "$20")),
    el("li", {}, el("span", { class: "title" }, "Sprocket"), el("span", { class: "cost" }, "$30"))
  );
  doc.append(el("html", {}, el("body", {}, list)));
  wireStubDom(t, doc);
  installStubDocument(t, doc);
  captureEnvironmentView({ frameId: 0 });
  const listNode = describeElementAsEnvironmentNode(list as unknown as Element, { frameId: 0 });

  const outcome: ListExtractionOutcome = {
    records: [{ text: "Widget $10" }, { text: "Gadget $20" }],
    pagesRead: 1,
    truncated: false,
    timedOut: false,
    missingFields: [],
    filtered: 0
  };
  const { deps, calls } = createDeps(outcome, false);
  const result = await extractListAction(
    {
      commandId: "cmd-env-read-list",
      actionType: "web-automation.read_list",
      parameters: { list: listNode.ref },
      frameId: 0
    } as unknown as BrowserActionCommand,
    deps,
    1
  );
  assert.equal(result.status, "succeeded");
  const [call] = calls;
  assert.equal(call?.builder, "success");
  const parsed = environmentDataResultSchema.safeParse(call?.evidence?.data);
  assert.equal(parsed.success, true, parsed.success ? undefined : JSON.stringify(parsed.error.issues));
  if (!parsed.success) return;
  assert.ok(parsed.data.columns.length > 0);
  const keys = new Set(parsed.data.columns.map((column) => column.key));
  for (const row of parsed.data.rows ?? []) {
    for (const key of Object.keys(row)) {
      assert.equal(keys.has(key), true, `undeclared bare key ${key}`);
    }
  }
  assert.equal(parsed.data.coverage.complete, true);
  assert.ok(parsed.data.list?.key);
});

test("web-automation.read_list with readCapture emits recordsCapture and datasetCaptures without inline rows", async (t) => {
  const doc = stubDocument();
  const list = el("ul", { id: "orders" }, el("li", {}, "Order #1"), el("li", {}, "Order #2"));
  doc.append(el("html", {}, el("body", {}, list)));
  wireStubDom(t, doc);
  installStubDocument(t, doc);
  captureEnvironmentView({ frameId: 0 });
  const listNode = describeElementAsEnvironmentNode(list as unknown as Element, { frameId: 0 });

  const outcome: ListExtractionOutcome = {
    records: [{ text: "Order #1" }, { text: "Order #2" }],
    pagesRead: 1,
    truncated: true,
    timedOut: false,
    missingFields: [],
    filtered: 0,
    paginationStop: "page_limit",
    place: { kind: "page", value: 1 }
  };
  const { deps, calls } = createDeps(outcome, true);
  const result = await extractListAction(
    {
      commandId: "cmd-env-read-list",
      actionType: "web-automation.read_list",
      parameters: { list: listNode.ref },
      frameId: 0
    } as unknown as BrowserActionCommand,
    deps,
    1
  );
  assert.equal(result.status, "succeeded");
  const [call] = calls;
  const parsed = environmentDataResultSchema.safeParse(call?.evidence?.data);
  assert.equal(parsed.success, true, parsed.success ? undefined : JSON.stringify(parsed.error.issues));
  if (!parsed.success) return;
  assert.equal(parsed.data.rows, undefined);
  assert.equal(parsed.data.recordsCapture?.captureId, "capture.rows.1");
  assert.equal(parsed.data.coverage.complete, false);
  assert.equal(parsed.data.coverage.more, true);
  assert.equal(parsed.data.coverage.reason, "page_limit");
  assert.equal(parsed.data.list?.place, "page=1");
  assert.equal((call?.evidence?.datasetCaptures?.length ?? 0) >= 2, true);
});

function installStubObserver(t: TestContext): void {
  const scope = globalThis as unknown as Record<string, unknown>;
  const prev = scope.MutationObserver;
  scope.MutationObserver = class {
    observe(): void {}
    disconnect(): void {}
    takeRecords(): unknown[] { return []; }
  };
  t.after(() => {
    if (prev === undefined) delete scope.MutationObserver;
    else scope.MutationObserver = prev;
  });
}

function strictExtractionDeps(t: TestContext, extractedRows?: Array<Record<string, unknown>>): { deps: ContentActionDependencies; calls: Recorded[] } {
  installStubObserver(t);
  const capture = actionReadCapture();
  const calls: Recorded[] = [];
  const built = (status: BrowserActionResult["status"]): BrowserActionResult => ({
    commandId: "cmd-env-read-list",
    actionType: "web-automation.read_list",
    status,
    validation: { status: "none", reason: "evidence-only" },
    startedAt: 1,
    finishedAt: 2
  });
  const provided: Partial<ContentActionDependencies> = {
    readCapture: capture.port,
    resolveRef: (ref, frameId) => resolveTargetByRef(ref, frameId),
    extractList: async (request, options) => {
      const outcome = await extractList(request, options);
      extractedRows?.push(...outcome.records);
      return outcome;
    },
    captureSnapshot: () => ({
      url: "https://example.test/",
      title: "Example",
      viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0 },
      interactiveElements: []
    }),
    success: (_action, _startedAt, _message, validation, evidence) => {
      calls.push({ builder: "success", validation, evidence });
      return built("succeeded");
    },
    timedOut: (_action, _startedAt, _message, validation, evidence) => {
      calls.push({ builder: "timedOut", validation, evidence });
      return built("timed_out");
    },
    failure: (_action, error) => {
      throw error;
    }
  };
  const deps = new Proxy(provided as ContentActionDependencies, {
    get(target, property: string | symbol) {
      const found = (target as unknown as Record<string | symbol, unknown>)[property];
      if (found !== undefined || typeof property === "symbol") return found;
      return () => {
        throw new Error(`unexpected dependency ${String(property)}`);
      };
    }
  });
  return { deps, calls };
}

test("web-automation.read_list on YouTube heterogeneous container (#n4kmi) selects the 20 organic videos and drops 5 leading/interleaved ads", async (t) => {
  const ads = Array.from({ length: 5 }, (_, index) => strictEl("ytd-ad-slot-renderer", {}, [
    strictEl("span", { class: "ad-badge" }, "Sponsored"),
    strictEl("a", { class: "ad-cta", href: `https://ads.example/${index}` }, `Ad Offer ${index}`)
  ]));
  const videos = Array.from({ length: 20 }, (_, index) => strictEl("ytd-video-renderer", {}, [
    strictEl("a", { class: "video-title", href: `/watch?v=video-${index + 1}` }, `TypeScript Deep Dive ${index + 1}`),
    strictEl("span", { class: "channel" }, `Author ${index + 1}`),
    strictEl("span", { class: "meta" }, `${index + 1}K views`)
  ]));
  const contents = strictEl("div", { id: "contents" }, [
    ads[0]!, ads[1]!, videos[0]!, videos[1]!, ads[2]!,
    ...videos.slice(2, 10), ads[3]!, ...videos.slice(10, 16), ads[4]!, ...videos.slice(16)
  ]);
  const stood = strictPage(strictEl("body", {}, [contents]));
  t.after(() => stood.restore());
  const listRef = mintElementRef(contents as unknown as Element, 0);
  const extractedRows: Array<Record<string, unknown>> = [];
  const { deps, calls } = strictExtractionDeps(t, extractedRows);
  const result = await extractListAction({
    commandId: "cmd-yt-read-list",
    actionType: "web-automation.read_list",
    parameters: { list: listRef },
    frameId: 0
  } as unknown as BrowserActionCommand, deps, 1);
  assert.equal(result.status, "succeeded");
  const [call] = calls;
  assert.equal(call?.builder, "success");
  const parsed = environmentDataResultSchema.safeParse(call?.evidence?.data);
  assert.equal(parsed.success, true, parsed.success ? undefined : JSON.stringify(parsed.error.issues));
  assert.equal(call?.evidence?.readPreview?.selectedCount, 20);
  assert.equal(extractedRows.length, 20);
  const serialized = JSON.stringify(extractedRows);
  assert.equal(serialized.includes("TypeScript Deep Dive 1"), true);
  assert.equal(serialized.includes("TypeScript Deep Dive 20"), true);
  assert.equal(serialized.includes("Ad Offer"), false);
  const firstRowValues = Object.values(extractedRows[0]!);
  assert.ok(firstRowValues.includes("TypeScript Deep Dive 1"));
  assert.ok(firstRowValues.includes("Author 1"));
  assert.ok(firstRowValues.includes("1K views"));
  const extractionFields = call?.evidence?.extraction?.fieldNames ?? [];
  assert.ok(extractionFields.length >= 2);
  assert.ok(!extractionFields.some((name) => name.includes("ad_cta") || name.includes("ad_badge")));
});

test("web-automation.read_list on HN 2-row table stride extracts non-null title, points, and comments on every row", async (t) => {
  const rows = [];
  for (let index = 1; index <= 5; index += 1) {
    rows.push(
      strictEl("tr", { class: "athing submission" }, [
        strictEl("td", { class: "title" }, [strictEl("span", { class: "rank" }, `${index}.`)]),
        strictEl("td", { class: "votelinks" }, [strictEl("a", { href: `vote?id=${index}` }, "▲")]),
        strictEl("td", { class: "title" }, [strictEl("span", { class: "titleline" }, [strictEl("a", { href: `https://story-${index}.example.org/` }, `HN Story ${index}`)])])
      ]),
      strictEl("tr", {}, [
        strictEl("td", { colspan: "2" }, []),
        strictEl("td", { class: "subtext" }, [
          strictEl("span", { class: "subline" }, [
            strictEl("span", { class: "score" }, `${151 + index} points`),
            strictEl("a", { class: "hnuser", href: `user?id=u${index}` }, `user${index}`),
            strictEl("a", { href: `item?id=${index}` }, `${41 + index} comments`)
          ])
        ])
      ]),
      strictEl("tr", { class: "spacer" }, [])
    );
  }
  const tbody = strictEl("tbody", { id: "hn-stories" }, rows);
  const stood = strictPage(strictEl("body", {}, [strictEl("table", { id: "hnmain" }, [strictEl("tbody", {}, [
    strictEl("tr", {}, [strictEl("td", {}, [strictEl("table", {}, [tbody])])])
  ])])]));
  t.after(() => stood.restore());
  const extractedRows: Array<Record<string, unknown>> = [];
  const { deps } = strictExtractionDeps(t, extractedRows);
  const listRef = mintElementRef(tbody as unknown as Element, 0);
  const result = await extractListAction({
    commandId: "cmd-hn-read-list",
    actionType: "web-automation.read_list",
    parameters: { list: listRef },
    frameId: 0
  } as unknown as BrowserActionCommand, deps, 1);
  assert.equal(result.status, "succeeded");
  assert.equal(extractedRows.length, 5);
  for (let index = 0; index < extractedRows.length; index += 1) {
    const row = extractedRows[index]!;
    const values = Object.values(row);
    assert.ok(values.includes(`HN Story ${index + 1}`), `missing title on row ${index}: ${JSON.stringify(row)}`);
    assert.ok(values.includes(`${152 + index} points`), `missing points on row ${index}: ${JSON.stringify(row)}`);
    assert.ok(values.includes(`${42 + index} comments`), `missing comments on row ${index}: ${JSON.stringify(row)}`);
  }
});

test("web-automation.read_list on Auction Marketplace (ntvhm) picks 25 li product cards over Card #3 obfuscated 18-span Sponsored badge", async (t) => {
  const obfuscatedSponsored = strictEl("div", { class: "su-sponsored-badge" },
    Array.from({ length: 18 }, (_, i) => strictEl("span", { class: `glyph-slot-${i % 3}`, "data-g": `c${i}` }, "Spon"[i % 4] ?? "s"))
  );
  const items = Array.from({ length: 25 }, (_, index) => {
    const kids: ReturnType<typeof strictEl>[] = [
      strictEl("a", { class: "s-card__link", href: `https://auction.test/itm/${index + 1}` }, `Mechanical Keyboard ${index + 1}`),
      strictEl("span", { class: "s-card__price" }, `$${50 + index}.00`)
    ];
    if (index === 2) kids.push(obfuscatedSponsored);
    return strictEl("li", { class: "s-card" }, kids);
  });
  const listEl = strictEl("ul", { class: "srp-results", id: "srp-river-results" }, items);
  const stood = strictPage(strictEl("body", {}, [listEl]));
  t.after(() => stood.restore());
  const listRef = mintElementRef(listEl as unknown as Element, 0);
  const extractedRows: Array<Record<string, unknown>> = [];
  const { deps } = strictExtractionDeps(t, extractedRows);
  const result = await extractListAction({
    commandId: "cmd-auction-read-list",
    actionType: "web-automation.read_list",
    parameters: { list: listRef },
    frameId: 0
  } as unknown as BrowserActionCommand, deps, 1);
  assert.equal(result.status, "succeeded");
  assert.equal(extractedRows.length, 25);
  assert.equal(Object.values(extractedRows[0]!).includes("Mechanical Keyboard 1"), true);
  assert.equal(Object.values(extractedRows[24]!).includes("$74.00"), true);
});

test("web-automation.read_list skips hidden #details macro markers on YouTube and accepts incomplete source captures (cross-origin iframe)", async (t) => {
  const videos = Array.from({ length: 4 }, (_, index) => {
    const hiddenChapters = strictEl("div", { id: `details-${index}`, hidden: "" },
      Array.from({ length: 7 }, (_, c) => strictEl("ytd-macro-markers-list-item-renderer", {}, [
        strictEl("h4", {}, `Chapter ${c + 1}`),
        strictEl("div", { id: "time" }, `0${c}:00`),
        strictEl("a", { href: `/watch?v=${index}&t=${c}` }, `Jump ${c + 1}`)
      ]))
    );
    return strictEl("ytd-video-renderer", {}, [
      strictEl("a", { class: "video-title", href: `/watch?v=yt-${index + 1}` }, `Apollo Documentary ${index + 1}`),
      strictEl("span", { class: "channel" }, `Science Channel ${index + 1}`),
      hiddenChapters
    ]);
  });
  const listEl = strictEl("div", { id: "contents" }, videos);
  const stood = strictPage(strictEl("body", {}, [listEl]));
  t.after(() => stood.restore());
  const listRef = mintElementRef(listEl as unknown as Element, 0);
  const extractedRows: Array<Record<string, unknown>> = [];
  const { deps } = strictExtractionDeps(t, extractedRows);
  const baseCapture = actionReadCapture();
  const incompleteDeps: ContentActionDependencies = {
    ...deps,
    readCapture: {
      ...baseCapture.port,
      hierarchy: async () => ({ ...baseCapture.original, state: "incomplete", issues: ["source.frame_unavailable"] }),
      records: async () => ({ ...baseCapture.original, captureId: "capture.rows.1", state: "incomplete", issues: ["source.derived_incomplete"] })
    }
  };
  const result = await extractListAction({
    commandId: "cmd-yt-no7dy-incomplete",
    actionType: "web-automation.read_list",
    parameters: { list: listRef },
    frameId: 0
  } as unknown as BrowserActionCommand, incompleteDeps, 1);
  assert.equal(result.status, "succeeded");
  assert.equal(extractedRows.length, 4);
  assert.equal(JSON.stringify(extractedRows).includes("Apollo Documentary 1"), true);
  assert.equal(JSON.stringify(extractedRows).includes("Chapter 1"), false);
});

test("extractListAction validation failure does not emit misleading 'List extracted.' message", async (t) => {
  const doc = stubDocument();
  const ul = el("ul", { id: "empty-list" });
  doc.append(el("html", {}, el("body", {}, ul)));
  wireStubDom(t, doc);
  installStubDocument(t, doc);
  let recordedMessage = "";
  const { deps } = createDeps({
    records: [],
    itemsSeen: 0,
    pagesRead: 1,
    truncated: false,
    timedOut: false,
    missingFields: [],
    filtered: 0
  }, true);
  const customDeps = Object.create(deps, {
    success: {
      value: (
        action: BrowserActionCommand,
        startedAt: number,
        message: string,
        validation: BrowserActionValidation,
        evidence?: ActionResultEvidence
      ) => {
        recordedMessage = message;
        return deps.success(action, startedAt, message, validation, evidence);
      }
    }
  }) as ContentActionDependencies;
  await extractListAction({
    commandId: "cmd-empty-fail",
    actionType: "web.dom.extract_list",
    extractList: { item: "#empty-list > li", fields: { name: ".name" } }
  } as unknown as BrowserActionCommand, customDeps, 1);
  assert.notEqual(recordedMessage, "List extracted.");
});

test("web-automation.read_list on Auction Marketplace card markup extracts all 26 li cards instead of Card #1's 6 inner div.css-cardLine rows", async (t) => {
  const auctionCard = (index: number, sponsored: boolean) => {
    const href = `/scenarios/auction-marketplace/itm/${1000 + index}`;
    const cardLines = [
      strictEl("div", { class: "css-cardLine" }, [strictEl("span", {}, "Pre-owned"), strictEl("span", {}, "Kestrel")]),
      strictEl("div", { class: "css-cardLine" }, [strictEl("span", {}, `£${70 + index}.00`), strictEl("span", {}, "")]),
      strictEl("div", { class: "css-cardLine" }, [strictEl("span", {}, `${index + 2} bids`), strictEl("span", {}, "")]),
      strictEl("div", { class: "css-cardLine" }, [strictEl("span", {}, "1d 4h left"), strictEl("span", {}, "(Tue 22 Sep, 14:00)")]),
      strictEl("div", { class: "css-cardLine" }, [strictEl("span", {}, "+£5.20 postage"), strictEl("span", {}, "")]),
      strictEl("div", { class: "css-cardLine" }, [strictEl("span", {}, ""), strictEl("span", {}, `${10 + index} watchers`)])
    ];
    if (sponsored) {
      cardLines.push(strictEl("div", { class: "css-cardLine" }, [
        strictEl("span", { class: "css-adLabel" }, [..."Sponsored"].flatMap((ch, idx) => [
          strictEl("span", {}, ch),
          strictEl("span", { class: "css-adGhost" }, String.fromCharCode(65 + idx))
        ]))
      ]));
    }
    return strictEl("li", { class: "css-card", id: `card-${index + 1}` }, [
      strictEl("div", { class: "css-cardMedia" }, [
        strictEl("a", { href, tabindex: "-1" }, [strictEl("img", { class: "css-cardImage", src: `/img/${index + 1}.svg`, alt: "" })]),
        strictEl("hl-watch", { class: "css-heart" }, [])
      ]),
      strictEl("div", { class: "css-cardInfo" }, [
        strictEl("a", { class: "css-cardTitle", href }, [
          strictEl("div", { role: "heading", "aria-level": "3" }, [strictEl("span", {}, `Kestrel 35 Camera ${index + 1}`)])
        ]),
        strictEl("div", { class: "css-cardSubtitle" }, `Vintage rangefinder camera #${index + 1}`),
        ...cardLines
      ])
    ]);
  };
  const cards = Array.from({ length: 26 }, (_, index) => auctionCard(index, index === 2 || index === 9));
  const listEl = strictEl("ul", { class: "css-list", id: "results-list" }, cards);
  const stood = strictPage(strictEl("body", {}, [strictEl("main", {}, [listEl])]));
  t.after(() => stood.restore());
  const listRef = mintElementRef(listEl as unknown as Element, 0);
  const extractedRows: Array<Record<string, unknown>> = [];
  const { deps } = strictExtractionDeps(t, extractedRows);
  const result = await extractListAction({
    commandId: "cmd-auction-nk2x4",
    actionType: "web-automation.read_list",
    parameters: { list: listRef },
    frameId: 0
  } as unknown as BrowserActionCommand, deps, 1);
  assert.equal(result.status, "succeeded");
  assert.equal(extractedRows.length, 26, `expected 26 cards, got ${extractedRows.length}`);
  assert.ok(Object.values(extractedRows[0]!).includes("Kestrel 35 Camera 1"));
  assert.ok(Object.values(extractedRows[0]!).includes("£70.00"));
  assert.ok(Object.values(extractedRows[25]!).includes("Kestrel 35 Camera 26"));
  assert.ok(Object.values(extractedRows[25]!).includes("£95.00"));
});

test("web-automation.read_list on YouTube [n5ofs] extracts 20 organic videos even with variant classes and a hidden sibling", async (t) => {
  const ads = Array.from({ length: 4 }, (_, index) => strictEl("ytd-ad-slot-renderer", { class: "style-scope ytd-item-section-renderer" }, [
    strictEl("span", { class: "ad-badge" }, "Sponsored"),
    strictEl("a", { class: "ad-cta", href: `https://ads.example/${index}` }, `Sponsored Tool ${index}`)
  ]));
  const videos = Array.from({ length: 20 }, (_, index) => strictEl("ytd-video-renderer", {
    class: `style-scope ytd-item-section-renderer ${index % 2 === 0 ? "lockup" : "watched"}`
  }, [
    strictEl("a", { class: "video-title", href: `/watch?v=ts-${index + 1}` }, `TypeScript Tutorial ${index + 1}`),
    strictEl("span", { class: "channel" }, `Channel ${index + 1}`),
    strictEl("span", { class: "views" }, `${index + 10}K views`)
  ]));
  const hiddenVideo = strictEl("ytd-video-renderer", { class: "style-scope ytd-item-section-renderer template", hidden: "" }, [
    strictEl("a", { class: "video-title", href: "/watch?v=hidden" }, "Hidden Template Video")
  ]);
  const contents = strictEl("div", { id: "contents" }, [
    ads[0]!, videos[0]!, videos[1]!, ads[1]!, videos[2]!, videos[3]!, hiddenVideo, ads[2]!,
    ...videos.slice(4, 15), ads[3]!, ...videos.slice(15)
  ]);
  const stood = strictPage(strictEl("body", {}, [contents]));
  t.after(() => stood.restore());
  const listRef = mintElementRef(contents as unknown as Element, 0);
  const extractedRows: Array<Record<string, unknown>> = [];
  const { deps } = strictExtractionDeps(t, extractedRows);
  const result = await extractListAction({
    commandId: "cmd-yt-n5ofs",
    actionType: "web-automation.read_list",
    parameters: { list: listRef },
    frameId: 0
  } as unknown as BrowserActionCommand, deps, 1);
  assert.equal(result.status, "succeeded");
  assert.equal(extractedRows.length, 20);
  assert.ok(Object.values(extractedRows[0]!).includes("TypeScript Tutorial 1"));
  assert.ok(Object.values(extractedRows[19]!).includes("TypeScript Tutorial 20"));
  assert.equal(JSON.stringify(extractedRows).includes("Sponsored Tool"), false);
  assert.equal(JSON.stringify(extractedRows).includes("Hidden Template Video"), false);
});
