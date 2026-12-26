import assert from "node:assert/strict";
import test from "node:test";
import type { EnvironmentNode } from "@fluxiq/contracts/environment-nodes";
import { matchEnvironmentNode, type EnvironmentNodeRules } from "fluxiq/automation";
import { challengeIn, robotCheckIn } from "../action-runtime";
import { captureEnvironmentView, describeElementAsEnvironmentNode } from "../environment-view";
import { createTestDocument, withTestDom, type StubRect, type TestDocument, type TestElement } from "../environment-view/tests/dom-harness";

const RULES: EnvironmentNodeRules = {
  environmentId: "web",
  identity: { idFrom: ["frame", "testId", "elementId", "role", "tag", "text"] },
  attributes: {
    tag: { weight: 7, compare: "loose" },
    role: { weight: 10, compare: "loose" },
    accessibleName: { weight: 24, compare: "text" },
    label: { weight: 20, compare: "text" },
    stableName: { weight: 20, compare: "text" },
    testId: { weight: 28, compare: "exact" },
    elementId: { weight: 26, compare: "exact" },
    selector: { weight: 14, compare: "path", separators: "/.>[]()=:" },
    xpath: { weight: 11, compare: "path", separators: "/.>[]()=:" },
    href: { weight: 10, compare: "path", separators: "/.?=&" },
    classNames: { weight: 5, compare: "set" },
    attributes: { weight: 6, compare: "pairs" },
    drawing: { weight: 6, compare: "exact" },
    recordKey: { weight: 20, compare: "exact" },
    dialogName: { weight: 10, compare: "exact" }
  }
};

function rect(x: number, y: number, width: number, height: number): StubRect {
  return { x, y, left: x, top: y, right: x + width, bottom: y + height, width, height };
}

function flatten(nodes: readonly EnvironmentNode[]): EnvironmentNode[] {
  const out: EnvironmentNode[] = [];
  for (const node of nodes) {
    out.push(node);
    if (node.children) out.push(...flatten(node.children));
  }
  return out;
}

function setOpacity(el: TestElement, opacity: string): void {
  (el.stubStyle as Record<string, string>).opacity = opacity;
}

/** Extends dom-harness `querySelectorAll`/`matches` in this test with CSS `[attr*="val" i]` matching. */
function installCaseInsensitiveSelectors(doc: TestDocument): void {
  const matchSingle = (el: TestElement, rawSel: string): boolean => {
    const sel = rawSel.trim();
    const lowerTag = el.tagName.toLowerCase();
    const src = el.getAttribute("src") ?? "";
    const title = el.getAttribute("title") ?? "";
    const aria = el.getAttribute("aria-label") ?? "";
    const cls = el.getAttribute("class") ?? "";
    const role = el.getAttribute("role") ?? "";
    const dataSize = (el.getAttribute("data-size") ?? "").trim().toLowerCase();
    if (sel.includes('iframe[src*="recaptcha" i][src*="/bframe" i]')) {
      return lowerTag === "iframe" && /recaptcha/iu.test(src) && /\/bframe/iu.test(src);
    }
    if (sel === "aws-waf-captcha") return lowerTag === "aws-waf-captcha";
    if (sel.startsWith('iframe[src*="recaptcha" i]')) return lowerTag === "iframe" && /recaptcha/iu.test(src) && !/size=invisible/iu.test(src);
    if (sel.startsWith('iframe[src*="hcaptcha" i]')) return lowerTag === "iframe" && /hcaptcha/iu.test(src) && !/size=invisible/iu.test(src);
    if (sel.startsWith('iframe[src*="turnstile" i]')) return lowerTag === "iframe" && /turnstile/iu.test(src);
    if (sel.startsWith('iframe[src*="challenges.cloudflare.com" i]')) return lowerTag === "iframe" && /challenges\.cloudflare\.com/iu.test(src);
    if (sel.startsWith('iframe[src*="awswaf" i]') || sel.startsWith('iframe[src*="captcha.awswaf" i]')) return lowerTag === "iframe" && /awswaf/iu.test(src);
    if (sel.startsWith('iframe[src*="captcha" i]')) return lowerTag === "iframe" && /captcha/iu.test(src) && !/size=invisible/iu.test(src);
    if (sel.startsWith('iframe[title*="captcha" i]')) return lowerTag === "iframe" && /captcha/iu.test(title) && !/size=invisible/iu.test(src);
    if (sel.startsWith('iframe[aria-label*="captcha" i]')) return lowerTag === "iframe" && /captcha/iu.test(aria) && !/size=invisible/iu.test(src);
    if (sel.startsWith(".g-recaptcha")) return cls.split(/\s+/u).includes("g-recaptcha") && dataSize !== "invisible";
    if (sel.startsWith(".h-captcha")) return cls.split(/\s+/u).includes("h-captcha") && dataSize !== "invisible";
    if (sel.startsWith(".cf-turnstile")) return cls.split(/\s+/u).includes("cf-turnstile") && dataSize !== "invisible";
    if (sel.includes('[aria-label*="not a robot" i]')) return role === "checkbox" && /not a robot/iu.test(aria);
    if (sel.includes('[aria-label*="human" i]')) return role === "checkbox" && /human/iu.test(aria);
    if (sel.includes('[aria-label*="captcha" i]:not(a)')) return lowerTag !== "a" && /captcha/iu.test(aria);
    if (sel.includes('img[alt*="captcha" i]')) return lowerTag === "img" && /captcha/iu.test(el.getAttribute("alt") ?? "");
    if (sel.includes('[aria-label*="captcha" i]') && sel.startsWith("input")) return lowerTag === "input" && /captcha/iu.test(aria);
    if (sel.includes('[aria-label*="captcha" i]')) return role === "checkbox" && /captcha/iu.test(aria);
    return false;
  };
  const collect = (node: TestElement): TestElement[] => node.children.flatMap((c) => [c, ...collect(c)]);
  const patch = (el: TestElement): void => {
    const origMatches = el.matches.bind(el);
    const origQsa = el.querySelectorAll.bind(el);
    el.matches = (selector: string): boolean => {
      if (/\s+i\]/u.test(selector)) {
        return selector.split(",").some((part) => matchSingle(el, part));
      }
      return origMatches(selector);
    };
    el.querySelectorAll = (selector: string): TestElement[] => {
      if (/\s+i\]/u.test(selector)) {
        const parts = selector.split(",");
        return collect(el).filter((node) => parts.some((part) => matchSingle(node, part)));
      }
      return origQsa(selector);
    };
    for (const child of el.children) patch(child);
  };
  patch(doc.documentElement);
}

