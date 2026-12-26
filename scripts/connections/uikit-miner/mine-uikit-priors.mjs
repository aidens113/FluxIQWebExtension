#!/usr/bin/env node
/**
 * Deterministic, zero-LLM offline UI-kit structural render-miner (Moonshot #10).
 *
 * Walks canonical `EnvironmentView` fixtures, discovers recurring structural
 * component archetypes purely from exposed `webEnvironment` attributes and
 * actions (never reading kit names or node refs), enforces cross-kit support
 * (`>= minCrossKitSupport`, default 2), and emits candidate `ConnectionRule`s,
 * cross-kit `ConceptLexiconEntry` tokens, `kitCoverageMatrix`, and
 * `crossKitSupportStats` ready for `filterRulesByObservabilityGate` and Core's
 * knowledge-base verifier / `trace-replay-simulator`.
 */

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildUiKitArchetypeFixtures } from "./archetype-fixtures.mjs";

const MINER_SOURCE = "fluxiq.env-web.uikit-miner";
const DEFAULT_MIN_CROSS_KIT_SUPPORT = 2;
const MIN_LEXICON_TOKEN_LENGTH = 3;
const MAX_MODAL_CLOSE_DEPTH = 2;
const CURRENCY_PRICE_PATTERN = /^\s*[$£€¥]\s*\d+(?:[.,]\d{1,2})?\s*$/u;
const FILTER_CUE_PATTERN = /\b(?:filter|filters|facet|facets|refine)\b/iu;
const PAGINATION_CUE_PATTERN = /\b(?:next|next page)\b/iu;
const STOP_WORDS = new Set(["and", "for", "from", "the", "with", "into", "that", "this", "your"]);

const lit = (value) => ({ kind: "literal", value });
const v = (name, valueType) => (valueType !== undefined ? { kind: "variable", name, valueType } : { kind: "variable", name });
const atom = (predicate, ...args) => ({ predicate, args });
const when = (factAtom, expectedTruth) => (expectedTruth !== undefined ? { atom: factAtom, expectedTruth } : { atom: factAtom });
const attr = (node, key, value, truth) => when(atom("node_attr", node, lit(key), value), truth);
const offers = (node, action) => when(atom("offers_action", node, lit(action)));
const childOf = (child, parent) => when(atom("child_of", child, parent));
const binding = (key, targetVar) => when(atom("input_binding", lit(key), targetVar));
const concept = (node, name, polarity, truth) => when(atom("phrase_concept", node, lit(name), lit(polarity)), truth);
const nodeVar = (name) => v(name, "nodeId");
const strVar = (name) => v(name, "string");

const NOT_BLOCKED_BY_OVERLAY = when(atom("view_overlay_active", strVar("overlayKind")), "unknown");
const NOT_UNAVAILABLE = (node) => when(atom("control_unavailable", node), "unknown");
const NOT_AUTH_BLOCKED = when(atom("web_auth_gate_active", lit(true)), "unknown");
const NOT_LOADING = when(atom("web_view_loading", lit(true)), "unknown");
const readGuards = (node) => [NOT_UNAVAILABLE(node), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING];

const sortStrings = (values) => [...values].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
const hasAction = (node, actionName) => Array.isArray(node.actions) && node.actions.includes(actionName);

function normalizePhrase(raw) {
  if (typeof raw !== "string") {
    return "";
  }
  return raw.toLowerCase().replace(/[^\p{L}\p{N}:,\s]+/gu, " ").replace(/\s+/gu, " ").trim();
}

function extractBigramTokens(raw) {
  const words = normalizePhrase(raw)
    .replace(/[:,]+/gu, " ")
    .split(/\s+/u)
    .filter((word) => word.length >= MIN_LEXICON_TOKEN_LENGTH && !STOP_WORDS.has(word) && !/^\d+$/u.test(word));
  const tokens = new Set(words);
  for (let i = 0; i + 1 < words.length; i += 1) {
    tokens.add(`${words[i]} ${words[i + 1]}`);
  }
  return [...tokens];
}

function provenance(supportCount, kitCount, specificity, patternKey) {
  return {
    supportCount,
    distinctContextCount: kitCount,
    logicalCounterexampleCount: 0,
    environmentFaultCount: 0,
    specificity,
    recencyMs: 1_000,
    linguisticMatchStrength: 1,
    supportIds: [`uikit.pattern.${patternKey}`],
    logicalCounterexampleIds: [],
    source: MINER_SOURCE
  };
}

