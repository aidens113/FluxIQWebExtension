import assert from "node:assert/strict";
import { test } from "node:test";
import { isVisuallyPainted } from "../painted";
import { loadingEvidence } from "../loading";

type Style = { display: string; visibility: string; opacity: string; overflow?: string; clip?: string; clipPath?: string };

class FakeElement {
  readonly nodeType = 1;
  readonly tagName: string;
  readonly children: FakeElement[] = [];
  parentNode: FakeElement | null = null;
  style: Style = { display: "block", visibility: "visible", opacity: "1" };
  box: { width: number; height: number; top?: number; bottom?: number; left?: number; right?: number } = { width: 240, height: 120 };
  textContent = "";
  shadowRoot: null = null;
  constructor(tagName: string, readonly attributes: Record<string, string> = {}, textContent = "") {
    this.tagName = tagName.toUpperCase();
    this.textContent = textContent;
  }
  get parentElement(): FakeElement | null {
    return this.parentNode;
  }
  get id(): string {
    return this.attributes.id ?? "";
  }
  getAttribute(name: string): string | null {
    return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name]! : null;
  }
  hasAttribute(name: string): boolean {
    return Object.prototype.hasOwnProperty.call(this.attributes, name);
  }
  matches(selector: string): boolean {
    return selector.split(",").some((part) => matchesSimple(this, part.trim()));
  }
  closest(selector: string): FakeElement | null {
    let current: FakeElement | null = this;
    while (current) {
      if (current.matches(selector)) return current;
      current = current.parentNode;
    }
    return null;
  }
  querySelectorAll(selector: string): FakeElement[] {
    const out: FakeElement[] = [];
    const visit = (node: FakeElement): void => {
      for (const child of node.children) {
        if (child.matches(selector)) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }
  getBoundingClientRect(): { width: number; height: number; top?: number; bottom?: number; left?: number; right?: number } {
    return this.box;
  }
}

function matchesSimple(element: FakeElement, raw: string): boolean {
  const notMatch = /^(.*):not\(([^)]+)\)$/u.exec(raw);
  if (notMatch) {
    return matchesSimple(element, notMatch[1]!.trim()) && !matchesSimple(element, notMatch[2]!.trim());
  }
  if (/^[a-z0-9]+$/iu.test(raw)) return element.tagName === raw.toUpperCase();
  const tagAttr = /^([a-z0-9]+)\[([\w-]+)\]$/iu.exec(raw);
  if (tagAttr) {
    return element.tagName === tagAttr[1]!.toUpperCase() && Object.prototype.hasOwnProperty.call(element.attributes, tagAttr[2]!);
  }
  const attr = /^\[([\w-]+)(?:(\*)?='([^']*)')?\]$/u.exec(raw);
  if (!attr) return false;
  const value = element.attributes[attr[1]!];
  if (value === undefined) return false;
  if (attr[3] === undefined) return true;
  return attr[2] === "*" ? value.includes(attr[3]) : value === attr[3];
}

function append(parent: FakeElement, child: FakeElement): FakeElement {
  child.parentNode = parent;
  parent.children.push(child);
  return child;
}

function withDom<T>(elements: FakeElement[], run: () => T): T {
  const root = new FakeElement("html");
  const body = append(root, new FakeElement("body"));
  for (const el of elements) append(body, el);
  const globals = globalThis as Record<string, unknown>;
  const keys = ["document", "getComputedStyle", "CSS", "HTMLElement", "HTMLInputElement", "HTMLTextAreaElement", "HTMLSelectElement", "HTMLButtonElement", "HTMLImageElement", "SVGElement", "Element", "Node"] as const;
  const saved = keys.map((k) => [k, Object.getOwnPropertyDescriptor(globals, k)] as const);
  class Dummy {}
  globals.CSS = { escape: (value: string) => value };
  globals.document = {
    readyState: "complete",
    documentElement: root,
    body,
    querySelectorAll: (selector: string) => root.querySelectorAll(selector),
    getElementById: (id: string) => root.querySelectorAll(`[id='${id}']`)[0] ?? null
  };
  globals.getComputedStyle = (fake: FakeElement) => fake.style;
  globals.HTMLElement = FakeElement;
  globals.Element = FakeElement;
  globals.Node = FakeElement;
  globals.HTMLInputElement = Dummy;
  globals.HTMLTextAreaElement = Dummy;
  globals.HTMLSelectElement = Dummy;
  globals.HTMLButtonElement = Dummy;
  globals.HTMLImageElement = Dummy;
  globals.SVGElement = Dummy;
  try {
    return run();
  } finally {
    for (const [k, desc] of saved) {
      if (desc) Object.defineProperty(globals, k, desc);
      else delete globals[k];
    }
  }
}

