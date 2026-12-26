import assert from "node:assert/strict";
import test from "node:test";
import { checkEnvironmentView, environmentViewSchema, type Environment, type EnvironmentNode, type EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import {
  buildEnvironmentViewFromSnapshot,
  captureEnvironmentView,
  isAgentOpenedLayer,
  layerOriginFor,
  markAgentOpenedLayer,
  mergeFrameEnvironmentViews,
  parseEnvironmentRef
} from "..";
import { summarizeCovering } from "../layers";
import { executeContentAction, type ContentActionDependencies } from "../../actions";
import type { BrowserActionCommand, BrowserActionResult, BrowserActionValidation, DomSnapshot } from "../../types";
import { createTestDocument, withTestDom, type TestElement } from "./dom-harness";

const TEST_WEB_ENV = {
  id: "web",
  name: "Web",
  attributes: {},
  actions: Object.fromEntries([
    "click", "hover", "type", "clear", "select", "check", "upload",
    "keypress", "scroll", "read", "read_list", "next_page", "navigate",
    "back", "tab", "dialog", "download", "wait_for_text"
  ].map((name) => [name, { description: name }]))
} as unknown as Environment;

function assertValidView(view: EnvironmentView): void {
  const checked = checkEnvironmentView(TEST_WEB_ENV, view);
  assert.equal(checked.ok, true, JSON.stringify(checked));
  environmentViewSchema.parse(JSON.parse(JSON.stringify(view)));
}

function rect(x: number, y: number, width: number, height: number) {
  return { x, y, left: x, top: y, right: x + width, bottom: y + height, width, height };
}

function findAll(nodes: readonly EnvironmentNode[], pred: (n: EnvironmentNode) => boolean): EnvironmentNode[] {
  const out: EnvironmentNode[] = [];
  for (const n of nodes) {
    if (pred(n)) out.push(n);
    if (n.children) out.push(...findAll(n.children, pred));
  }
  return out;
}

test("dialogs, covering overlay hit-tests, G24 wayOut/offer flags, and view.context headers", () => {
  const doc = createTestDocument("https://store.test/shoes", "Shoe Store");

  const statusText = doc.el("p", {}, ["42 results found"]);
  const busyBox = doc.el("div", { role: "progressbar", "aria-label": "Updating results" }, []);
  busyBox.stubRect = rect(10, 10, 100, 10);

  const buyBtn = doc.el("button", { id: "buy-now" }, ["Buy Now"]);
  buyBtn.stubRect = rect(100, 100, 120, 40);

  const consentDialog = doc.el("div", { role: "dialog", "aria-modal": "true", "aria-label": "Cookie Preferences" }, []);
  consentDialog.stubStyle = { display: "block", visibility: "visible", position: "fixed" };
  consentDialog.stubRect = rect(50, 50, 400, 300);

  const acceptBtn = doc.el("button", {}, ["Accept all cookies"]);
  acceptBtn.stubRect = rect(80, 260, 140, 36);
  const rejectBtn = doc.el("button", {}, ["Reject optional cookies"]);
  rejectBtn.stubRect = rect(240, 260, 140, 36);
  consentDialog.appendChild(doc.el("p", {}, ["We use cookies to improve your experience."]));
  consentDialog.appendChild(acceptBtn);
  consentDialog.appendChild(rejectBtn);

  doc.body.appendChild(statusText);
  doc.body.appendChild(busyBox);
  doc.body.appendChild(buyBtn);
  doc.body.appendChild(consentDialog);
  doc.selectionText = "Air Zoom";

  doc.elementFromPointFn = (x, y) => {
    if (x >= 80 && x <= 220 && y >= 260 && y <= 296) return acceptBtn;
    if (x >= 240 && x <= 380 && y >= 260 && y <= 296) return rejectBtn;
    if (x >= 50 && x <= 450 && y >= 50 && y <= 350) return consentDialog;
    return buyBtn;
  };

  withTestDom(doc, () => {
    const view = captureEnvironmentView();
    assertValidView(view);

    const all = findAll(view.nodes, () => true);
    const dlgNode = all.find((n) => n.attributes.layer === "dialog")!;
    assert.equal(dlgNode.attributes.modal, true);
    assert.equal(dlgNode.attributes.covers, 1);

    const buyNode = all.find((n) => n.attributes.elementId === "buy-now")!;
    assert.equal(buyNode.attributes.covered, true);
    assert.equal(buyNode.attributes.coveredBy, dlgNode.ref);

    const acceptNode = all.find((n) => n.attributes.text === "Accept all cookies")!;
    assert.equal(acceptNode.attributes.offer, true);
    assert.equal(acceptNode.attributes.wayOut, undefined);
    assert.equal(acceptNode.attributes.dialogName, "Cookie Preferences");

    const rejectNode = all.find((n) => n.attributes.text === "Reject optional cookies")!;
    assert.equal(rejectNode.attributes.wayOut, true);
    assert.equal(rejectNode.attributes.offer, undefined);

    assert.equal(view.settled, false);
    assert.equal(view.context?.title, "Shoe Store");
    assert.equal(view.context?.url, "https://store.test/shoes");
    assert.ok(view.context?.loading?.includes("progressbar"));
    assert.ok(view.context?.covering?.includes("covering 1 control"));
    assert.ok(view.context?.dialog?.includes("Cookie Preferences"));
    assert.equal(view.context?.selected, "Air Zoom");
    assert.equal(view.context?.resultCount, "42");
  });
});

test("shadow root walk qualifies selectors with >> hosts and disambiguates identical buttons", () => {
  const doc = createTestDocument("https://widget.test/", "Widgets");
  const consentHost = doc.el("rf-consent", {}, []);
  const consentRoot = consentHost.attachShadow({ mode: "open" });
  const consentBtn = doc.el("button", { class: "primary" }, ["Continue"]);
  consentRoot.appendChild(consentBtn);

  const assistantHost = doc.el("rf-assistant", {}, []);
  const assistantRoot = assistantHost.attachShadow({ mode: "open" });
  const assistantBtn = doc.el("button", { class: "primary" }, ["Continue"]);
  assistantRoot.appendChild(assistantBtn);
  assistantRoot.activeElement = assistantBtn;
  doc.activeElement = assistantHost;

  doc.body.appendChild(consentHost);
  doc.body.appendChild(assistantHost);

  withTestDom(doc, () => {
    const view = captureEnvironmentView();
    assertValidView(view);
    const buttons = findAll(view.nodes, (n) => n.attributes.tag === "button");
    assert.equal(buttons.length, 2);
    assert.ok(String(buttons[0]!.attributes.selector).endsWith("rf-consent >> button"));
    assert.ok(String(buttons[1]!.attributes.selector).endsWith("rf-assistant >> button"));
    assert.notEqual(buttons[0]!.attributes.selector, buttons[1]!.attributes.selector);
    assert.equal(buttons[1]!.attributes.focused, true);
  });
});

test("mergeFrameEnvironmentViews attaches child frames under frameRef, scopes refs/coveredBy, and tracks unreachable frames", () => {
  const topDoc = createTestDocument("https://news.test/", "News");
  const adFrame = topDoc.el("iframe", { id: "ad-frame", title: "Ad Content", src: "https://ads.other.test/frame" }, []);
  adFrame.contentDocument = null;
  const payFrame = topDoc.el("iframe", { id: "pay-frame", title: "Payment", src: "https://pay.other.test/checkout" }, []);
  payFrame.contentDocument = null;
  (payFrame as TestElement).frameUnavailable = true;
  topDoc.body.appendChild(adFrame);
  topDoc.body.appendChild(payFrame);

  const childDoc = createTestDocument("https://ads.other.test/frame", "Ad");
  const childBtn = childDoc.el("button", { id: "learn-more" }, ["Learn More"]);
  childBtn.stubRect = rect(10, 10, 100, 30);
  const scrim = childDoc.el("div", { class: "scrim" }, []);
  scrim.stubRect = rect(0, 0, 300, 200);
  childDoc.body.appendChild(childBtn);
  childDoc.body.appendChild(scrim);
  childDoc.elementFromPointFn = () => scrim;

  const topView = withTestDom(topDoc, () => captureEnvironmentView({ frameId: 0 }));
  const childView = withTestDom(childDoc, () => captureEnvironmentView({ document: childDoc as unknown as Document, frameId: 0 }));
  const orphanView = withTestDom(createTestDocument("https://extra.test/", "Extra"), () => {
    const d = createTestDocument("https://extra.test/", "Extra");
    d.body.appendChild(d.el("p", {}, ["Footer embed"]));
    return captureEnvironmentView({ document: d as unknown as Document, frameId: 0 });
  });

  const adNode = findAll(topView.nodes, (n) => n.attributes.elementId === "ad-frame")[0]!;
  const merged = mergeFrameEnvironmentViews(topView, [
    { frameId: 1, frameRef: adNode.ref, view: childView },
    { frameId: 2, view: orphanView }
  ]);

  assertValidView(merged);
  const attachedAd = findAll(merged.nodes, (n) => n.ref === adNode.ref)[0]!;
  assert.equal(attachedAd.attributes.unavailable, undefined);
  assert.equal(attachedAd.children?.length, 2);

  const childScrim = attachedAd.children!.find((n) => n.attributes.covers === 1)!;
  const childLearnBtn = attachedAd.children!.find((n) => n.attributes.elementId === "learn-more")!;
  assert.equal(parseEnvironmentRef(childScrim.ref)?.frameId, 1);
  assert.equal(childLearnBtn.attributes.frame, 1);
  assert.equal(childLearnBtn.attributes.coveredBy, childScrim.ref);

  const orphanParagraph = findAll(merged.nodes, (n) => n.attributes.text === "Footer embed")[0]!;
  assert.equal(orphanParagraph.attributes.frame, 2);
  assert.equal(merged.context?.frames, "1 unreachable");
});

test("buildEnvironmentViewFromSnapshot produces valid EnvironmentView with secrets, overlays, dialogs, and frames", () => {
  const snapshot: DomSnapshot = {
    url: "https://app.test/checkout?key=secret-value",
    title: "Checkout",
    viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0 },
    selectedText: "Express shipping",
    interactiveElements: [
      {
        tagName: "div",
        selector: "div.wrap",
        nodeToken: 1
      },
      {
        tagName: "input",
        selector: "#cvc",
        nodeToken: 2,
        parent: 0,
        id: "cvc",
        inputType: "text",
        sensitive: true,
        accessibleName: "Security code",
        label: "Security code",
        attributes: { id: "cvc", name: "cvc", value: "999" }
      },
      {
        tagName: "button",
        selector: "#place-order",
        nodeToken: 3,
        parent: 0,
        id: ":r9a:",
        text: "Place order",
        accessibleName: "Place order"
      },
      {
        tagName: "div",
        selector: "div.modal",
        nodeToken: 4,
        role: "dialog",
        attributes: { role: "dialog", "aria-modal": "true", "aria-label": "Confirm" }
      }
    ],
    evidence: {
      elements: { scanned: 4, candidates: 4, matched: 4, returned: 4, truncated: false, changed: 0, recentlyInteracted: 0 },
      navigation: { url: "https://app.test/checkout", origin: "https://app.test", path: "/checkout", historyLength: 1, visibility: "visible" },
      dialogs: {
        open: [{ selector: "div.modal", role: "dialog", modal: true, native: false, label: "Confirm" }],
        modal: true
      },
      overlays: {
        tested: 1,
        blockedCount: 1,
        blockers: [{ selector: "div.modal", role: "dialog", label: "Confirm", blocks: 1, blocked: ["#place-order"] }]
      },
      loading: {
        documentState: "complete",
        busy: true,
        busyRegions: ["#place-order"],
        indicators: [],
        pendingNavigation: false
      },
      unansweredFrameIds: [7]
    }
  };

  const view = buildEnvironmentViewFromSnapshot(snapshot, { frameId: 2 });
  assertValidView(view);

  assert.equal(view.settled, false);
  assert.equal(JSON.stringify(view).includes("999"), false);
  assert.equal(JSON.stringify(view).includes("secret-value"), false);

  const cvc = findAll(view.nodes, (n) => n.attributes.elementId === "cvc")[0]!;
  assert.deepEqual(cvc.secret, ["value"]);
  assert.equal(cvc.attributes.frame, 2);

  const orderBtn = findAll(view.nodes, (n) => n.attributes.text === "Place order")[0]!;
  assert.equal(orderBtn.attributes.elementId, undefined);
  assert.equal(orderBtn.attributes.covered, true);
  assert.equal(orderBtn.attributes.coveredBy, "2:4");

  assert.equal(view.context?.frames, "7 did not answer");
  assert.equal(view.context?.selected, "Express shipping");
  assert.ok(view.context?.dialog?.includes("Confirm"));
});