function makeFact(id, name, description, stratum, clauses, assertAtom, entry) {
  return {
    kind: "fact",
    id,
    name,
    description,
    stratum,
    layer: "l2_environment",
    evidenceGrade: "corroborated",
    provenance: provenance(entry.supportCount, entry.kits.size, clauses.length, entry.key),
    when: [...clauses],
    assert: assertAtom,
    enabled: true
  };
}

function makeTransition(id, name, description, clauses, action, target, safety, entry, params) {
  const doSpec = { action };
  if (target !== undefined) {
    doSpec.target = target;
  }
  if (params !== undefined) {
    doSpec.params = { ...params };
  }
  return {
    kind: "transition",
    id,
    name,
    description,
    layer: "l2_environment",
    evidenceGrade: "corroborated",
    provenance: provenance(entry.supportCount, entry.kits.size, clauses.length, entry.key),
    when: [...clauses],
    do: doSpec,
    expect: [],
    safety,
    enabled: true
  };
}

function indexViewTree(view) {
  const records = [];
  const byRef = new Map();
  const visited = new Set();

  function walk(node, parentRef, depth, ancestorRefs) {
    if (!node || typeof node !== "object" || visited.has(node)) {
      return;
    }
    visited.add(node);
    const attrs = node.attributes && typeof node.attributes === "object" ? node.attributes : {};
    const children = Array.isArray(node.children) ? node.children : [];
    const entry = {
      ref: node.ref,
      attrs,
      actions: Array.isArray(node.actions) ? [...node.actions] : [],
      children,
      parentRef,
      depth,
      ancestorRefs: [...ancestorRefs]
    };
    records.push(entry);
    if (typeof node.ref === "string") {
      byRef.set(node.ref, entry);
    }
    const nextAncestors = typeof node.ref === "string" ? [...ancestorRefs, node.ref] : ancestorRefs;
    for (const child of children) {
      walk(child, node.ref, depth + 1, nextAncestors);
    }
  }

  for (const root of Array.isArray(view?.nodes) ? view.nodes : []) {
    walk(root, null, 0, []);
  }
  return { records, byRef };
}

function recordPattern(store, key, family, kit, fixtureId) {
  let entry = store.get(key);
  if (!entry) {
    entry = { key, family, kits: new Set(), fixtureIds: new Set(), supportCount: 0 };
    store.set(key, entry);
  }
  entry.kits.add(kit);
  entry.fixtureIds.add(fixtureId);
  entry.supportCount += 1;
}

function recordPhrase(lexiconStore, conceptName, polarity, rawPhrase, kit) {
  const normalized = normalizePhrase(rawPhrase);
  if (normalized.length < MIN_LEXICON_TOKEN_LENGTH || CURRENCY_PRICE_PATTERN.test(rawPhrase)) {
    return;
  }
  const bucketKey = `${conceptName}\0${polarity}`;
  let bucket = lexiconStore.get(bucketKey);
  if (!bucket) {
    bucket = { concept: conceptName, polarity, phrases: new Map() };
    lexiconStore.set(bucketKey, bucket);
  }
  let kits = bucket.phrases.get(normalized);
  if (!kits) {
    kits = new Set();
    bucket.phrases.set(normalized, kits);
  }
  kits.add(kit);
}

function recordCueTokens(lexiconStore, conceptName, polarity, rawText, kit, cuePattern) {
  if (typeof rawText !== "string") {
    return;
  }
  for (const token of extractBigramTokens(rawText)) {
    if (cuePattern.test(token)) {
      recordPhrase(lexiconStore, conceptName, polarity, token, kit);
    }
  }
}

