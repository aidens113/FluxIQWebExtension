import type { FactRule } from "@fluxiq/contracts/connections";
import { WEB_L2_OVERLAY_FACT_RULES } from "./overlay-fact-rules";
import { atom, factRule, lit, v, when } from "./rule-builders";
import { WEB_L2_VIEW_STATE_FACT_RULES } from "./view-state-fact-rules";

/**
 * Stratified L2 web FactRules (strata 0-2, aligned with L1 `GLOBAL_L1_RULES`):
 * - Stratum 0: base `node_attr` / `phrase_concept` / `input_binding` classification
 * - Stratum 1: derived availability, overlay activation, and field-input requirements
 * - Stratum 2: composite form-completeness and purchasable offer facts
 */
export const WEB_L2_FACT_RULES: readonly FactRule[] = [
  // ---- Stratum 0 FactRules ----
  factRule(
    "web.fact.read-only-goal-extract",
    "Mark active extract_data goal as read-only so write, cart, and lasting rules never hijack extraction",
    0,
    [when(atom("active_goal_kind", lit("extract_data")))],
    atom("web_read_only_goal", lit(true))
  ),
  ...(["searchQuery", "sortOption", "filterOption", "navCategory", "targetSection"] as const).map((binding) =>
    factRule(
      `web.fact.read-only-goal-${binding}`,
      `Mark goal carrying ${binding} discovery binding as read-only for cart, form, and lasting write rules`,
      0,
      [when(atom("input_binding", lit(binding), v("val", "string")))],
      atom("web_read_only_goal", lit(true))
    )
  ),
  ...([
    ["plain", "plain text", "field"],
    ["email", "email", "field:email"],
    ["tel", "telephone", "field:tel"],
    ["number", "numeric", "field:number"],
    ["url", "URL", "field:url"],
    ["date", "date", "field:date"]
  ] as const).map(([suffix, label, kind]) =>
    factRule(
      `web.fact.text-field-${suffix}`,
      `Classify ${label} input field`,
      0,
      [when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit(kind)))],
      atom("web_text_field", v("f", "nodeId"))
    )
  ),
  factRule(
    "web.fact.search-field",
    "Classify search input field",
    0,
    [when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit("field[search]")))],
    atom("web_search_field", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.header-icon-search-candidate",
    "Classify icon-only clickable control in header as a low-priority search toggle candidate",
    0,
    [
      when(atom("node_attr", v("btn", "nodeId"), lit("zone"), lit("header"))),
      when(atom("node_attr", v("btn", "nodeId"), lit("controlShape"), lit("icon_only"))),
      when(atom("node_attr", v("btn", "nodeId"), lit("open"), lit(true)), "unknown"),
      when(atom("node_attr", v("btn", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("search_submit"), lit("negative")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("dismiss_control"), lit("neutral")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("cookie_reject"), lit("negative")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("add_to_cart"), lit("positive")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("proceed_checkout"), lit("positive")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("publish_content"), lit("neutral")), "unknown"),
      when(atom("offers_action", v("btn", "nodeId"), lit("click")))
    ],
    atom("web_header_icon_control", v("btn", "nodeId"))
  ),
  factRule(
    "web.fact.search-icon-candidate",
    "Classify icon-only clickable control with decoded search iconMeaning as a search trigger candidate",
    0,
    [
      when(atom("node_attr", v("btn", "nodeId"), lit("iconMeaning"), lit("search"))),
      when(atom("node_attr", v("btn", "nodeId"), lit("open"), lit(true)), "unknown"),
      when(atom("node_attr", v("btn", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("search_submit"), lit("negative")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("dismiss_control"), lit("neutral")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
      when(atom("offers_action", v("btn", "nodeId"), lit("click")))
    ],
    atom("web_search_icon_control", v("btn", "nodeId"))
  ),
  factRule(
    "web.fact.close-icon-candidate",
    "Classify clickable control with decoded close iconMeaning as a dismiss candidate",
    0,
    [
      when(atom("node_attr", v("ctrl", "nodeId"), lit("iconMeaning"), lit("close"))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click")))
    ],
    atom("web_close_icon_control", v("ctrl", "nodeId"))
  ),
  factRule(
    "web.fact.in-carousel-list",
    "Mark direct child inside a carousel list so chevron icons inside carousels never trigger pagination",
    0,
    [when(atom("node_attr", v("car", "nodeId"), lit("listRole"), lit("carousel"))), when(atom("child_of", v("n", "nodeId"), v("car", "nodeId")))],
    atom("web_in_carousel", v("n", "nodeId"))
  ),
  ...([
    ["plain", "plain text", "field"],
    ["email", "email", "field:email"],
    ["tel", "telephone", "field:tel"],
    ["number", "numeric", "field:number"],
    ["url", "URL", "field:url"],
    ["date", "date", "field:date"],
    ["password", "password", "field:password"],
    ["search", "search", "field[search]"],
    ["combobox", "combobox", "combobox"]
  ] as const).map(([suffix, label, kind]) =>
    factRule(
      `web.fact.any-field-focused-${suffix}`,
      `Detect focused ${label} input so keyboard shortcuts never type into an active field`,
      0,
      [
        when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit(kind))),
        when(atom("node_attr", v("f", "nodeId"), lit("focused"), lit(true)))
      ],
      atom("web_any_field_focused", lit(true))
    )
  ),
  factRule(
    "web.fact.field-empty-value",
    "Detect field whose exposed value is empty string",
    0,
    [when(atom("node_attr", v("f", "nodeId"), lit("value"), lit("")))],
    atom("web_field_empty", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.view-state-cookie-banner",
    "Detect cookie/consent banner text (excluding agent-opened layers)",
    0,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("cookie_banner"), lit("neutral"))),
      when(atom("node_attr", v("n", "nodeId"), lit("origin"), lit("agent_opened")), "unknown")
    ],
    atom("view_state", lit("cookie_banner"))
  ),
  factRule(
    "web.fact.view-state-cookie-layer",
    "Detect consent layer attribute (excluding agent-opened layers)",
    0,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("layer"), lit("consent"))),
      when(atom("node_attr", v("n", "nodeId"), lit("origin"), lit("agent_opened")), "unknown")
    ],
    atom("view_state", lit("cookie_banner"))
  ),
  factRule(
    "web.fact.view-state-cart-view-h1",
    "Detect shopping cart view from primary heading (avoids false positives on Add to cart buttons)",
    0,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("h1"))),
      when(atom("phrase_concept", v("n", "nodeId"), lit("cart_view"), lit("neutral")))
    ],
    atom("view_state", lit("cart_view"))
  ),
  factRule(
    "web.fact.view-state-cart-view-h2",
    "Detect shopping cart view from secondary heading (avoids false positives on Add to cart buttons)",
    0,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("h2"))),
      when(atom("phrase_concept", v("n", "nodeId"), lit("cart_view"), lit("neutral")))
    ],
    atom("view_state", lit("cart_view"))
  ),
  factRule(
    "web.fact.view-state-signup-h1",
    "Detect account signup page landmark from primary heading",
    0,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("h1"))),
      when(atom("phrase_concept", v("n", "nodeId"), lit("signup_view"), lit("positive")))
    ],
    atom("view_state", lit("signup_view"))
  ),
  factRule(
    "web.fact.view-state-form-submitted",
    "Detect form submission confirmation on non-clickable nodes (avoids matching Submit buttons)",
    0,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("form_submitted"), lit("positive"))),
      when(atom("offers_action", v("n", "nodeId"), lit("click")), "unknown")
    ],
    atom("view_state", lit("form_submitted"))
  ),
  factRule(
    "web.fact.view-state-form-submitted-status",
    "Detect exact Submitted status text on non-clickable nodes",
    0,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("text"), lit("Submitted"))),
      when(atom("offers_action", v("n", "nodeId"), lit("click")), "unknown")
    ],
    atom("view_state", lit("form_submitted"))
  ),
  factRule(
    "web.fact.view-state-search-results",
    "Detect search results view on non-interactive result headings, status nodes, or containers (excludes inputs, buttons, links, forms, and dropdown helper copy)",
    0,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("search_results"), lit("neutral"))),
      when(atom("phrase_concept", v("n", "nodeId"), lit("search_results"), lit("negative")), "unknown"),
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("field[search]")), "unknown"),
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("field")), "unknown"),
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("combobox")), "unknown"),
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("button")), "unknown"),
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("link")), "unknown"),
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("form")), "unknown")
    ],
    atom("view_state", lit("search_results"))
  ),
  factRule(
    "web.fact.view-state-filtered-results",
    "Detect filtered catalog/table results view on non-clickable status text (avoids matching Apply filters buttons)",
    0,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("filtered_results"), lit("neutral"))),
      when(atom("offers_action", v("n", "nodeId"), lit("click")), "unknown")
    ],
    atom("view_state", lit("filtered_results"))
  ),
  factRule(
    "web.fact.view-state-loading-status",
    "Detect active dynamic SPA loading indicator on non-clickable status text",
    0,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("loading_indicator"), lit("neutral"))),
      when(atom("offers_action", v("n", "nodeId"), lit("click")), "unknown")
    ],
    atom("view_state", lit("loading"))
  ),
  factRule(
    "web.fact.view-state-loading-disabled-btn",
    "Detect active dynamic SPA loading indicator on a disabled control",
    0,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("loading_indicator"), lit("neutral"))),
      when(atom("node_attr", v("n", "nodeId"), lit("disabled"), lit(true)))
    ],
    atom("view_state", lit("loading"))
  ),
  factRule(
    "web.fact.combobox-control",
    "Classify ARIA combobox control",
    0,
    [when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit("combobox")))],
    atom("web_combobox_control", v("c", "nodeId"))
  ),
  factRule(
    "web.fact.menuitem-has-child-link",
    "Mark ARIA menuitem wrapper that delegates activation to a clickable child link",
    0,
    [
      when(atom("node_attr", v("mi", "nodeId"), lit("kind"), lit("menuitem"))),
      when(atom("child_of", v("lnk", "nodeId"), v("mi", "nodeId"))),
      when(atom("node_attr", v("lnk", "nodeId"), lit("kind"), lit("link"))),
      when(atom("offers_action", v("lnk", "nodeId"), lit("click")))
    ],
    atom("web_menuitem_has_child_link", v("mi", "nodeId"))
  ),
  factRule(
    "web.fact.menuitem-child-link",
    "Mark clickable link nested directly inside an ARIA menuitem wrapper",
    0,
    [
      when(atom("node_attr", v("mi", "nodeId"), lit("kind"), lit("menuitem"))),
      when(atom("child_of", v("lnk", "nodeId"), v("mi", "nodeId"))),
      when(atom("node_attr", v("lnk", "nodeId"), lit("kind"), lit("link"))),
      when(atom("offers_action", v("lnk", "nodeId"), lit("click")))
    ],
    atom("web_menuitem_child_link", v("lnk", "nodeId"))
  ),
  factRule(
    "web.fact.in-extractable-record-direct",
    "Mark node inside a repeating record directly under an extractable list or table",
    0,
    [
      when(atom("offers_action", v("list", "nodeId"), lit("read_list"))),
      when(atom("repeating_group", v("list", "nodeId"), v("grp", "nodeId"), v("w", "string"))),
      when(atom("record_owner", v("n", "nodeId"), v("grp", "nodeId")))
    ],
    atom("web_in_extractable_record", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-extractable-record-nested",
    "Mark node inside a repeating record under a direct child container of an extractable list or table",
    0,
    [
      when(atom("offers_action", v("list", "nodeId"), lit("read_list"))),
      when(atom("child_of", v("inner", "nodeId"), v("list", "nodeId"))),
      when(atom("repeating_group", v("inner", "nodeId"), v("grp", "nodeId"), v("w", "string"))),
      when(atom("record_owner", v("n", "nodeId"), v("grp", "nodeId")))
    ],
    atom("web_in_extractable_record", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-extractable-record-article",
    "Mark node inside a repeating article card",
    0,
    [
      when(atom("node_attr", v("card", "nodeId"), lit("kind"), lit("article"))),
      when(atom("record_owner", v("card", "nodeId"), v("grp", "nodeId"))),
      when(atom("record_owner", v("n", "nodeId"), v("grp", "nodeId")))
    ],
    atom("web_in_extractable_record", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.nav-category-link",
    "Classify link matching nav_category concept",
    0,
    [when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit("link"))), when(atom("phrase_concept", v("c", "nodeId"), lit("nav_category"), lit("neutral")))],
    atom("web_nav_category_control", v("c", "nodeId"))
  ),
  factRule(
    "web.fact.nav-category-tab",
    "Classify tab matching nav_category concept",
    0,
    [when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit("tab"))), when(atom("phrase_concept", v("c", "nodeId"), lit("nav_category"), lit("neutral")))],
    atom("web_nav_category_control", v("c", "nodeId"))
  ),
  factRule(
    "web.fact.nav-category-button",
    "Classify button matching nav_category concept",
    0,
    [when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit("button"))), when(atom("phrase_concept", v("c", "nodeId"), lit("nav_category"), lit("neutral")))],
    atom("web_nav_category_control", v("c", "nodeId"))
  ),
  factRule(
    "web.fact.data-region-table",
    "Classify table landmark as structured data region",
    0,
    [when(atom("node_attr", v("t", "nodeId"), lit("kind"), lit("table")))],
    atom("web_data_region", v("t", "nodeId"))
  ),
  factRule(
    "web.fact.sortable-column-header",
    "Classify clickable table columnheader as sortable",
    0,
    [when(atom("node_attr", v("h", "nodeId"), lit("kind"), lit("columnheader"))), when(atom("offers_action", v("h", "nodeId"), lit("click")))],
    atom("web_sortable_header", v("h", "nodeId"))
  ),
  factRule(
    "web.fact.extractable-list",
    "Mark node offering read_list as an extractable list or table",
    0,
    [when(atom("offers_action", v("l", "nodeId"), lit("read_list")))],
    atom("web_extractable_list", v("l", "nodeId"))
  ),
  factRule(
    "web.fact.pagination-control",
    "Classify clickable pagination control while excluding view_details phrases such as Learn more",
    0,
    [
      when(atom("phrase_concept", v("c", "nodeId"), lit("next_page_control"), lit("neutral"))),
      when(atom("phrase_concept", v("c", "nodeId"), lit("next_page_control"), lit("negative")), "unknown"),
      when(atom("phrase_concept", v("c", "nodeId"), lit("view_details"), lit("neutral")), "unknown"),
      when(atom("offers_action", v("c", "nodeId"), lit("click")))
    ],
    atom("web_pagination_control", v("c", "nodeId"))
  ),
  factRule(
    "web.fact.metadata-node-time",
    "Classify time node as structured metadata value",
    0,
    [when(atom("node_attr", v("m", "nodeId"), lit("kind"), lit("time")))],
    atom("web_metadata_node", v("m", "nodeId"))
  ),
  factRule(
    "web.fact.card-matches-target",
    "Mark parent card whose child matches targetQuery binding",
    0,
    [
      when(atom("input_binding", lit("targetQuery"), v("q", "string"))),
      when(atom("child_of", v("child", "nodeId"), v("card", "nodeId"))),
      when(atom("matches_query", v("child", "nodeId"), v("q", "string")))
    ],
    atom("web_card_matches_target", v("card", "nodeId"))
  ),
  factRule(
    "web.fact.variant-control-candidate",
    "Detect unselected interactive variant swatch/button matching variantOption",
    0,
    [
      when(atom("input_binding", lit("variantOption"), v("opt", "string"))),
      when(atom("matches_query", v("ctrl", "nodeId"), v("opt", "string"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit("button"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("pressed"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("marked"), lit(true)), "unknown")
    ],
    atom("web_variant_button_pending", v("ctrl", "nodeId"), v("opt", "string"))
  ),
  factRule(
    "web.fact.field-matches-name",
    "Match input binding against exposed field name",
    0,
    [
      when(atom("input_binding", v("k", "string"), v("val", "string"))),
      when(atom("matches_query", v("f", "nodeId"), lit("name"), v("k", "string")))
    ],
    atom("web_field_binding", v("f", "nodeId"), v("k", "string"), v("val", "string"))
  ),
  factRule(
    "web.fact.field-matches-placeholder",
    "Match input binding against exposed field placeholder",
    0,
    [
      when(atom("input_binding", v("k", "string"), v("val", "string"))),
      when(atom("matches_query", v("f", "nodeId"), lit("placeholder"), v("k", "string")))
    ],
    atom("web_field_binding", v("f", "nodeId"), v("k", "string"), v("val", "string"))
  ),
  factRule(
    "web.fact.field-matches-text",
    "Match input binding against exposed field text",
    0,
    [
      when(atom("input_binding", v("k", "string"), v("val", "string"))),
      when(atom("matches_query", v("f", "nodeId"), lit("text"), v("k", "string")))
    ],
    atom("web_field_binding", v("f", "nodeId"), v("k", "string"), v("val", "string"))
  ),
  factRule(
    "web.fact.field-matches-description",
    "Match input binding against exposed field description",
    0,
    [
      when(atom("input_binding", v("k", "string"), v("val", "string"))),
      when(atom("matches_query", v("f", "nodeId"), lit("description"), v("k", "string")))
    ],
    atom("web_field_binding", v("f", "nodeId"), v("k", "string"), v("val", "string"))
  ),

  // ---- Stratum 1 FactRules (matches L1 control_unavailable stratum 1 with base predicates only) ----
  factRule(
    "web.fact.pagination-next-icon-candidate",
    "Classify clickable chevron_next icon outside carousels, overlays, and records as a pagination next candidate",
    1,
    [
      when(atom("node_attr", v("c", "nodeId"), lit("iconMeaning"), lit("chevron_next"))),
      when(atom("phrase_concept", v("c", "nodeId"), lit("carousel_slide_control"), lit("neutral")), "unknown"),
      when(atom("phrase_concept", v("c", "nodeId"), lit("next_page_control"), lit("negative")), "unknown"),
      when(atom("phrase_concept", v("c", "nodeId"), lit("view_details"), lit("neutral")), "unknown"),
      when(atom("node_attr", v("c", "nodeId"), lit("disabled"), lit(true)), "unknown"),
      when(atom("node_attr", v("c", "nodeId"), lit("zone"), lit("overlay")), "unknown"),
      when(atom("web_in_carousel", v("c", "nodeId")), "unknown"),
      when(atom("web_in_extractable_record", v("c", "nodeId")), "unknown"),
      when(atom("offers_action", v("c", "nodeId"), lit("click")))
    ],
    atom("web_pagination_next_icon_control", v("c", "nodeId"))
  ),
  factRule(
    "web.fact.control-unavailable-covered",
    "Flag covered control as unavailable",
    1,
    [when(atom("node_attr", v("n", "nodeId"), lit("covered"), lit(true)))],
    atom("control_unavailable", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.control-unavailable-readonly",
    "Flag readonly control as unavailable",
    1,
    [when(atom("node_attr", v("n", "nodeId"), lit("readonly"), lit(true)))],
    atom("control_unavailable", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.control-unavailable-frame",
    "Flag unavailable frame node as unavailable",
    1,
    [when(atom("node_attr", v("n", "nodeId"), lit("unavailable"), lit(true)))],
    atom("control_unavailable", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.auth-gate-password-field",
    "Detect active authentication gate from visible password input field only when no extractable list is visible",
    1,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("field:password"))),
      when(atom("web_extractable_list", v("l", "nodeId")), "unknown")
    ],
    atom("web_auth_gate_active", lit(true))
  ),
  factRule(
    "web.fact.auth-gate-heading-h1",
    "Detect active authentication gate from primary heading",
    1,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("h1"))),
      when(atom("phrase_concept", v("n", "nodeId"), lit("auth_gate"), lit("neutral")))
    ],
    atom("web_auth_gate_active", lit(true))
  ),
  factRule(
    "web.fact.auth-gate-dialog",
    "Detect active authentication gate from dialog prompt",
    1,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("dialog"))),
      when(atom("phrase_concept", v("n", "nodeId"), lit("auth_gate"), lit("neutral")))
    ],
    atom("web_auth_gate_active", lit(true))
  ),
  factRule(
    "web.fact.auth-gate-heading-h2",
    "Detect active authentication gate from secondary heading only when no extractable list is visible",
    1,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("h2"))),
      when(atom("phrase_concept", v("n", "nodeId"), lit("auth_gate"), lit("neutral"))),
      when(atom("web_in_extractable_record", v("n", "nodeId")), "unknown"),
      when(atom("web_extractable_list", v("l", "nodeId")), "unknown")
    ],
    atom("web_auth_gate_active", lit(true))
  ),
  factRule(
    "web.fact.auth-gate-prompt",
    "Detect active authentication gate from gate prompt phrasing only outside records when no extractable list is visible",
    1,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("auth_gate_prompt"), lit("neutral"))),
      when(atom("web_in_extractable_record", v("n", "nodeId")), "unknown"),
      when(atom("web_extractable_list", v("l", "nodeId")), "unknown")
    ],
    atom("web_auth_gate_active", lit(true))
  ),
  factRule(
    "web.fact.sort-control-tab",
    "Classify tab matching sort_option concept outside extractable data records",
    1,
    [
      when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit("tab"))),
      when(atom("phrase_concept", v("c", "nodeId"), lit("sort_option"), lit("neutral"))),
      when(atom("web_in_extractable_record", v("c", "nodeId")), "unknown")
    ],
    atom("web_sort_control", v("c", "nodeId"))
  ),
  factRule(
    "web.fact.sort-control-link",
    "Classify link matching sort_option concept outside extractable data records",
    1,
    [
      when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit("link"))),
      when(atom("phrase_concept", v("c", "nodeId"), lit("sort_option"), lit("neutral"))),
      when(atom("web_in_extractable_record", v("c", "nodeId")), "unknown")
    ],
    atom("web_sort_control", v("c", "nodeId"))
  ),
  factRule(
    "web.fact.sort-control-button",
    "Classify button matching sort_option concept outside extractable data records",
    1,
    [
      when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit("button"))),
      when(atom("phrase_concept", v("c", "nodeId"), lit("sort_option"), lit("neutral"))),
      when(atom("web_in_extractable_record", v("c", "nodeId")), "unknown")
    ],
    atom("web_sort_control", v("c", "nodeId"))
  ),
  ...(["select", "combobox"] as const).map((kind) =>
    factRule(
      `web.fact.sort-control-above-dominant-${kind}`,
      `Classify unlabeled ${kind} directly above the dominant list as a candidate sort control`,
      1,
      [
        when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit(kind))),
        when(atom("node_attr", v("c", "nodeId"), lit("aboveList"), v("list", "nodeId"))),
        when(atom("node_attr", v("list", "nodeId"), lit("listRole"), lit("dominant"))),
        when(atom("phrase_concept", v("c", "nodeId"), lit("sort_control"), lit("negative")), "unknown"),
        when(atom("matches_query", v("c", "nodeId"), lit("page")), "unknown"),
        when(atom("matches_query", v("c", "nodeId"), lit("show")), "unknown")
      ],
      atom("web_sort_control", v("c", "nodeId"))
    )
  ),
  factRule(
    "web.fact.visible-sort-option-match-option",
    "Detect visible listbox option outside extractable records matching sortOption",
    1,
    [
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("node_attr", v("optNode", "nodeId"), lit("kind"), lit("option"))),
      when(atom("matches_query", v("optNode", "nodeId"), v("opt", "string"))),
      when(atom("web_in_extractable_record", v("optNode", "nodeId")), "unknown")
    ],
    atom("web_visible_sort_option_match", lit(true))
  ),
  factRule(
    "web.fact.visible-sort-option-match-menuitem",
    "Detect visible menuitem outside extractable records matching sortOption",
    1,
    [
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("node_attr", v("optNode", "nodeId"), lit("kind"), lit("menuitem"))),
      when(atom("matches_query", v("optNode", "nodeId"), v("opt", "string"))),
      when(atom("web_in_extractable_record", v("optNode", "nodeId")), "unknown")
    ],
    atom("web_visible_sort_option_match", lit(true))
  ),
  factRule(
    "web.fact.visible-sort-option-match-menuitem-link",
    "Detect visible clickable link inside a menuitem wrapper outside extractable records matching sortOption",
    1,
    [
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("web_menuitem_child_link", v("optNode", "nodeId"))),
      when(atom("matches_query", v("optNode", "nodeId"), v("opt", "string"))),
      when(atom("web_in_extractable_record", v("optNode", "nodeId")), "unknown")
    ],
    atom("web_visible_sort_option_match", lit(true))
  ),
  factRule(
    "web.fact.field-needs-required",
    "Mark empty required text field as needing input",
    1,
    [
      when(atom("web_text_field", v("f", "nodeId"))),
      when(atom("node_attr", v("f", "nodeId"), lit("required"), lit(true))),
      when(atom("web_field_empty", v("f", "nodeId")))
    ],
    atom("web_field_needs_input", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.field-needs-invalid",
    "Mark invalid text field as needing recovery input",
    1,
    [
      when(atom("web_text_field", v("f", "nodeId"))),
      when(atom("node_attr", v("f", "nodeId"), lit("invalid"), lit(true)))
    ],
    atom("web_field_needs_input", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.checkbox-needs-consent",
    "Mark unchecked required checkbox as needing check",
    1,
    [
      when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit("checkbox"))),
      when(atom("node_attr", v("c", "nodeId"), lit("required"), lit(true))),
      when(atom("node_attr", v("c", "nodeId"), lit("unchecked"), lit(true)))
    ],
    atom("web_checkbox_needs_check", v("c", "nodeId"))
  ),
  factRule(
    "web.fact.view-loading-progressbar",
    "Expose active loading gate from explicit progressbar outside extractable records",
    1,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("progressbar"))),
      when(atom("web_in_extractable_record", v("n", "nodeId")), "unknown")
    ],
    atom("web_view_loading", lit(true))
  ),
  factRule(
    "web.fact.view-loading-status-role",
    "Expose active loading gate from explicit status node matching loading_indicator outside extractable records",
    1,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("status"))),
      when(atom("phrase_concept", v("n", "nodeId"), lit("loading_indicator"), lit("neutral"))),
      when(atom("web_in_extractable_record", v("n", "nodeId")), "unknown")
    ],
    atom("web_view_loading", lit(true))
  ),
  factRule(
    "web.fact.view-loading-no-list-status",
    "Expose active loading gate from non-clickable loading indicator when no extractable list is visible",
    1,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("loading_indicator"), lit("neutral"))),
      when(atom("offers_action", v("n", "nodeId"), lit("click")), "unknown"),
      when(atom("web_in_extractable_record", v("n", "nodeId")), "unknown"),
      when(atom("web_extractable_list", v("l", "nodeId")), "unknown")
    ],
    atom("web_view_loading", lit(true))
  ),
  factRule(
    "web.fact.view-loading-no-list-disabled",
    "Expose active loading gate from disabled loading control when no extractable list is visible",
    1,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("loading_indicator"), lit("neutral"))),
      when(atom("node_attr", v("n", "nodeId"), lit("disabled"), lit(true))),
      when(atom("web_in_extractable_record", v("n", "nodeId")), "unknown"),
      when(atom("web_extractable_list", v("l", "nodeId")), "unknown")
    ],
    atom("web_view_loading", lit(true))
  ),
  factRule(
    "web.fact.view-loading-ready-wait",
    "Expose active loading gate when readyText is requested and a non-clickable loading indicator sits outside extractable records",
    1,
    [
      when(atom("input_binding", lit("readyText"), v("ready", "string"))),
      when(atom("phrase_concept", v("n", "nodeId"), lit("loading_indicator"), lit("neutral"))),
      when(atom("offers_action", v("n", "nodeId"), lit("click")), "unknown"),
      when(atom("web_in_extractable_record", v("n", "nodeId")), "unknown")
    ],
    atom("web_view_loading", lit(true))
  ),
  factRule(
    "web.fact.search-query-entered",
    "Detect search field that already contains the requested searchQuery binding",
    1,
    [
      when(atom("web_search_field", v("f", "nodeId"))),
      when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
      when(atom("matches_query", v("f", "nodeId"), lit("value"), v("q", "string")))
    ],
    atom("web_search_query_entered", lit(true))
  ),
  factRule(
    "web.fact.variant-pending-flag",
    "Block add-to-cart until pending variant button is selected",
    1,
    [when(atom("web_variant_button_pending", v("ctrl", "nodeId"), v("opt", "string")))],
    atom("web_variant_pending", lit(true))
  ),
  factRule(
    "web.fact.offer-excluded-price",
    "Exclude offer whose price exceeds maxPrice binding via Core math_eval",
    1,
    [
      when(atom("container_price", v("card", "nodeId"), v("price", "number"), v("currency", "string"))),
      when(atom("input_binding", lit("maxPrice"), v("maxP", "number"))),
      when(atom("math_eval", lit("gt"), v("price", "number"), v("maxP", "number")))
    ],
    atom("web_offer_excluded", v("card", "nodeId"))
  ),
  factRule(
    "web.fact.offer-excluded-rating",
    "Exclude offer whose rating is below minRating binding via Core math_eval",
    1,
    [
      when(atom("container_rating", v("card", "nodeId"), v("rating", "number"), v("scale", "number"))),
      when(atom("input_binding", lit("minRating"), v("minR", "number"))),
      when(atom("math_eval", lit("lt"), v("rating", "number"), v("minR", "number")))
    ],
    atom("web_offer_excluded", v("card", "nodeId"))
  ),

  // ---- Stratum 2 FactRules ----
  factRule(
    "web.fact.form-incomplete-required",
    "Mark form incomplete when any required field needs input",
    2,
    [when(atom("web_field_needs_input", v("f", "nodeId")))],
    atom("web_form_incomplete", lit("required"))
  ),
  factRule(
    "web.fact.form-incomplete-consent",
    "Mark form incomplete when a required checkbox is unchecked",
    2,
    [when(atom("web_checkbox_needs_check", v("c", "nodeId")))],
    atom("web_form_incomplete", lit("consent"))
  ),
  factRule(
    "web.fact.available-offer",
    "Derive available product offer from L1 container price and availability",
    2,
    [
      when(atom("container_price", v("card", "nodeId"), v("price", "number"), v("currency", "string"))),
      when(atom("item_available", v("card", "nodeId")), "true")
    ],
    atom("web_available_offer", v("card", "nodeId"), v("price", "number"), v("currency", "string"))
  ),
  ...WEB_L2_OVERLAY_FACT_RULES,
  ...WEB_L2_VIEW_STATE_FACT_RULES
];