test("thin fixed top navbars, stray content links, and off-screen/sr-only skip links do not produce false covering layers or visible controls", () => {
  const doc = createTestDocument("https://archive.test/", "Archive");

  const skipLink = doc.el("a", { href: "#main-content", class: "skip-link" }, ["Skip to main content"]);
  skipLink.stubRect = rect(0, -40, 140, 30);

  const srSkip = doc.el("a", { href: "#content", class: "sr-only" }, ["Jump to content"]);
  (srSkip as TestElement).stubStyle = { display: "block", visibility: "visible", position: "absolute", overflowX: "hidden", overflowY: "hidden" };
  srSkip.stubRect = rect(0, 0, 1, 1);

  const navbar = doc.el("header", { role: "banner" }, [doc.el("a", { href: "/" }, ["Home"])]);
  navbar.stubStyle = { display: "block", visibility: "visible", position: "fixed" };
  navbar.stubRect = rect(0, 0, 1280, 64);

  const thinTopBar = doc.el("div", { class: "announcement" }, [doc.el("button", {}, ["Dismiss"])]);
  thinTopBar.stubStyle = { display: "block", visibility: "visible", position: "fixed" };
  thinTopBar.stubRect = rect(0, 0, 1280, 48);

  const strayLink = doc.el("a", { href: "/cond-mat" }, ["Condensed Matter"]);
  strayLink.stubRect = rect(100, 100, 180, 30);

  const targetLink = doc.el("a", { href: "/physics", id: "target-link" }, ["Physics"]);
  targetLink.stubRect = rect(100, 100, 180, 30);

  const topLink = doc.el("a", { href: "/about", id: "top-link" }, ["About"]);
  topLink.stubRect = rect(40, 20, 80, 24);

  doc.body.appendChild(skipLink);
  doc.body.appendChild(srSkip);
  doc.body.appendChild(navbar);
  doc.body.appendChild(thinTopBar);
  doc.body.appendChild(strayLink);
  doc.body.appendChild(targetLink);
  doc.body.appendChild(topLink);

  doc.elementFromPointFn = (x, y) => {
    if (y <= 64) return thinTopBar;
    if (x >= 100 && x <= 280 && y >= 100 && y <= 130) return strayLink;
    return targetLink;
  };

  withTestDom(doc, () => {
    const view = captureEnvironmentView();
    assertValidView(view);
    assert.equal(view.context?.covering, undefined);
    const all = findAll(view.nodes, () => true);
    assert.equal(all.some((n) => n.attributes.text === "Skip to main content"), false);
    assert.equal(all.some((n) => n.attributes.text === "Jump to content"), false);
    assert.equal(all.find((n) => n.attributes.elementId === "target-link")?.attributes.covered, undefined);
    assert.equal(all.find((n) => n.attributes.elementId === "top-link")?.attributes.covered, undefined);
  });
});

