import type { TransitionRule } from "@fluxiq/contracts/connections";
import {
  atom,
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
  NOT_UNAVAILABLE(node), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
];
const SORT_PICK_GUARDS = (node: ReturnType<typeof v>) => [
  when(atom("node_attr", node, lit("selected"), lit(true)), "unknown"),
  when(atom("node_attr", node, lit("current"), lit(true)), "unknown"),
  when(atom("node_attr", node, lit("pressed"), lit(true)), "unknown"),
  when(atom("node_attr", node, lit("closed"), lit(true)), "unknown"),
  when(atom("node_attr", node, lit("open"), lit(true)), "unknown"),
  when(atom("web_in_extractable_record", node), "unknown"),
  when(atom("web_pagination_control", node), "unknown"),
  when(atom("phrase_concept", node, lit("confirm_order"), lit("positive")), "unknown"),
  when(atom("phrase_concept", node, lit("delete_permanent"), lit("negative")), "unknown"),
  when(atom("phrase_concept", node, lit("publish_content"), lit("neutral")), "unknown"),
  when(atom("offers_action", node, lit("click"))),
  ...READ_GUARDS(node)
];
const FACET_COMMON_GUARDS = () => [
  when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
  when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
  when(atom("node_attr", v("ctrl", "nodeId"), lit("pressed"), lit(true)), "unknown"),
  when(atom("node_attr", v("ctrl", "nodeId"), lit("checked"), lit(true)), "unknown"),
  when(atom("web_in_extractable_record", v("ctrl", "nodeId")), "unknown"),
  when(atom("web_pagination_control", v("ctrl", "nodeId")), "unknown"),
  when(atom("phrase_concept", v("ctrl", "nodeId"), lit("confirm_order"), lit("positive")), "unknown"),
  when(atom("phrase_concept", v("ctrl", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
  when(atom("phrase_concept", v("ctrl", "nodeId"), lit("publish_content"), lit("neutral")), "unknown"),
  when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
  ...READ_GUARDS(v("ctrl", "nodeId"))
];

/** Generalized, site-agnostic L2 web TransitionRules for search, filter, sort, and pagination. */
export const WEB_L2_SEARCH_TRANSITION_RULES: readonly TransitionRule[] = [
  transitionRule(
    "web.trans.open-search-trigger-button",
    "Open search modal/overlay trigger button when searchQuery is bound and no search field is currently visible",
    [
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("web_search_field", v("f", "nodeId")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("search_submit"), lit("neutral"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("search_submit"), lit("negative")), "unknown"),
      when(atom("node_attr", v("btn", "nodeId"), lit("kind"), lit("button"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("btn", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_LOADING
    ],
    "click",
    v("btn", "nodeId"),
    "read_only",
    { supportCount: 20, specificity: 8 }
  ),
  transitionRule(
    "web.trans.open-search-trigger-link",
    "Open search overlay link when searchQuery is bound and no search field or button trigger is visible",
    [
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("web_search_field", v("f", "nodeId")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("search_submit"), lit("neutral"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("search_submit"), lit("negative")), "unknown"),
      when(atom("node_attr", v("btn", "nodeId"), lit("kind"), lit("link"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("btn", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_LOADING
    ],
    "click",
    v("btn", "nodeId"),
    "read_only",
    { supportCount: 19, specificity: 8 }
  ),
  transitionRule(
    "web.trans.open-search-header-icon-trigger",
    "Fallback: open icon-only control in header when searchQuery is bound and no search field or labeled trigger is visible",
    [
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("web_search_field", v("f", "nodeId")), "unknown"),
      when(atom("web_header_icon_control", v("btn", "nodeId"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("btn", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("btn", "nodeId"),
    "read_only",
    { supportCount: 11, specificity: 6 }
  ),
  transitionRule(
    "web.trans.open-search-shortcut-slash",
    "Open search via '/' keyboard shortcut when searchQuery is bound and no search field, trigger, or focused field is active",
    [
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("web_search_field", v("f", "nodeId")), "unknown"),
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("web_any_field_focused", lit(true)), "unknown"),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING
    ],
    "keypress",
    undefined,
    "read_only",
    { params: { key: lit("/") }, supportCount: 8, specificity: 5 }
  ),
  transitionRule(
    "web.trans.type-search-query",
    "Enter searchQuery into search input field and submit (state-guarded)",
    [
      when(atom("web_search_field", v("field", "nodeId"))),
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("matches_query", v("field", "nodeId"), lit("value"), v("query", "string")), "unknown"),
      when(atom("offers_action", v("field", "nodeId"), lit("type"))),
      NOT_UNAVAILABLE(v("field", "nodeId")),
      when(atom("node_attr", v("field", "nodeId"), lit("coveredBy"), v("ovBy", "nodeId")), "unknown"),
      when(atom("view_overlay_active", lit("modal")), "unknown"),
      when(atom("view_overlay_active", lit("cookie_banner")), "unknown"),
      NOT_LOADING
    ],
    "type",
    v("field", "nodeId"),
    "read_only",
    { params: { text: v("query", "string"), submit: lit(true) }, supportCount: 22, specificity: 9 }
  ),
  transitionRule(
    "web.trans.click-search-submit-after-entry",
    "Fallback: click search submit button after searchQuery is entered when results have not loaded",
    [
      when(atom("web_search_query_entered", lit(true))),
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("search_submit"), lit("neutral"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("search_submit"), lit("negative")), "unknown"),
      when(atom("node_attr", v("btn", "nodeId"), lit("kind"), lit("button"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("btn", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_LOADING
    ],
    "click",
    v("btn", "nodeId"),
    "read_only",
    { supportCount: 21, specificity: 10 }
  ),
  transitionRule(
    "web.trans.submit-search-enter-fallback",
    "Fallback: press Enter on the search field after searchQuery is entered when no search submit button is present",
    [
      when(atom("web_search_query_entered", lit(true))),
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("web_search_field", v("field", "nodeId"))),
      NOT_UNAVAILABLE(v("field", "nodeId")),
      when(atom("node_attr", v("field", "nodeId"), lit("coveredBy"), v("ovBy", "nodeId")), "unknown"),
      when(atom("view_overlay_active", lit("modal")), "unknown"),
      when(atom("view_overlay_active", lit("cookie_banner")), "unknown"),
      NOT_LOADING
    ],
    "keypress",
    v("field", "nodeId"),
    "read_only",
    { params: { key: lit("Enter") }, supportCount: 15, specificity: 8 }
  ),
  transitionRule(
    "web.trans.click-search-submit",
    "Activate search submit button after search input",
    [
      when(atom("web_search_field", v("field", "nodeId"))),
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("search_submit"), lit("neutral"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("search_submit"), lit("negative")), "unknown"),
      when(atom("node_attr", v("btn", "nodeId"), lit("kind"), lit("button"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("btn", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_LOADING
    ],
    "click",
    v("btn", "nodeId"),
    "read_only",
    { supportCount: 12, specificity: 6 }
  ),
  transitionRule(
    "web.trans.widen-search-scope",
    "Click scope-widening control when search results are empty to recover broader matches across stages",
    [
      when(atom("web_empty_search_results", lit(true))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("widen_search_scope"), lit("neutral"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit("field[search]")), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit("field")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("pressed"), lit(true)), "unknown"),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING
    ],
    "click",
    v("ctrl", "nodeId"),
    "read_only",
    { supportCount: 24, specificity: 11 }
  ),
  transitionRule(
    "web.trans.choose-combobox-sort-option",
    "Choose matching option inside an opened ARIA combobox listbox for sortOption",
    [
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("node_attr", v("optNode", "nodeId"), lit("kind"), lit("option"))),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("optNode", "nodeId"), v("opt", "string"))),
      when(atom("node_attr", v("optNode", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("web_in_extractable_record", v("optNode", "nodeId")), "unknown"),
      when(atom("offers_action", v("optNode", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("optNode", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("optNode", "nodeId"),
    "read_only",
    { supportCount: 21, specificity: 9 }
  ),
  transitionRule(
    "web.trans.choose-menuitem-link-sort-option",
    "Choose matching clickable link inside an opened ARIA menuitem wrapper for sortOption",
    [
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("node_attr", v("mi", "nodeId"), lit("kind"), lit("menuitem"))),
      when(atom("child_of", v("optNode", "nodeId"), v("mi", "nodeId"))),
      when(atom("node_attr", v("optNode", "nodeId"), lit("kind"), lit("link"))),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("optNode", "nodeId"), v("opt", "string"))),
      when(atom("node_attr", v("optNode", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("optNode", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("node_attr", v("optNode", "nodeId"), lit("pressed"), lit(true)), "unknown"),
      when(atom("node_attr", v("mi", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("mi", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("node_attr", v("mi", "nodeId"), lit("pressed"), lit(true)), "unknown"),
      when(atom("web_in_extractable_record", v("optNode", "nodeId")), "unknown"),
      when(atom("offers_action", v("optNode", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("optNode", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("optNode", "nodeId"),
    "read_only",
    { supportCount: 22, specificity: 10 }
  ),
  transitionRule(
    "web.trans.choose-menuitem-sort-option",
    "Choose matching menuitem inside an opened ARIA sort menu for sortOption when it does not wrap a clickable child link",
    [
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("node_attr", v("optNode", "nodeId"), lit("kind"), lit("menuitem"))),
      when(atom("web_menuitem_has_child_link", v("optNode", "nodeId")), "unknown"),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("optNode", "nodeId"), v("opt", "string"))),
      when(atom("node_attr", v("optNode", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("optNode", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("node_attr", v("optNode", "nodeId"), lit("pressed"), lit(true)), "unknown"),
      when(atom("web_in_extractable_record", v("optNode", "nodeId")), "unknown"),
      when(atom("offers_action", v("optNode", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("optNode", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("optNode", "nodeId"),
    "read_only",
    { supportCount: 21, specificity: 9 }
  ),
  transitionRule(
    "web.trans.choose-button-sort-option",
    "Choose matching button option inside an opened custom sort popover/listbox for sortOption",
    [
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("node_attr", v("btn", "nodeId"), lit("kind"), lit("button"))),
      when(atom("matches_query", v("btn", "nodeId"), v("opt", "string"))),
      ...SORT_PICK_GUARDS(v("btn", "nodeId"))
    ],
    "click", v("btn", "nodeId"), "read_only", { supportCount: 20, specificity: 9 }
  ),
  ...(["link", "clickable"] as const).map((kind) =>
    transitionRule(
      `web.trans.choose-${kind}-sort-option`,
      `Choose matching ${kind} option inside an opened custom sort popover/listbox for sortOption`,
      [
        when(atom("view_state", lit("sorted_results")), "unknown"),
        when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit(kind))),
        when(atom("matches_query", v("ctrl", "nodeId"), v("opt", "string"))),
        ...SORT_PICK_GUARDS(v("ctrl", "nodeId"))
      ],
      "click", v("ctrl", "nodeId"), "read_only", { supportCount: 19, specificity: 9 }
    )
  ),
  transitionRule(
    "web.trans.select-sort-option-matched-options",
    "Choose sort order option in a sort select dropdown whose options contain sortOption (beats unrelated Display dropdowns)",
    [
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit("select"))),
      when(atom("phrase_concept", v("sel", "nodeId"), lit("sort_control"), lit("neutral"))),
      when(atom("phrase_concept", v("sel", "nodeId"), lit("sort_control"), lit("negative")), "unknown"),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("sel", "nodeId"), lit("options"), v("opt", "string"))),
      when(atom("matches_query", v("sel", "nodeId"), lit("value"), v("opt", "string")), "unknown"),
      when(atom("offers_action", v("sel", "nodeId"), lit("select"))),
      NOT_UNAVAILABLE(v("sel", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_LOADING
    ],
    "select", v("sel", "nodeId"), "read_only", { params: { option: v("opt", "string") }, supportCount: 21, specificity: 9 }
  ),
  transitionRule(
    "web.trans.select-sort-option",
    "Choose sort order option in a sort select dropdown without exposed options (fallback below options-matched and dropdown triggers)",
    [
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit("select"))),
      when(atom("phrase_concept", v("sel", "nodeId"), lit("sort_control"), lit("neutral"))),
      when(atom("phrase_concept", v("sel", "nodeId"), lit("sort_control"), lit("negative")), "unknown"),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("sel", "nodeId"), lit("value"), v("opt", "string")), "unknown"),
      when(atom("offers_action", v("sel", "nodeId"), lit("select"))),
      NOT_UNAVAILABLE(v("sel", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_LOADING
    ],
    "select", v("sel", "nodeId"), "read_only", { params: { option: v("opt", "string") }, supportCount: 16, specificity: 7 }
  ),
  transitionRule(
    "web.trans.select-sort-option-by-options",
    "Choose sort order option in an unlabeled select dropdown whose options contain sortOption",
    [
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit("select"))),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("sel", "nodeId"), lit("options"), v("opt", "string"))),
      when(atom("matches_query", v("sel", "nodeId"), lit("value"), v("opt", "string")), "unknown"),
      when(atom("offers_action", v("sel", "nodeId"), lit("select"))),
      NOT_UNAVAILABLE(v("sel", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_LOADING
    ],
    "select",
    v("sel", "nodeId"),
    "read_only",
    { params: { option: v("opt", "string") }, supportCount: 19, specificity: 8 }
  ),
  transitionRule(
    "web.trans.select-sort-option-above-dominant",
    "Fallback: choose sortOption in an unlabeled select directly above the dominant list",
    [
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit("select"))),
      when(atom("node_attr", v("sel", "nodeId"), lit("aboveList"), v("list", "nodeId"))),
      when(atom("node_attr", v("list", "nodeId"), lit("listRole"), lit("dominant"))),
      when(atom("phrase_concept", v("sel", "nodeId"), lit("sort_control"), lit("negative")), "unknown"),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("sel", "nodeId"), lit("options"), v("opt", "string"))),
      when(atom("matches_query", v("sel", "nodeId"), lit("value"), v("opt", "string")), "unknown"),
      when(atom("offers_action", v("sel", "nodeId"), lit("select"))),
      NOT_UNAVAILABLE(v("sel", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_LOADING
    ],
    "select",
    v("sel", "nodeId"),
    "read_only",
    { params: { option: v("opt", "string") }, supportCount: 15, specificity: 6 }
  ),
  transitionRule(
    "web.trans.open-sort-combobox-above-dominant",
    "Fallback: open an unlabeled combobox directly above the dominant list when sortOption differs",
    [
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("web_combobox_control", v("cb", "nodeId"))),
      when(atom("node_attr", v("cb", "nodeId"), lit("aboveList"), v("list", "nodeId"))),
      when(atom("node_attr", v("list", "nodeId"), lit("listRole"), lit("dominant"))),
      when(atom("phrase_concept", v("cb", "nodeId"), lit("sort_control"), lit("negative")), "unknown"),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("cb", "nodeId"), lit("value"), v("opt", "string")), "unknown"),
      when(atom("matches_query", v("cb", "nodeId"), v("opt", "string")), "unknown"),
      when(atom("node_attr", v("cb", "nodeId"), lit("open"), lit(true)), "unknown"),
      when(atom("offers_action", v("cb", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("cb", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("cb", "nodeId"),
    "read_only",
    { supportCount: 15, specificity: 6 }
  ),
  transitionRule(
    "web.trans.open-sort-combobox",
    "Open ARIA combobox sort trigger matching sort_control when sortOption differs",
    [
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("web_combobox_control", v("cb", "nodeId"))),
      when(atom("phrase_concept", v("cb", "nodeId"), lit("sort_control"), lit("neutral"))),
      when(atom("phrase_concept", v("cb", "nodeId"), lit("sort_control"), lit("negative")), "unknown"),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("cb", "nodeId"), lit("value"), v("opt", "string")), "unknown"),
      when(atom("matches_query", v("cb", "nodeId"), v("opt", "string")), "unknown"),
      when(atom("node_attr", v("cb", "nodeId"), lit("open"), lit(true)), "unknown"),
      when(atom("offers_action", v("cb", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("cb", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("cb", "nodeId"),
    "read_only",
    { supportCount: 20, specificity: 9 }
  ),
  transitionRule(
    "web.trans.open-sort-dropdown-button",
    "Open sort dropdown trigger button displaying a default ranking label (excluding flat sort tab labels) when sortOption differs",
    [
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("web_visible_sort_option_match", lit(true)), "unknown"),
      when(atom("node_attr", v("btn", "nodeId"), lit("kind"), lit("button"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("sort_option_label"), lit("neutral"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("flat_sort_tab_label"), lit("neutral")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("carousel_slide_control"), lit("neutral")), "unknown"),
      when(atom("matches_query", v("btn", "nodeId"), v("opt", "string")), "unknown"),
      when(atom("node_attr", v("btn", "nodeId"), lit("open"), lit(true)), "unknown"),
      when(atom("web_in_extractable_record", v("btn", "nodeId")), "unknown"),
      when(atom("web_pagination_control", v("btn", "nodeId")), "unknown"),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("btn", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("btn", "nodeId"),
    "read_only",
    { supportCount: 20, specificity: 8 }
  ),
  transitionRule(
    "web.trans.open-sort-dropdown-button-closed",
    "Open explicitly closed sort dropdown trigger button displaying a flat sort tab label when sortOption differs",
    [
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("web_visible_sort_option_match", lit(true)), "unknown"),
      when(atom("node_attr", v("btn", "nodeId"), lit("kind"), lit("button"))),
      when(atom("node_attr", v("btn", "nodeId"), lit("closed"), lit(true))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("flat_sort_tab_label"), lit("neutral"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("sort_control"), lit("neutral")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("carousel_slide_control"), lit("neutral")), "unknown"),
      when(atom("matches_query", v("btn", "nodeId"), v("opt", "string")), "unknown"),
      when(atom("node_attr", v("btn", "nodeId"), lit("open"), lit(true)), "unknown"),
      when(atom("web_in_extractable_record", v("btn", "nodeId")), "unknown"),
      when(atom("web_pagination_control", v("btn", "nodeId")), "unknown"),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("btn", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("btn", "nodeId"),
    "read_only",
    { supportCount: 20, specificity: 9 }
  ),
  transitionRule(
    "web.trans.open-sort-trigger-button",
    "Open sort dropdown trigger button labeled with sort_control when sortOption differs",
    [
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("web_visible_sort_option_match", lit(true)), "unknown"),
      when(atom("node_attr", v("btn", "nodeId"), lit("kind"), lit("button"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("sort_control"), lit("neutral"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("sort_control"), lit("negative")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("carousel_slide_control"), lit("neutral")), "unknown"),
      when(atom("matches_query", v("btn", "nodeId"), v("opt", "string")), "unknown"),
      when(atom("node_attr", v("btn", "nodeId"), lit("open"), lit(true)), "unknown"),
      when(atom("matches_query", v("sortGrp", "nodeId"), lit("group"), lit("sort")), "unknown"),
      when(atom("web_in_extractable_record", v("btn", "nodeId")), "unknown"),
      when(atom("web_pagination_control", v("btn", "nodeId")), "unknown"),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("btn", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("btn", "nodeId"),
    "read_only",
    { supportCount: 20, specificity: 8 }
  ),
  transitionRule(
    "web.trans.click-sort-option",
    "Click sort tab, link, or button matching sortOption input binding",
    [
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("web_sort_control", v("ctrl", "nodeId"))),
      when(atom("web_in_extractable_record", v("ctrl", "nodeId")), "unknown"),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("ctrl", "nodeId"), v("opt", "string"))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("sort_control"), lit("neutral")), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("pressed"), lit(true)), "unknown"),
      when(atom("web_pagination_control", v("ctrl", "nodeId")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("ctrl", "nodeId"),
    "read_only",
    { supportCount: 20, specificity: 9 }
  ),
  transitionRule(
    "web.trans.click-sort-column-header",
    "Click sortable table columnheader matching sortOption input binding",
    [
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("web_sortable_header", v("hdr", "nodeId"))),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("hdr", "nodeId"), v("opt", "string"))),
      when(atom("node_attr", v("hdr", "nodeId"), lit("selected"), lit(true)), "unknown"),
      NOT_UNAVAILABLE(v("hdr", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("hdr", "nodeId"),
    "read_only",
    { supportCount: 19, specificity: 8 }
  ),
  transitionRule(
    "web.trans.select-category-filter",
    "Choose category filter option in a category/filter select dropdown (state-guarded)",
    [
      when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit("select"))),
      when(atom("matches_query", v("sel", "nodeId"), lit("category"))),
      when(atom("input_binding", lit("categoryFilter"), v("opt", "string"))),
      when(atom("matches_query", v("sel", "nodeId"), lit("value"), v("opt", "string")), "unknown"),
      when(atom("offers_action", v("sel", "nodeId"), lit("select"))),
      NOT_UNAVAILABLE(v("sel", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_LOADING
    ],
    "select", v("sel", "nodeId"), "read_only", { params: { option: v("opt", "string") }, supportCount: 20, specificity: 9 }
  ),
  transitionRule(
    "web.trans.select-filter-option-matched-options",
    "Choose filterOption in a select dropdown whose options match filterOption (beats unrelated selects)",
    [
      when(atom("view_state", lit("filtered_results")), "unknown"),
      when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit("select"))),
      when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
      when(atom("matches_query", v("sel", "nodeId"), lit("options"), v("opt", "string"))),
      when(atom("matches_query", v("sel", "nodeId"), lit("value"), v("opt", "string")), "unknown"),
      when(atom("offers_action", v("sel", "nodeId"), lit("select"))),
      ...READ_GUARDS(v("sel", "nodeId"))
    ],
    "select", v("sel", "nodeId"), "read_only", { params: { option: v("opt", "string") }, supportCount: 22, specificity: 10 }
  ),
  transitionRule(
    "web.trans.check-filter-option-left-rail",
    "Prefer enabling matching filter checkbox inside left_rail for filterOption binding",
    [
      when(atom("view_state", lit("filtered_results")), "unknown"),
      when(atom("node_attr", v("cb", "nodeId"), lit("zone"), lit("left_rail"))),
      when(atom("node_attr", v("cb", "nodeId"), lit("kind"), lit("checkbox"))),
      when(atom("node_attr", v("cb", "nodeId"), lit("unchecked"), lit(true))),
      when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
      when(atom("matches_query", v("cb", "nodeId"), v("opt", "string"))),
      when(atom("offers_action", v("cb", "nodeId"), lit("check"))),
      NOT_UNAVAILABLE(v("cb", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "check",
    v("cb", "nodeId"),
    "read_only",
    { params: { checked: lit(true) }, supportCount: 21, specificity: 10 }
  ),
  transitionRule(
    "web.trans.check-filter-option-binding",
    "Enable matching filter checkbox for filterOption binding",
    [
      when(atom("view_state", lit("filtered_results")), "unknown"),
      when(atom("node_attr", v("cb", "nodeId"), lit("kind"), lit("checkbox"))),
      when(atom("node_attr", v("cb", "nodeId"), lit("unchecked"), lit(true))),
      when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
      when(atom("matches_query", v("cb", "nodeId"), v("opt", "string"))),
      when(atom("offers_action", v("cb", "nodeId"), lit("check"))),
      NOT_UNAVAILABLE(v("cb", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "check",
    v("cb", "nodeId"),
    "read_only",
    { params: { checked: lit(true) }, supportCount: 20, specificity: 9 }
  ),
  ...(["link", "button"] as const).map((kind) =>
    transitionRule(
      `web.trans.click-filter-facet-exact-left-rail-${kind}`,
      `Prefer left_rail ${kind} facet whose exact text matches filterOption`,
      [
        when(atom("view_state", lit("filtered_results")), "unknown"),
        when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("zone"), lit("left_rail"))),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit(kind))),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("text"), v("opt", "string"))),
        ...FACET_COMMON_GUARDS()
      ],
      "click", v("ctrl", "nodeId"), "read_only", { supportCount: 20, specificity: 10 }
    )
  ),
  ...(["link", "button", "tab", "radio", "option", "menuitem"] as const).map((kind) =>
    transitionRule(
      `web.trans.click-filter-facet-exact-${kind}`,
      `Click ${kind} facet whose exact text matches filterOption outside extractable records`,
      [
        when(atom("view_state", lit("filtered_results")), "unknown"),
        when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit(kind))),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("text"), v("opt", "string"))),
        ...FACET_COMMON_GUARDS()
      ],
      "click", v("ctrl", "nodeId"), "read_only", { supportCount: 19, specificity: 9 }
    )
  ),
  ...(["link", "button", "radio", "option"] as const).map((kind) =>
    transitionRule(
      `web.trans.click-filter-facet-left-rail-${kind}`,
      `Prefer left_rail ${kind} facet matching filterOption outside extractable records`,
      [
        when(atom("view_state", lit("filtered_results")), "unknown"),
        when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("zone"), lit("left_rail"))),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit(kind))),
        when(atom("matches_query", v("ctrl", "nodeId"), v("opt", "string"))),
        ...FACET_COMMON_GUARDS()
      ],
      "click", v("ctrl", "nodeId"), "read_only", { supportCount: 18, specificity: 9 }
    )
  ),
  ...(["link", "button", "tab", "radio", "option", "menuitem"] as const).map((kind) =>
    transitionRule(
      `web.trans.click-filter-facet-${kind}`,
      `Click ${kind} facet matching filterOption outside extractable records`,
      [
        when(atom("view_state", lit("filtered_results")), "unknown"),
        when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit(kind))),
        when(atom("matches_query", v("ctrl", "nodeId"), v("opt", "string"))),
        ...FACET_COMMON_GUARDS()
      ],
      "click", v("ctrl", "nodeId"), "read_only", { supportCount: 17, specificity: 8 }
    )
  ),
  transitionRule(
    "web.trans.select-sort-or-filter",
    "Choose sort/filter option in a select dropdown (state-guarded)",
    [
      when(atom("view_state", lit("filtered_results")), "unknown"),
      when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit("select"))),
      when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
      when(atom("matches_query", v("sel", "nodeId"), lit("value"), v("opt", "string")), "unknown"),
      when(atom("offers_action", v("sel", "nodeId"), lit("select"))),
      ...READ_GUARDS(v("sel", "nodeId"))
    ],
    "select", v("sel", "nodeId"), "read_only", { params: { option: v("opt", "string") }, supportCount: 14, specificity: 7 }
  ),
  transitionRule(
    "web.trans.check-filter-option",
    "Enable matching filter checkbox",
    [
      when(atom("node_attr", v("cb", "nodeId"), lit("kind"), lit("checkbox"))),
      when(atom("node_attr", v("cb", "nodeId"), lit("unchecked"), lit(true))),
      when(atom("input_binding", lit("filterLabel"), v("label", "string"))),
      when(atom("matches_query", v("cb", "nodeId"), v("label", "string"))),
      when(atom("offers_action", v("cb", "nodeId"), lit("check"))),
      NOT_UNAVAILABLE(v("cb", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_LOADING
    ],
    "check", v("cb", "nodeId"), "read_only", { params: { checked: lit(true) }, supportCount: 19, specificity: 9 }
  ),
  transitionRule(
    "web.trans.apply-filter-button",
    "Click Apply filters button when applyFilter is requested and results are not yet filtered",
    [
      when(atom("input_binding", lit("applyFilter"), lit(true))),
      when(atom("view_state", lit("filtered_results")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("apply_filter"), lit("positive"))),
      when(atom("node_attr", v("btn", "nodeId"), lit("kind"), lit("button"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("btn", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_LOADING
    ],
    "click", v("btn", "nodeId"), "read_only", { supportCount: 22, specificity: 8 }
  ),
  transitionRule(
    "web.trans.read-list-extract-dominant",
    "Prefer reading structured rows from the dominant list over carousels, nav lists, or secondary lists",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("offers_action", v("list", "nodeId"), lit("read_list"))),
      when(atom("node_attr", v("list", "nodeId"), lit("listRole"), lit("dominant"))),
      when(atom("web_pagination_control", v("list", "nodeId")), "unknown"),
      NOT_UNAVAILABLE(v("list", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "read_list", v("list", "nodeId"), "read_only", { supportCount: 22, specificity: 7 }
  ),
  transitionRule(
    "web.trans.read-list-extract-non-chrome",
    "Prefer non-carousel, non-nav, non-facet lists over chrome lists when no dominant list is marked",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("offers_action", v("list", "nodeId"), lit("read_list"))),
      when(atom("node_attr", v("list", "nodeId"), lit("listRole"), lit("carousel")), "unknown"),
      when(atom("node_attr", v("list", "nodeId"), lit("listRole"), lit("nav_list")), "unknown"),
      when(atom("node_attr", v("list", "nodeId"), lit("listRole"), lit("facet_list")), "unknown"),
      when(atom("web_pagination_control", v("list", "nodeId")), "unknown"),
      NOT_UNAVAILABLE(v("list", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "read_list", v("list", "nodeId"), "read_only", { supportCount: 20, specificity: 7 }
  ),
  transitionRule(
    "web.trans.read-list-extract",
    "Read structured rows from a visible list or table without colliding with pagination controls",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("offers_action", v("list", "nodeId"), lit("read_list"))),
      when(atom("web_pagination_control", v("list", "nodeId")), "unknown"),
      NOT_UNAVAILABLE(v("list", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "read_list", v("list", "nodeId"), "read_only", { supportCount: 18, specificity: 6 }
  ),
  transitionRule(
    "web.trans.next-page-action-after-read",
    "Advance paginated list immediately after batch_read using webEnvironment next_page action",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("batch_read", v("list", "nodeId"), v("stateSig", "string"))),
      when(atom("web_extractable_list", v("list", "nodeId"))),
      when(atom("web_pagination_control", v("list", "nodeId")), "unknown"),
      when(atom("offers_action", v("list", "nodeId"), lit("next_page"))),
      ...READ_GUARDS(v("list", "nodeId"))
    ],
    "next_page", v("list", "nodeId"), "read_only", { supportCount: 20, specificity: 8 }
  ),
  transitionRule(
    "web.trans.click-next-page-link-after-read",
    "Click explicit Next Page control immediately after batch_read (avoids wasting batchLimit on secondary lists)",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("batch_read", v("prevList"), v("stateSig", "string"))),
      when(atom("web_pagination_control", v("ctrl", "nodeId"))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("carousel_slide_control"), lit("neutral")), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit("field[search]")), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit("field")), "unknown"),
      ...READ_GUARDS(v("ctrl", "nodeId"))
    ],
    "click", v("ctrl", "nodeId"), "read_only", { supportCount: 19, specificity: 8 }
  ),
  transitionRule(
    "web.trans.next-page-action",
    "Advance paginated list using webEnvironment next_page action",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("web_extractable_list", v("list", "nodeId"))),
      when(atom("web_pagination_control", v("list", "nodeId")), "unknown"),
      when(atom("offers_action", v("list", "nodeId"), lit("next_page"))),
      ...READ_GUARDS(v("list", "nodeId"))
    ],
    "next_page", v("list", "nodeId"), "read_only", { supportCount: 10, specificity: 5 }
  ),
  transitionRule(
    "web.trans.scroll-lazy-list",
    "Scroll down to load additional items on lazy-loaded lists when scrollForMore is requested",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("web_extractable_list", v("list", "nodeId"))),
      when(atom("offers_action", v("list", "nodeId"), lit("next_page")), "unknown"),
      when(atom("web_pagination_control", v("pg", "nodeId")), "unknown"),
      when(atom("input_binding", lit("scrollForMore"), lit(true))),
      NOT_UNAVAILABLE(v("list", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "scroll",
    undefined,
    "read_only",
    { params: { direction: lit("down") }, supportCount: 6, specificity: 3 }
  ),
  transitionRule(
    "web.trans.navigate-back-after-read",
    "Return to previous listing after a drill-down read when returnToList is requested",
    [
      when(atom("input_binding", lit("returnToList"), lit(true))),
      when(atom("node_present", v("anyNode", "nodeId"))),
      NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "back",
    undefined,
    "read_only",
    { supportCount: 5, specificity: 2 }
  )
];
