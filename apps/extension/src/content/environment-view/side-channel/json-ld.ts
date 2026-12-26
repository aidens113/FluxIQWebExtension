import { screenContextUrl } from "../address";

const MAX_JSON_LD_SCRIPTS = 32;
const MAX_JSON_LD_BYTES = 262_144;
const MAX_JSON_LD_DEPTH = 16;
const MAX_JSON_LD_NODES = 2_000;
const MAX_JSON_LD_ENTITIES = 200;
const MAX_SCALAR_LENGTH = 240;
const MAX_PRICE_LENGTH = 40;
const MIN_SKU_MATCH_LENGTH = 3;

const JSON_LD_TYPE_PATTERN = /^\s*application\/ld\+json(?:\s*;|$)/iu;
const SCHEMA_PREFIX_PATTERN = /^https?:\/\/schema\.org\//iu;
const UNSAFE_SCHEME_PATTERN = /^(?:javascript|data|blob|vbscript|file):/iu;
const EMAIL_PATTERN = /\b[^\s@]+@[^\s@]+\.[^\s@]{2,}\b/u;
const BEARER_OR_JWT_PATTERN = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}\b/u;
const CURRENCY_TOKEN_PATTERN = /^[A-Za-z]{3}$/u;
const AVAILABILITY_TOKEN_PATTERN = /^[A-Za-z][A-Za-z0-9_\s-]{0,40}$/u;
const GENERIC_TOKENS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "buy", "by", "catalog", "catalogue",
  "com", "de", "detail", "details", "dp", "en", "es", "for", "fr", "from", "gp",
  "has", "have", "home", "html", "in", "index", "is", "it", "item", "items",
  "new", "of", "on", "online", "or", "page", "pd", "php", "product", "products",
  "sale", "shop", "store", "that", "the", "this", "to", "uk", "us", "with"
]);

export type VerifiedProductSummary = {
  readonly title?: string | undefined;
  readonly brand?: string | undefined;
  readonly price?: string | undefined;
  readonly currency?: string | undefined;
  readonly availability?: string | undefined;
  readonly rating?: string | undefined;
  readonly reviewCount?: string | undefined;
  readonly sku?: string | undefined;
  readonly url?: string | undefined;
};

export type VerifiedSideChannelSummary = {
  readonly pageEntityType?: string | undefined;
  readonly pageProduct?: VerifiedProductSummary | undefined;
  readonly itemListEntities: readonly VerifiedProductSummary[];
  readonly nextUrl?: string | undefined;
  readonly byHref: ReadonlyMap<string, VerifiedProductSummary>;
  readonly byNormalizedTitle: ReadonlyMap<string, VerifiedProductSummary>;
};

type JsonObject = Record<string, unknown>;
type OfferSummary = { price?: string; currency?: string; availability?: string };
type ParsedCandidates = {
  readonly products: VerifiedProductSummary[];
  readonly itemListProducts: VerifiedProductSummary[];
  hasItemList: boolean;
  hasBreadcrumbList: boolean;
};
type PageSignals = {
  readonly baseUrl: string | undefined;
  readonly baseOrigin: string | undefined;
  readonly pathname: string;
  readonly titleText: string;
  readonly h1Text: string;
  readonly h1Tokens: ReadonlySet<string>;
  readonly pageTokens: ReadonlySet<string>;
  readonly visibleHrefs: ReadonlySet<string>;
  readonly visiblePaths: ReadonlySet<string>;
  readonly visibleTitles: ReadonlySet<string>;
  readonly visibleTokenSets: ReadonlyArray<ReadonlySet<string>>;
};
type MetaProductCandidate = {
  title?: string | undefined;
  ogType?: string | undefined;
  price?: string | undefined;
  currency?: string | undefined;
  availability?: string | undefined;
  brand?: string | undefined;
};

