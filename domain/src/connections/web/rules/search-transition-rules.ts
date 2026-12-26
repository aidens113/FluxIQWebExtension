import type { FactRule, TransitionRule } from "@fluxiq/contracts/connections";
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
  NOT_UNAVAILABLE(node), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
];

const NOT_CHROME_ZONE = (node: ReturnType<typeof v>) => [
  when(atom("node_attr", node, lit("zone"), lit("header")), "unknown"),
  when(atom("node_attr", node, lit("zone"), lit("footer")), "unknown")
];

const NOT_CHROME_LIST_ROLE = (node: ReturnType<typeof v>) => [
  when(atom("node_attr", node, lit("listRole"), lit("carousel")), "unknown"),
  when(atom("node_attr", node, lit("listRole"), lit("nav_list")), "unknown"),
  when(atom("node_attr", node, lit("listRole"), lit("facet_list")), "unknown")
];

const UNCOVERED_INPUT_GUARDS = (node: ReturnType<typeof v>) => [
  NOT_UNAVAILABLE(node),
  when(atom("node_attr", node, lit("coveredBy"), v("ovBy", "nodeId")), "unknown"),
  when(atom("view_overlay_active", lit("modal")), "unknown"),
  when(atom("view_overlay_active", lit("cookie_banner")), "unknown"),
  NOT_LOADING
];

/**
 * Stratified L2 web FactRules classifying location-only search fields, primary
 * destination/query fields, non-location search fields, and destination query entry.
 */
export const WEB_L2_SEARCH_FIELD_FACT_RULES: readonly FactRule[] = [
  ...([
    ["search", "field[search]"],
    ["plain", "field"],
    ["combobox", "combobox"]
  ] as const).map(([suffix, kind]) =>
    factRule(
      `web.fact.location-search-field-${suffix}`,
      `Classify ${kind} input matching location_field unless negated or also matching destination_query_field`,
      0,
      [
        when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit(kind))),
        when(atom("phrase_concept", v("f", "nodeId"), lit("location_field"), lit("neutral"))),
        when(atom("phrase_concept", v("f", "nodeId"), lit("location_field"), lit("negative")), "unknown"),
        when(atom("phrase_concept", v("f", "nodeId"), lit("destination_query_field"), lit("neutral")), "unknown")
      ],
      atom("web_location_search_field", v("f", "nodeId"))
    )
  ),
  ...([
    ["plain", "field"],
    ["combobox", "combobox"]
  ] as const).map(([suffix, kind]) =>
    factRule(
      `web.fact.destination-query-field-${suffix}`,
      `Classify ${kind} input matching destination_query_field as a primary search destination/query input`,
      0,
      [
        when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit(kind))),
        when(atom("phrase_concept", v("f", "nodeId"), lit("destination_query_field"), lit("neutral")))
      ],
      atom("web_destination_query_field", v("f", "nodeId"))
    )
  ),
  factRule(
    "web.fact.non-location-search-field",
    "Classify non-location field[search] input so dual-box pages prefer keyword/query input over location input",
    1,
    [
      when(atom("web_search_field", v("f", "nodeId"))),
      when(atom("web_location_search_field", v("f", "nodeId")), "unknown")
    ],
    atom("web_non_location_search_field", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.search-query-entered-destination",
    "Detect destination/query field that already contains the requested searchQuery binding",
    1,
    [
      when(atom("web_destination_query_field", v("f", "nodeId"))),
      when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
      when(atom("matches_query", v("f", "nodeId"), lit("value"), v("q", "string")))
    ],
    atom("web_search_query_entered", lit(true))
  ),
  factRule(
    "web.fact.non-chrome-extractable-list",
    "Classify extractable list outside header/footer chrome zones and non-content list roles",
    0,
    [
      when(atom("offers_action", v("l", "nodeId"), lit("read_list"))),
      ...NOT_CHROME_ZONE(v("l", "nodeId")),
      ...NOT_CHROME_LIST_ROLE(v("l", "nodeId"))
    ],
    atom("web_non_chrome_extractable_list", v("l", "nodeId"))
  ),
  factRule(
    "web.fact.dominant-extractable-list-present",
    "Detect presence of a dominant extractable list outside header/footer chrome zones and non-content list roles",
    0,
    [
      when(atom("offers_action", v("l", "nodeId"), lit("read_list"))),
      when(atom("node_attr", v("l", "nodeId"), lit("listRole"), lit("dominant"))),
      ...NOT_CHROME_ZONE(v("l", "nodeId")),
      ...NOT_CHROME_LIST_ROLE(v("l", "nodeId"))
    ],
    atom("web_dominant_extractable_list_present", lit(true))
  )
];