function observeSortAndListbox(indexed, kit, fixtureId, patterns, lexiconStore) {
  let hasOverlayListbox = false;

  for (const rec of indexed.records) {
    const attrs = rec.attrs;
    if (typeof attrs.aboveList === "string" && indexed.byRef.get(attrs.aboveList)?.attrs.listRole === "dominant") {
      recordPattern(patterns, "sort_trigger.above_dominant", "sort_trigger", kit, fixtureId);
      if (typeof attrs.kind === "string") {
        recordPattern(patterns, `sort_trigger.above_dominant.kind.${attrs.kind}`, "sort_trigger", kit, fixtureId);
      }
      if (attrs.closed === true && hasAction(rec, "click")) {
        recordPattern(patterns, "sort_trigger.above_dominant.closed_click", "sort_trigger", kit, fixtureId);
      }
      recordPhrase(lexiconStore, "sort_control", "neutral", attrs.name, kit);
    }

    if (attrs.kind === "listbox" && attrs.zone === "overlay") {
      const clickableOptions = rec.children.filter((c) => c?.attributes?.kind === "option" && hasAction(c, "click"));
      if (clickableOptions.length > 0) {
        hasOverlayListbox = true;
        recordPattern(patterns, "portal_listbox.overlay_options", "portal_listbox", kit, fixtureId);
        if (attrs.origin === "agent_opened") {
          recordPattern(patterns, "portal_listbox.agent_opened_non_blocking", "portal_listbox", kit, fixtureId);
        }
        if (typeof attrs.name === "string" && /\bsort\b/iu.test(attrs.name)) {
          for (const opt of clickableOptions) {
            recordPhrase(lexiconStore, "sort_option", "neutral", opt.attributes.text, kit);
          }
        }
      }
    }
  }

  if (hasOverlayListbox) {
    for (const rec of indexed.records) {
      if (rec.attrs.open === true && rec.attrs.zone === "header" && hasAction(rec, "type")) {
        recordPattern(patterns, "predictive_search.open_type_with_overlay_listbox", "predictive_search", kit, fixtureId);
        if (typeof rec.attrs.kind === "string") {
          recordPattern(patterns, `predictive_search.kind.${rec.attrs.kind}`, "predictive_search", kit, fixtureId);
        }
        recordPhrase(lexiconStore, "predictive_search_label", "neutral", rec.attrs.placeholder, kit);
      }
    }
  }
}

function observeFiltersAndFacets(indexed, kit, fixtureId, patterns, lexiconStore) {
  for (const rec of indexed.records) {
    const attrs = rec.attrs;
    const labelText = `${typeof attrs.text === "string" ? attrs.text : ""} ${typeof attrs.name === "string" ? attrs.name : ""}`;

    if (attrs.kind === "button" && attrs.closed === true && hasAction(rec, "click") && FILTER_CUE_PATTERN.test(labelText)) {
      recordPattern(patterns, "filter_disclosure.closed_button", "filter_disclosure", kit, fixtureId);
      recordPhrase(lexiconStore, "filter_disclosure", "neutral", attrs.text, kit);
      recordCueTokens(lexiconStore, "filter_disclosure", "neutral", labelText, kit, FILTER_CUE_PATTERN);
    }

    if (attrs.kind === "region" || attrs.kind === "group") {
      const checkableBoxes = rec.children.filter((c) => c?.attributes?.kind === "checkbox" && hasAction(c, "check"));
      if (checkableBoxes.length > 0) {
        recordPattern(patterns, "facet_panel.region_checkboxes", "facet_panel", kit, fixtureId);
        recordPhrase(lexiconStore, "facet_panel_label", "neutral", attrs.name, kit);
        for (const box of checkableBoxes) {
          if (box.attributes.unchecked === true) {
            recordPattern(patterns, "facet_panel.unchecked_checkbox", "facet_panel", kit, fixtureId);
          }
          recordPhrase(lexiconStore, "facet_option", "neutral", box.attributes.text, kit);
        }
      }
    }
  }
}

function observeSalePrices(indexed, kit, fixtureId, patterns, lexiconStore) {
  for (const rec of indexed.records) {
    if (rec.attrs.kind !== "article") {
      continue;
    }
    const isPrice = (c) => c?.attributes?.visualRole === "price" && CURRENCY_PRICE_PATTERN.test(String(c.attributes.text ?? ""));
    const struckPrices = rec.children.filter((c) => isPrice(c) && c.attributes.struck === true);
    const activePrices = rec.children.filter((c) => isPrice(c) && c.attributes.struck !== true);

    if (struckPrices.length > 0 && activePrices.length > 0) {
      recordPattern(patterns, "sale_price_pair.struck_vs_active", "sale_price_pair", kit, fixtureId);
      if (activePrices.some((c) => c.attributes.prominence === "high")) {
        recordPattern(patterns, "sale_price_pair.prominent_active_sale", "sale_price_pair", kit, fixtureId);
      }
      for (const child of rec.children) {
        if (child?.attributes?.kind === "button" && hasAction(child, "click")) {
          recordPhrase(lexiconStore, "offer_cart_action", "positive", child.attributes.text, kit);
        }
      }
    }
  }
}