test("painted data-skeleton cards with aria-hidden=true and hashed classes mark the page busy", () => {
  const card = new FakeElement("div", { class: "kl-s14", "aria-hidden": "true", "data-skeleton": "" });
  const evidence = withDom([card], () => loadingEvidence());
  assert.equal(evidence.busy, true);
  assert.equal(evidence.indicators.length, 1);
  assert.equal(evidence.indicators[0]?.kind, "spinner");
});

test("data-skeleton=false or hidden/zero-size skeletons do not mark the page busy", () => {
  const off = new FakeElement("div", { "data-skeleton": "false", "aria-hidden": "true" });
  const hiddenParent = new FakeElement("div", { hidden: "" });
  append(hiddenParent, new FakeElement("div", { "data-skeleton": "", "aria-hidden": "true" }));
  const zeroBox = new FakeElement("div", { "data-loading": "true" });
  zeroBox.box = { width: 0, height: 0 };
  const evidence = withDom([off, hiddenParent, zeroBox], () => loadingEvidence());
  assert.equal(evidence.busy, false);
  assert.equal(evidence.indicators.length, 0);
});

test("data-loading, data-busy=true, data-state=loading, and data-testid skeleton mark the page busy when visually painted", () => {
  for (const attrs of [
    { "data-loading": "" },
    { "data-busy": "true", "aria-hidden": "true" },
    { "data-state": "loading" },
    { "data-testid": "team-card-skeleton", "aria-hidden": "true" }
  ]) {
    const el = new FakeElement("div", attrs);
    const { evidence, painted } = withDom([el], () => ({
      evidence: loadingEvidence(),
      painted: isVisuallyPainted(el as unknown as Element)
    }));
    assert.equal(evidence.busy, true, `expected busy for ${JSON.stringify(attrs)}`);
    assert.equal(painted, true);
  }
});

test("inactive opacity-0 ancestors, 1px sr-only clipped spinners, collapsed overflow ancestors, and off-viewport infinite-scroll spinners do not mark the page busy", () => {
  const opacityParent = new FakeElement("div");
  opacityParent.style.opacity = "0";
  append(opacityParent, new FakeElement("div", { class: "tp-yt-paper-spinner" }));

  const srSpinner = new FakeElement("span", { class: "vjs-loading-spinner" }, "Video Player is loading.");
  srSpinner.style = { display: "block", visibility: "visible", opacity: "1", overflow: "hidden", clip: "rect(0px, 0px, 0px, 0px)" };
  srSpinner.box = { width: 1, height: 1, top: 10, bottom: 11, left: 10, right: 11 };

  const collapsedParent = new FakeElement("div");
  collapsedParent.style = { display: "block", visibility: "visible", opacity: "1", overflow: "hidden" };
  collapsedParent.box = { width: 200, height: 0, top: 0, bottom: 0, left: 0, right: 200 };
  append(collapsedParent, new FakeElement("div", { class: "spinner" }));

  const belowFold = new FakeElement("div", { class: "yt-continuation-spinner" });
  belowFold.box = { width: 32, height: 32, top: 3200, bottom: 3232, left: 500, right: 532 };

  const globals = globalThis as Record<string, unknown>;
  const savedWindow = Object.getOwnPropertyDescriptor(globals, "window");
  globals.window = { innerWidth: 1280, innerHeight: 720 };
  try {
    const evidence = withDom([opacityParent, srSpinner, collapsedParent, belowFold], () => loadingEvidence());
    assert.equal(evidence.busy, false);
    assert.equal(evidence.indicators.length, 0);

    const visibleSkeleton = new FakeElement("div", { "data-skeleton": "", "aria-hidden": "true" });
    visibleSkeleton.box = { width: 240, height: 120, top: 120, bottom: 240, left: 40, right: 280 };
    const busyEvidence = withDom([visibleSkeleton], () => loadingEvidence());
    assert.equal(busyEvidence.busy, true);
    assert.equal(busyEvidence.indicators.length, 1);

    const offscreenStatus = new FakeElement("div", { role: "status" }, "Loading...");
    offscreenStatus.box = { width: 120, height: 24, top: 0, bottom: 24, left: -9999, right: -9879 };
    const offscreenEvidence = withDom([offscreenStatus], () => loadingEvidence());
    assert.equal(offscreenEvidence.busy, false);
    assert.equal(offscreenEvidence.indicators.length, 0);
  } finally {
    if (savedWindow) Object.defineProperty(globals, "window", savedWindow);
    else delete globals.window;
  }
});

test("interactive quiet painted DOM clears pendingNavigation while empty DOM or active spinner stays busy", () => {
  const article = new FakeElement("main", {}, "Apollo 11 was the American spaceflight.");
  const quietEvidence = withDom([article], () => {
    (globalThis as unknown as { document: { readyState: string } }).document.readyState = "interactive";
    return loadingEvidence();
  });
  assert.equal(quietEvidence.documentState, "interactive");
  assert.equal(quietEvidence.pendingNavigation, false);
  assert.equal(quietEvidence.busy, false);

  const emptyEvidence = withDom([], () => {
    (globalThis as unknown as { document: { readyState: string } }).document.readyState = "interactive";
    return loadingEvidence();
  });
  assert.equal(emptyEvidence.pendingNavigation, true);
  assert.equal(emptyEvidence.busy, true);

  const spinnerEvidence = withDom([article, new FakeElement("div", { class: "spinner" })], () => {
    (globalThis as unknown as { document: { readyState: string } }).document.readyState = "interactive";
    return loadingEvidence();
  });
  assert.equal(spinnerEvidence.pendingNavigation, false);
  assert.equal(spinnerEvidence.busy, true);
});

