import assert from "node:assert/strict";
import test from "node:test";
import { captureEnvironmentView } from "../..";
import { buildViewContext } from "../../context";
import { createTestDocument, withTestDom, type TestElement } from "../../tests/dom-harness";
import { extractVerifiedSideChannel, normalizeTitleKey } from "../index";

function addJsonLd(doc: ReturnType<typeof createTestDocument>, payload: unknown, type = "application/ld+json"): TestElement {
  const raw = typeof payload === "string" ? payload : JSON.stringify(payload);
  const script = doc.el("script", { type }, [raw]);
  doc.documentElement.appendChild(script);
  return script;
}

function addMeta(doc: ReturnType<typeof createTestDocument>, attr: "property" | "name", key: string, content: string): TestElement {
  const meta = doc.el("meta", { [attr]: key, content }, []);
  doc.documentElement.appendChild(meta);
  return meta;
}

test("extractVerifiedSideChannel parses Product JSON-LD in @graph, resolves @id refs, and surfaces concise view.context keys", () => {
  const doc = createTestDocument("https://shop.test/products/kestrel-kettle", "Kestrel Kettle - Store");
  doc.body.appendChild(doc.el("h1", {}, ["Kestrel Stainless Kettle"]));
  doc.documentElement.appendChild(doc.el("link", { rel: "prev next", href: "/products?page=2&token=secret999" }, []));
  addJsonLd(doc, {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@id": "#offer-1",
        "@type": "Offer",
        price: 49.99,
        priceCurrency: "USD",
        availability: "https://schema.org/InStock"
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: []
      },
      {
        "@type": "Product",
        name: "Kestrel Stainless Kettle",
        brand: { "@type": "Brand", name: "Kestrel" },
        sku: "KK-100",
        url: "/products/kestrel-kettle/",
        offers: { "@id": "#offer-1" },
        aggregateRating: { "@type": "AggregateRating", ratingValue: 4.8, reviewCount: 124 },
        email: "seller@shop.test",
        telephone: "+1-555-0100",
        address: "123 Private Way",
        password: "hidden-password",
        review: [{ author: { name: "Alice", email: "alice@example.com" } }]
      }
    ]
  });

  withTestDom(doc, () => {
    const sc = extractVerifiedSideChannel(doc as unknown as Document);
    assert.equal(sc.pageEntityType, "Product");
    assert.equal(sc.nextUrl, "https://shop.test/products?page=2&token=%28withheld%29");
    assert.deepEqual(sc.pageProduct, {
      title: "Kestrel Stainless Kettle",
      brand: "Kestrel",
      price: "49.99",
      currency: "USD",
      availability: "InStock",
      rating: "4.8",
      reviewCount: "124",
      sku: "KK-100",
      url: "https://shop.test/products/kestrel-kettle/"
    });

    const serialized = JSON.stringify(sc);
    assert.equal(serialized.includes("seller@shop.test"), false);
    assert.equal(serialized.includes("alice@example.com"), false);
    assert.equal(serialized.includes("555-0100"), false);
    assert.equal(serialized.includes("123 Private Way"), false);
    assert.equal(serialized.includes("hidden-password"), false);
    assert.equal(serialized.includes("secret999"), false);

    const view = captureEnvironmentView({ frameId: 0 });
    assert.equal(view.context?.entityType, "Product");
    assert.equal(view.context?.nextUrl, "https://shop.test/products?page=2&token=%28withheld%29");
    assert.equal(view.context?.productPrice, "49.99 USD");
    assert.equal(view.context?.productBrand, "Kestrel");
    assert.equal(view.context?.productAvailability, "InStock");
    assert.equal(view.context?.productRating, "4.8 (124)");
  });
});