function observeModalsAndPagination(indexed, kit, fixtureId, patterns, lexiconStore, negativeControls) {
  for (const rec of indexed.records) {
    const attrs = rec.attrs;

    if (attrs.modal === true && attrs.layer === "dialog" && attrs.origin !== "agent_opened") {
      recordPattern(patterns, "modal_close.non_agent_modal_root", "modal_close", kit, fixtureId);
      for (const cand of indexed.records) {
        const relativeDepth = cand.depth - rec.depth;
        if (
          relativeDepth >= 1 &&
          relativeDepth <= MAX_MODAL_CLOSE_DEPTH &&
          cand.ancestorRefs.includes(rec.ref) &&
          cand.attrs.kind === "button" &&
          cand.attrs.iconMeaning === "close" &&
          hasAction(cand, "click")
        ) {
          recordPattern(patterns, "modal_close.descendant_close_icon", "modal_close", kit, fixtureId);
          recordPattern(patterns, `modal_close.descendant_close_icon.depth_${relativeDepth}`, "modal_close", kit, fixtureId);
          recordPhrase(lexiconStore, "dismiss_control", "neutral", cand.attrs.name, kit);
        }
      }
    }

    if (attrs.regionRole === "pager") {
      for (const child of rec.children) {
        const childAttrs = child?.attributes ?? {};
        if (childAttrs.iconMeaning === "chevron_next" && childAttrs.disabled !== true && hasAction(child, "click")) {
          recordPattern(patterns, "pagination_next.pager_chevron", "pagination_next", kit, fixtureId);
          recordCueTokens(lexiconStore, "next_page_control", "neutral", childAttrs.name, kit, PAGINATION_CUE_PATTERN);
          recordCueTokens(lexiconStore, "next_page_control", "neutral", childAttrs.text, kit, PAGINATION_CUE_PATTERN);
        }
      }
    }

    if (attrs.listRole === "carousel") {
      for (const child of rec.children) {
        if (child?.attributes?.iconMeaning === "chevron_next") {
          negativeControls.carouselChevronExcluded += 1;
        }
      }
    }
  }
}

function factDef(pattern, id, name, description, stratum, clauses, assertAtom, requires) {
  return {
    pattern,
    ...(requires ? { requires } : {}),
    build: (entry) => makeFact(id, name, description, stratum, clauses, assertAtom, entry)
  };
}

function transDef(pattern, id, name, description, clauses, action, target, safety, requires, params) {
  return {
    pattern,
    ...(requires ? { requires } : {}),
    build: (entry) => makeTransition(id, name, description, clauses, action, target, safety, entry, params)
  };
}

