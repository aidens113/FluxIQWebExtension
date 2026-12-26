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
  when(atom("phrase_concept", node, lit("dismiss_control"), lit("neutral")), "unknown"),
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

const DRAWER_APPLY_GUARDS = (ov: ReturnType<typeof v>, btn: ReturnType<typeof v>) => [
  when(atom("web_goal_control_overlay", ov)),
  when(atom("ancestor_of", btn, ov)),
  when(atom("node_attr", btn, lit("kind"), lit("button"))),
  when(atom("node_attr", btn, lit("closed"), lit(true)), "unknown"),
  when(atom("node_attr", btn, lit("selected"), lit(true)), "unknown"),
  when(atom("node_attr", btn, lit("current"), lit(true)), "unknown"),
  when(atom("node_attr", btn, lit("pressed"), lit(true)), "unknown"),
  when(atom("node_attr", btn, lit("coveredBy"), v("cov", "nodeId")), "unknown"),
  when(atom("web_in_extractable_record", btn), "unknown"),
  when(atom("phrase_concept", btn, lit("dismiss_control"), lit("neutral")), "unknown"),
  when(atom("phrase_concept", btn, lit("clear_filters"), lit("neutral")), "unknown"),
  when(atom("phrase_concept", btn, lit("cookie_reject"), lit("negative")), "unknown"),
  when(atom("phrase_concept", btn, lit("cookie_accept"), lit("positive")), "unknown"),
  when(atom("phrase_concept", btn, lit("confirm_order"), lit("positive")), "unknown"),
  when(atom("phrase_concept", btn, lit("delete_permanent"), lit("negative")), "unknown"),
  when(atom("phrase_concept", btn, lit("publish_content"), lit("neutral")), "unknown"),
  when(atom("offers_action", btn, lit("click"))),
  ...READ_GUARDS(btn)
];
const drawerApplyMatchers = (btn: ReturnType<typeof v>) => [
  [
    "apply-filter",
    [
      when(atom("phrase_concept", btn, lit("apply_filter"), lit("positive"))),
      when(atom("node_attr", btn, lit("text"), lit("Filter")), "unknown"),
      when(atom("node_attr", btn, lit("text"), lit("Filters")), "unknown")
    ]
  ] as const,
  ["view-results", [when(atom("matches_query", btn, lit("view results")))]] as const,
  ["done", [when(atom("matches_query", btn, lit("done")))]] as const,
  ["update", [when(atom("matches_query", btn, lit("update")))]] as const
];

/** Generalized, site-agnostic L2 web TransitionRules for sorting and filtering results. */
export const WEB_L2_SORT_FILTER_RULES: readonly TransitionRule[] = [
  ...([
    ["radio", "checked"],
    ["option", "selected"],
    ["menuitem", "selected"],
    ["button", "selected"]
  ] as const).flatMap(([optKind, stateAttr]) =>
    drawerApplyMatchers(v("btn", "nodeId")).map(([commitSlug, commitClauses]) =>
      transitionRule(
        `web.trans.apply-sort-overlay-${optKind}-${commitSlug}`,
        `Click ${commitSlug} button inside sort drawer once matching ${optKind} is ${stateAttr}`,
        [
          when(atom("view_state", lit("sorted_results")), "unknown"),
          when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
          when(atom("ancestor_of", v("sel", "nodeId"), v("ov", "nodeId"))),
          when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit(optKind))),
          when(atom("node_attr", v("sel", "nodeId"), lit(stateAttr), lit(true))),
          when(atom("matches_query", v("sel", "nodeId"), v("opt", "string"))),
          when(atom("web_in_extractable_record", v("sel", "nodeId")), "unknown"),
          ...commitClauses,
          ...DRAWER_APPLY_GUARDS(v("ov", "nodeId"), v("btn", "nodeId"))
        ],
        "click", v("btn", "nodeId"), "read_only", { supportCount: 23, specificity: 10 }
      )
    )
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
    "web.trans.choose-radio-sort-option",
    "Check matching radio option inside an opened sort drawer/dialog for sortOption",
    [
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit("radio"))),
      when(atom("matches_query", v("ctrl", "nodeId"), v("opt", "string"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("checked"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("web_in_extractable_record", v("ctrl", "nodeId")), "unknown"),
      when(atom("web_pagination_control", v("ctrl", "nodeId")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("dismiss_control"), lit("neutral")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("check"))),
      ...READ_GUARDS(v("ctrl", "nodeId"))
    ],
    "check", v("ctrl", "nodeId"), "read_only", { params: { checked: lit(true) }, supportCount: 21, specificity: 9 }
  ),
  transitionRule(
    "web.trans.choose-radio-sort-option-click",
    "Click matching radio option inside an opened sort drawer/dialog when check action is not offered",
    [
      when(atom("view_state", lit("sorted_results")), "unknown"),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit("radio"))),
      when(atom("matches_query", v("ctrl", "nodeId"), v("opt", "string"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("checked"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("web_in_extractable_record", v("ctrl", "nodeId")), "unknown"),
      when(atom("web_pagination_control", v("ctrl", "nodeId")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("dismiss_control"), lit("neutral")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("check")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      ...READ_GUARDS(v("ctrl", "nodeId"))
    ],
    "click", v("ctrl", "nodeId"), "read_only", { supportCount: 20, specificity: 9 }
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
  ...([
    ["checkbox", "checked"],
    ["radio", "checked"],
    ["option", "selected"],
    ["menuitem", "selected"],
    ["button", "selected"],
    ["button", "pressed"]
  ] as const).flatMap(([optKind, stateAttr]) =>
    drawerApplyMatchers(v("btn", "nodeId")).map(([commitSlug, commitClauses]) =>
      transitionRule(
        `web.trans.apply-filter-overlay-${optKind === "button" ? `button-${stateAttr}` : optKind}-${commitSlug}`,
        `Click ${commitSlug} button inside filter drawer once matching ${optKind} is ${stateAttr}`,
        [
          when(atom("view_state", lit("filtered_results")), "unknown"),
          when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
          when(atom("ancestor_of", v("sel", "nodeId"), v("ov", "nodeId"))),
          when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit(optKind))),
          when(atom("node_attr", v("sel", "nodeId"), lit(stateAttr), lit(true))),
          when(atom("matches_query", v("sel", "nodeId"), v("opt", "string"))),
          when(atom("web_in_extractable_record", v("sel", "nodeId")), "unknown"),
          ...commitClauses,
          ...DRAWER_APPLY_GUARDS(v("ov", "nodeId"), v("btn", "nodeId"))
        ],
        "click", v("btn", "nodeId"), "read_only", { supportCount: 23, specificity: 10 }
      )
    )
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
  )
];