test("determinate role=progressbar and <progress value=...> are ignored while indeterminate progressbars and aria-busy=true stay busy", () => {
  const languagesBar = new FakeElement("span", { role: "progressbar", "aria-valuenow": "84.5", "aria-valuemin": "0", "aria-valuemax": "100" });
  const meterProgress = new FakeElement("progress", { value: "60", max: "100" });
  const determinateEvidence = withDom([languagesBar, meterProgress], () => loadingEvidence());
  assert.equal(determinateEvidence.busy, false);
  assert.deepEqual(determinateEvidence.indicators, []);

  const indeterminateRole = new FakeElement("div", { role: "progressbar", "aria-valuetext": "Loading" });
  const indeterminateRoleEvidence = withDom([indeterminateRole], () => loadingEvidence());
  assert.equal(indeterminateRoleEvidence.busy, true);
  assert.equal(indeterminateRoleEvidence.indicators[0]?.kind, "progressbar");

  const indeterminateProgress = new FakeElement("progress", { max: "100" });
  const indeterminateProgressEvidence = withDom([indeterminateProgress], () => loadingEvidence());
  assert.equal(indeterminateProgressEvidence.busy, true);
  assert.equal(indeterminateProgressEvidence.indicators[0]?.kind, "progressbar");

  const busyRegion = new FakeElement("section", { "aria-busy": "true" });
  const busyEvidence = withDom([languagesBar, busyRegion], () => loadingEvidence());
  assert.equal(busyEvidence.busy, true);
  assert.equal(busyEvidence.busyRegions.length, 1);
  assert.deepEqual(busyEvidence.indicators, []);
});

test("complete SPA shell with hydrating script and sparse empty DOM marks pendingNavigation busy until hydrated", () => {
  const shellScript = new FakeElement("script", { type: "module", src: "/assets/crates.js" });
  const noscript = new FakeElement("noscript", {}, "crates.io requires JavaScript to be enabled.");
  const mount = new FakeElement("div", { id: "ember-app" });

  const unhydrated = withDom([shellScript, noscript, mount], () => loadingEvidence());
  assert.equal(unhydrated.documentState, "complete");
  assert.equal(unhydrated.pendingNavigation, true);
  assert.equal(unhydrated.busy, true);

  const navLink = new FakeElement("a", { href: "/crates" }, "Browse All Crates");
  const searchBox = new FakeElement("input", { type: "search" });
  const heading = new FakeElement("h1", {}, "The Rust community crate registry — search, publish, and inspect packages.");
  const hydrated = withDom([shellScript, navLink, searchBox, heading], () => loadingEvidence());
  assert.equal(hydrated.pendingNavigation, false);
  assert.equal(hydrated.busy, false);
});

test("content-bearing loading containers, negated/idle classes, and static non-animated spinner SVGs are not reported as spinners", () => {
  const carousel = new FakeElement("div", { class: "carousel-loading" });
  append(carousel, new FakeElement("h2", {}, "Trending"));
  append(carousel, new FakeElement("a", { href: "/trending" }, "See all"));

  const heading = new FakeElement("h2", { class: "loading-title" }, "Trending");
  const link = new FakeElement("a", { class: "loader-link", href: "/all" }, "See all");
  const negated = new FakeElement("div", { class: "is-not-loading" });
  const done = new FakeElement("div", { class: "loading-done" });
  const lazy = new FakeElement("div", { class: "lazy-loading" });
  const downloader = new FakeElement("div", { class: "downloader" });
  const staticSvg = new FakeElement("svg", { class: "icon-spinner" });
  (staticSvg.style as Style & { animationName?: string }).animationName = "none";

  const evidence = withDom([carousel, heading, link, negated, done, lazy, downloader, staticSvg], () => loadingEvidence());
  assert.equal(evidence.busy, false);
  assert.deepEqual(evidence.indicators, []);

  const animatedSpinner = new FakeElement("div", { class: "spinner" });
  (animatedSpinner.style as Style & { animationName?: string; animationPlayState?: string }).animationName = "spin";
  (animatedSpinner.style as Style & { animationName?: string; animationPlayState?: string }).animationPlayState = "running";
  const busyEvidence = withDom([animatedSpinner], () => loadingEvidence());
  assert.equal(busyEvidence.busy, true);
  assert.equal(busyEvidence.indicators.length, 1);
  assert.equal(busyEvidence.indicators[0]?.kind, "spinner");
});