function buildRuleDefinitions() {
  const c = nodeVar("ctrl"), l = nodeVar("list"), b = nodeVar("box"), o = nodeVar("optNode");
  const f = nodeVar("field"), p = nodeVar("panel"), cb = nodeVar("cb"), card = nodeVar("card");
  const oldP = nodeVar("oldPrice"), newP = nodeVar("salePrice"), dlg = nodeVar("dlg");
  const btn = nodeVar("btn"), mid = nodeVar("mid"), n = nodeVar("n"), pager = nodeVar("pager");
  const sortNotNeg = concept(c, "sort_control", "negative", "unknown");
  const optStr = strVar("opt");

  return [
    factDef("sort_trigger.above_dominant.kind.select", "web.uikit.fact.sort-trigger-above-dominant-select",
      "Classify native select directly above dominant list as a sort trigger candidate",
      "Mined cross-kit invariant for native select ordering controls placed above the primary catalog list.", 0,
      [attr(c, "kind", lit("select")), attr(c, "aboveList", l), attr(l, "listRole", lit("dominant")), sortNotNeg],
      atom("web_uikit_sort_trigger", c)),
    factDef("sort_trigger.above_dominant.kind.combobox", "web.uikit.fact.sort-trigger-above-dominant-combobox",
      "Classify combobox directly above dominant list as a sort trigger candidate",
      "Mined cross-kit invariant for ARIA combobox sort triggers positioned above the primary catalog list.", 0,
      [attr(c, "kind", lit("combobox")), attr(c, "aboveList", l), attr(l, "listRole", lit("dominant")), sortNotNeg],
      atom("web_uikit_sort_trigger", c)),
    factDef("sort_trigger.above_dominant.closed_click", "web.uikit.fact.sort-trigger-closed-above-dominant",
      "Classify closed clickable control directly above dominant list as an expandable sort trigger",
      "Mined cross-kit invariant for collapsed popup triggers placed above the primary catalog list.", 0,
      [attr(c, "closed", lit(true)), attr(c, "aboveList", l), attr(l, "listRole", lit("dominant")), offers(c, "click"), sortNotNeg],
      atom("web_uikit_sort_trigger", c)),
    transDef("sort_trigger.above_dominant.closed_click", "web.uikit.trans.open-closed-sort-trigger",
      "Open collapsed sort trigger placed directly above the dominant list",
      "Clicks a closed sort popup trigger when sortOption is bound and results are not blocked.",
      [when(atom("web_uikit_sort_trigger", c)), attr(c, "closed", lit(true)), binding("sortOption", optStr), offers(c, "click"), ...readGuards(c)],
      "click", c, "read_only"),
    factDef("portal_listbox.overlay_options", "web.uikit.fact.portal-listbox-container",
      "Mark overlay listbox as a portal option container",
      "Mined cross-kit invariant for overlay-mounted option listboxes.", 0,
      [attr(b, "kind", lit("listbox")), attr(b, "zone", lit("overlay"))],
      atom("web_uikit_portal_listbox", b)),
    factDef("portal_listbox.overlay_options", "web.uikit.fact.portal-listbox-option",
      "Mark clickable option directly under an overlay portal listbox",
      "Mined cross-kit invariant for interactive options mounted inside overlay listboxes.", 1,
      [when(atom("web_uikit_portal_listbox", b)), childOf(o, b), attr(o, "kind", lit("option")), offers(o, "click")],
      atom("web_uikit_portal_option", o)),
    transDef("portal_listbox.overlay_options", "web.uikit.trans.pick-portal-listbox-option",
      "Select matching option inside an opened overlay portal listbox",
      "Clicks the unselected portal option matching sortOption without disturbing blocking overlays.",
      [when(atom("web_uikit_portal_option", o)), binding("sortOption", optStr), when(atom("matches_query", o, optStr)), attr(o, "selected", lit(true), "unknown"), offers(o, "click"), ...readGuards(o)],
      "click", o, "read_only"),
    factDef("portal_listbox.agent_opened_non_blocking", "web.uikit.fact.portal-agent-opened-non-blocking",
      "Mark agent-opened overlay listbox as non-blocking portal",
      "Prevents user-triggered dropdown/autocomplete portals from being treated as blocking modal overlays.", 1,
      [when(atom("web_uikit_portal_listbox", b)), attr(b, "origin", lit("agent_opened"))],
      atom("web_uikit_non_blocking_portal", b), ["portal_listbox.overlay_options"]),
    factDef("predictive_search.open_type_with_overlay_listbox", "web.uikit.fact.predictive-search-input",
      "Mark open header typing input paired with an overlay listbox as predictive search",
      "Mined cross-kit invariant covering both combobox autocomplete and search-field predictive results.", 1,
      [attr(f, "open", lit(true)), attr(f, "zone", lit("header")), offers(f, "type"), when(atom("web_uikit_portal_listbox", b))],
      atom("web_uikit_predictive_search", f), ["portal_listbox.overlay_options"]),
    factDef("filter_disclosure.closed_button", "web.uikit.fact.filter-disclosure-closed",
      "Classify closed button matching filter_disclosure concept as a collapsed filter drawer trigger",
      "Mined cross-kit invariant for accordion, disclosure, and drawer filter toggles.", 0,
      [attr(c, "kind", lit("button")), attr(c, "closed", lit(true)), concept(c, "filter_disclosure", "neutral"), offers(c, "click")],
      atom("web_uikit_filter_disclosure", c)),
    transDef("filter_disclosure.closed_button", "web.uikit.trans.expand-filter-disclosure",
      "Expand collapsed filter disclosure before selecting facet checkboxes",
      "Clicks a closed filter disclosure button when filterOption is requested and the view is clear.",
      [when(atom("web_uikit_filter_disclosure", c)), binding("filterOption", optStr), offers(c, "click"), ...readGuards(c)],
      "click", c, "read_only"),
    factDef("facet_panel.region_checkboxes", "web.uikit.fact.facet-panel-container",
      "Mark region containing checkable checkboxes as a facet filter panel",
      "Mined cross-kit invariant for expanded facet panels holding filter checkboxes.", 0,
      [attr(p, "kind", lit("region")), childOf(cb, p), attr(cb, "kind", lit("checkbox")), offers(cb, "check")],
      atom("web_uikit_facet_panel", p)),
    factDef("facet_panel.unchecked_checkbox", "web.uikit.fact.facet-panel-checkbox",
      "Mark unchecked checkbox inside a facet filter panel",
      "Mined cross-kit invariant for selectable facet options awaiting activation.", 1,
      [when(atom("web_uikit_facet_panel", p)), childOf(cb, p), attr(cb, "kind", lit("checkbox")), attr(cb, "unchecked", lit(true)), offers(cb, "check")],
      atom("web_uikit_facet_option", cb), ["facet_panel.region_checkboxes"]),
    transDef("facet_panel.unchecked_checkbox", "web.uikit.trans.check-facet-option",
      "Check matching facet checkbox inside an expanded facet panel",
      "Enables an unchecked facet option matching filterOption binding.",
      [when(atom("web_uikit_facet_option", cb)), binding("filterOption", optStr), when(atom("matches_query", cb, optStr)), offers(cb, "check"), ...readGuards(cb)],
      "check", cb, "read_only", ["facet_panel.region_checkboxes"], { checked: lit(true) }),
    factDef("sale_price_pair.struck_vs_active", "web.uikit.fact.struck-original-price",
      "Classify struck price node inside an article card as the crossed-out original price",
      "Mined cross-kit invariant separating regular/compare-at struck prices from current prices.", 0,
      [attr(card, "kind", lit("article")), childOf(oldP, card), attr(oldP, "visualRole", lit("price")), attr(oldP, "struck", lit(true))],
      atom("web_uikit_struck_price", card, oldP)),
    factDef("sale_price_pair.struck_vs_active", "web.uikit.fact.active-sale-price",
      "Disambiguate unstruck current sale price sibling inside a discounted article card",
      "Pairs an unstruck price node with a struck original price in the same card to avoid extracting the crossed-out price.", 1,
      [when(atom("web_uikit_struck_price", card, oldP)), childOf(newP, card), attr(newP, "visualRole", lit("price")), attr(newP, "struck", lit(true), "unknown")],
      atom("web_uikit_active_sale_price", card, newP)),
    factDef("sale_price_pair.prominent_active_sale", "web.uikit.fact.prominent-active-sale-price",
      "Prefer visually prominent unstruck price over struck compare-at price in discounted cards",
      "Uses exposed prominence metadata to rank active sale price candidates above regular struck prices.", 1,
      [when(atom("web_uikit_struck_price", card, oldP)), childOf(newP, card), attr(newP, "visualRole", lit("price")), attr(newP, "prominence", lit("high")), attr(newP, "struck", lit(true), "unknown")],
      atom("web_uikit_discount_pair", card, newP, oldP), ["sale_price_pair.struck_vs_active"]),
    factDef("modal_close.non_agent_modal_root", "web.uikit.fact.modal-dialog-root",
      "Mark blocking non-agent-opened modal dialog container",
      "Mined cross-kit invariant isolating modal dialogs from agent-opened portals.", 0,
      [attr(dlg, "modal", lit(true)), attr(dlg, "layer", lit("dialog")), attr(dlg, "origin", lit("agent_opened"), "unknown")],
      atom("web_uikit_modal_root", dlg), ["modal_close.descendant_close_icon"]),
    factDef("modal_close.non_agent_modal_root", "web.uikit.fact.modal-descendant-d1",
      "Mark direct child inside a blocking modal dialog",
      "Bounded depth-1 modal containment closure.", 1,
      [when(atom("web_uikit_modal_root", dlg)), childOf(n, dlg)],
      atom("web_uikit_modal_descendant", dlg, n), ["modal_close.descendant_close_icon"]),
    factDef("modal_close.non_agent_modal_root", "web.uikit.fact.modal-descendant-d2",
      "Mark depth-2 descendant inside a blocking modal dialog",
      "Bounded depth-2 modal containment closure for header/title-bar wrapped close controls.", 2,
      [when(atom("web_uikit_modal_root", dlg)), childOf(mid, dlg), childOf(n, mid)],
      atom("web_uikit_modal_descendant", dlg, n), ["modal_close.descendant_close_icon"]),
    factDef("modal_close.descendant_close_icon", "web.uikit.fact.modal-close-icon-button",
      "Classify close-icon button nested inside a blocking modal dialog",
      "Mined cross-kit invariant matching both direct and title-bar-nested modal close controls.", 3,
      [when(atom("web_uikit_modal_descendant", dlg, btn)), attr(btn, "kind", lit("button")), attr(btn, "iconMeaning", lit("close")), offers(btn, "click")],
      atom("web_uikit_modal_close_control", dlg, btn), ["modal_close.non_agent_modal_root"]),
    transDef("modal_close.descendant_close_icon", "web.uikit.trans.dismiss-modal-close-icon",
      "Dismiss blocking modal dialog via its close-icon button",
      "Clicks the decoded close-icon button inside an active blocking modal dialog.",
      [when(atom("web_uikit_modal_close_control", dlg, btn)), offers(btn, "click"), NOT_UNAVAILABLE(btn)],
      "click", btn, "reversible", ["modal_close.non_agent_modal_root"]),
    factDef("pagination_next.pager_chevron", "web.uikit.fact.pager-next-chevron",
      "Classify enabled chevron_next clickable control inside a pager region",
      "Generalizes across button and link pagination controls while requiring pager-region membership.", 0,
      [attr(pager, "regionRole", lit("pager")), childOf(c, pager), attr(c, "iconMeaning", lit("chevron_next")), attr(c, "disabled", lit(true), "unknown"), concept(c, "carousel_slide_control", "neutral", "unknown"), offers(c, "click")],
      atom("web_uikit_pager_next_control", c)),
    transDef("pagination_next.pager_chevron", "web.uikit.trans.advance-pager-next",
      "Advance pagination via enabled chevron_next control inside a pager region",
      "Clicks the pager next control during extract_data goals when unobstructed.",
      [when(atom("active_goal_kind", lit("extract_data"))), when(atom("web_uikit_pager_next_control", c)), offers(c, "click"), ...readGuards(c)],
      "click", c, "read_only")
  ];
}