test("3 unlabeled <ul> and 3 unlabeled <table> lists under a shared heading get distinct non-ambiguous identities", () => {
  // Case A: 3 unlabeled <ul> lists wrapped in identical divs under a shared <h1>.
  const ulDoc = createTestDocument("https://docs.example/module", "Module std");
  const makeUl = (prefix: string) =>
    ulDoc.el("div", { class: "group" }, [
      ulDoc.el("div", { class: "inner" }, [
        ulDoc.el("ul", { class: "items" }, [
          ulDoc.el("li", {}, [ulDoc.el("a", { href: `/${prefix}/1` }, [`${prefix} alpha`]), ulDoc.el("span", {}, ["type A"])]),
          ulDoc.el("li", {}, [ulDoc.el("a", { href: `/${prefix}/2` }, [`${prefix} beta`]), ulDoc.el("span", {}, ["type B"])]),
          ulDoc.el("li", {}, [ulDoc.el("a", { href: `/${prefix}/3` }, [`${prefix} gamma`]), ulDoc.el("span", {}, ["type C"])])
        ])
      ])
    ]);
  ulDoc.body.appendChild(
    ulDoc.el("main", {}, [
      ulDoc.el("h1", {}, ["Module collections"]),
      makeUl("vec"),
      makeUl("map"),
      makeUl("set")
    ])
  );

  withTestDom(ulDoc, () => {
    const view = captureEnvironmentView({ frameId: 0 });
    const lists = flatten(view.nodes).filter((node) => node.actions?.includes("read_list"));
    assert.equal(lists.length, 3);
    const labels = lists.map((node) => String(node.attributes.label ?? ""));
    assert.equal(new Set(labels).size, 3, `expected 3 distinct list labels, got ${JSON.stringify(labels)}`);
    for (const node of lists) {
      const match = matchEnvironmentNode(RULES, node, lists);
      assert.equal(match.status, "matched", `expected non-ambiguous match for ${node.ref}, got ${match.status}`);
      if (match.status === "matched") assert.equal(match.node.ref, node.ref);
    }
  });

  // Case B: 3 <table>/<tbody> lists with distinct preceding headings vs shared heading and <caption>.
  const tblDoc = createTestDocument("https://docs.example/tables", "Tables");
  const makeTable = (name: string, caption?: string) =>
    tblDoc.el("table", { class: "data-table" }, [
      ...(caption ? [tblDoc.el("caption", {}, [caption])] : []),
      tblDoc.el("thead", {}, [tblDoc.el("tr", {}, [tblDoc.el("th", {}, ["Item"]), tblDoc.el("th", {}, ["Rate"])])]),
      tblDoc.el("tbody", {}, [
        tblDoc.el("tr", {}, [tblDoc.el("td", {}, [`${name} Item One`]), tblDoc.el("td", {}, ["10%"])]),
        tblDoc.el("tr", {}, [tblDoc.el("td", {}, [`${name} Item Two`]), tblDoc.el("td", {}, ["20%"])]),
        tblDoc.el("tr", {}, [tblDoc.el("td", {}, [`${name} Item Three`]), tblDoc.el("td", {}, ["30%"])])
      ])
    ]);
  tblDoc.body.appendChild(
    tblDoc.el("main", {}, [
      tblDoc.el("h1", {}, ["Reference Tables"]),
      tblDoc.el("h2", {}, ["Common Drops"]),
      makeTable("Common"),
      makeTable("Rare", "Table 1: Rare Drops"),
      tblDoc.el("h2", {}, ["Bonus Drops"]),
      makeTable("Bonus")
    ])
  );

  withTestDom(tblDoc, () => {
    const view = captureEnvironmentView({ frameId: 0 });
    const lists = flatten(view.nodes).filter((node) => node.actions?.includes("read_list"));
    assert.equal(lists.length, 3);
    assert.deepEqual(
      lists.map((node) => node.attributes.label),
      ["Common Drops", "Table 1: Rare Drops", "Bonus Drops"]
    );
    for (const node of lists) {
      const match = matchEnvironmentNode(RULES, node, lists);
      assert.equal(match.status, "matched", `expected non-ambiguous match for ${node.ref}, got ${match.status}`);
      if (match.status === "matched") assert.equal(match.node.ref, node.ref);
    }
  });
});

