import type { ConnectionRule, FactRule, TransitionRule } from "@fluxiq/contracts/connections";
import {
  atom,
  factRule,
  lit,
  NOT_AUTH_BLOCKED,
  NOT_BLOCKED_BY_OVERLAY,
  NOT_LOADING,
  NOT_UNAVAILABLE,
  transitionRule,
  v,
  when
} from "./rule-builders";

const READ_GUARDS = (node: ReturnType<typeof v>) => [
  NOT_UNAVAILABLE(node),
  NOT_BLOCKED_BY_OVERLAY,
  NOT_AUTH_BLOCKED,
  NOT_LOADING
];

const SORT_TRIGGER_NOT_EXCLUDED = (ctrl: ReturnType<typeof v>) => [
  when(atom("node_attr", ctrl, lit("kind"), lit("field[search]")), "unknown"),
  when(atom("node_attr", ctrl, lit("kind"), lit("field")), "unknown"),
  when(atom("node_attr", ctrl, lit("kind"), lit("toggle")), "unknown"),
  when(atom("node_attr", ctrl, lit("zone"), lit("header")), "unknown"),
  when(atom("node_attr", ctrl, lit("zone"), lit("footer")), "unknown"),
  when(atom("phrase_concept", ctrl, lit("sort_control"), lit("negative")), "unknown"),
  when(atom("phrase_concept", ctrl, lit("search_trigger"), lit("neutral")), "unknown"),
  when(atom("phrase_concept", ctrl, lit("filter_control"), lit("neutral")), "unknown"),
  when(atom("matches_query", ctrl, lit("filter")), "unknown"),
  when(atom("matches_query", ctrl, lit("page")), "unknown"),
  when(atom("matches_query", ctrl, lit("show")), "unknown")
];

/**
 * Stratified L2 web FactRules expressing cross-kit structural priors mined from
 * canonical UI archetypes: sort triggers & portal listboxes, predictive search,
 * filter disclosures & facet panels, struck-vs-active sale prices, bounded
 * modal close controls, and pager next chevrons.
 *
 * Strictly uses exposed (`showToModel: true`) `webEnvironment` attributes,
 * real `webEnvironment` actions, and K3 `expectedTruth: "unknown"` guards.
 */