function buildCandidateRules(patterns, minCrossKitSupport) {
  const accepted = (key) => {
    const entry = patterns.get(key);
    return entry && entry.kits.size >= minCrossKitSupport ? entry : null;
  };
  const rules = [];
  const emittedKeys = new Set();
  for (const def of buildRuleDefinitions()) {
    const entry = accepted(def.pattern);
    if (!entry) {
      continue;
    }
    if (Array.isArray(def.requires) && !def.requires.every((req) => accepted(req) !== null)) {
      continue;
    }
    rules.push(def.build(entry));
    emittedKeys.add(entry.key);
  }
  return { rules, emittedPatternKeys: sortStrings(emittedKeys) };
}

function buildLexiconTokens(lexiconStore, minCrossKitSupport) {
  const entries = [];
  const rejectedSingleKitPhrases = [];
  const sortedBuckets = [...lexiconStore.values()].sort(
    (a, b) => a.concept.localeCompare(b.concept) || a.polarity.localeCompare(b.polarity)
  );
  for (const bucket of sortedBuckets) {
    const surfaceForms = [];
    for (const [phrase, kits] of bucket.phrases.entries()) {
      if (kits.size >= minCrossKitSupport) {
        surfaceForms.push(phrase);
      } else {
        rejectedSingleKitPhrases.push({ concept: bucket.concept, phrase, kitCount: kits.size });
      }
    }
    if (surfaceForms.length === 0) {
      continue;
    }
    entries.push({
      id: `web.uikit.lex.${bucket.concept.replace(/_/gu, "-")}`,
      concept: bucket.concept,
      surfaceForms: sortStrings(surfaceForms),
      polarity: bucket.polarity,
      partOfSpeech: "phrase",
      layer: "l2_environment",
      evidenceGrade: "corroborated",
      matchWeight: 1,
      source: MINER_SOURCE
    });
  }
  return { entries, rejectedSingleKitPhrases };
}

