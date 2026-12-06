import assert from "node:assert/strict";
import test from "node:test";
import { analyzeLists } from "../lists";
import { createTestDocument, withTestDom, type TestElement } from "./dom-harness";

function countNodes(root: Element): number {
  let total = 1;
  for (const child of root.children) total += countNodes(child);
  return total;
}

test("analyzeLists excludes Polymer style-scope wrappers, avoids querySelectorAll('*'), and completes under 200ms on a 1,500+ node deep DOM", () => {
  const doc = createTestDocument("https://www.youtube.com/results?search_query=typescript", "YouTube");

  let wildcardSelectorCalls = 0;
  const countWildcards = (el: Element): void => {
    const orig = (el as unknown as { querySelectorAll: (selector: string) => unknown }).querySelectorAll.bind(el);
    (el as unknown as { querySelectorAll: (selector: string) => unknown }).querySelectorAll = (selector: string) => {
      if (selector.trim() === "*") wildcardSelectorCalls += 1;
      return orig(selector);
    };
  };

  // Polymer header/sidebar/chrome wrappers sharing only `style-scope` across distinct non-repeating shapes (2 each of 6 shapes = 12).
  const unrelatedComponents: TestElement[] = [];
  const shapeFactories = [
    (i: number) => [doc.el("header", {}, ["Head"]), doc.el("a", { href: `/w/${i}` }, [`Widget ${i}`]), doc.el("span", {}, [`Note ${i}`])],
    (i: number) => [doc.el("p", {}, [`Body ${i}`]), doc.el("a", { href: `/w/${i}` }, [`Link ${i}`]), doc.el("strong", {}, [`Tag ${i}`])],
    (i: number) => [doc.el("figure", {}, [doc.el("span", {}, [`Fig ${i}`])]), doc.el("a", { href: `/w/${i}` }, [`Card ${i}`])],
    (i: number) => [doc.el("dl", {}, [doc.el("dt", {}, ["K"]), doc.el("dd", {}, [`Val ${i}`])]), doc.el("a", { href: `/w/${i}` }, [`Item ${i}`])],
    (i: number) => [doc.el("blockquote", {}, [`Quote ${i}`]), doc.el("a", { href: `/w/${i}` }, [`Ref ${i}`]), doc.el("em", {}, [`Sub ${i}`])],
    (i: number) => [doc.el("pre", {}, [`Code ${i}`]), doc.el("a", { href: `/w/${i}` }, [`Snippet ${i}`]), doc.el("small", {}, [`Info ${i}`])]
  ];
  for (let i = 0; i < 12; i += 1) {
    const inner = shapeFactories[i % shapeFactories.length]!(i);
    unrelatedComponents.push(
      doc.el("div", { class: `style-scope ytd-unrelated-widget-${i}` }, [
        doc.el("style", { class: "style-scope" }, [".unused-polymer-css { display: block; color: red; }"]),
        ...inner
      ])
    );
  }
  const bareScopeHost = doc.el("div", { class: "style-scope" }, unrelatedComponents);

  // Nested facet rail + repeating YouTube video list with interleaved ads (style-scope + ytd-item-section-renderer).
  const videoStreamChildren: TestElement[] = [];
  for (let i = 0; i < 80; i += 1) {
    if (i % 6 === 0) {
      videoStreamChildren.push(
        doc.el("ytd-ad-slot-renderer", { class: "style-scope ytd-item-section-renderer" }, [
          doc.el("span", {}, ["Sponsored"]),
          doc.el("a", { href: `https://ads.test/${i}` }, [`Ad slot ${i} offer`])
        ])
      );
    }
    videoStreamChildren.push(
      doc.el("ytd-video-renderer", { class: "style-scope ytd-item-section-renderer" }, [
        doc.el("div", { id: "dismissible", class: "style-scope ytd-video-renderer" }, [
          doc.el("a", { id: "thumbnail", href: `/watch?v=${i}` }, [
            doc.el("img", { src: `/thumb/${i}.jpg`, alt: `Thumb ${i}` }, [])
          ]),
          doc.el("div", { id: "meta", class: "style-scope ytd-video-renderer" }, [
            doc.el("h3", {}, [doc.el("a", { id: "video-title", href: `/watch?v=${i}` }, [`TypeScript Lecture ${i}`])]),
            doc.el("div", { id: "metadata", class: "style-scope ytd-video-meta-block" }, [
              doc.el("span", {}, [`Channel ${i}`]),
              doc.el("span", {}, [`${i + 1}0K views`]),
              doc.el("span", {}, [`${i % 12 + 1} days ago`])
            ])
          ])
        ])
      ])
    );
  }
  const contents = doc.el("div", { id: "contents", class: "style-scope ytd-section-list-renderer" }, videoStreamChildren);

  // Wikipedia-like article container with > 100 distinct rich siblings (headings, paragraphs, tables, divs, facet boxes).
  const wikiBlocks: TestElement[] = [];
  for (let i = 0; i < 110; i += 1) {
    wikiBlocks.push(
      doc.el(i % 5 === 0 ? "div" : "p", { class: i % 5 === 0 ? "hatnote style-scope" : "" }, [
        doc.el("span", {}, [`Article paragraph ${i} intro`]),
        doc.el("a", { href: `/wiki/Topic_${i}` }, [`Topic ${i}`]),
        doc.el("sup", {}, [doc.el("a", { href: `#cite_${i}` }, [`[${i}]`])]),
        doc.el("span", {}, [`further reference notes ${i}`])
      ])
    );
  }
  const articleShell = doc.el("div", { class: "mw-parser-output" }, wikiBlocks);

  // Deeply nested Polymer shell holding all sections (depth > 8 up to body).
  let wrapped: TestElement = doc.el("div", { id: "primary", class: "style-scope ytd-two-column-browse-results-renderer" }, [
    bareScopeHost,
    contents,
    articleShell
  ]);
  for (let depth = 0; depth < 8; depth += 1) {
    wrapped = doc.el("div", { class: `style-scope shell-depth-${depth}` }, [wrapped]);
  }
  doc.body.appendChild(wrapped);

  const totalNodes = countNodes(doc.body as unknown as Element);
  assert.ok(totalNodes >= 1500, `expected >= 1500 nodes, got ${totalNodes}`);

  // Spy on container/ancestor levels (`body`, shells, list containers) to verify pagination never runs `level.querySelectorAll("*")`.
  countWildcards(doc.body as unknown as Element);
  for (let cur: TestElement | null = wrapped; cur && cur !== bareScopeHost && cur !== contents && cur !== articleShell; cur = cur.children[0] ?? null) {
    countWildcards(cur as unknown as Element);
  }
  countWildcards(bareScopeHost as unknown as Element);
  countWildcards(contents as unknown as Element);
  countWildcards(articleShell as unknown as Element);

  const startMs = performance.now();
  const analysis = withTestDom(doc, () => analyzeLists(doc.body as unknown as Element, (el) => Array.from(el.children)));
  const elapsedMs = performance.now() - startMs;

  assert.equal(wildcardSelectorCalls, 0, "analyzeLists must never call querySelectorAll('*') during pagination scanning");
  assert.ok(elapsedMs < 200, `expected analyzeLists on ${totalNodes} nodes to finish < 200ms, took ${elapsedMs.toFixed(1)}ms`);
  assert.equal(analysis.lists.has(bareScopeHost as unknown as Element), false, "unrelated style-scope widgets must not cluster into a list");
  assert.equal(analysis.lists.has(contents as unknown as Element), true, "repeating video slots with ads must still be detected as a list");
});