/** Generalized, site-agnostic L2 web TransitionRules for search, list extraction, and pagination. */
export const WEB_L2_SEARCH_TRANSITION_RULES: readonly TransitionRule[] = [
  transitionRule(
    "web.trans.open-search-trigger-button",
    "Open search modal/overlay trigger button when searchQuery is bound and no search or destination query field is visible",
    [
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("web_search_field", v("f", "nodeId")), "unknown"),
      when(atom("web_destination_query_field", v("df", "nodeId")), "unknown"),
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
    "Open search overlay link when searchQuery is bound and no search field, destination query field, or button trigger is visible",
    [
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("web_search_field", v("f", "nodeId")), "unknown"),
      when(atom("web_destination_query_field", v("df", "nodeId")), "unknown"),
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
    "Fallback: open icon-only control in header when searchQuery is bound and no search field, destination query field, or labeled trigger is visible",
    [
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("web_search_field", v("f", "nodeId")), "unknown"),
      when(atom("web_destination_query_field", v("df", "nodeId")), "unknown"),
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
    "Open search via '/' keyboard shortcut when searchQuery is bound and no search field, destination query field, trigger, or focused field is active",
    [
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("web_search_field", v("f", "nodeId")), "unknown"),
      when(atom("web_destination_query_field", v("df", "nodeId")), "unknown"),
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
    "Enter searchQuery into non-location search input field and submit (preferred on dual-box search pages)",
    [
      when(atom("web_search_field", v("field", "nodeId"))),
      when(atom("web_location_search_field", v("field", "nodeId")), "unknown"),
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("matches_query", v("field", "nodeId"), lit("value"), v("query", "string")), "unknown"),
      when(atom("offers_action", v("field", "nodeId"), lit("type"))),
      ...UNCOVERED_INPUT_GUARDS(v("field", "nodeId"))
    ],
    "type",
    v("field", "nodeId"),
    "read_only",
    { params: { text: v("query", "string"), submit: lit(true) }, supportCount: 22, specificity: 9 }
  ),
  transitionRule(
    "web.trans.type-search-query-location-fallback",
    "Fallback: enter searchQuery into a location-only search input field only when no non-location search or destination query field exists",
    [
      when(atom("web_search_field", v("field", "nodeId"))),
      when(atom("web_location_search_field", v("field", "nodeId"))),
      when(atom("web_non_location_search_field", v("other", "nodeId")), "unknown"),
      when(atom("web_destination_query_field", v("dest", "nodeId")), "unknown"),
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("matches_query", v("field", "nodeId"), lit("value"), v("query", "string")), "unknown"),
      when(atom("offers_action", v("field", "nodeId"), lit("type"))),
      ...UNCOVERED_INPUT_GUARDS(v("field", "nodeId"))
    ],
    "type",
    v("field", "nodeId"),
    "read_only",
    { params: { text: v("query", "string"), submit: lit(true) }, supportCount: 18, specificity: 7 }
  ),
  transitionRule(
    "web.trans.type-destination-query-field",
    "Enter searchQuery into uncovered destination/query plain field when no non-location field[search] is present",
    [
      when(atom("web_destination_query_field", v("field", "nodeId"))),
      when(atom("node_attr", v("field", "nodeId"), lit("kind"), lit("field"))),
      when(atom("web_non_location_search_field", v("other", "nodeId")), "unknown"),
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("matches_query", v("field", "nodeId"), lit("value"), v("query", "string")), "unknown"),
      when(atom("offers_action", v("field", "nodeId"), lit("type"))),
      ...UNCOVERED_INPUT_GUARDS(v("field", "nodeId"))
    ],
    "type",
    v("field", "nodeId"),
    "read_only",
    { params: { text: v("query", "string"), submit: lit(true) }, supportCount: 21, specificity: 9 }
  ),
  transitionRule(
    "web.trans.type-destination-query-combobox",
    "Enter searchQuery into uncovered destination/query combobox without blind Enter when no non-location field[search] is present",
    [
      when(atom("web_destination_query_field", v("field", "nodeId"))),
      when(atom("node_attr", v("field", "nodeId"), lit("kind"), lit("combobox"))),
      when(atom("web_non_location_search_field", v("other", "nodeId")), "unknown"),
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("matches_query", v("field", "nodeId"), lit("value"), v("query", "string")), "unknown"),
      when(atom("offers_action", v("field", "nodeId"), lit("type"))),
      ...UNCOVERED_INPUT_GUARDS(v("field", "nodeId"))
    ],
    "type",
    v("field", "nodeId"),
    "read_only",
    { params: { text: v("query", "string"), submit: lit(false) }, supportCount: 26, specificity: 11 }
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
    { supportCount: 26, specificity: 10 }
  ),
  transitionRule(
    "web.trans.submit-search-enter-fallback",
    "Fallback: press Enter on the search field holding searchQuery when no search submit button is present",
    [
      when(atom("web_search_query_entered", lit(true))),
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("web_search_field", v("field", "nodeId"))),
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("matches_query", v("field", "nodeId"), lit("value"), v("query", "string"))),
      ...UNCOVERED_INPUT_GUARDS(v("field", "nodeId"))
    ],
    "keypress",
    v("field", "nodeId"),
    "read_only",
    { params: { key: lit("Enter") }, supportCount: 15, specificity: 8 }
  ),
  transitionRule(
    "web.trans.submit-destination-enter-fallback",
    "Fallback: press Enter on the destination/query field holding searchQuery when no search submit button is present",
    [
      when(atom("web_search_query_entered", lit(true))),
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("web_destination_query_field", v("field", "nodeId"))),
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("matches_query", v("field", "nodeId"), lit("value"), v("query", "string"))),
      ...UNCOVERED_INPUT_GUARDS(v("field", "nodeId"))
    ],
    "keypress",
    v("field", "nodeId"),
    "read_only",
    { params: { key: lit("Enter") }, supportCount: 13, specificity: 6 }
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
    "web.trans.read-list-extract-dominant",
    "Prefer reading structured rows from the dominant non-chrome list over carousels, nav lists, or secondary lists",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("offers_action", v("list", "nodeId"), lit("read_list"))),
      when(atom("node_attr", v("list", "nodeId"), lit("listRole"), lit("dominant"))),
      ...NOT_CHROME_ZONE(v("list", "nodeId")),
      when(atom("web_pagination_control", v("list", "nodeId")), "unknown"),
      NOT_UNAVAILABLE(v("list", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "read_list", v("list", "nodeId"), "read_only", { supportCount: 22, specificity: 8 }
  ),
  transitionRule(
    "web.trans.read-list-extract-non-chrome",
    "Prefer non-carousel, non-nav, non-facet, non-chrome lists over chrome lists when no dominant list is marked",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("offers_action", v("list", "nodeId"), lit("read_list"))),
      when(atom("web_dominant_extractable_list_present", lit(true)), "unknown"),
      ...NOT_CHROME_ZONE(v("list", "nodeId")),
      ...NOT_CHROME_LIST_ROLE(v("list", "nodeId")),
      when(atom("web_pagination_control", v("list", "nodeId")), "unknown"),
      NOT_UNAVAILABLE(v("list", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "read_list", v("list", "nodeId"), "read_only", { supportCount: 20, specificity: 7 }
  ),
  transitionRule(
    "web.trans.read-list-extract",
    "Fallback: read structured rows from a visible list or table only when no non-chrome list exists",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("offers_action", v("list", "nodeId"), lit("read_list"))),
      when(atom("web_dominant_extractable_list_present", lit(true)), "unknown"),
      when(atom("web_non_chrome_extractable_list", v("other", "nodeId")), "unknown"),
      when(atom("web_pagination_control", v("list", "nodeId")), "unknown"),
      NOT_UNAVAILABLE(v("list", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "read_list", v("list", "nodeId"), "read_only", { supportCount: 18, specificity: 6 }
  ),
  transitionRule(
    "web.trans.next-page-action-after-read-dominant",
    "Advance dominant non-chrome paginated list immediately after batch_read using webEnvironment next_page action",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("batch_read", v("list", "nodeId"), v("stateSig", "string"))),
      when(atom("web_extractable_list", v("list", "nodeId"))),
      when(atom("node_attr", v("list", "nodeId"), lit("listRole"), lit("dominant"))),
      ...NOT_CHROME_ZONE(v("list", "nodeId")),
      when(atom("web_pagination_control", v("list", "nodeId")), "unknown"),
      when(atom("offers_action", v("list", "nodeId"), lit("next_page"))),
      ...READ_GUARDS(v("list", "nodeId"))
    ],
    "next_page", v("list", "nodeId"), "read_only", { supportCount: 24, specificity: 10 }
  ),
  transitionRule(
    "web.trans.next-page-action-after-read",
    "Advance non-chrome paginated list immediately after batch_read using webEnvironment next_page action",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("batch_read", v("list", "nodeId"), v("stateSig", "string"))),
      when(atom("web_extractable_list", v("list", "nodeId"))),
      ...NOT_CHROME_ZONE(v("list", "nodeId")),
      ...NOT_CHROME_LIST_ROLE(v("list", "nodeId")),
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
      when(atom("node_attr", v("ctrl", "nodeId"), lit("zone"), lit("header")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("carousel_slide_control"), lit("neutral")), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit("field[search]")), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit("field")), "unknown"),
      ...READ_GUARDS(v("ctrl", "nodeId"))
    ],
    "click", v("ctrl", "nodeId"), "read_only", { supportCount: 19, specificity: 8 }
  ),
  transitionRule(
    "web.trans.next-page-action-dominant",
    "Advance dominant non-chrome paginated list using webEnvironment next_page action",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("web_extractable_list", v("list", "nodeId"))),
      when(atom("node_attr", v("list", "nodeId"), lit("listRole"), lit("dominant"))),
      ...NOT_CHROME_ZONE(v("list", "nodeId")),
      when(atom("web_pagination_control", v("list", "nodeId")), "unknown"),
      when(atom("offers_action", v("list", "nodeId"), lit("next_page"))),
      ...READ_GUARDS(v("list", "nodeId"))
    ],
    "next_page", v("list", "nodeId"), "read_only", { supportCount: 14, specificity: 6 }
  ),
  transitionRule(
    "web.trans.next-page-action",
    "Advance non-chrome paginated list using webEnvironment next_page action",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("web_extractable_list", v("list", "nodeId"))),
      ...NOT_CHROME_ZONE(v("list", "nodeId")),
      ...NOT_CHROME_LIST_ROLE(v("list", "nodeId")),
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
