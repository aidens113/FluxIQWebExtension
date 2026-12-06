import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { mintElementRef } from "../../../environment-view";
import { resolveTargetByRef, type ActionResultEvidence } from "../../../action-runtime";
import { extractList } from "../../../extraction";
import { el as strictEl, page as strictPage } from "../../../extraction/tests/selector-page";
import type { BrowserActionCommand, BrowserActionResult, BrowserActionValidation } from "../../../types";
import type { ContentActionDependencies } from "../../types";
import { extractListAction } from "../list";
import { actionReadCapture } from "./read-capture";

type Recorded = { builder: "success" | "timedOut"; validation: BrowserActionValidation; evidence: ActionResultEvidence | undefined };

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

test("web-automation.read_list on 20 rich YouTube-scale ytd-video-renderer cards skips captureSnapshot, memoizes styles, and completes under 500ms", async (t) => {
  const richCard = (index: number) => strictEl("ytd-video-renderer", {
    class: "style-scope ytd-item-section-renderer",
    "lockup-type": "video"
  }, [
    strictEl("div", { id: "dismissible", class: "style-scope ytd-video-renderer" }, [
      strictEl("ytd-thumbnail", { class: "style-scope ytd-video-renderer" }, [
        strictEl("a", { id: "thumbnail", class: "yt-simple-endpoint style-scope ytd-thumbnail", href: `/watch?v=yt-${index}` }, [
          strictEl("img", { src: `https://i.ytimg.com/vi/yt-${index}/hqdefault.jpg`, alt: `Thumbnail ${index}` }),
          strictEl("div", { id: "overlays", class: "style-scope ytd-thumbnail" }, [
            strictEl("ytd-thumbnail-overlay-time-status-renderer", { class: "style-scope ytd-thumbnail" }, [
              strictEl("span", { id: "text", class: "style-scope ytd-thumbnail-overlay-time-status-renderer", "aria-label": `${10 + index} minutes` }, `${10 + index}:24`)
            ])
          ])
        ])
      ]),
      strictEl("div", { class: "text-wrapper style-scope ytd-video-renderer" }, [
        strictEl("div", { id: "meta", class: "style-scope ytd-video-renderer" }, [
          strictEl("div", { id: "title-wrapper", class: "style-scope ytd-video-renderer" }, [
            strictEl("h3", { class: "title-and-badge style-scope ytd-video-renderer" }, [
              strictEl("a", {
                id: "video-title",
                class: "yt-simple-endpoint style-scope ytd-video-renderer",
                href: `/watch?v=yt-${index}`,
                "aria-label": `TypeScript Deep Architecture #${index + 1} by Dev Channel ${index + 1}`
              }, [
                strictEl("yt-formatted-string", { class: "style-scope ytd-video-renderer" }, `TypeScript Deep Architecture #${index + 1}`)
              ])
            ])
          ]),
          strictEl("ytd-video-meta-block", { class: "style-scope ytd-video-renderer" }, [
            strictEl("div", { id: "metadata", class: "style-scope ytd-video-meta-block" }, [
              strictEl("div", { id: "metadata-line", class: "style-scope ytd-video-meta-block" }, [
                strictEl("span", { class: "inline-metadata-item style-scope ytd-video-meta-block" }, `${(index + 1) * 14}K views`),
                strictEl("span", { class: "inline-metadata-item style-scope ytd-video-meta-block" }, `${(index % 11) + 1} months ago`)
              ])
            ])
          ])
        ]),
        strictEl("div", { id: "channel-info", class: "style-scope ytd-video-renderer" }, [
          strictEl("ytd-channel-name", { id: "channel-name", class: "long-byline style-scope ytd-video-renderer" }, [
            strictEl("div", { id: "container", class: "style-scope ytd-channel-name" }, [
              strictEl("a", { class: "yt-simple-endpoint style-scope yt-formatted-string", href: `/@devchannel${index + 1}` }, `Dev Channel ${index + 1}`)
            ])
          ]),
          strictEl("ytd-badge-supported-renderer", { class: "style-scope ytd-video-renderer" }, [
            strictEl("div", { class: "badge badge-style-type-verified", "aria-label": "Verified" }, "")
          ])
        ]),
        strictEl("div", { class: "metadata-snippet-container style-scope ytd-video-renderer" }, [
          strictEl("yt-formatted-string", { class: "metadata-snippet-text style-scope ytd-video-renderer" }, [
            strictEl("span", {}, "How we cut extraction latency across "),
            strictEl("span", {}, "Polymer shadow trees.")
          ])
        ]),
        strictEl("div", { id: "badges", class: "style-scope ytd-video-renderer" }, [
          ...(index % 3 === 0 ? [strictEl("span", { class: "badge-chip" }, "4K")] : []),
          ...(index % 5 === 0 ? [strictEl("span", { class: "badge-chip-cc" }, "CC")] : [])
        ]),
        strictEl("div", { id: "expandable-metadata", hidden: "" },
          Array.from({ length: 6 }, (_, chapter) => strictEl("ytd-macro-markers-list-item-renderer", {}, [
            strictEl("h4", {}, `Chapter ${chapter + 1}`),
            strictEl("div", { id: "time" }, `0${chapter}:00`)
          ]))
        )
      ])
    ])
  ]);

  const cards = Array.from({ length: 20 }, (_, index) => richCard(index));
  const contents = strictEl("div", { id: "contents", class: "style-scope ytd-item-section-renderer" }, cards);
  const stood = strictPage(strictEl("body", {}, [contents]));
  t.after(() => stood.restore());

  let computedStyleCalls = 0;
  const fakeView = {
    getComputedStyle: () => {
      computedStyleCalls += 1;
      return {
        display: "block",
        visibility: "visible",
        opacity: "1",
        fontSize: "14px",
        overflow: "visible",
        overflowX: "visible",
        overflowY: "visible",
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
  const attachView = (node: ReturnType<typeof strictEl>) => {
    Object.defineProperty(node, "ownerDocument", { value: stood.document, configurable: true });
    for (const child of node.children) attachView(child);
  };
  attachView(contents);

  const listRef = mintElementRef(contents as unknown as Element, 0);
  const extractedRows: Array<Record<string, unknown>> = [];
  const { deps, calls } = strictExtractionDeps(t, extractedRows);
  let snapshotCalls = 0;
  deps.captureSnapshot = () => {
    snapshotCalls += 1;
    throw new Error("web-automation.read_list must never run legacy captureSnapshot");
  };

  const startMs = performance.now();
  const result = await extractListAction({
    commandId: "cmd-yt-perf-20",
    actionType: "web-automation.read_list",
    parameters: { list: listRef },
    frameId: 0
  } as unknown as BrowserActionCommand, deps, 1);
  const elapsedMs = performance.now() - startMs;

  assert.equal(result.status, "succeeded");
  assert.equal(snapshotCalls, 0);
  assert.equal(extractedRows.length, 20);
  assert.ok(Object.values(extractedRows[0]!).includes("TypeScript Deep Architecture #1"));
  assert.ok(Object.values(extractedRows[19]!).includes("280K views"));
  assert.ok(calls[0]?.evidence?.snapshot === undefined);

  const totalElements = (contents as unknown as Element).querySelectorAll("*").length;
  assert.ok(
    computedStyleCalls <= totalElements,
    `expected getComputedStyle memoized to at most ~1x totalElements (${totalElements}), saw ${computedStyleCalls}`
  );
  assert.ok(elapsedMs < 500, `expected 20 rich YouTube cards read_list < 500ms, took ${elapsedMs.toFixed(1)}ms`);
});

test("web-automation.read_list extracts MDN <dl><dt><dd> Parameters (including nested <dl>) and Exceptions sections", async (t) => {
  const section = (id: string, title: string, contentNodes: ReturnType<typeof strictEl>[]) =>
    strictEl("section", { "aria-labelledby": id }, [
      strictEl("h3", { id }, [
        strictEl("a", { href: `#${id}` }, title)
      ]),
      strictEl("div", { class: "section-content" }, contentNodes)
    ]);

  const makeExampleSection = (idx: number) => section(`example_${idx}`, `Example ${idx}`, [
    strictEl("p", {}, `Demonstrates reduce pattern #${idx} across array entries.`),
    strictEl("p", {}, `Notes edge cases for sparse values in pass ${idx}.`),
    strictEl("pre", { class: "brush" }, [strictEl("code", {}, `arr.reduce((acc, cur) => acc + cur, ${idx})`)])
  ]);

  const sections = [
    section("try_it", "Try it", [
      strictEl("p", {}, "Interactive live sample runner for Array.prototype.reduce().")
    ]),
    section("syntax", "Syntax", [
      strictEl("div", { class: "code-example" }, [
        strictEl("button", { type: "button" }, "Copy"),
        strictEl("pre", { class: "notranslate" }, [
          strictEl("code", {}, "reduce(callbackFn)\nreduce(callbackFn, initialValue)")
        ])
      ])
    ]),
    section("parameters", "Parameters", [
      strictEl("dl", {}, [
        strictEl("dt", { id: "callbackfn" }, [strictEl("a", { href: "#callbackfn" }, [strictEl("code", {}, "callbackFn")])]),
        strictEl("dd", {}, [
          strictEl("p", {}, "A function to execute for each element in the array."),
          strictEl("p", {}, "The function is called with the following arguments:"),
          strictEl("dl", {}, [
            strictEl("dt", { id: "accumulator" }, [strictEl("code", {}, "accumulator")]),
            strictEl("dd", {}, [strictEl("p", {}, "The value resulting from the previous call to callbackFn.")]),
            strictEl("dt", { id: "currentvalue" }, [strictEl("code", {}, "currentValue")]),
            strictEl("dd", {}, [strictEl("p", {}, "The value of the current element.")])
          ])
        ]),
        strictEl("dt", { id: "initialvalue" }, [strictEl("a", { href: "#initialvalue" }, [strictEl("code", {}, "initialValue")])]),
        strictEl("dd", {}, [strictEl("p", {}, "A value to which accumulator is initialized the first time the callback is called.")])
      ])
    ]),
    section("return_value", "Return value", [
      strictEl("p", {}, 'The value that results from running the "reducer" callback function to completion over the entire array.')
    ]),
    section("exceptions", "Exceptions", [
      strictEl("dl", {}, [
        strictEl("dt", { id: "typeerror" }, [strictEl("code", {}, "TypeError")]),
        strictEl("dd", {}, [strictEl("p", {}, "Thrown if the array contains no elements and initialValue is not provided.")])
      ])
    ]),
    section("description", "Description", [
      strictEl("p", {}, "The reduce() method is an iterative method."),
      strictEl("p", {}, "It runs a reducer callback function over all elements in the array.")
    ]),
    ...Array.from({ length: 8 }, (_, idx) => makeExampleSection(idx + 1))
  ];

  const article = strictEl("article", { class: "main-page-content" }, sections);
  const stood = strictPage(strictEl("body", {}, [strictEl("main", {}, [article])]));
  t.after(() => stood.restore());
  const listRef = mintElementRef(article as unknown as Element, 0);
  const extractedRows: Array<Record<string, unknown>> = [];
  const { deps } = strictExtractionDeps(t, extractedRows);
  const result = await extractListAction({
    commandId: "cmd-mdn-reduce-dl",
    actionType: "web-automation.read_list",
    parameters: { list: listRef },
    frameId: 0
  } as unknown as BrowserActionCommand, deps, 1);

  assert.equal(result.status, "succeeded");
  assert.equal(extractedRows.length, sections.length);

  const paramsRow = extractedRows.find((row) => Object.values(row).includes("Parameters"));
  assert.ok(paramsRow, "expected Parameters section row");
  const paramsText = Object.values(paramsRow).filter((v): v is string => typeof v === "string").join("\n");
  assert.match(paramsText, /callbackFn/u);
  assert.match(paramsText, /A function to execute for each element in the array/u);
  assert.match(paramsText, /accumulator/u);
  assert.match(paramsText, /The value resulting from the previous call to callbackFn/u);
  assert.match(paramsText, /currentValue/u);
  assert.match(paramsText, /initialValue/u);

  const exceptionsRow = extractedRows.find((row) => Object.values(row).includes("Exceptions"));
  assert.ok(exceptionsRow, "expected Exceptions section row");
  const exceptionsText = Object.values(exceptionsRow).filter((v): v is string => typeof v === "string").join("\n");
  assert.match(exceptionsText, /TypeError/u);
  assert.match(exceptionsText, /initialValue is not provided/u);
});