test("SPA staleness guard rejects mismatched SSR Product JSON-LD, same-brand sibling routes, hidden h1 matches, and stale meta", () => {
  // 1. Completely stale SSR Product after client-side route transition.
  const staleDoc = createTestDocument("https://shop.test/products/winter-jacket", "Winter Jacket");
  staleDoc.body.appendChild(staleDoc.el("h1", {}, ["Winter Jacket"]));
  const hiddenOld = staleDoc.el("h1", { "aria-hidden": "true" }, ["Running Shoes"]);
  staleDoc.body.appendChild(hiddenOld);
  addJsonLd(staleDoc, {
    "@context": "https://schema.org",
    "@type": "Product",
    name: "Running Shoes",
    sku: "SHOE-1",
    url: "https://shop.test/products/running-shoes",
    brand: "RunnerCo",
    offers: { "@type": "Offer", price: "99.00", priceCurrency: "USD", availability: "https://schema.org/InStock" }
  });
  addMeta(staleDoc, "property", "og:title", "Running Shoes");
  addMeta(staleDoc, "property", "og:type", "product");
  addMeta(staleDoc, "property", "product:price:amount", "99.00");
  addMeta(staleDoc, "property", "product:price:currency", "USD");

  withTestDom(staleDoc, () => {
    const sc = extractVerifiedSideChannel(staleDoc as unknown as Document);
    assert.equal(sc.pageProduct, undefined);
    assert.equal(sc.pageEntityType, undefined);
    const ctx = buildViewContext(staleDoc as unknown as Document, { resultCountTextNodes: [] });
    assert.equal(ctx?.entityType, undefined);
    assert.equal(ctx?.productPrice, undefined);
    assert.equal(ctx?.productBrand, undefined);
    assert.equal(ctx?.productAvailability, undefined);
    assert.equal(ctx?.productRating, undefined);
  });

  // 2. Same-brand stale sibling route SSR Product ("Acme Running Shoes" vs "Acme Winter Jacket").
  const siblingDoc = createTestDocument("https://shop.test/products/acme-winter-jacket", "Acme Winter Jacket");
  siblingDoc.body.appendChild(siblingDoc.el("h1", {}, ["Acme Winter Jacket"]));
  addJsonLd(siblingDoc, {
    "@context": "https://schema.org",
    "@type": "Product",
    name: "Acme Running Shoes",
    url: "https://shop.test/products/acme-running-shoes",
    brand: "Acme",
    offers: { "@type": "Offer", price: "120.00", priceCurrency: "USD" }
  });

  withTestDom(siblingDoc, () => {
    const sc = extractVerifiedSideChannel(siblingDoc as unknown as Document);
    assert.equal(sc.pageProduct, undefined);
    assert.equal(sc.pageEntityType, undefined);
  });

  // 3. Orphan product:* meta without og:title or verified JSON-LD must not fuse.
  const orphanDoc = createTestDocument("https://shop.test/cart", "Cart");
  orphanDoc.body.appendChild(orphanDoc.el("h1", {}, ["Shopping Cart"]));
  addMeta(orphanDoc, "property", "product:price:amount", "19.99");
  addMeta(orphanDoc, "property", "product:availability", "in stock");

  withTestDom(orphanDoc, () => {
    const sc = extractVerifiedSideChannel(orphanDoc as unknown as Document);
    assert.equal(sc.pageProduct, undefined);
    assert.equal(sc.pageEntityType, undefined);
  });
});