/** Normalizes a product/item title into a stable lookup key. */
export function normalizeTitleKey(raw: string): string {
  return raw.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/**
 * Extracts schema.org JSON-LD, OpenGraph/product meta tags, and `<link rel="next">`
 * using an allowlist of non-PII catalog fields, rejecting entities that fail SPA
 * staleness verification against the live title, visible `<h1>`, pathname, or
 * rendered catalog links/headings.
 */
export function extractVerifiedSideChannel(doc: Document): VerifiedSideChannelSummary {
  if (!doc || typeof doc.querySelectorAll !== "function") {
    return { itemListEntities: [], byHref: new Map(), byNormalizedTitle: new Map() };
  }
  const signals = collectPageSignals(doc);
  const candidates = parseAllJsonLd(doc, signals.baseUrl);
  const meta = readProductMeta(doc);
  const nextUrl = readNextLinkUrl(doc, signals.baseUrl);
  const pageProduct = resolveVerifiedPageProduct(candidates.products, meta, signals);
  const itemListEntities = candidates.itemListProducts.filter((item) => isItemListEntityVisible(item, signals));

  const byHref = new Map<string, VerifiedProductSummary>();
  const ambiguousPaths = new Set<string>();
  const byNormalizedTitle = new Map<string, VerifiedProductSummary>();
  if (pageProduct) indexVerifiedEntity(pageProduct, signals.baseUrl, byHref, ambiguousPaths, byNormalizedTitle);
  for (const entity of itemListEntities) {
    indexVerifiedEntity(entity, signals.baseUrl, byHref, ambiguousPaths, byNormalizedTitle);
  }

  const pageEntityType = pageProduct
    ? "Product"
    : itemListEntities.length > 0 || (candidates.hasItemList && candidates.itemListProducts.length === 0)
      ? "ItemList"
      : candidates.hasBreadcrumbList
        ? "BreadcrumbList"
        : undefined;

  return {
    ...(pageEntityType ? { pageEntityType } : {}),
    ...(pageProduct ? { pageProduct } : {}),
    itemListEntities,
    ...(nextUrl ? { nextUrl } : {}),
    byHref,
    byNormalizedTitle
  };
}

function parseAllJsonLd(doc: Document, baseUrl: string | undefined): ParsedCandidates {
  const candidates: ParsedCandidates = { products: [], itemListProducts: [], hasItemList: false, hasBreadcrumbList: false };
  const scripts = Array.from(doc.querySelectorAll("script[type]"));
  const roots: unknown[] = [];

  for (let i = 0; i < scripts.length && roots.length < MAX_JSON_LD_SCRIPTS; i += 1) {
    const script = scripts[i]!;
    if (!JSON_LD_TYPE_PATTERN.test(script.getAttribute("type") ?? "")) continue;
    const raw = script.textContent ?? "";
    if (!raw.trim() || raw.length > MAX_JSON_LD_BYTES) continue;
    const parsed = safeJsonParse(raw);
    if (parsed !== undefined) roots.push(parsed);
  }

  const byId = new Map<string, JsonObject>();
  const indexBudget = { remaining: MAX_JSON_LD_NODES };
  for (const root of roots) collectIdIndex(root, byId, 0, indexBudget);

  const walkBudget = { remaining: MAX_JSON_LD_NODES };
  const active = new Set<object>();
  for (const root of roots) {
    if (walkBudget.remaining <= 0) break;
    walkJsonLdValue(root, byId, candidates, baseUrl, 0, walkBudget, active);
  }
  return candidates;
}

function safeJsonParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch (error) {
    if (error instanceof SyntaxError) return undefined;
    throw error;
  }
}

function collectIdIndex(value: unknown, byId: Map<string, JsonObject>, depth: number, budget: { remaining: number }): void {
  if (depth > MAX_JSON_LD_DEPTH || budget.remaining <= 0 || value === null || typeof value !== "object") return;
  budget.remaining -= 1;
  if (Array.isArray(value)) {
    for (const item of value) {
      if (budget.remaining <= 0) break;
      collectIdIndex(item, byId, depth + 1, budget);
    }
    return;
  }
  const obj = value as JsonObject;
  const id = typeof obj["@id"] === "string" ? obj["@id"].trim() : "";
  if (id && Object.keys(obj).length > 1 && !byId.has(id)) byId.set(id, obj);
  for (const nested of Object.values(obj)) {
    if (budget.remaining <= 0) break;
    if (nested !== null && typeof nested === "object") collectIdIndex(nested, byId, depth + 1, budget);
  }
}