test("duplicate aria-label on 3 lists still resolves unambiguously via disjoint label tokens", () => {
  const doc = createTestDocument("https://packages.example/", "Packages");
  const makeList = (prefix: string) =>
    doc.el("ul", { "aria-label": "Package list", class: "pkg-list" }, [
      doc.el("li", {}, [doc.el("a", { href: `/${prefix}-1` }, [`${prefix} one`]), doc.el("span", {}, ["v1.0.0"])]),
      doc.el("li", {}, [doc.el("a", { href: `/${prefix}-2` }, [`${prefix} two`]), doc.el("span", {}, ["v2.0.0"])]),
      doc.el("li", {}, [doc.el("a", { href: `/${prefix}-3` }, [`${prefix} three`]), doc.el("span", {}, ["v3.0.0"])])
    ]);
  doc.body.appendChild(doc.el("main", {}, [
    doc.el("section", {}, [
      doc.el("div", {}, [makeList("new")]),
      doc.el("div", {}, [makeList("top")]),
      doc.el("div", {}, [makeList("recent")])
    ])
  ]));

  withTestDom(doc, () => {
    const view = captureEnvironmentView({ frameId: 0 });
    const lists = flatten(view.nodes).filter((node) => node.actions?.includes("read_list"));
    assert.equal(lists.length, 3);
    assert.equal(new Set(lists.map((n) => n.attributes.label)).size, 3);
    for (const node of lists) {
      const match = matchEnvironmentNode(RULES, node, lists);
      assert.equal(match.status, "matched", `expected non-ambiguous match for ${node.ref}, got ${match.status}`);
      if (match.status === "matched") assert.equal(match.node.ref, node.ref);
    }
  });
});

