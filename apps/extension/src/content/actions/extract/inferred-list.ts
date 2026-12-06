import {
  WEB_AUTOMATION_EXTRACT_MAX_PAGES,
  type WebAutomationExtractFieldSpec,
  type WebAutomationExtractListPagination,
  type WebAutomationExtractionProposal,
  type WebAutomationNextPageRequest,
  type WebAutomationNextPageWay
} from "@fluxiq-web-extension/domain/client";
import { directListProposal, inferListFromElement, inwardListProposal, isThinProposal, itemTemplateSignature, outranksProposal } from "../../extraction";
import { selectorFor } from "../../selector";
import { styleMemo } from "../../style-memo";
import { parsedUrl } from "../../../shared/parsed-url";
import type { WebAutomationExtractListRequest } from "../../types";

const SKIPPED_CHILD_TAGS = new Set(["thead", "tfoot", "colgroup", "script", "style", "template"]);
const PAGINATION_QUERY_PARAMS = new Set([
  "page", "pg", "pgn", "_pgn", "pagenum", "pagenumber", "paged", "p",
  "offset", "start", "skip", "cursor", "after", "page_token", "pagetoken"
]);
const ZERO_DEFAULT_QUERY_PARAMS = new Set([
  "_sacat", "sacat", "cat", "category", "category_id", "catid",
  "filter", "sort", "status", "type", "order"
]);

function isDefaultOrPaginationParam(rawName: string, rawValue: string): boolean {
  const name = rawName.toLowerCase();
  if (PAGINATION_QUERY_PARAMS.has(name)) return true;
  const value = rawValue.trim();
  if (value === "") return true;
  if (value === "0" && (ZERO_DEFAULT_QUERY_PARAMS.has(name) || name.startsWith("lh_"))) return true;
  return false;
}

/** Scopes a list key to origin, path, and sorted active non-pagination query params so filter changes never merge pages. */
export function scopedListKey(baseKey: string, documentUrl?: string): string {
  const url = documentUrl ? parsedUrl(documentUrl) : undefined;
  if (!url || (url.protocol !== "http:" && url.protocol !== "https:")) return baseKey;
  const kept: [string, string][] = [];
  for (const [name, value] of url.searchParams) {
    if (!isDefaultOrPaginationParam(name, value)) kept.push([name, value]);
  }
  kept.sort(([aKey, aVal], [bKey, bVal]) => aKey.localeCompare(bKey) || aVal.localeCompare(bVal));
  const query = new URLSearchParams(kept).toString();
  return `${url.origin}${url.pathname}${query ? `?${query}` : ""}#${baseKey}`;
}

function documentUrlOf(element: Element): string | undefined {
  const ownUrl = element.ownerDocument?.URL;
  if (ownUrl && ownUrl !== "about:blank") return ownUrl;
  const globalUrl = typeof document !== "undefined" ? document.URL : undefined;
  return globalUrl && globalUrl !== "about:blank" ? globalUrl : (ownUrl || globalUrl);
}

export type InferredListColumn = {
  readonly key: string;
  readonly label?: string | undefined;
  readonly attribute?: string | undefined;
  readonly secret?: true | undefined;
};

export type InferredListPlan = {
  readonly listKey: string;
  readonly extractList: WebAutomationExtractListRequest;
  readonly nextPage: WebAutomationNextPageRequest;
  readonly columns: readonly InferredListColumn[];
};

/**
 * Derives an executable list extraction and next-page plan from a live list
 * container element (or list item element) and optional pagination control.
 */
export function inferredListPlan(listElement: Element, controlElement?: Element): InferredListPlan {
  return styleMemo.run(() => computeInferredListPlan(listElement, controlElement));
}