function buildKitCoverageMatrix(patterns, allKits, minCrossKitSupport) {
  const families = sortStrings(new Set([...patterns.values()].map((entry) => entry.family)));
  const matrix = {};
  for (const family of families) {
    const familyKits = new Set();
    for (const entry of patterns.values()) {
      if (entry.family === family) {
        for (const kit of entry.kits) {
          familyKits.add(kit);
        }
      }
    }
    const coverage = {};
    for (const kit of allKits) {
      coverage[kit] = familyKits.has(kit);
    }
    matrix[family] = {
      kits: coverage,
      supportedKitCount: familyKits.size,
      totalKits: allKits.length,
      meetsThreshold: familyKits.size >= minCrossKitSupport
    };
  }
  return matrix;
}

/**
 * Mines cross-kit structural invariants from `EnvironmentView` fixtures.
 * Only emits rules and lexicon entries supported by at least `minCrossKitSupport`
 * distinct UI kits (default: 2).
 */
export function mineUiKitStructuralPriors(fixtures, options = {}) {
  if (!Array.isArray(fixtures) || fixtures.length === 0) {
    throw new Error("mineUiKitStructuralPriors requires a non-empty fixtures array.");
  }
  const minCrossKitSupport = options.minCrossKitSupport ?? DEFAULT_MIN_CROSS_KIT_SUPPORT;
  if (!Number.isInteger(minCrossKitSupport) || minCrossKitSupport < 1) {
    throw new Error(`minCrossKitSupport must be a positive integer, received ${String(minCrossKitSupport)}.`);
  }

  const allKits = sortStrings(new Set(fixtures.map((fixture) => fixture.kit)));
  const patterns = new Map();
  const lexiconStore = new Map();
  const negativeControls = { carouselChevronExcluded: 0 };

  for (const fixture of [...fixtures].sort((a, b) => a.id.localeCompare(b.id))) {
    const indexed = indexViewTree(fixture.view);
    observeSortAndListbox(indexed, fixture.kit, fixture.id, patterns, lexiconStore);
    observeFiltersAndFacets(indexed, fixture.kit, fixture.id, patterns, lexiconStore);
    observeSalePrices(indexed, fixture.kit, fixture.id, patterns, lexiconStore);
    observeModalsAndPagination(indexed, fixture.kit, fixture.id, patterns, lexiconStore, negativeControls);
  }

  const { rules: candidateRules, emittedPatternKeys } = buildCandidateRules(patterns, minCrossKitSupport);
  const { entries: lexiconTokens, rejectedSingleKitPhrases } = buildLexiconTokens(lexiconStore, minCrossKitSupport);
  const kitCoverageMatrix = buildKitCoverageMatrix(patterns, allKits, minCrossKitSupport);
  const rejectedSingleKitPatterns = sortStrings(
    [...patterns.values()].filter((e) => e.kits.size < minCrossKitSupport).map((e) => e.key)
  );
  const patternsByFamily = {};
  for (const entry of [...patterns.values()].sort((a, b) => a.key.localeCompare(b.key))) {
    if (!patternsByFamily[entry.family]) {
      patternsByFamily[entry.family] = [];
    }
    patternsByFamily[entry.family].push({
      patternKey: entry.key,
      kitCount: entry.kits.size,
      supportCount: entry.supportCount,
      fixtureCount: entry.fixtureIds.size,
      emitted: emittedPatternKeys.includes(entry.key)
    });
  }

  return {
    candidateRules,
    lexiconTokens,
    kitCoverageMatrix,
    crossKitSupportStats: {
      totalFixtures: fixtures.length,
      totalKits: allKits.length,
      kits: allKits,
      minCrossKitSupport,
      candidateRuleCount: candidateRules.length,
      factRuleCount: candidateRules.filter((r) => r.kind === "fact").length,
      transitionRuleCount: candidateRules.filter((r) => r.kind === "transition").length,
      lexiconEntryCount: lexiconTokens.length,
      observedPatternCount: patterns.size,
      emittedPatternKeys,
      rejectedSingleKitPatternCount: rejectedSingleKitPatterns.length,
      rejectedSingleKitPatterns,
      rejectedSingleKitPhraseCount: rejectedSingleKitPhrases.length,
      negativeControls,
      patternsByFamily
    }
  };
}