test("scanDocumentLayers skips elementFromPoint when no covering candidates exist or controls sit outside partial overlays", () => {
  // Case A: Ordinary page with no dialogs, pinned non-chrome layers, raised z-index overlays, or empty backdrops -> 0 hit-tests
  const plainDoc = createTestDocument("https://catalog.test/", "Catalog");
  const nav = plainDoc.el("header", { role: "banner" }, [plainDoc.el("a", { href: "/" }, ["Home"])]);
  nav.stubStyle = { display: "block", visibility: "visible", position: "fixed" };
  nav.stubRect = rect(0, 0, 1280, 56);
  const b1 = plainDoc.el("button", { id: "btn-1" }, ["Filter"]);
  b1.stubRect = rect(40, 120, 100, 32);
  const b2 = plainDoc.el("button", { id: "btn-2" }, ["Sort"]);
  b2.stubRect = rect(160, 120, 100, 32);
  plainDoc.body.appendChild(nav);
  plainDoc.body.appendChild(b1);
  plainDoc.body.appendChild(b2);

  let plainCalls = 0;
  plainDoc.elementFromPointFn = () => {
    plainCalls += 1;
    return b1;
  };
  withTestDom(plainDoc, () => {
    const view = captureEnvironmentView();
    assertValidView(view);
    assert.equal(plainCalls, 0, "expected 0 elementFromPoint calls on plain page");
    assert.equal(view.context?.covering, undefined);
  });

  // Case B: Small fixed bottom-right widget only overlaps btn-covered, skipping btn-clear
  const partialDoc = createTestDocument("https://catalog.test/items", "Items");
  const clearBtn = partialDoc.el("button", { id: "btn-clear" }, ["Add"]);
  clearBtn.stubRect = rect(40, 120, 100, 32);
  const coveredBtn = partialDoc.el("button", { id: "btn-covered" }, ["Help"]);
  coveredBtn.stubRect = rect(1100, 620, 100, 36);
  const widget = partialDoc.el("div", { id: "chat-widget" }, [partialDoc.el("button", {}, ["Chat"])]);
  widget.stubStyle = { display: "block", visibility: "visible", position: "fixed" };
  widget.stubRect = rect(1050, 580, 200, 180);
  partialDoc.body.appendChild(clearBtn);
  partialDoc.body.appendChild(coveredBtn);
  partialDoc.body.appendChild(widget);

  let partialCalls = 0;
  partialDoc.elementFromPointFn = (x, y) => {
    partialCalls += 1;
    if (x >= 1050 && y >= 580) return widget;
    return clearBtn;
  };
  withTestDom(partialDoc, () => {
    const view = captureEnvironmentView();
    assertValidView(view);
    assert.equal(partialCalls, 1, "only controls overlapping the partial fixed overlay should hit-test");
    const all = findAll(view.nodes, () => true);
    assert.equal(all.find((n) => n.attributes.elementId === "btn-clear")?.attributes.covered, undefined);
    assert.equal(all.find((n) => n.attributes.elementId === "btn-covered")?.attributes.covered, true);
  });

  // Case C: Large non-positioned center overlay (z-index: auto, area >= 25%) is still caught
  const largeDoc = createTestDocument("https://catalog.test/modal", "Modal");
  const behindBtn = largeDoc.el("button", { id: "behind" }, ["Buy"]);
  behindBtn.stubRect = rect(500, 360, 120, 40);
  const largeOverlay = largeDoc.el("div", { id: "large-overlay" }, [largeDoc.el("p", {}, ["Notice"])]);
  largeOverlay.stubStyle = { display: "block", visibility: "visible", position: "absolute" };
  largeOverlay.stubRect = rect(200, 100, 880, 600);
  largeDoc.body.appendChild(behindBtn);
  largeDoc.body.appendChild(largeOverlay);
  largeDoc.elementFromPointFn = () => largeOverlay;

  withTestDom(largeDoc, () => {
    const view = captureEnvironmentView();
    assertValidView(view);
    const all = findAll(view.nodes, () => true);
    assert.equal(all.find((n) => n.attributes.elementId === "behind")?.attributes.covered, true);
  });
});