test("MediaWiki div.mw-heading sibling group is excluded from lists while real data tables below are detected", () => {
  const doc = createTestDocument("https://wiki.example/Slayer", "Slayer");
  const makeHeading = (title: string, sectionIdx: number) =>
    doc.el("div", { class: `mw-heading mw-heading2` }, [
      doc.el("h2", { id: title.replace(/\s+/gu, "_") }, [title]),
      doc.el("span", { class: "mw-editsection" }, [
        doc.el("span", { class: "mw-editsection-bracket" }, ["["]),
        doc.el("a", { href: `/w/Slayer?action=edit&section=${sectionIdx}`, title: `Edit section: ${title}` }, ["edit"]),
        doc.el("span", { class: "mw-editsection-bracket" }, ["]"])
      ])
    ]);
  const makeSimpleHeading = (title: string) =>
    doc.el("div", { class: "mw-heading mw-heading2" }, [
      doc.el("h2", {}, [title]),
      doc.el("a", { href: "/edit" }, ["Edit"])
    ]);
  const realTbody = doc.el("tbody", { id: "masters-tbody" }, [
    doc.el("tr", {}, [doc.el("td", {}, ["Turael"]), doc.el("td", {}, ["Level 1"])]),
    doc.el("tr", {}, [doc.el("td", {}, ["Mazchna"]), doc.el("td", {}, ["Level 20"])]),
    doc.el("tr", {}, [doc.el("td", {}, ["Vannaka"]), doc.el("td", {}, ["Level 40"])])
  ]);
  const realTable = doc.el("table", { class: "wikitable" }, [
    doc.el("thead", {}, [doc.el("tr", {}, [doc.el("th", {}, ["Master"]), doc.el("th", {}, ["Combat"])])]),
    realTbody
  ]);
  const parserOutput = doc.el("div", { class: "mw-parser-output" }, [
    makeHeading("Overview", 1),
    doc.el("p", {}, ["Intro prose explaining the skill mechanics and training progression."]),
    makeHeading("Slayer masters", 2),
    realTable,
    makeHeading("Rewards", 3),
    makeSimpleHeading("Trivia"),
    makeSimpleHeading("References")
  ]);

  // Real card group with heading + metadata span must STILL be detected.
  const realCards = doc.el("div", { id: "real-cards" }, [
    doc.el("div", { class: "card" }, [doc.el("h3", {}, [doc.el("a", { href: "/1" }, ["Item Alpha"])]), doc.el("span", {}, ["$10.00"])]),
    doc.el("div", { class: "card" }, [doc.el("h3", {}, [doc.el("a", { href: "/2" }, ["Item Beta"])]), doc.el("span", {}, ["$20.00"])]),
    doc.el("div", { class: "card" }, [doc.el("h3", {}, [doc.el("a", { href: "/3" }, ["Item Gamma"])]), doc.el("span", {}, ["$30.00"])])
  ]);

  doc.body.appendChild(parserOutput);
  doc.body.appendChild(realCards);

  const view = withTestDom(doc, () => captureEnvironmentView({ frameId: 0 }));
  const lists = flatten(view.nodes).filter((node) => node.actions?.includes("read_list"));
  assert.equal(lists.some((node) => (node.attributes.classNames as string[] | undefined)?.includes("mw-parser-output")), false, "div.mw-parser-output must not be detected from heading-only siblings");
  assert.equal(lists[0]?.attributes.elementId, "masters-tbody");
  assert.equal(lists[0]?.attributes.label, "Slayer masters");
  assert.equal(lists.some((node) => node.attributes.elementId === "real-cards"), true, "real card list with metadata must remain detected");
});

