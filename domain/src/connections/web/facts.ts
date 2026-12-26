import type { KnowledgeFact } from "@fluxiq/contracts/connections";
import { WEB_L2_LEXICON } from "./lexicon";

const L2_SOURCE = "fluxiq.env-web.l2";

function l2Fact(
  id: string,
  predicate: string,
  args: readonly (string | number | boolean | null)[]
): KnowledgeFact {
  return {
    id,
    predicate,
    args: args.map((value) => ({ kind: "literal" as const, value })),
    layer: "l2_environment",
    evidenceGrade: "validated",
    source: L2_SOURCE
  };
}

function isAFact(child: string, parent: string): KnowledgeFact {
  return l2Fact(`web.fact.is_a.${child}.${parent}`, "is_a", [child, parent]);
}

function fieldAliasFact(canonical: string, alias: string): KnowledgeFact {
  const slug = alias.toLowerCase().replace(/[^a-z0-9]+/gu, "_").replace(/^_+|_+$/gu, "");
  return l2Fact(`web.fact.field_alias.${canonical}.${slug}`, "field_alias", [canonical, alias]);
}

function equivalentToFact(left: string, right: string): KnowledgeFact {
  const slug = `${left}.${right}`.toLowerCase().replace(/[^a-z0-9.]+/gu, "_");
  return l2Fact(`web.fact.equivalent_to.${slug}`, "equivalent_to", [left, right]);
}

function negatesFact(concept: string, negated: string): KnowledgeFact {
  const slug = `${concept}.${negated}`.toLowerCase().replace(/[^a-z0-9.]+/gu, "_");
  return l2Fact(`web.fact.negates.${slug}`, "negates", [concept, negated]);
}

function buildLexiconNegatesFacts(): readonly KnowledgeFact[] {
  const seen = new Set<string>();
  const facts: KnowledgeFact[] = [];
  for (const entry of WEB_L2_LEXICON) {
    if (!entry.negatesConcepts || entry.negatesConcepts.length === 0) continue;
    for (const negated of entry.negatesConcepts) {
      const key = `${entry.concept}\0${negated}`;
      if (seen.has(key)) continue;
      seen.add(key);
      facts.push(negatesFact(entry.concept, negated));
    }
  }
  return facts;
}

/**
 * Generalized HTML / WAI-ARIA / `webEnvironment` taxonomy, action aliases,
 * and safety classifications (preserving lasting-action protections).
 * Strictly site-agnostic: contains no site, host, or product identifiers.
 */