test("SPA staleness guard accepts active Product via SKU in pathname, canonical URL alias, or OpenGraph fallback", () => {
  // SKU match when title is generic.
  const skuDoc = createTestDocument("https://shop.test/item/sku-8842", "Catalog Item");
  addJsonLd(skuDoc, {
    "@type": "Product",
    name: "Stainless Kettle",
    sku: "SKU-8842",
    offers: { "@type": "AggregateOffer", lowPrice: "45.00", priceCurrency: "GBP", availability: "https://schema.org/OutOfStock" }
  });
  withTestDom(skuDoc, () => {
    const sc = extractVerifiedSideChannel(skuDoc as unknown as Document);
    assert.equal(sc.pageEntityType, "Product");
    assert.equal(sc.pageProduct?.sku, "SKU-8842");
    assert.equal(sc.pageProduct?.price, "45.00");
    assert.equal(sc.pageProduct?.currency, "GBP");
    assert.equal(sc.pageProduct?.availability, "OutOfStock");
  });

  // Canonical URL alias with full token overlap.
  const aliasDoc = createTestDocument("https://shop.test/p/12345", "Acme Running Shoes - Store");
  aliasDoc.body.appendChild(aliasDoc.el("h1", {}, ["Acme Running Shoes"]));
  addJsonLd(aliasDoc, [
    {
      "@type": "Product",
      name: "Stale Other Boot",
      url: "https://shop.test/products/stale-other-boot",
      offers: { "@type": "Offer", price: "200.00" }
    },
    {
      "@type": "Product",
      name: "Acme Running Shoes",
      url: "https://shop.test/products/acme-running-shoes",
      offers: { "@type": "Offer", price: "89.95", priceCurrency: "USD" }
    }
  ]);
  withTestDom(aliasDoc, () => {
    const sc = extractVerifiedSideChannel(aliasDoc as unknown as Document);
    assert.equal(sc.pageProduct?.title, "Acme Running Shoes");
    assert.equal(sc.pageProduct?.price, "89.95");
  });

  // OpenGraph/product:* fallback when no JSON-LD exists and og:title matches page.
  const ogDoc = createTestDocument("https://shop.test/p/mug", "Ceramic Mug");
  ogDoc.body.appendChild(ogDoc.el("h1", {}, ["Ceramic Travel Mug"]));
  addMeta(ogDoc, "property", "og:title", "Ceramic Travel Mug");
  addMeta(ogDoc, "property", "product:price:amount", "14.50");
  addMeta(ogDoc, "property", "product:price:currency", "EUR");
  addMeta(ogDoc, "name", "product:availability", "InStock");
  addMeta(ogDoc, "property", "product:brand", "Kiln");
  withTestDom(ogDoc, () => {
    const sc = extractVerifiedSideChannel(ogDoc as unknown as Document);
    assert.equal(sc.pageEntityType, "Product");
    assert.deepEqual(sc.pageProduct, {
      title: "Ceramic Travel Mug",
      brand: "Kiln",
      price: "14.50",
      currency: "EUR",
      availability: "InStock"
    });
  });

  // Stale og:title meta must NOT leak into a verified JSON-LD product.
  const mixedDoc = createTestDocument("https://shop.test/products/desk-lamp", "Desk Lamp");
  mixedDoc.body.appendChild(mixedDoc.el("h1", {}, ["Desk Lamp"]));
  addJsonLd(mixedDoc, {
    "@type": "Product",
    name: "Desk Lamp",
    offers: { "@type": "Offer", price: "39.00", priceCurrency: "USD" }
  });
  addMeta(mixedDoc, "property", "og:title", "Floor Rug");
  addMeta(mixedDoc, "property", "product:brand", "WrongBrand");
  addMeta(mixedDoc, "property", "product:availability", "Discontinued");
  withTestDom(mixedDoc, () => {
    const sc = extractVerifiedSideChannel(mixedDoc as unknown as Document);
    assert.equal(sc.pageProduct?.title, "Desk Lamp");
    assert.equal(sc.pageProduct?.brand, undefined);
    assert.equal(sc.pageProduct?.availability, undefined);
  });
});

test("malformed JSON-LD, unsafe links, and PII inside scalar strings are safely dropped without losing valid blocks", () => {
  const doc = createTestDocument("https://shop.test/products/widget-pro", "Widget Pro");
  doc.body.appendChild(doc.el("h1", {}, ["Widget Pro"]));
  doc.documentElement.appendChild(doc.el("link", { rel: "next", href: "javascript:alert(1)" }, []));
  doc.documentElement.appendChild(doc.el("link", { rel: "next", href: "https://user:pass@shop.test/p/2" }, []));
  doc.documentElement.appendChild(doc.el("link", { rel: "next", href: "/products?page=2" }, []));
  addJsonLd(doc, "{ malformed json");
  addJsonLd(doc, {
    "@type": "Product",
    name: "Widget Pro",
    brand: "contact@shop.test",
    sku: "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NSJ9.signature1234",
    url: "https://user:pass@shop.test/products/widget-pro",
    offers: { "@type": "Offer", price: "12.00", priceCurrency: "USD" }
  }, "application/ld+json; charset=utf-8");

  withTestDom(doc, () => {
    const sc = extractVerifiedSideChannel(doc as unknown as Document);
    assert.equal(sc.pageEntityType, "Product");
    assert.equal(sc.pageProduct?.title, "Widget Pro");
    assert.equal(sc.pageProduct?.brand, undefined);
    assert.equal(sc.pageProduct?.sku, undefined);
    assert.equal(sc.pageProduct?.url, undefined);
    assert.equal(sc.nextUrl, "https://shop.test/products?page=2");
  });
});