test("opacity: 0, inert, and zero-size buttons are excluded from visible nodes while visible buttons and closed <select> options stay intact", () => {
  const doc = createTestDocument("https://app.example/controls", "Controls");
  doc.documentElement.stubRect = rect(0, 0, 1280, 800);
  doc.body.stubRect = rect(0, 0, 1280, 800);

  const visibleBtn = doc.el("button", { id: "visible-btn" }, ["Visible Action"]);
  visibleBtn.stubRect = rect(20, 20, 140, 40);

  const opacityBtn = doc.el("button", { id: "opacity-btn" }, ["Invisible Opacity"]);
  opacityBtn.stubRect = rect(20, 80, 140, 40);
  setOpacity(opacityBtn, "0");

  const opacityParent = doc.el("div", {}, [
    (() => {
      const child = doc.el("button", { id: "opacity-child" }, ["Hidden Under Opacity Parent"]);
      child.stubRect = rect(20, 130, 140, 40);
      setOpacity(child, "1");
      return child;
    })()
  ]);
  opacityParent.stubRect = rect(20, 130, 140, 40);
  setOpacity(opacityParent, "0");

  const inertContainer = doc.el("div", { inert: "" }, [
    (() => {
      const child = doc.el("button", { id: "inert-btn" }, ["Inert Action"]);
      child.stubRect = rect(20, 190, 140, 40);
      return child;
    })()
  ]);
  inertContainer.stubRect = rect(20, 190, 200, 50);

  const zeroSizeBtn = doc.el("button", { id: "zero-btn" }, ["Zero Size"]);
  zeroSizeBtn.stubRect = rect(20, 250, 0, 0);

  const zeroHeightBtn = doc.el("button", { id: "zero-h-btn" }, ["Zero Height"]);
  zeroHeightBtn.stubRect = rect(20, 270, 120, 0);

  const zeroParentWithVisibleChild = doc.el("div", {}, [
    (() => {
      const child = doc.el("button", { id: "floated-visible-btn" }, ["Visible Inside Zero Wrapper"]);
      child.stubRect = rect(20, 300, 160, 40);
      return child;
    })()
  ]);
  zeroParentWithVisibleChild.stubRect = rect(20, 300, 0, 0);

  const closedSelect = doc.el("select", { id: "sort-select", "aria-label": "Sort" }, [
    (() => {
      const opt = doc.el("option", { value: "newest", selected: "" }, ["Newest"]);
      opt.checkVisibility = () => false;
      return opt;
    })(),
    (() => {
      const opt = doc.el("option", { value: "popular" }, ["Popular"]);
      opt.checkVisibility = () => false;
      return opt;
    })()
  ]);
  closedSelect.stubRect = rect(20, 360, 180, 36);

  doc.body.appendChild(visibleBtn);
  doc.body.appendChild(opacityBtn);
  doc.body.appendChild(opacityParent);
  doc.body.appendChild(inertContainer);
  doc.body.appendChild(zeroSizeBtn);
  doc.body.appendChild(zeroHeightBtn);
  doc.body.appendChild(zeroParentWithVisibleChild);
  doc.body.appendChild(closedSelect);

  withTestDom(doc, () => {
    const view = captureEnvironmentView({ frameId: 0 });
    const all = flatten(view.nodes);
    const ids = new Set(all.map((n) => n.attributes.elementId).filter(Boolean));

    assert.equal(ids.has("visible-btn"), true);
    assert.equal(ids.has("floated-visible-btn"), true);
    assert.equal(ids.has("sort-select"), true);
    assert.equal(ids.has("opacity-btn"), false);
    assert.equal(ids.has("opacity-child"), false);
    assert.equal(ids.has("inert-btn"), false);
    assert.equal(ids.has("zero-btn"), false);
    assert.equal(ids.has("zero-h-btn"), false);

    const selectNode = all.find((n) => n.attributes.elementId === "sort-select")!;
    assert.equal(selectNode.attributes.value, "Newest");
    assert.deepEqual(selectNode.attributes.options, ["Newest", "Popular"]);

    // includeHidden still reports them as hidden: true.
    const fullView = captureEnvironmentView({ frameId: 0, includeHidden: true });
    const fullAll = flatten(fullView.nodes);
    for (const hiddenId of ["opacity-btn", "opacity-child", "inert-btn", "zero-btn", "zero-h-btn"]) {
      const node = fullAll.find((n) => n.attributes.elementId === hiddenId);
      assert.equal(node?.hidden, true, `expected #${hiddenId} to be marked hidden: true`);
    }

    // describeElementAsEnvironmentNode marks them hidden too.
    assert.equal(describeElementAsEnvironmentNode(opacityBtn as unknown as Element).hidden, true);
    assert.equal(describeElementAsEnvironmentNode(inertContainer.children[0]! as unknown as Element).hidden, true);
    assert.equal(describeElementAsEnvironmentNode(zeroSizeBtn as unknown as Element).hidden, true);
    assert.equal(describeElementAsEnvironmentNode(visibleBtn as unknown as Element).hidden, undefined);
  });
});