function walkJsonLdValue(
  value: unknown,
  byId: Map<string, JsonObject>,
  out: ParsedCandidates,
  baseUrl: string | undefined,
  depth: number,
  budget: { remaining: number },
  active: Set<object>
): void {
  if (depth > MAX_JSON_LD_DEPTH || budget.remaining <= 0 || value === null || typeof value !== "object" || active.has(value)) return;
  budget.remaining -= 1;
  active.add(value);
  try {
    if (Array.isArray(value)) {
      for (const entry of value) {
        if (budget.remaining <= 0) break;
        walkJsonLdValue(entry, byId, out, baseUrl, depth + 1, budget, active);
      }
      return;
    }
    const obj = dereferenceObject(value as JsonObject, byId);
    const types = readSchemaTypes(obj);
    if (types.has("BreadcrumbList")) out.hasBreadcrumbList = true;
    if (types.has("ItemList")) {
      out.hasItemList = true;
      extractItemListEntries(obj, byId, out.itemListProducts, baseUrl, depth + 1, budget);
    }
    if (isProductType(types, true)) {
      const product = extractProductSummary(obj, byId, baseUrl);
      if (product) out.products.push(product);
    }
    if (obj["@graph"] !== undefined) walkJsonLdValue(obj["@graph"], byId, out, baseUrl, depth + 1, budget, active);
    if (obj.mainEntity !== undefined && typeof obj.mainEntity === "object") {
      walkJsonLdValue(obj.mainEntity, byId, out, baseUrl, depth + 1, budget, active);
    }
  } finally {
    active.delete(value);
  }
}

function extractItemListEntries(
  listObj: JsonObject,
  byId: Map<string, JsonObject>,
  target: VerifiedProductSummary[],
  baseUrl: string | undefined,
  depth: number,
  budget: { remaining: number }
): void {
  if (depth > MAX_JSON_LD_DEPTH || budget.remaining <= 0) return;
  const raw = listObj.itemListElement;
  const elements = Array.isArray(raw) ? raw : raw ? [raw] : [];
  for (const rawEntry of elements) {
    if (target.length >= MAX_JSON_LD_ENTITIES || budget.remaining <= 0) break;
    budget.remaining -= 1;
    if (rawEntry === null || typeof rawEntry !== "object") continue;
    const entry = dereferenceObject(rawEntry as JsonObject, byId);
    const itemValue = entry.item;
    if (typeof itemValue === "string") {
      const url = sanitizePublicUrl(itemValue, baseUrl);
      const title = sanitizeText(entry.name, MAX_SCALAR_LENGTH);
      if (title || url) target.push({ ...(title ? { title } : {}), ...(url ? { url } : {}) });
      continue;
    }
    const candidate = itemValue && typeof itemValue === "object" && !Array.isArray(itemValue)
      ? dereferenceObject(itemValue as JsonObject, byId)
      : entry;
    if (isProductType(readSchemaTypes(candidate), false) || readSchemaTypes(entry).has("ListItem")) {
      const summary = extractProductSummary(candidate, byId, baseUrl, entry);
      if (summary) target.push(summary);
    }
  }
}

function extractProductSummary(
  obj: JsonObject,
  byId: Map<string, JsonObject>,
  baseUrl: string | undefined,
  fallbackEntry?: JsonObject
): VerifiedProductSummary | undefined {
  const title = sanitizeText(obj.name, MAX_SCALAR_LENGTH) ?? sanitizeText(fallbackEntry?.name, MAX_SCALAR_LENGTH);
  const brand = readBrand(obj.brand);
  const offer = readBestOffer(obj.offers, obj.hasVariant, byId);
  const rating = readAggregateRating(obj.aggregateRating);
  const sku = sanitizeText(obj.sku, MAX_SCALAR_LENGTH);
  const rawUrl = typeof obj.url === "string"
    ? obj.url
    : typeof fallbackEntry?.url === "string"
      ? fallbackEntry.url
      : typeof obj["@id"] === "string" && /^https?:\/\//iu.test(obj["@id"])
        ? obj["@id"]
        : undefined;
  const url = sanitizePublicUrl(rawUrl, baseUrl);
  if (!title && !brand && !offer.price && !offer.availability && !rating.rating && !sku && !url) return undefined;
  return {
    ...(title ? { title } : {}),
    ...(brand ? { brand } : {}),
    ...(offer.price ? { price: offer.price } : {}),
    ...(offer.currency ? { currency: offer.currency } : {}),
    ...(offer.availability ? { availability: offer.availability } : {}),
    ...(rating.rating ? { rating: rating.rating } : {}),
    ...(rating.reviewCount ? { reviewCount: rating.reviewCount } : {}),
    ...(sku ? { sku } : {}),
    ...(url ? { url } : {})
  };
}