function computeInferredListPlan(listElement: Element, controlElement?: Element): InferredListPlan {
  const proposal = findProposalForList(listElement);
  const explicitControl = controlElement ? paginationWayForControl(controlElement) : undefined;
  if (proposal) {
    const fields = Object.fromEntries(
      proposal.fields.map((field) => [field.key, field.spec as WebAutomationExtractFieldSpec])
    );
    const columns = proposal.fields
      .filter((field) => field.spec.handling !== "exclude")
      .map((field): InferredListColumn => {
        const attribute = readSpecAttribute(field.spec);
        return {
          key: field.key,
          ...(field.label ? { label: field.label } : {}),
          ...(attribute ? { attribute } : {})
        };
      });
    const nextWay = explicitControl ?? (proposal.pagination ? toNextPageWay(proposal.pagination) : undefined);
    const listUrl = documentUrlOf(listElement);
    return {
      listKey: scopedListKey(`${proposal.container}::${proposal.item}`, listUrl),
      extractList: {
        item: proposal.item,
        fields,
        ...(explicitControl ? { paginate: toExtractPagination(explicitControl) } : {})
      },
      nextPage: {
        item: proposal.item,
        ...(nextWay ? { pagination: nextWay } : {})
      },
      columns
    };
  }

  const containerSelector = selectorFor(listElement);
  const itemSelector = fallbackItemSelector(listElement, containerSelector);
  const fields: Record<string, WebAutomationExtractFieldSpec> = {
    text: { kind: "text" }
  };
  return {
    listKey: scopedListKey(`${containerSelector}::${itemSelector}`, documentUrlOf(listElement)),
    extractList: {
      item: itemSelector,
      fields,
      ...(explicitControl ? { paginate: toExtractPagination(explicitControl) } : {})
    },
    nextPage: {
      item: itemSelector,
      ...(explicitControl ? { pagination: explicitControl } : {})
    },
    columns: [{ key: "text", label: "Text" }]
  };
}

function findProposalForList(listElement: Element): WebAutomationExtractionProposal | undefined {
  const runs = new Map<Element, WebAutomationExtractionProposal | undefined>();
  // Evaluate `listElement`'s own direct child runs first so a rich outer card list
  // (e.g. 25 product `<li>` cards) is never displaced by one card's inner metadata soup.
  const direct = directListProposal(listElement, runs);
  if (direct !== undefined && !isThinProposal(direct) && direct.itemCount >= 3 && matchesWithinList(listElement, direct.item, true)) {
    return direct;
  }

  let best: WebAutomationExtractionProposal | undefined;
  const consider = (proposal: WebAutomationExtractionProposal | undefined, strictDescendant: boolean): void => {
    if (!proposal || !matchesWithinList(listElement, proposal.item, strictDescendant)) return;
    if (best === undefined || outranksProposal(proposal, best)) best = proposal;
  };
  if (direct !== undefined) consider(direct, true);

  // Wrapper containers (e.g. YouTube `<ytd-section-list-renderer>` or `#section-contents`
  // with mostly empty shells) hold the actual repeating record run inside a descendant.
  consider(inwardListProposal(listElement, runs), true);
  const seenSignatures = new Set<string>();
  for (const seed of childSeedCandidates(listElement)) {
    const sig = `${seed.parentElement?.tagName ?? ""}:${itemTemplateSignature(seed)}`;
    if (seenSignatures.has(sig)) continue;
    seenSignatures.add(sig);
    consider(inferListFromElement(seed, runs), true);
  }
  if (best !== undefined) return best;

  consider(inferListFromElement(listElement, runs), false);
  return best;
}

function childSeedCandidates(listElement: Element): Element[] {
  const tag = listElement.tagName.toLowerCase();
  const seeds: Element[] = [];
  if (tag === "table") {
    for (const child of Array.from(listElement.children)) {
      if (child.tagName.toLowerCase() === "tbody") {
        for (const row of Array.from(child.children)) seeds.push(row);
      } else if (!SKIPPED_CHILD_TAGS.has(child.tagName.toLowerCase())) {
        seeds.push(child);
      }
    }
  } else {
    for (const child of Array.from(listElement.children)) {
      if (!SKIPPED_CHILD_TAGS.has(child.tagName.toLowerCase())) seeds.push(child);
    }
  }
  return seeds;
}