test("passive reCAPTCHA badge/scripts/parked bframe/footer widget do not false-flag rich pages while real blocking walls still trigger captcha", () => {
  const buildRichPage = (extra: TestElement[]) => {
    const doc = createTestDocument("https://recipes.example/soup", "Soup Recipe");
    doc.documentElement.stubRect = rect(0, 0, 1280, 2000);
    doc.body.stubRect = rect(0, 0, 1280, 2000);
    const navLinks = Array.from({ length: 12 }, (_, i) => {
      const a = doc.el("a", { href: `/cat/${i}` }, [`Category ${i}`]);
      a.stubRect = rect(10 + i * 80, 10, 70, 20);
      return a;
    });
    const main = doc.el("main", {}, [
      doc.el("h1", {}, ["Tomato Soup"]),
      doc.el("p", {}, ["Simmer fresh tomatoes, garlic, olive oil, and basil for thirty minutes. ".repeat(30)])
    ]);
    main.stubRect = rect(0, 40, 1280, 1200);
    doc.body.appendChild(doc.el("header", {}, navLinks));
    doc.body.appendChild(main);
    for (const node of extra) doc.body.appendChild(node);
    return doc;
  };

  // 1. Passive script + .grecaptcha-badge (enterprise anchor without size=invisible) + parked hidden/offscreen bframe.
  const passiveDoc = createTestDocument("https://recipes.example/soup", "Soup Recipe");
  const script = passiveDoc.el("script", { src: "https://www.google.com/recaptcha/api.js?render=sitekey" }, []);
  const badgeIframe = passiveDoc.el("iframe", {
    title: "reCAPTCHA",
    src: "https://www.google.com/recaptcha/enterprise/anchor?ar=1&k=sitekey"
  }, []);
  badgeIframe.stubRect = rect(1024, 720, 256, 60);
  const badge = passiveDoc.el("div", { class: "grecaptcha-badge" }, [badgeIframe]);
  badge.stubRect = rect(1024, 720, 256, 60);

  const parkedBframe = passiveDoc.el("iframe", {
    title: "recaptcha challenge expires in two minutes",
    src: "https://www.google.com/recaptcha/api2/bframe?ar=1&k=sitekey"
  }, []);
  parkedBframe.stubRect = rect(0, -10000, 400, 580);
  const parkedWrap = passiveDoc.el("div", {}, [parkedBframe]);
  parkedWrap.stubStyle = { display: "block", visibility: "hidden", position: "absolute" };
  parkedWrap.stubRect = rect(0, -10000, 400, 580);

  const footerWidget = passiveDoc.el("div", { class: "g-recaptcha" }, []);
  footerWidget.stubRect = rect(20, 1600, 304, 78);
  const footer = passiveDoc.el("footer", {}, [footerWidget]);
  footer.stubRect = rect(0, 1500, 1280, 200);

  const richPassive = buildRichPage([script, badge, parkedWrap, footer]);
  installCaseInsensitiveSelectors(richPassive);
  withTestDom(richPassive, () => {
    assert.equal(robotCheckIn(richPassive.body as unknown as Element, "page"), undefined);
    assert.equal(challengeIn(richPassive.body as unknown as Element, "page"), undefined);
  });

  // 2. Invisible data-size="invisible" widget with opacity: 0 on a rich page.
  const invisibleDoc = buildRichPage([]);
  const invWidget = invisibleDoc.el("div", { class: "g-recaptcha", "data-size": "invisible" }, []);
  invWidget.stubRect = rect(100, 200, 200, 60);
  const zeroOpacityFrame = invisibleDoc.el("iframe", {
    title: "recaptcha challenge expires in two minutes",
    src: "https://www.google.com/recaptcha/api2/bframe?ar=1&k=sitekey"
  }, []);
  zeroOpacityFrame.stubRect = rect(200, 200, 400, 580);
  setOpacity(zeroOpacityFrame, "0");
  invisibleDoc.body.appendChild(invWidget);
  invisibleDoc.body.appendChild(zeroOpacityFrame);
  installCaseInsensitiveSelectors(invisibleDoc);
  withTestDom(invisibleDoc, () => {
    assert.equal(robotCheckIn(invisibleDoc.body as unknown as Element, "page"), undefined);
    assert.equal(challengeIn(invisibleDoc.body as unknown as Element, "page"), undefined);
  });

  // 3. Cloudflare Turnstile interstitial MUST still trigger captcha.
  const cfDoc = createTestDocument("https://protected.example/", "Just a moment...");
  cfDoc.documentElement.stubRect = rect(0, 0, 1280, 800);
  cfDoc.body.stubRect = rect(0, 0, 1280, 800);
  const cfHeading = cfDoc.el("h1", {}, ["Just a moment..."]);
  cfHeading.stubRect = rect(40, 80, 400, 40);
  const turnstile = cfDoc.el("div", { class: "cf-turnstile" }, []);
  turnstile.stubRect = rect(40, 140, 300, 65);
  cfDoc.body.appendChild(cfHeading);
  cfDoc.body.appendChild(turnstile);
  installCaseInsensitiveSelectors(cfDoc);
  withTestDom(cfDoc, () => {
    assert.equal(robotCheckIn(cfDoc.body as unknown as Element, "page"), "person_only");
    assert.equal(challengeIn(cfDoc.body as unknown as Element, "page"), "captcha");
  });

  // 4. Visible blocking reCAPTCHA v2 checkbox or upgraded bframe (even with size=invisible) MUST trigger captcha.
  const activeBframeDoc = buildRichPage([]);
  const activeBframe = activeBframeDoc.el("iframe", {
    title: "recaptcha challenge expires in two minutes",
    src: "https://www.google.com/recaptcha/api2/bframe?ar=1&k=sitekey&size=invisible"
  }, []);
  activeBframe.stubRect = rect(300, 120, 400, 580);
  activeBframeDoc.body.appendChild(activeBframe);
  installCaseInsensitiveSelectors(activeBframeDoc);
  withTestDom(activeBframeDoc, () => {
    assert.equal(robotCheckIn(activeBframeDoc.body as unknown as Element, "page"), "person_only");
    assert.equal(challengeIn(activeBframeDoc.body as unknown as Element, "page"), "captcha");
  });

  const visibleCheckboxDoc = buildRichPage([]);
  const checkboxWidget = visibleCheckboxDoc.el("div", { class: "g-recaptcha" }, []);
  checkboxWidget.stubRect = rect(120, 200, 304, 78);
  visibleCheckboxDoc.body.appendChild(checkboxWidget);
  installCaseInsensitiveSelectors(visibleCheckboxDoc);
  withTestDom(visibleCheckboxDoc, () => {
    assert.equal(robotCheckIn(visibleCheckboxDoc.body as unknown as Element, "page"), "person_only");
    assert.equal(challengeIn(visibleCheckboxDoc.body as unknown as Element, "page"), "captcha");
  });
});