function readBrand(raw: unknown): string | undefined {
  if (typeof raw === "string") return sanitizeText(raw, MAX_SCALAR_LENGTH);
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const parsed = readBrand(item);
      if (parsed) return parsed;
    }
    return undefined;
  }
  return raw && typeof raw === "object" ? sanitizeText((raw as JsonObject).name, MAX_SCALAR_LENGTH) : undefined;
}

function readBestOffer(rawOffers: unknown, rawVariants: unknown, byId: Map<string, JsonObject>): OfferSummary {
  const offers = collectOfferObjects(rawOffers, byId);
  if (offers.length === 0 && Array.isArray(rawVariants)) {
    for (const variant of rawVariants) {
      if (variant && typeof variant === "object" && !Array.isArray(variant)) {
        offers.push(...collectOfferObjects(dereferenceObject(variant as JsonObject, byId).offers, byId));
      }
      if (offers.length > 0) break;
    }
  }
  let fallback: OfferSummary | undefined;
  for (const offer of offers) {
    const price = sanitizePrice(offer.price ?? offer.lowPrice ?? offer.highPrice);
    const currency = sanitizeCurrency(offer.priceCurrency);
    const availability = sanitizeAvailability(offer.availability);
    if (!price && !availability && !currency) continue;
    const parsed: OfferSummary = {
      ...(price ? { price } : {}),
      ...(currency ? { currency } : {}),
      ...(availability ? { availability } : {})
    };
    if (price && availability && /in.?stock/iu.test(availability)) return parsed;
    if (!fallback || (!fallback.price && price)) fallback = parsed;
  }
  return fallback ?? {};
}

function collectOfferObjects(raw: unknown, byId: Map<string, JsonObject>): JsonObject[] {
  if (!raw || typeof raw !== "object") return [];
  const items = Array.isArray(raw) ? raw : [raw];
  const out: JsonObject[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = dereferenceObject(item as JsonObject, byId);
    out.push(obj);
    if (Array.isArray(obj.offers)) {
      for (const nested of obj.offers) {
        if (nested && typeof nested === "object" && !Array.isArray(nested)) out.push(dereferenceObject(nested as JsonObject, byId));
      }
    }
  }
  return out;
}

function readAggregateRating(raw: unknown): { rating?: string; reviewCount?: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const obj = raw as JsonObject;
  const rating = sanitizeNumericString(obj.ratingValue);
  const reviewCount = sanitizeNumericString(obj.reviewCount ?? obj.ratingCount);
  return { ...(rating ? { rating } : {}), ...(reviewCount ? { reviewCount } : {}) };
}

function dereferenceObject(obj: JsonObject, byId: Map<string, JsonObject>): JsonObject {
  const id = typeof obj["@id"] === "string" ? obj["@id"].trim() : "";
  return id && Object.keys(obj).length === 1 ? (byId.get(id) ?? obj) : obj;
}

function readSchemaTypes(obj: JsonObject): Set<string> {
  const raw = obj["@type"];
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : [];
  const out = new Set<string>();
  for (const item of list) {
    if (typeof item !== "string") continue;
    const cleaned = item.trim().replace(SCHEMA_PREFIX_PATTERN, "");
    if (cleaned) out.add(cleaned);
  }
  return out;
}

function isProductType(types: ReadonlySet<string>, includeGroup: boolean): boolean {
  return types.has("Product")
    || types.has("IndividualProduct")
    || types.has("ProductModel")
    || (includeGroup && types.has("ProductGroup"));
}

function readProductMeta(doc: Document): MetaProductCandidate {
  const meta: MetaProductCandidate = {};
  for (const el of Array.from(doc.querySelectorAll("meta[property], meta[name]"))) {
    const key = (el.getAttribute("property") ?? el.getAttribute("name") ?? "").trim().toLowerCase();
    const content = el.getAttribute("content") ?? "";
    if (!content.trim()) continue;
    if (key === "og:title") meta.title ??= sanitizeText(content, MAX_SCALAR_LENGTH);
    else if (key === "og:type") meta.ogType ??= sanitizeText(content, MAX_SCALAR_LENGTH)?.toLowerCase();
    else if (key === "product:price:amount" || key === "og:price:amount") meta.price ??= sanitizePrice(content);
    else if (key === "product:price:currency" || key === "og:price:currency") meta.currency ??= sanitizeCurrency(content);
    else if (key === "product:availability" || key === "og:availability") meta.availability ??= sanitizeAvailability(content);
    else if (key === "product:brand") meta.brand ??= sanitizeText(content, MAX_SCALAR_LENGTH);
  }
  return meta;
}