test("markAgentOpenedLayer exposes origin=agent_opened, skips covering summary, and prunes hidden/closed layers", () => {
  let rects = [{ left: 0, top: 0, right: 300, bottom: 200, width: 300, height: 200 }];
  let hidden = false;
  let open = true;
  const dialog = {
    tagName: "DIALOG",
    isConnected: true,
    hasAttribute: (name: string) => (name === "hidden" ? hidden : name === "open" ? open : false),
    getAttribute: (name: string) => (name === "role" ? "dialog" : name === "aria-label" ? "Search" : null),
    getClientRects: () => rects
  } as unknown as Element;

  assert.equal(isAgentOpenedLayer(dialog), false);
  assert.equal(layerOriginFor(dialog), undefined);
  markAgentOpenedLayer(dialog);
  assert.equal(isAgentOpenedLayer(dialog), true);
  assert.equal(layerOriginFor(dialog), "agent_opened");
  assert.equal(summarizeCovering(new Map([[dialog, [dialog]]])), undefined);

  open = false;
  assert.equal(isAgentOpenedLayer(dialog), false);
  assert.equal(layerOriginFor(dialog), undefined);
  open = true;
  markAgentOpenedLayer(dialog);
  hidden = true;
  assert.equal(isAgentOpenedLayer(dialog), false);
  hidden = false;
  markAgentOpenedLayer(dialog);
  rects = [];
  assert.equal(isAgentOpenedLayer(dialog), false);
});