test("role=listbox, menu, menubar, tablist, and radiogroup sort popovers are never classified as read_list", () => {
  const doc = createTestDocument("https://shop.example/catalog", "Catalog");

  const makeSortOption = (label: string, note: string) =>
    doc.el("div", { class: "sort-option-row" }, [
      doc.el("button", { class: "sort-popover-item", type: "button" }, [
        doc.el("span", {}, [label])
      ]),
      doc.el("span", { class: "sort-option-note" }, [note])
    ]);

  const sortListbox = doc.el("div", { id: "sort-listbox", role: "listbox", "aria-label": "Sort options" }, [
    doc.el("div", { id: "sort-listbox-inner", class: "popover-body" }, [
      makeSortOption("Featured", "Default order"),
      makeSortOption("Lowest price", "Cheapest first"),
      makeSortOption("Highest price", "Most expensive first"),
      makeSortOption("Best rating", "Top reviewed")
    ])
  ]);

  const radioGroup = doc.el("div", { id: "sort-radiogroup", role: "radiogroup", "aria-label": "View density" }, [
    doc.el("div", { class: "opt-wrap" }, [doc.el("span", {}, ["Compact"]), doc.el("span", {}, ["More per row"])]),
    doc.el("div", { class: "opt-wrap" }, [doc.el("span", {}, ["Standard"]), doc.el("span", {}, ["Default layout"])]),
    doc.el("div", { class: "opt-wrap" }, [doc.el("span", {}, ["Expanded"]), doc.el("span", {}, ["Large preview"])])
  ]);

  const catalogList = doc.el("ul", { id: "catalog-list" }, [
    doc.el("li", {}, [doc.el("a", { href: "/p/1" }, ["Cast Iron Pot"]), doc.el("span", {}, ["$49.99"])]),
    doc.el("li", {}, [doc.el("a", { href: "/p/2" }, ["Steel Skillet"]), doc.el("span", {}, ["$39.99"])]),
    doc.el("li", {}, [doc.el("a", { href: "/p/3" }, ["Sauce Pan"]), doc.el("span", {}, ["$29.99"])])
  ]);

  doc.body.appendChild(sortListbox);
  doc.body.appendChild(radioGroup);
  doc.body.appendChild(catalogList);

  const view = withTestDom(doc, () => captureEnvironmentView({ frameId: 0 }));
  const all = flatten(view.nodes);
  const lists = all.filter((n) => n.actions?.includes("read_list"));

  assert.deepEqual(
    lists.map((n) => n.attributes.elementId),
    ["catalog-list"],
    `Only the real catalog list should offer read_list, got ${JSON.stringify(lists.map((n) => n.attributes.elementId))}`
  );
  const lowestPriceBtn = all.find((n) => n.attributes.kind === "button" && String(n.attributes.text ?? "").includes("Lowest price"));
  assert.ok(lowestPriceBtn, "Lowest price button inside role=listbox popover must remain visible and clickable");
  assert.ok(lowestPriceBtn.actions?.includes("click"));
});