function readNextLinkUrl(doc: Document, baseUrl: string | undefined): string | undefined {
  for (const el of Array.from(doc.querySelectorAll("link[rel]"))) {
    const rel = (el.getAttribute("rel") ?? "").trim().toLowerCase();
    if (!rel.split(/\s+/u).includes("next")) continue;
    const resolved = sanitizePublicUrl(el.getAttribute("href") ?? undefined, baseUrl);
    if (resolved) return resolved;
  }
  return undefined;
}

function resolveVerifiedPageProduct(
  products: readonly VerifiedProductSummary[],
  meta: MetaProductCandidate,
  signals: PageSignals
): VerifiedProductSummary | undefined {
  const verifiedJsonLd = products.find((product) => isPageProductVerified(product, signals));
  const metaTitleVerified = meta.title !== undefined && sharesAnyToken(extractSignificantTokens(meta.title), signals.pageTokens);
  const metaHasDetails = Boolean(meta.price || meta.currency || meta.availability || meta.brand);

  if (verifiedJsonLd) {
    if (!metaHasDetails || (meta.title !== undefined && !metaTitleVerified)) return verifiedJsonLd;
    return {
      ...verifiedJsonLd,
      ...(verifiedJsonLd.price || !meta.price ? {} : { price: meta.price }),
      ...(verifiedJsonLd.currency || !meta.currency ? {} : { currency: meta.currency }),
      ...(verifiedJsonLd.availability || !meta.availability ? {} : { availability: meta.availability }),
      ...(verifiedJsonLd.brand || !meta.brand ? {} : { brand: meta.brand })
    };
  }
  if (metaTitleVerified && (metaHasDetails || meta.ogType === "product")) {
    return {
      ...(meta.title ? { title: meta.title } : {}),
      ...(meta.brand ? { brand: meta.brand } : {}),
      ...(meta.price ? { price: meta.price } : {}),
      ...(meta.currency ? { currency: meta.currency } : {}),
      ...(meta.availability ? { availability: meta.availability } : {})
    };
  }
  return undefined;
}

function isPageProductVerified(product: VerifiedProductSummary, signals: PageSignals): boolean {
  if (signals.pageTokens.size === 0 && !isNonRootPath(signals.pathname)) return false;
  if (product.sku && matchesSkuInPage(product.sku, signals)) return true;

  const candidateUrl = product.url ? parseHttpUrl(product.url, signals.baseUrl) : undefined;
  const candidatePath = candidateUrl ? normalizePathname(candidateUrl.pathname) : undefined;
  const sameOrigin = candidateUrl !== undefined && (signals.baseOrigin === undefined || candidateUrl.origin === signals.baseOrigin);
  if (sameOrigin && candidatePath && isNonRootPath(signals.pathname) && candidatePath === signals.pathname) return true;
  if (!product.title || signals.pageTokens.size === 0) return false;

  const productTokens = extractSignificantTokens(product.title);
  const shared = countSharedTokens(productTokens, signals.pageTokens);
  if (shared === 0) return false;

  const conflictingPath = sameOrigin && candidatePath !== undefined && isNonRootPath(candidatePath)
    && isNonRootPath(signals.pathname) && candidatePath !== signals.pathname;
  if (conflictingPath && productTokens.size > 1) {
    const compareSize = signals.h1Tokens.size > 0 ? Math.min(productTokens.size, signals.h1Tokens.size) : productTokens.size;
    return shared / compareSize > 0.5;
  }
  return true;
}

function matchesSkuInPage(sku: string, signals: PageSignals): boolean {
  const normalized = sku.trim().toLowerCase();
  if (normalized.length < MIN_SKU_MATCH_LENGTH) return false;
  const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "iu");
  return pattern.test(signals.pathname) || pattern.test(signals.titleText) || pattern.test(signals.h1Text);
}

