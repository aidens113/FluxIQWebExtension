import assert from "node:assert/strict";
import test from "node:test";
import { checkEnvironmentView, environmentViewSchema, type Environment, type EnvironmentNode, type EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { buildEnvironmentViewFromSnapshot, captureEnvironmentView } from "..";
import type { DomSnapshot } from "../../types";
import { createTestDocument, withTestDom } from "./dom-harness";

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

function findAll(nodes: readonly EnvironmentNode[], pred: (n: EnvironmentNode) => boolean): EnvironmentNode[] {
  const out: EnvironmentNode[] = [];
  for (const n of nodes) {
    if (pred(n)) out.push(n);
    if (n.children) out.push(...findAll(n.children, pred));
  }
  return out;
}

function assertValidView(view: EnvironmentView): void {
  const checked = checkEnvironmentView(TEST_WEB_ENV, view);
  assert.equal(checked.ok, true, JSON.stringify(checked));
  environmentViewSchema.parse(JSON.parse(JSON.stringify(view)));
}

test("captureEnvironmentView strips style/telemetry/JSON bloat while preserving showToModel and identity attributes", () => {
  const doc = createTestDocument("https://www.amazon.test/s?k=keyboard", "Amazon Search");
  const bigDynamicImages = JSON.stringify({
    "https://m.media-amazon.test/images/I/img1.jpg": [320, 320],
    "https://m.media-amazon.test/images/I/img2.jpg": [640, 640],
    "https://m.media-amazon.test/images/I/img3.jpg": [960, 960]
  });
  const bigStateBlob = JSON.stringify({ asin: "B09KEY1234", tracking: "t".repeat(1_500) });
  const bigCustomBlob = JSON.stringify({ metrics: "m".repeat(800), experiment: "exp-42" });

  const link = doc.el("a", {
    id: "result-link-1",
    name: "product-link",
    role: "link",
    href: `/dp/B09KEY1234?tag=${"a".repeat(400)}`,
    "data-testid": "search-result-link",
    "data-asin": "B09KEY1234",
    "aria-label": "Mechanical Keyboard Pro",
    style: "display: inline-block; color: #0f1111; line-height: 24px; ".repeat(15),
    "data-csa-c-id": "csa-12345",
    "data-csa-c-content-id": "amzn1.sym.huge-token",
    "data-cel-widget": "MAIN-SEARCH_RESULTS-1",
    "data-a-state": bigStateBlob,
    "data-custom-blob": bigCustomBlob
  }, ["Mechanical Keyboard Pro"]);

  const img = doc.el("img", {
    alt: "Mechanical Keyboard photo",
    src: "data:image/png;base64," + "A".repeat(4_000),
    srcset: "https://cdn.test/1x.jpg 1x, https://cdn.test/2x.jpg 2x, https://cdn.test/3x.jpg 3x",
    sizes: "(max-width: 600px) 100vw, 320px",
    "data-a-dynamic-image": bigDynamicImages,
    "data-test-id": "result-image"
  }, []);

  const addButton = doc.el("button", {
    "data-cy": "add-to-cart",
    "data-qa": "cart-btn",
    "data-state": "ready",
    "aria-pressed": "false",
    style: "background: #ffd814; border-radius: 100px;",
    "data-gtm-click": "add_to_cart_tracking"
  }, ["Add to cart"]);

  doc.body.appendChild(doc.el("main", {}, [link, img, addButton]));

  withTestDom(doc, () => {
    const view = captureEnvironmentView({ frameId: 0 });
    assertValidView(view);
    const serialized = JSON.stringify(view);

    // None of the excluded styling, telemetry, inline binary image, or JSON blobs survive.
    assert.equal(serialized.includes("data-a-state"), false);
    assert.equal(serialized.includes("data-a-dynamic-image"), false);
    assert.equal(serialized.includes("data-csa-c-id"), false);
    assert.equal(serialized.includes("data-cel-widget"), false);
    assert.equal(serialized.includes("data-custom-blob"), false);
    assert.equal(serialized.includes("data-gtm-click"), false);
    assert.equal(serialized.includes("data:image/png;base64"), false);
    assert.equal(serialized.includes("srcset"), false);

    const nodes = findAll(view.nodes, () => true);
    const linkNode = nodes.find((n) => n.attributes.elementId === "result-link-1")!;
    assert.equal(linkNode.attributes.kind, "link");
    assert.equal(linkNode.attributes.text, "Mechanical Keyboard Pro");
    assert.equal(linkNode.attributes.testId, "search-result-link");
    assert.ok(String(linkNode.attributes.href).includes("/dp/B09KEY1234"));
    const linkAttrs = linkNode.attributes.attributes as Record<string, string>;
    assert.equal(linkAttrs["data-testid"], "search-result-link");
    assert.equal(linkAttrs["data-asin"], "B09KEY1234");
    assert.equal(linkAttrs["aria-label"], "Mechanical Keyboard Pro");
    assert.equal(linkAttrs.name, "product-link");
    assert.equal(linkAttrs.role, "link");
    assert.equal(linkAttrs.style, undefined);
    assert.equal(linkAttrs.href?.length, 256);

    const imgNode = nodes.find((n) => n.attributes.text === "Mechanical Keyboard photo")!;
    assert.equal(imgNode.attributes.testId, "result-image");
    const imgAttrs = imgNode.attributes.attributes as Record<string, string>;
    assert.equal(imgAttrs["data-test-id"], "result-image");
    assert.equal(imgAttrs.src, undefined);

    const btnNode = nodes.find((n) => n.attributes.text === "Add to cart")!;
    assert.equal(btnNode.attributes.testId, "add-to-cart");
    const btnAttrs = btnNode.attributes.attributes as Record<string, string>;
    assert.equal(btnAttrs["data-cy"], "add-to-cart");
    assert.equal(btnAttrs["data-qa"], "cart-btn");
    assert.equal(btnAttrs["data-state"], "ready");
    assert.equal(btnAttrs["aria-pressed"], "false");
    assert.equal(btnAttrs.style, undefined);
  });
});

test("buildEnvironmentViewFromSnapshot applies the same attribute sanitization to serialized descriptors", () => {
  const snapshot: DomSnapshot = {
    url: "https://www.amazon.test/s?k=keyboard",
    title: "Amazon Search",
    viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0 },
    interactiveElements: [
      {
        tagName: "button",
        selector: "#buy-now",
        text: "Buy now",
        visibleText: "Buy now",
        testId: "buy-now-btn",
        attributes: {
          "data-testid": "buy-now-btn",
          "data-state": "open",
          style: "width: 100px;",
          "data-csa-c-id": "csa-999",
          "data-a-state": JSON.stringify({ huge: "y".repeat(500) }),
          "data-token": "z".repeat(1_000)
        }
      }
    ]
  };

  const view = buildEnvironmentViewFromSnapshot(snapshot, { frameId: 0, settled: true });
  assertValidView(view);
  const btn = view.nodes[0]!;
  const attrs = btn.attributes.attributes as Record<string, string>;
  assert.equal(attrs["data-testid"], "buy-now-btn");
  assert.equal(attrs["data-state"], "open");
  assert.equal(attrs.style, undefined);
  assert.equal(attrs["data-csa-c-id"], undefined);
  assert.equal(attrs["data-a-state"], undefined);
  assert.equal(attrs["data-token"], "z".repeat(256));
});