test("off-viewport position:fixed slide-over drawers are hidden while below-fold static content stays visible", () => {
  const doc = createTestDocument("https://shop.example/gear", "Gear");
  doc.documentElement.stubRect = rect(0, 0, 1280, 2400);
  doc.body.stubRect = rect(0, 0, 1280, 2400);

  // Closed right-side fixed slide-over cart drawer translated past viewportWidth (1280).
  const closeRightBtn = doc.el("button", { id: "close-cart-right" }, ["Close Cart"]);
  closeRightBtn.stubRect = rect(1300, 24, 96, 36);
  const rightDrawerInner = doc.el("div", { class: "drawer-header" }, [closeRightBtn]);
  rightDrawerInner.stubStyle = { display: "block", visibility: "visible", position: "relative" };
  rightDrawerInner.stubRect = rect(1280, 0, 400, 80);
  const rightDrawer = doc.el("aside", { id: "cart-drawer-right" }, [rightDrawerInner]);
  rightDrawer.stubStyle = { display: "block", visibility: "visible", position: "fixed" };
  rightDrawer.stubRect = rect(1280, 0, 400, 800);

  // Closed left-side fixed drawer translated to rect.right <= 0.
  const closeLeftBtn = doc.el("button", { id: "close-nav-left" }, ["Close Menu"]);
  closeLeftBtn.stubRect = rect(-260, 24, 96, 36);
  const leftDrawer = doc.el("aside", { id: "nav-drawer-left" }, [closeLeftBtn]);
  leftDrawer.stubStyle = { display: "block", visibility: "visible", position: "fixed" };
  leftDrawer.stubRect = rect(-320, 0, 320, 800);

  // Closed top fixed bar translated above viewport (rect.bottom <= 0).
  const topHiddenBtn = doc.el("button", { id: "close-top-bar" }, ["Dismiss Bar"]);
  topHiddenBtn.stubRect = rect(20, -60, 120, 40);
  const topBar = doc.el("div", { id: "top-bar-hidden" }, [topHiddenBtn]);
  topBar.stubStyle = { display: "block", visibility: "visible", position: "fixed" };
  topBar.stubRect = rect(0, -80, 1280, 80);

  // Visible fixed cookie/promo bar inside viewport MUST stay visible.
  const visibleFixedBtn = doc.el("button", { id: "visible-fixed-btn" }, ["Accept"]);
  visibleFixedBtn.stubRect = rect(900, 720, 120, 40);
  const visibleFixedBar = doc.el("div", { id: "visible-fixed-bar" }, [visibleFixedBtn]);
  visibleFixedBar.stubStyle = { display: "block", visibility: "visible", position: "fixed" };
  visibleFixedBar.stubRect = rect(0, 700, 1280, 100);

  // Normal below-the-fold static/relative content MUST remain visible (scrollable into view).
  const belowFoldBtn = doc.el("button", { id: "below-fold-static-btn" }, ["Load More"]);
  belowFoldBtn.stubRect = rect(40, 1800, 160, 44);
  // Scrolled-above static content when page is scrolled (scrollY > 0) MUST remain visible.
  doc.defaultView.scrollY = 400;
  const scrolledAboveStaticBtn = doc.el("button", { id: "above-fold-static-btn" }, ["Back To Top"]);
  scrolledAboveStaticBtn.stubRect = rect(40, -120, 140, 40);

  doc.body.appendChild(rightDrawer);
  doc.body.appendChild(leftDrawer);
  doc.body.appendChild(topBar);
  doc.body.appendChild(visibleFixedBar);
  doc.body.appendChild(belowFoldBtn);
  doc.body.appendChild(scrolledAboveStaticBtn);

  withTestDom(doc, () => {
    const view = captureEnvironmentView({ frameId: 0 });
    const ids = new Set(flatten(view.nodes).map((n) => n.attributes.elementId).filter(Boolean));

    assert.equal(ids.has("close-cart-right"), false, "right off-viewport fixed Close Cart must be excluded");
    assert.equal(ids.has("close-nav-left"), false, "left off-viewport fixed Close Menu must be excluded");
    assert.equal(ids.has("close-top-bar"), false, "above-top off-viewport fixed button must be excluded");
    assert.equal(ids.has("visible-fixed-btn"), true, "in-viewport fixed button must remain visible");
    assert.equal(ids.has("below-fold-static-btn"), true, "below-the-fold static button must remain visible");
    assert.equal(ids.has("above-fold-static-btn"), true, "scrolled static button must remain visible");

    const fullView = captureEnvironmentView({ frameId: 0, includeHidden: true });
    const fullAll = flatten(fullView.nodes);
    for (const hiddenId of ["close-cart-right", "close-nav-left", "close-top-bar"]) {
      const node = fullAll.find((n) => n.attributes.elementId === hiddenId);
      assert.equal(node?.hidden, true, `expected #${hiddenId} to be marked hidden: true under includeHidden`);
    }
  });
});