function isItemListEntityVisible(item: VerifiedProductSummary, signals: PageSignals): boolean {
  if (item.url) {
    const resolved = parseHttpUrl(item.url, signals.baseUrl);
    if (resolved) {
      if (signals.visibleHrefs.has(urlExactKey(resolved))) return true;
      const pathKey = normalizePathname(resolved.pathname);
      if (!resolved.search && isNonRootPath(pathKey) && signals.visiblePaths.has(pathKey)) return true;
    }
  }
  if (!item.title) return false;
  const normalized = normalizeTitleKey(item.title);
  if (normalized && signals.visibleTitles.has(normalized)) return true;
  const tokens = extractSignificantTokens(item.title);
  if (tokens.size === 0) return false;
  return signals.visibleTokenSets.some((visibleTokens) => countSharedTokens(tokens, visibleTokens) / tokens.size > 0.5);
}

function indexVerifiedEntity(
  entity: VerifiedProductSummary,
  baseUrl: string | undefined,
  byHref: Map<string, VerifiedProductSummary>,
  ambiguousPaths: Set<string>,
  byNormalizedTitle: Map<string, VerifiedProductSummary>
): void {
  if (entity.url) {
    const resolved = parseHttpUrl(entity.url, baseUrl);
    if (resolved) {
      const exactKey = urlExactKey(resolved);
      if (!byHref.has(exactKey)) byHref.set(exactKey, entity);
      const pathKey = normalizePathname(resolved.pathname);
      if (!resolved.search && isNonRootPath(pathKey) && !ambiguousPaths.has(pathKey)) {
        const existing = byHref.get(pathKey);
        if (!existing) byHref.set(pathKey, entity);
        else if (existing !== entity && existing.url !== entity.url) {
          byHref.delete(pathKey);
          ambiguousPaths.add(pathKey);
        }
      }
    }
  }
  if (entity.title) {
    const titleKey = normalizeTitleKey(entity.title);
    if (titleKey && !byNormalizedTitle.has(titleKey)) byNormalizedTitle.set(titleKey, entity);
  }
}

function collectPageSignals(doc: Document): PageSignals {
  const baseUrl = readDocumentHref(doc);
  const parsedBase = baseUrl ? parseHttpUrl(baseUrl) : undefined;
  const titleText = (doc.title ?? "").trim();
  const h1Parts: string[] = [];
  for (const h1 of Array.from(doc.querySelectorAll("h1"))) {
    if (!isVisibleElement(h1)) continue;
    const text = (h1.textContent ?? "").replace(/\s+/gu, " ").trim();
    if (text) h1Parts.push(text);
  }
  const h1Text = h1Parts.join(" ");
  const titleTokens = extractSignificantTokens(titleText);
  const h1Tokens = extractSignificantTokens(h1Text);
  const visibleHrefs = new Set<string>();
  const visiblePaths = new Set<string>();
  const visibleTitles = new Set<string>();
  const visibleTokenSets: Array<ReadonlySet<string>> = [];

  for (const link of Array.from(doc.querySelectorAll("a[href]"))) {
    if (!isVisibleElement(link)) continue;
    const rawHref = (link.getAttribute("href") ?? "").trim();
    if (rawHref && !UNSAFE_SCHEME_PATTERN.test(rawHref)) {
      const resolved = parseHttpUrl(rawHref, baseUrl);
      if (resolved) {
        visibleHrefs.add(urlExactKey(resolved));
        const pathKey = normalizePathname(resolved.pathname);
        if (isNonRootPath(pathKey)) visiblePaths.add(pathKey);
      }
    }
    recordVisibleTitle((link.textContent ?? "").replace(/\s+/gu, " ").trim(), visibleTitles, visibleTokenSets);
  }
  for (const heading of Array.from(doc.querySelectorAll("h1, h2, h3, h4"))) {
    if (!isVisibleElement(heading)) continue;
    recordVisibleTitle((heading.textContent ?? "").replace(/\s+/gu, " ").trim(), visibleTitles, visibleTokenSets);
  }

  return {
    baseUrl,
    baseOrigin: parsedBase?.origin,
    pathname: parsedBase ? normalizePathname(parsedBase.pathname) : "",
    titleText,
    h1Text,
    h1Tokens,
    pageTokens: new Set([...titleTokens, ...h1Tokens]),
    visibleHrefs,
    visiblePaths,
    visibleTitles,
    visibleTokenSets
  };
}

function recordVisibleTitle(text: string, titles: Set<string>, tokenSets: Array<ReadonlySet<string>>): void {
  if (!text) return;
  const key = normalizeTitleKey(text);
  if (!key || titles.has(key)) return;
  titles.add(key);
  const tokens = extractSignificantTokens(text);
  if (tokens.size > 0) tokenSets.push(tokens);
}