function matchesWithinList(listElement: Element, itemSelector: string, strictDescendant: boolean): boolean {
  const doc = listElement.ownerDocument ?? (typeof document !== "undefined" ? document : undefined);
  if (!doc) return false;
  const matched = Array.from(doc.querySelectorAll(itemSelector));
  return matched.some((candidate) =>
    strictDescendant
      ? listElement !== candidate && listElement.contains(candidate)
      : listElement === candidate || listElement.contains(candidate)
  );
}

function fallbackItemSelector(listElement: Element, containerSelector: string): string {
  const tag = listElement.tagName.toLowerCase();
  if (tag === "table") {
    const hasTbody = Array.from(listElement.children).some((child) => child.tagName.toLowerCase() === "tbody");
    return hasTbody ? `${containerSelector} > tbody > tr` : `${containerSelector} > tr`;
  }
  const children = Array.from(listElement.children).filter(
    (child) => !SKIPPED_CHILD_TAGS.has(child.tagName.toLowerCase())
  );
  if (children.length === 0) return containerSelector;
  const firstTag = children[0]?.tagName.toLowerCase() ?? "*";
  const uniformTag = children.every((child) => child.tagName.toLowerCase() === firstTag) ? firstTag : "*";
  return `${containerSelector} > ${uniformTag}`;
}

function paginationWayForControl(controlElement: Element): WebAutomationNextPageWay {
  const controlSelector = selectorFor(controlElement);
  const label = (controlElement.textContent ?? "").replace(/\s+/gu, " ").trim().toLowerCase();
  if (/\bload\s*more\b|\bshow\s*more\b|\bview\s*more\b/u.test(label)) {
    return { mode: "loadMore", control: controlSelector };
  }
  return { mode: "next", next: controlSelector };
}

function toExtractPagination(way: WebAutomationNextPageWay): WebAutomationExtractListPagination {
  if (way.mode === "loadMore") return { mode: "loadMore", control: way.control, maxPages: WEB_AUTOMATION_EXTRACT_MAX_PAGES };
  if (way.mode === "scroll") return { mode: "scroll", maxScrolls: WEB_AUTOMATION_EXTRACT_MAX_PAGES };
  if (way.mode === "numbered") return { mode: "numbered", pages: way.pages, maxPages: WEB_AUTOMATION_EXTRACT_MAX_PAGES };
  return { mode: "next", next: way.next, maxPages: WEB_AUTOMATION_EXTRACT_MAX_PAGES };
}

function toNextPageWay(
  way: NonNullable<WebAutomationExtractListRequest["paginate"]>
): WebAutomationNextPageWay | undefined {
  if (way.mode === "loadMore") return { mode: "loadMore", control: way.control };
  if (way.mode === "scroll") return { mode: "scroll" };
  if (way.mode === "numbered") return { mode: "numbered", pages: way.pages };
  if (way.mode === undefined || way.mode === "next") return { mode: "next", next: way.next };
  return undefined;
}

const SHOWN_ENVIRONMENT_ATTRIBUTES: Readonly<Record<string, string>> = {
  "aria-label": "name",
  title: "title",
  datetime: "text",
  alt: "description",
  href: "link"
};

/** Maps a read HTML attribute name onto the webEnvironment attribute name Core treats as shown. */
export function environmentAttributeForRead(attribute: string): string {
  const trimmed = attribute.trim();
  if (!trimmed) return "";
  return SHOWN_ENVIRONMENT_ATTRIBUTES[trimmed.toLowerCase()] ?? trimmed;
}

function readSpecAttribute(spec: { kind?: string | undefined; attribute?: string | undefined }): string | undefined {
  if (spec.kind === "link") return "link";
  if (spec.kind === "attribute" && spec.attribute?.trim()) return environmentAttributeForRead(spec.attribute);
  return undefined;
}