test("executeContentAction marks a structurally tied newly opened dialog as agent_opened and ignores unrelated dialogs", async (t) => {
  const scope = globalThis as unknown as Record<string, unknown>;
  const prevDoc = scope.document;
  const prevMouse = scope.MouseEvent;
  t.after(() => {
    scope.document = prevDoc;
    scope.MouseEvent = prevMouse;
  });
  scope.MouseEvent = class {
    type: string;
    constructor(type: string) {
      this.type = type;
    }
  };
  const docObj: Record<string, unknown> = {
    location: { href: "https://shop.test/" },
    defaultView: { MouseEvent: scope.MouseEvent },
    activeElement: null
  };
  const makeEl = (tag: string, attrs: Record<string, string> = {}) => {
    const el: Record<string, unknown> = {
      tagName: tag.toUpperCase(), localName: tag.toLowerCase(), isConnected: true,
      ownerDocument: docObj,
      parentElement: null, parentNode: null, childNodes: [], children: [], attributes: [],
      getAttribute: (name: string) => attrs[name] ?? null,
      hasAttribute: (name: string) => Object.prototype.hasOwnProperty.call(attrs, name),
      getClientRects: () => [{ left: 0, top: 0, right: 400, bottom: 300, width: 400, height: 300 }],
      getRootNode: () => docObj, contains: (other: unknown) => other === el,
      querySelectorAll: () => [], closest: () => null, focus: () => undefined, dispatchEvent: () => true
    };
    return el as unknown as Element;
  };
  const trigger = makeEl("button", { "aria-controls": "search-drawer", "aria-expanded": "false" });
  let drawerOpen = false;
  const searchDrawer = makeEl("div", { id: "search-drawer", role: "dialog" });
  const unrelatedPromo = makeEl("div", { id: "promo", role: "dialog" });
  docObj.body = makeEl("body");
  docObj.getElementById = (id: string) => (id === "search-drawer" && drawerOpen ? searchDrawer : null);
  docObj.querySelectorAll = (sel: string) => (sel.includes("dialog") && drawerOpen ? [searchDrawer, unrelatedPromo] : []);
  scope.document = docObj;
  const deps = {
    resolveTarget: () => ({ element: trigger, resolution: {} }),
    checkActionability: () => ({ actionable: true, point: { x: 10, y: 10 }, detail: "hit" }),
    describeElement: () => ({}), captureSnapshot: () => ({}),
    watchInPlaceEffect: () => undefined, watchRateLimitNotice: () => undefined, watchRobotCheck: () => undefined,
    watchIgnoredPress: () => undefined, watchPressAnswered: () => undefined, watchPressReadiness: () => undefined,
    failure: (action: BrowserActionCommand, error: unknown, startedAt = 0) => ({
      commandId: action.commandId, actionType: action.actionType, status: "failed", message: String(error), validation: { status: "none", reason: "err" }, startedAt, finishedAt: startedAt
    }),
    success: (action: BrowserActionCommand, startedAt: number, message: string, validation: BrowserActionValidation): BrowserActionResult => {
      drawerOpen = true;
      return { commandId: action.commandId, actionType: action.actionType, status: "succeeded", message, validation, startedAt, finishedAt: startedAt };
    }
  } as unknown as ContentActionDependencies;

  const result = await executeContentAction({ commandId: "open-search", actionType: "web.dom.click", selector: "button", timeoutMs: 400 }, deps);
  assert.equal(result.status, "succeeded");
  assert.equal(layerOriginFor(searchDrawer), "agent_opened");
  assert.equal(layerOriginFor(unrelatedPromo), undefined, "unrelated promo dialog must never be marked agent_opened");
});