function extractSignificantTokens(text: string): Set<string> {
  const tokens = new Set<string>();
  const normalized = normalizeTitleKey(text);
  if (!normalized) return tokens;
  for (const part of normalized.split(" ")) {
    if (part.length >= 2 && !GENERIC_TOKENS.has(part)) tokens.add(part);
  }
  return tokens;
}

function sharesAnyToken(left: ReadonlySet<string>, right: ReadonlySet<string>): boolean {
  for (const token of left) {
    if (right.has(token)) return true;
  }
  return false;
}

function countSharedTokens(left: ReadonlySet<string>, right: ReadonlySet<string>): number {
  let shared = 0;
  for (const token of left) {
    if (right.has(token)) shared += 1;
  }
  return shared;
}

function isVisibleElement(el: Element): boolean {
  for (let current: Element | null = el; current; current = current.parentElement) {
    if (current.hasAttribute("hidden") || current.getAttribute("aria-hidden") === "true") return false;
    if (typeof getComputedStyle === "function") {
      const style = getComputedStyle(current);
      if (style.display === "none" || style.visibility === "hidden") return false;
    }
  }
  return true;
}

function sanitizeText(raw: unknown, maxLength: number): string | undefined {
  if (typeof raw !== "string") return undefined;
  const cleaned = raw.replace(/\s+/gu, " ").trim();
  if (!cleaned || cleaned.length > maxLength) return undefined;
  if (EMAIL_PATTERN.test(cleaned) || BEARER_OR_JWT_PATTERN.test(cleaned)) return undefined;
  return cleaned;
}

function sanitizePrice(raw: unknown): string | undefined {
  return typeof raw === "number"
    ? (Number.isFinite(raw) && raw >= 0 ? String(raw) : undefined)
    : sanitizeText(raw, MAX_PRICE_LENGTH);
}

function sanitizeCurrency(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const cleaned = raw.trim().toUpperCase();
  return CURRENCY_TOKEN_PATTERN.test(cleaned) ? cleaned : undefined;
}

function sanitizeAvailability(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const cleaned = raw.trim().replace(SCHEMA_PREFIX_PATTERN, "").replace(/\s+/gu, " ");
  return AVAILABILITY_TOKEN_PATTERN.test(cleaned) ? cleaned : undefined;
}

function sanitizeNumericString(raw: unknown): string | undefined {
  if (typeof raw === "number") return Number.isFinite(raw) && raw >= 0 ? String(raw) : undefined;
  if (typeof raw !== "string") return undefined;
  const cleaned = raw.trim();
  return /^\d+(?:\.\d+)?$/u.test(cleaned) ? cleaned : undefined;
}

function sanitizePublicUrl(raw: string | undefined, baseUrl?: string): string | undefined {
  const parsed = raw ? parseHttpUrl(raw, baseUrl) : undefined;
  return parsed ? screenContextUrl(parsed.href) : undefined;
}

function parseHttpUrl(raw: string, baseUrl?: string): URL | undefined {
  const trimmed = raw.trim();
  if (!trimmed || UNSAFE_SCHEME_PATTERN.test(trimmed)) return undefined;
  const base = baseUrl && URL.canParse(baseUrl) ? new URL(baseUrl) : undefined;
  if (!URL.canParse(trimmed, base)) return undefined;
  const parsed = new URL(trimmed, base);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return undefined;
  return parsed.username || parsed.password ? undefined : parsed;
}

function urlExactKey(url: URL): string {
  return `${url.origin}${normalizePathname(url.pathname)}${url.search}`;
}

function normalizePathname(pathname: string): string {
  const lowered = pathname.toLowerCase();
  return lowered.length > 1 && lowered.endsWith("/") ? lowered.slice(0, -1) : lowered;
}

function isNonRootPath(pathname: string): boolean {
  return pathname.length > 1 && pathname !== "/";
}

function readDocumentHref(doc: Document): string | undefined {
  const ownHref = doc.location?.href;
  if (typeof ownHref === "string" && ownHref.length > 0) return ownHref;
  const fallbackUrl = (doc as Document & { URL?: unknown }).URL;
  if (typeof fallbackUrl === "string" && fallbackUrl.length > 0) return fallbackUrl;
  return typeof location !== "undefined" ? location.href : undefined;
}