function parseCliArgs(argv) {
  let outPath = null;
  let minCrossKitSupport = DEFAULT_MIN_CROSS_KIT_SUPPORT;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--out") {
      if (!argv[i + 1]) {
        throw new Error("--out requires a file path argument.");
      }
      outPath = argv[i + 1];
      i += 1;
    } else if (arg === "--min-kits") {
      const parsed = Number.parseInt(argv[i + 1] ?? "", 10);
      if (!Number.isInteger(parsed) || parsed < 1) {
        throw new Error("--min-kits requires a positive integer argument.");
      }
      minCrossKitSupport = parsed;
      i += 1;
    } else if (arg !== "--json") {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return { outPath, minCrossKitSupport };
}

function runCli() {
  const { outPath, minCrossKitSupport } = parseCliArgs(process.argv.slice(2));
  const result = mineUiKitStructuralPriors(buildUiKitArchetypeFixtures(), { minCrossKitSupport });
  const json = `${JSON.stringify(result, null, 2)}\n`;
  if (outPath !== null) {
    const resolved = path.resolve(outPath);
    mkdirSync(path.dirname(resolved), { recursive: true });
    writeFileSync(resolved, json, "utf8");
    process.stdout.write(
      `Wrote ${result.candidateRules.length} candidate rules and ${result.lexiconTokens.length} lexicon entries to ${resolved}\n`
    );
  } else {
    process.stdout.write(json);
  }
}

if (typeof process.argv[1] === "string" && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli();
}