test("ItemList verification filters stale entries and avoids query-path collisions in byHref and byNormalizedTitle", () => {
  const doc = createTestDocument("https://shop.test/search?q=audio", "Audio Search");
  doc.body.appendChild(doc.el("a", { href: "/p/headphones" }, ["Studio Headphones"]));
  doc.body.appendChild(doc.el("h2", {}, ["USB Condenser Mic"]));
  doc.body.appendChild(doc.el("a", { href: "/variant?id=1" }, ["Speaker One"]));
  doc.body.appendChild(doc.el("a", { href: "/variant?id=2" }, ["Speaker Two"]));

  addJsonLd(doc, {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        item: {
          "@type": "Product",
          name: "Studio Headphones",
          url: "/p/headphones",
          brand: "SoundLab",
          sku: "SL-1",
          offers: { "@type": "Offer", price: "199.00", priceCurrency: "USD", availability: "https://schema.org/InStock" },
          aggregateRating: { ratingValue: "4.6" }
        }
      },
      {
        "@type": "ListItem",
        position: 2,
        item: {
          "@type": "Product",
          name: "USB Condenser Mic",
          brand: "WaveTech",
          sku: "WT-9",
          offers: { "@type": "Offer", price: "79.00", priceCurrency: "USD", availability: "https://schema.org/PreOrder" }
        }
      },
      {
        "@type": "ListItem",
        position: 3,
        item: {
          "@type": "Product",
          name: "Speaker One",
          url: "/variant?id=1",
          brand: "AmpA",
          offers: { "@type": "Offer", price: "50.00", priceCurrency: "USD" }
        }
      },
      {
        "@type": "ListItem",
        position: 4,
        item: {
          "@type": "Product",
          name: "Speaker Two",
          url: "/variant?id=2",
          brand: "AmpB",
          offers: { "@type": "Offer", price: "80.00", priceCurrency: "USD" }
        }
      },
      {
        "@type": "ListItem",
        position: 5,
        item: {
          "@type": "Product",
          name: "Stale Unrendered Toaster",
          url: "/p/old-toaster",
          brand: "KitchenOld",
          offers: { "@type": "Offer", price: "29.00", priceCurrency: "USD" }
        }
      }
    ]
  });

  withTestDom(doc, () => {
    const sc = extractVerifiedSideChannel(doc as unknown as Document);
    assert.equal(sc.pageEntityType, "ItemList");
    assert.equal(sc.itemListEntities.length, 4);
    assert.equal(sc.byNormalizedTitle.has(normalizeTitleKey("Stale Unrendered Toaster")), false);
    assert.equal(sc.byHref.has("/variant"), false);
    assert.equal(sc.byHref.get("/p/headphones")?.brand, "SoundLab");
    assert.equal(sc.byHref.get("https://shop.test/p/headphones")?.sku, "SL-1");
    assert.equal(sc.byHref.get("https://shop.test/variant?id=1")?.brand, "AmpA");
    assert.equal(sc.byHref.get("https://shop.test/variant?id=2")?.brand, "AmpB");
    assert.equal(sc.byHref.get("https://shop.test/variant?id=999"), undefined);
    assert.equal(sc.byNormalizedTitle.get(normalizeTitleKey("  usb  condenser-mic! "))?.price, "79.00");
    assert.equal(sc.byNormalizedTitle.get(normalizeTitleKey("USB Condenser Mic"))?.availability, "PreOrder");
  });
});

test("extractVerifiedSideChannel handles minimal documents without querySelectorAll", () => {
  const sc = extractVerifiedSideChannel({ title: "Minimal" } as unknown as Document);
  assert.equal(sc.pageEntityType, undefined);
  assert.equal(sc.pageProduct, undefined);
  assert.deepEqual(sc.itemListEntities, []);
  assert.equal(sc.nextUrl, undefined);
  assert.equal(sc.byHref.size, 0);
  assert.equal(sc.byNormalizedTitle.size, 0);
});
