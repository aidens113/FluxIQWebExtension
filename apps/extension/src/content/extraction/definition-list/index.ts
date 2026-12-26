// Repeating `<dl>` definition-list detection and proposal synthesis.
//
// Documentation, glossary, and API reference pages routinely structure repeating
// entries as `<dl>` containers holding direct `<dt>` terms paired with one or more
// following `<dd>` sibling descriptions before the next `<dt>`. Unlike a 2-pair
// single-record receipt (`single-record/key-value-record.ts`), a `<dl>` with three
// or more `<dt>` entries is a repeating record list whose logical record is each
// `<dt>` plus its following `<dd>` sibling(s).

import {
  webAutomationExtractionFieldKey,
  type WebAutomationExtractionProposal,
  type WebAutomationExtractionProposalField
} from "@fluxiq-web-extension/domain/client";
import { selectorFor } from "../../selector";
import { isWithinSensitiveControl } from "../../sensitive-text";
import { detectPagination } from "../detect-pagination";
import { definitionTermAnchor, definitionTermFragmentUrl } from "../field";
import { generalizedItemSelector } from "../item-selector";

/** One logical definition-list entry: a `<dt>` term and its following `<dd>` sibling(s) before the next `<dt>`. */
export type DefinitionListEntry = {
  readonly term: Element;
  readonly descriptions: readonly Element[];
};

/** Detected repeating `<dl>` structure with its `<dt>` primary items and grouped `<dd>` descriptions. */
export type DefinitionListStructure = {
  readonly container: Element;
  readonly terms: readonly Element[];
  readonly entries: readonly DefinitionListEntry[];
  readonly maxDescriptions: number;
};

/**
 * Detects a repeating `<dl>` container with at least three `<dt>` children paired
 * with following `<dd>` sibling(s) before the next `<dt>`. Returns `undefined` for
 * non-`<dl>` elements, small key-value blocks (`< 3` `<dt>`s), or `<dl>`s without
 * paired `<dd>` descriptions.
 */
export function detectDefinitionList(
  container: Element,
  isVisible: (element: Element) => boolean = () => true
): DefinitionListStructure | undefined {
  if (container.tagName.toUpperCase() !== "DL") return undefined;
  const entries: DefinitionListEntry[] = [];
  let currentTerm: Element | undefined;
  let currentDescriptions: Element[] = [];

  const flush = (): void => {
    if (currentTerm === undefined) return;
    entries.push({ term: currentTerm, descriptions: currentDescriptions });
    currentTerm = undefined;
    currentDescriptions = [];
  };

  for (const child of Array.from(container.children)) {
    const tag = child.tagName.toUpperCase();
    if (tag === "DT") {
      flush();
      if (isVisible(child)) {
        currentTerm = child;
        currentDescriptions = [];
      }
    } else if (tag === "DD") {
      if (currentTerm !== undefined && isVisible(child)) {
        currentDescriptions.push(child);
      }
    } else if (tag !== "SCRIPT" && tag !== "STYLE" && tag !== "TEMPLATE") {
      // A non-definition sibling breaks the current term's `<dd>` chain.
      flush();
    }
  }
  flush();

  if (entries.length < 3) return undefined;
  const entriesWithDescription = entries.filter((entry) => entry.descriptions.length > 0).length;
  if (entriesWithDescription * 2 < entries.length) return undefined;

  const maxDescriptions = entries.reduce((max, entry) => Math.max(max, entry.descriptions.length), 0);
  if (maxDescriptions === 0) return undefined;

  return {
    container,
    terms: entries.map((entry) => entry.term),
    entries,
    maxDescriptions
  };
}

/**
 * Builds an extraction proposal for a repeating `<dl>` container where each `<dt>`
 * item yields its term text, optional primary `<dt>` link or fragment anchor URL,
 * and following `<dd>` summary text via `:scope + dd` sibling selectors.
 */
export function definitionListProposal(
  container: Element,
  isVisible: (element: Element) => boolean = () => true
): WebAutomationExtractionProposal | undefined {
  const dl = detectDefinitionList(container, isVisible);
  if (dl === undefined) return undefined;

  const containerSelector = selectorFor(container);
  const item = generalizedItemSelector(dl.terms, containerSelector);
  if (item === undefined) return undefined;

  const total = dl.entries.length;
  const taken = new Set<string>();
  const fields: WebAutomationExtractionProposalField[] = [];

  const termSensitive = dl.terms.some((term) => isWithinSensitiveControl(term));
  fields.push(makeField("Term", taken, {
    kind: "text",
    selector: ":scope",
    required: false,
    ...(termSensitive ? { handling: "exclude" as const } : {})
  }, 1));

  const termLinks = dl.terms.map((term) => term.querySelector("a[href]"));
  const termAnchors = dl.terms.map((term, index) => {
    if (termLinks[index] !== null) return undefined;
    const anchor = definitionTermAnchor(term);
    if (anchor === undefined) return undefined;
    return definitionTermFragmentUrl(term, anchor.fragmentId) !== undefined ? anchor : undefined;
  });
  const hasFragmentAnchors = termAnchors.some((anchor) => anchor !== undefined);
  const urlCount = dl.terms.filter((_, index) => termLinks[index] !== null || termAnchors[index] !== undefined).length;
  if (urlCount > 0) {
    const linkSensitive = dl.terms.some((_, index) => {
      const link = termLinks[index];
      const anchor = termAnchors[index];
      return (link !== null && link !== undefined && isWithinSensitiveControl(link))
        || (anchor !== undefined && isWithinSensitiveControl(anchor.element));
    });
    fields.push(makeField("Term url", taken, {
      kind: "link",
      selector: hasFragmentAnchors ? ":scope" : "a[href]",
      required: false,
      ...(linkSensitive ? { handling: "exclude" as const } : {})
    }, fieldCoverage(urlCount, total)));
  }

  for (let index = 0; index < dl.maxDescriptions; index += 1) {
    const present = dl.entries.map((entry) => entry.descriptions[index]);
    const count = present.filter((dd) => dd !== undefined).length;
    if (count === 0) continue;
    const descSensitive = present.some((dd) => dd !== undefined && isWithinSensitiveControl(dd));
    const selector = `:scope${" + dd".repeat(index + 1)}`;
    const label = index === 0 ? "Description" : `Description ${index + 1}`;
    fields.push(makeField(label, taken, {
      kind: "text",
      selector,
      required: false,
      ...(descSensitive ? { handling: "exclude" as const } : {})
    }, fieldCoverage(count, total)));
  }

  const pagination = detectPagination(dl.terms, container);
  const meanCoverage = fields.reduce((sum, field) => sum + field.coverage, 0) / fields.length;
  return {
    container: containerSelector,
    item: item.selector,
    itemCount: dl.terms.length,
    fields,
    ...(pagination === undefined ? {} : { pagination }),
    confidence: Math.round(item.confidence * meanCoverage * 100) / 100
  };
}

function makeField(
  label: string,
  taken: Set<string>,
  spec: WebAutomationExtractionProposalField["spec"],
  coverage: number
): WebAutomationExtractionProposalField {
  const key = webAutomationExtractionFieldKey(label, taken);
  taken.add(key);
  return { key, label, spec, coverage };
}

function fieldCoverage(found: number, total: number): number {
  if (total === 0) return 0;
  if (found >= total) return 1;
  return Math.min(0.99, Math.round((found / total) * 100) / 100);
}