export const WEB_L2_UIKIT_PRIOR_FACT_RULES: readonly FactRule[] = [
  // ---- Stratum 0: base cross-kit structural archetypes ----
  factRule(
    "web.uikit.fact.sort-trigger-above-dominant-select",
    "Classify native select directly above dominant list as a sort trigger candidate",
    0,
    [
      when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit("select"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("aboveList"), v("list", "nodeId"))),
      when(atom("node_attr", v("list", "nodeId"), lit("listRole"), lit("dominant"))),
      ...SORT_TRIGGER_NOT_EXCLUDED(v("ctrl", "nodeId"))
    ],
    atom("web_uikit_sort_trigger", v("ctrl", "nodeId"))
  ),
  factRule(
    "web.uikit.fact.sort-trigger-above-dominant-combobox",
    "Classify combobox directly above dominant list as a sort trigger candidate",
    0,
    [
      when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit("combobox"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("aboveList"), v("list", "nodeId"))),
      when(atom("node_attr", v("list", "nodeId"), lit("listRole"), lit("dominant"))),
      ...SORT_TRIGGER_NOT_EXCLUDED(v("ctrl", "nodeId"))
    ],
    atom("web_uikit_sort_trigger", v("ctrl", "nodeId"))
  ),
  factRule(
    "web.uikit.fact.sort-trigger-closed-above-dominant",
    "Classify closed clickable control directly above dominant list as an expandable sort trigger",
    0,
    [
      when(atom("node_attr", v("ctrl", "nodeId"), lit("closed"), lit(true))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("aboveList"), v("list", "nodeId"))),
      when(atom("node_attr", v("list", "nodeId"), lit("listRole"), lit("dominant"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      ...SORT_TRIGGER_NOT_EXCLUDED(v("ctrl", "nodeId"))
    ],
    atom("web_uikit_sort_trigger", v("ctrl", "nodeId"))
  ),
  factRule(
    "web.uikit.fact.portal-listbox-container",
    "Mark overlay listbox as a portal option container",
    0,
    [
      when(atom("node_attr", v("box", "nodeId"), lit("kind"), lit("listbox"))),
      when(atom("node_attr", v("box", "nodeId"), lit("zone"), lit("overlay")))
    ],
    atom("web_uikit_portal_listbox", v("box", "nodeId"))
  ),
  factRule(
    "web.uikit.fact.filter-disclosure-closed",
    "Classify closed filter button as a collapsed filter disclosure trigger",
    0,
    [
      when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit("button"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("closed"), lit(true))),
      when(atom("matches_query", v("ctrl", "nodeId"), lit("filter"))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("clear_filters"), lit("neutral")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click")))
    ],
    atom("web_uikit_filter_disclosure", v("ctrl", "nodeId"))
  ),
  factRule(
    "web.uikit.fact.facet-panel-container",
    "Mark region containing checkable checkboxes as a facet filter panel",
    0,
    [
      when(atom("node_attr", v("panel", "nodeId"), lit("kind"), lit("region"))),
      when(atom("child_of", v("cb", "nodeId"), v("panel", "nodeId"))),
      when(atom("node_attr", v("cb", "nodeId"), lit("kind"), lit("checkbox"))),
      when(atom("offers_action", v("cb", "nodeId"), lit("check")))
    ],
    atom("web_uikit_facet_panel", v("panel", "nodeId"))
  ),
  factRule(
    "web.uikit.fact.struck-original-price",
    "Classify struck price node inside an article card as the crossed-out original price",
    0,
    [
      when(atom("node_attr", v("card", "nodeId"), lit("kind"), lit("article"))),
      when(atom("child_of", v("oldPrice", "nodeId"), v("card", "nodeId"))),
      when(atom("node_attr", v("oldPrice", "nodeId"), lit("visualRole"), lit("price"))),
      when(atom("node_attr", v("oldPrice", "nodeId"), lit("struck"), lit(true)))
    ],
    atom("web_uikit_struck_price", v("card", "nodeId"), v("oldPrice", "nodeId"))
  ),
  factRule(
    "web.uikit.fact.modal-dialog-root",
    "Mark blocking non-agent-opened, non-goal-control modal dialog container",
    2,
    [
      when(atom("node_attr", v("dlg", "nodeId"), lit("modal"), lit(true))),
      when(atom("node_attr", v("dlg", "nodeId"), lit("layer"), lit("dialog"))),
      when(atom("node_attr", v("dlg", "nodeId"), lit("origin"), lit("agent_opened")), "unknown"),
      when(atom("web_goal_control_overlay", v("dlg", "nodeId")), "unknown")
    ],
    atom("web_uikit_modal_root", v("dlg", "nodeId"))
  ),

  // ---- Stratum 1: derived portal, predictive search, facet, price, modal-d1, and pager facts ----
  factRule(
    "web.uikit.fact.portal-listbox-option",
    "Mark clickable option directly under an overlay portal listbox",
    1,
    [
      when(atom("web_uikit_portal_listbox", v("box", "nodeId"))),
      when(atom("child_of", v("optNode", "nodeId"), v("box", "nodeId"))),
      when(atom("node_attr", v("optNode", "nodeId"), lit("kind"), lit("option"))),
      when(atom("offers_action", v("optNode", "nodeId"), lit("click")))
    ],
    atom("web_uikit_portal_option", v("optNode", "nodeId"))
  ),
  factRule(
    "web.uikit.fact.portal-agent-opened-non-blocking",
    "Mark agent-opened overlay listbox as non-blocking portal",
    1,
    [
      when(atom("web_uikit_portal_listbox", v("box", "nodeId"))),
      when(atom("node_attr", v("box", "nodeId"), lit("origin"), lit("agent_opened")))
    ],
    atom("web_uikit_non_blocking_portal", v("box", "nodeId"))
  ),
  factRule(
    "web.uikit.fact.predictive-search-input",
    "Mark open header typing input paired with an overlay listbox as predictive search",
    1,
    [
      when(atom("node_attr", v("field", "nodeId"), lit("open"), lit(true))),
      when(atom("node_attr", v("field", "nodeId"), lit("zone"), lit("header"))),
      when(atom("offers_action", v("field", "nodeId"), lit("type"))),
      when(atom("web_uikit_portal_listbox", v("box", "nodeId")))
    ],
    atom("web_uikit_predictive_search", v("field", "nodeId"))
  ),
  factRule(
    "web.uikit.fact.facet-panel-checkbox",
    "Mark unchecked checkbox inside a facet filter panel",
    1,
    [
      when(atom("web_uikit_facet_panel", v("panel", "nodeId"))),
      when(atom("child_of", v("cb", "nodeId"), v("panel", "nodeId"))),
      when(atom("node_attr", v("cb", "nodeId"), lit("kind"), lit("checkbox"))),
      when(atom("node_attr", v("cb", "nodeId"), lit("unchecked"), lit(true))),
      when(atom("offers_action", v("cb", "nodeId"), lit("check")))
    ],
    atom("web_uikit_facet_option", v("cb", "nodeId"))
  ),
  factRule(
    "web.uikit.fact.active-sale-price",
    "Disambiguate unstruck current sale price sibling inside a discounted article card",
    1,
    [
      when(atom("web_uikit_struck_price", v("card", "nodeId"), v("oldPrice", "nodeId"))),
      when(atom("child_of", v("salePrice", "nodeId"), v("card", "nodeId"))),
      when(atom("node_attr", v("salePrice", "nodeId"), lit("visualRole"), lit("price"))),
      when(atom("node_attr", v("salePrice", "nodeId"), lit("struck"), lit(true)), "unknown")
    ],
    atom("web_uikit_active_sale_price", v("card", "nodeId"), v("salePrice", "nodeId"))
  ),
  factRule(
    "web.uikit.fact.prominent-active-sale-price",
    "Prefer visually prominent unstruck price over struck compare-at price in discounted cards",
    1,
    [
      when(atom("web_uikit_struck_price", v("card", "nodeId"), v("oldPrice", "nodeId"))),
      when(atom("child_of", v("salePrice", "nodeId"), v("card", "nodeId"))),
      when(atom("node_attr", v("salePrice", "nodeId"), lit("visualRole"), lit("price"))),
      when(atom("node_attr", v("salePrice", "nodeId"), lit("prominence"), lit("high"))),
      when(atom("node_attr", v("salePrice", "nodeId"), lit("struck"), lit(true)), "unknown")
    ],
    atom("web_uikit_discount_pair", v("card", "nodeId"), v("salePrice", "nodeId"), v("oldPrice", "nodeId"))
  ),
  factRule(
    "web.uikit.fact.modal-descendant-d1",
    "Mark direct child inside a blocking modal dialog",
    3,
    [
      when(atom("web_uikit_modal_root", v("dlg", "nodeId"))),
      when(atom("child_of", v("n", "nodeId"), v("dlg", "nodeId")))
    ],
    atom("web_uikit_modal_descendant", v("dlg", "nodeId"), v("n", "nodeId"))
  ),
  factRule(
    "web.uikit.fact.pager-next-chevron",
    "Classify enabled chevron_next clickable control inside a pager region",
    1,
    [
      when(atom("node_attr", v("pager", "nodeId"), lit("regionRole"), lit("pager"))),
      when(atom("child_of", v("ctrl", "nodeId"), v("pager", "nodeId"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("iconMeaning"), lit("chevron_next"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("disabled"), lit(true)), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("carousel_slide_control"), lit("neutral")), "unknown"),
      when(atom("web_in_carousel", v("ctrl", "nodeId")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click")))
    ],
    atom("web_uikit_pager_next_control", v("ctrl", "nodeId"))
  ),

  // ---- Stratum 4-5: bounded modal containment & close-icon button ----
  factRule(
    "web.uikit.fact.modal-descendant-d2",
    "Mark depth-2 descendant inside a blocking modal dialog",
    4,
    [
      when(atom("web_uikit_modal_root", v("dlg", "nodeId"))),
      when(atom("child_of", v("mid", "nodeId"), v("dlg", "nodeId"))),
      when(atom("child_of", v("n", "nodeId"), v("mid", "nodeId")))
    ],
    atom("web_uikit_modal_descendant", v("dlg", "nodeId"), v("n", "nodeId"))
  ),
  factRule(
    "web.uikit.fact.modal-close-icon-button",
    "Classify close-icon button nested inside a blocking modal dialog",
    5,
    [
      when(atom("web_uikit_modal_descendant", v("dlg", "nodeId"), v("btn", "nodeId"))),
      when(atom("node_attr", v("btn", "nodeId"), lit("kind"), lit("button"))),
      when(atom("node_attr", v("btn", "nodeId"), lit("iconMeaning"), lit("close"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click")))
    ],
    atom("web_uikit_modal_close_control", v("dlg", "nodeId"), v("btn", "nodeId"))
  )
];

/**
 * Generalized, site-agnostic L2 web TransitionRules derived from cross-kit
 * structural priors covering closed sort triggers, portal listboxes, filter
 * disclosures, facet checkboxes, blocking modal close icons, and pager chevrons.
 */
export const WEB_L2_UIKIT_PRIOR_TRANSITION_RULES: readonly TransitionRule[] = [
  transitionRule(
    "web.uikit.trans.open-closed-sort-trigger",
    "Open collapsed sort trigger placed directly above the dominant list",
    [
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("web_visible_sort_option_match", lit(true)), "unknown"),
      when(atom("web_uikit_sort_trigger", v("ctrl", "nodeId"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("closed"), lit(true))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit("select")), "unknown"),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("ctrl", "nodeId"), lit("value"), v("opt", "string")), "unknown"),
      when(atom("matches_query", v("ctrl", "nodeId"), v("opt", "string")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      ...READ_GUARDS(v("ctrl", "nodeId"))
    ],
    "click",
    v("ctrl", "nodeId"),
    "read_only",
    {
      description: "Clicks a closed non-select sort popup trigger when sortOption is bound and results are not blocked.",
      supportCount: 18,
      specificity: 8
    }
  ),
  transitionRule(
    "web.uikit.trans.pick-portal-listbox-option",
    "Select matching option inside an opened overlay portal listbox",
    [
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("web_uikit_portal_option", v("optNode", "nodeId"))),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("optNode", "nodeId"), v("opt", "string"))),
      when(atom("node_attr", v("optNode", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("offers_action", v("optNode", "nodeId"), lit("click"))),
      ...READ_GUARDS(v("optNode", "nodeId"))
    ],
    "click",
    v("optNode", "nodeId"),
    "read_only",
    {
      description: "Clicks the unselected portal option matching sortOption without disturbing blocking overlays.",
      supportCount: 22,
      specificity: 10
    }
  ),
  transitionRule(
    "web.uikit.trans.expand-filter-disclosure",
    "Expand collapsed filter disclosure before selecting facet checkboxes",
    [
      when(atom("view_state", lit("filtered_results")), "unknown"),
      when(atom("web_uikit_filter_disclosure", v("ctrl", "nodeId"))),
      when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      ...READ_GUARDS(v("ctrl", "nodeId"))
    ],
    "click",
    v("ctrl", "nodeId"),
    "read_only",
    {
      description: "Clicks a closed filter disclosure button when filterOption is requested and the view is clear.",
      supportCount: 16,
      specificity: 8
    }
  ),
  transitionRule(
    "web.uikit.trans.check-facet-option",
    "Check matching facet checkbox inside an expanded facet panel",
    [
      when(atom("view_state", lit("filtered_results")), "unknown"),
      when(atom("web_uikit_facet_option", v("cb", "nodeId"))),
      when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
      when(atom("matches_query", v("cb", "nodeId"), v("opt", "string"))),
      when(atom("offers_action", v("cb", "nodeId"), lit("check"))),
      ...READ_GUARDS(v("cb", "nodeId"))
    ],
    "check",
    v("cb", "nodeId"),
    "read_only",
    {
      params: { checked: lit(true) },
      description: "Enables an unchecked facet option matching filterOption binding.",
      supportCount: 22,
      specificity: 10
    }
  ),
  transitionRule(
    "web.uikit.trans.dismiss-modal-close-icon",
    "Dismiss blocking modal dialog via its close-icon button",
    [
      when(atom("web_uikit_modal_close_control", v("dlg", "nodeId"), v("btn", "nodeId"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("btn", "nodeId"))
    ],
    "click",
    v("btn", "nodeId"),
    "reversible",
    {
      description: "Clicks the decoded close-icon button inside an active blocking modal dialog.",
      supportCount: 15,
      specificity: 6
    }
  ),
  transitionRule(
    "web.uikit.trans.advance-pager-next",
    "Advance pagination via enabled chevron_next control inside a pager region",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("web_uikit_pager_next_control", v("ctrl", "nodeId"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      ...READ_GUARDS(v("ctrl", "nodeId"))
    ],
    "click",
    v("ctrl", "nodeId"),
    "read_only",
    {
      description: "Clicks the pager next control during extract_data goals when unobstructed.",
      supportCount: 12,
      specificity: 5
    }
  )
];

export const WEB_L2_UIKIT_PRIOR_RULES: readonly ConnectionRule[] = [
  ...WEB_L2_UIKIT_PRIOR_FACT_RULES,
  ...WEB_L2_UIKIT_PRIOR_TRANSITION_RULES
];