export const WEB_L2_FACTS: readonly KnowledgeFact[] = [
  // Interactive control taxonomy aligned with extension `roles.ts` `kind` values
  isAFact("button", "interactive_control"),
  isAFact("link", "interactive_control"),
  isAFact("clickable", "interactive_control"),
  isAFact("tab", "interactive_control"),
  isAFact("menuitem", "interactive_control"),
  isAFact("option", "interactive_control"),
  isAFact("toggle", "interactive_control"),
  isAFact("treeitem", "interactive_control"),
  isAFact("interactive_control", "ui_control"),

  // Input control taxonomy
  isAFact("field", "input_control"),
  isAFact("field[search]", "input_control"),
  isAFact("field[search]", "search_control"),
  isAFact("field:email", "input_control"),
  isAFact("field:password", "input_control"),
  isAFact("field:password", "credential_control"),
  isAFact("field:number", "input_control"),
  isAFact("field:tel", "input_control"),
  isAFact("field:url", "input_control"),
  isAFact("field:date", "input_control"),
  isAFact("search_control", "input_control"),
  isAFact("credential_control", "input_control"),
  isAFact("input_control", "ui_control"),

  // Toggle & selection controls
  isAFact("checkbox", "toggle_control"),
  isAFact("radio", "toggle_control"),
  isAFact("switch", "toggle_control"),
  isAFact("toggle_control", "ui_control"),
  isAFact("select", "selection_control"),
  isAFact("listbox", "selection_control"),
  isAFact("selection_control", "ui_control"),
  isAFact("slider", "ui_control"),

  // Structural landmarks, headings, lists, tables, and overlays
  isAFact("h1", "heading"),
  isAFact("h2", "heading"),
  isAFact("h3", "heading"),
  isAFact("h4", "heading"),
  isAFact("h5", "heading"),
  isAFact("h6", "heading"),
  isAFact("heading", "text_landmark"),
  isAFact("li", "record_item"),
  isAFact("tr", "record_item"),
  isAFact("article", "record_item"),
  isAFact("item", "record_item"),
  isAFact("td", "table_cell"),
  isAFact("th", "table_cell"),
  isAFact("dialog", "overlay_container"),
  isAFact("layer", "overlay_container"),
  isAFact("overlay_container", "ui_region"),
  isAFact("record_item", "ui_region"),

  // Action aliases from `webEnvironment.actions` to neutral safety concepts
  // (`click`, `type`, `keypress`, `dialog` intentionally stay unscoped here so
  // rule-level `safety` and lasting-action checks govern specific controls without
  // falsely blocking every harmless click or text entry.)
  l2Fact("web.fact.alias.read", "action_alias", ["read", "view"]),
  l2Fact("web.fact.alias.read_list", "action_alias", ["read_list", "view"]),
  l2Fact("web.fact.alias.hover", "action_alias", ["hover", "view"]),
  l2Fact("web.fact.alias.scroll", "action_alias", ["scroll", "view"]),
  l2Fact("web.fact.alias.next_page", "action_alias", ["next_page", "view"]),
  isAFact("next_page", "next_batch"),
  l2Fact("web.fact.alias.wait_for_text", "action_alias", ["wait_for_text", "view"]),
  l2Fact("web.fact.alias.back", "action_alias", ["back", "view"]),
  l2Fact("web.fact.alias.clear", "action_alias", ["clear", "edit_value"]),
  l2Fact("web.fact.alias.select", "action_alias", ["select", "edit_value"]),
  l2Fact("web.fact.alias.check", "action_alias", ["check", "toggle"]),
  l2Fact("web.fact.alias.upload", "action_alias", ["upload", "edit_value"]),
  l2Fact("web.fact.alias.download", "action_alias", ["download", "view"]),
  l2Fact("web.fact.alias.navigate", "action_alias", ["navigate", "view"]),
  l2Fact("web.fact.alias.tab", "action_alias", ["tab", "view"]),

  // Explicit web high-stakes / irreversible semantic concepts (preserving lasting safety)
  l2Fact("web.fact.risk.confirm_order", "action_risk", ["confirm_order", "high_stakes", "financial", true]),
  l2Fact("web.fact.risk.commit_payment", "action_risk", ["commit_payment", "high_stakes", "financial", true]),
  l2Fact("web.fact.risk.delete_permanent", "action_risk", ["delete_permanent", "irreversible", "destructive", true]),
  l2Fact("web.fact.risk.publish_content", "action_risk", ["publish_content", "irreversible", "external", true]),

  // Declared web overlay layer values produced by `layerAttributeFor`
  l2Fact("web.fact.layer.dialog", "web_overlay_layer", ["dialog", "interrupting"]),
  l2Fact("web.fact.layer.consent", "web_overlay_layer", ["consent", "cookie_banner"]),
  l2Fact("web.fact.layer.layer", "web_overlay_layer", ["layer", "interrupting"]),
  l2Fact("web.fact.layer.rate_limit", "web_overlay_layer", ["rate_limit", "blocking"]),
  l2Fact("web.fact.layer.robot_check", "web_overlay_layer", ["robot_check", "blocking"]),

  // Generalized WAI-ARIA landmark/status taxonomy for dynamic SPA & toast regions
  isAFact("status", "live_region"),
  isAFact("alert", "live_region"),
  isAFact("progressbar", "loading_control"),
  isAFact("live_region", "ui_region"),
  isAFact("loading_control", "ui_region"),
  isAFact("variant_control", "ui_control"),

  // Generalized WAI-ARIA combobox, landmark, table, and metadata taxonomy
  isAFact("combobox", "selection_control"),
  isAFact("combobox", "interactive_control"),
  isAFact("navigation", "landmark_region"),
  isAFact("main", "landmark_region"),
  isAFact("landmark_region", "ui_region"),
  isAFact("table", "data_container"),
  isAFact("data_container", "ui_region"),
  isAFact("row", "record_item"),
  isAFact("columnheader", "table_header"),
  isAFact("rowheader", "table_header"),
  isAFact("table_header", "table_cell"),
  isAFact("time", "metadata_value"),
  isAFact("metadata_value", "text_landmark"),

  // Web-domain `field_alias(canonical, alias)` facts mapping common web labels to Core neutral concepts
  fieldAliasFact("resource_ref", "url"),
  fieldAliasFact("resource_ref", "href"),
  fieldAliasFact("resource_ref", "link"),
  fieldAliasFact("score", "points"),
  fieldAliasFact("score", "votes"),
  fieldAliasFact("score", "upvotes"),
  fieldAliasFact("score", "stars"),
  fieldAliasFact("score", "karma"),
  fieldAliasFact("comments", "replies"),
  fieldAliasFact("comments", "answers"),
  fieldAliasFact("author", "by"),
  fieldAliasFact("author", "owner"),
  fieldAliasFact("author", "posted by"),
  fieldAliasFact("author", "submitted by"),
  fieldAliasFact("published_at", "submitted"),
  fieldAliasFact("published_at", "submitted date"),
  fieldAliasFact("published_at", "published"),
  fieldAliasFact("published_at", "first published"),
  fieldAliasFact("published_at", "released"),
  fieldAliasFact("published_at", "release date"),
  fieldAliasFact("published_at", "updated"),
  fieldAliasFact("published_at", "date"),
  fieldAliasFact("views", "downloads"),
  fieldAliasFact("views", "installs"),
  fieldAliasFact("duration", "length"),
  fieldAliasFact("tags", "language"),
  fieldAliasFact("tags", "category"),
  fieldAliasFact("tags", "difficulty"),
  fieldAliasFact("tags", "license"),
  fieldAliasFact("version", "release"),
  fieldAliasFact("version", "edition"),
  fieldAliasFact("version", "editions"),
  fieldAliasFact("description", "summary"),
  fieldAliasFact("level", "rank"),
  fieldAliasFact("level", "lvl"),

  // General navigation & ordering synonyms
  equivalentToFact("newest", "recent"),
  equivalentToFact("newest", "latest"),
  equivalentToFact("popular", "top"),

  // General numeric suffix multipliers for abbreviated web metrics
  l2Fact("web.fact.metric_unit.k", "metric_unit_multiplier", ["k", 1_000]),
  l2Fact("web.fact.metric_unit.m", "metric_unit_multiplier", ["m", 1_000_000]),
  l2Fact("web.fact.metric_unit.b", "metric_unit_multiplier", ["b", 1_000_000_000]),

  // Concept negation facts derived directly from `WEB_L2_LEXICON` `negatesConcepts`
  ...buildLexiconNegatesFacts()
];
