import type { FactRule, FactTerm } from "@fluxiq/contracts/connections";
import { atom, factRule, lit, v, when } from "./rule-builders";

const NOT_GOAL_OV = (ov: FactTerm) => when(atom("web_goal_control_overlay", ov), "unknown");
const NOT_NON_GOAL_OV = (ov: FactTerm) => when(atom("web_interrupting_non_goal_overlay", ov), "unknown");
const NOT_REC = (n: FactTerm) => when(atom("web_in_extractable_record", n), "unknown");
const NOT_AGENT_OPENED = (n: FactTerm) => when(atom("node_attr", n, lit("origin"), lit("agent_opened")), "unknown");
const NON_GOAL_CONCEPTS = [
  ["cookie-banner", "cookie_banner", "neutral"],
  ["cookie-reject", "cookie_reject", "negative"],
  ["cookie-overlay-reject", "cookie_overlay_reject", "negative"],
  ["cookie-accept", "cookie_accept", "positive"],
  ["auth-gate", "auth_gate", "neutral"],
  ["auth-gate-prompt", "auth_gate_prompt", "neutral"]
] as const;

/**
 * Stratified L2 web overlay and modal FactRules (strata 0-16):
 * - Stratum 0: raw overlay roots, non-goal (cookie/auth) overlay markers, and non-banner exclusions
 * - Stratum 1: `web_goal_control_overlay` exemptions (agent-opened, sort/filter/search drawers) & non-record cookie cues
 * - Stratum 2: active modal/overlay roots (`web_in_modal_root`, `web_in_overlay_root`), `web_goal_control_node`, and modal/dialog-layer activation
 * - Stratum 3-8: overlay-root activation, bounded overlay descendant closure (depth 1..6), and core banner detection
 * - Stratum 9-10: overlay node exposure (depth 1..6) and innermost non-dialog cookie banner root
 * - Stratum 11-14: bounded non-dialog cookie banner descendant closure (depth 1..3) and overlay node exposure
 * - Stratum 15-16: nested/container cookie banner activation, `web_cookie_banner_active`, and `web_view_clear`
 */
export const WEB_L2_OVERLAY_FACT_RULES: readonly FactRule[] = [
  // ---- Stratum 0: raw overlay roots & non-goal (cookie/consent/auth) markers ----
  ...([
    ["modal", atom("node_attr", v("ov", "nodeId"), lit("modal"), lit(true))],
    ["dialog-kind", atom("node_attr", v("ov", "nodeId"), lit("kind"), lit("dialog"))],
    ["dialog-layer", atom("node_attr", v("ov", "nodeId"), lit("layer"), lit("dialog"))],
    ["layer", atom("node_attr", v("ov", "nodeId"), lit("layer"), lit("layer"))],
    ["covers-str", atom("node_attr", v("ov", "nodeId"), lit("covers"), v("cov", "string"))],
    ["covers-num", atom("node_attr", v("ov", "nodeId"), lit("covers"), v("cov", "number"))],
    ["covered-by", atom("node_attr", v("covered", "nodeId"), lit("coveredBy"), v("ov", "nodeId"))]
  ] as const).map(([slug, clause]) =>
    factRule(`web.fact.raw-overlay-root-${slug}`, `Classify ${slug} container as a raw overlay root`, 0,
      [when(clause)], atom("web_raw_overlay_root", v("ov", "nodeId")))
  ),
  factRule("web.fact.non-goal-overlay-consent", "Exclude consent layer from goal-control overlay exemptions", 0,
    [when(atom("node_attr", v("ov", "nodeId"), lit("layer"), lit("consent")))],
    atom("web_interrupting_non_goal_overlay", v("ov", "nodeId"))),
  ...NON_GOAL_CONCEPTS.flatMap(([slug, concept, polarity]) => [
    factRule(`web.fact.non-goal-overlay-self-${slug}`, `Exclude ${concept} overlay root from goal-control exemptions`, 0,
      [when(atom("phrase_concept", v("ov", "nodeId"), lit(concept), lit(polarity)))],
      atom("web_interrupting_non_goal_overlay", v("ov", "nodeId"))),
    factRule(`web.fact.non-goal-overlay-desc-${slug}`, `Exclude overlay wrapping ${concept} from goal-control exemptions`, 0,
      [when(atom("ancestor_of", v("d", "nodeId"), v("ov", "nodeId"))), when(atom("phrase_concept", v("d", "nodeId"), lit(concept), lit(polarity)))],
      atom("web_interrupting_non_goal_overlay", v("ov", "nodeId")))
  ]),
  factRule("web.fact.non-goal-overlay-password", "Exclude overlay wrapping password field from goal-control exemptions", 0,
    [when(atom("ancestor_of", v("pw", "nodeId"), v("ov", "nodeId"))), when(atom("node_attr", v("pw", "nodeId"), lit("kind"), lit("field:password")))],
    atom("web_interrupting_non_goal_overlay", v("ov", "nodeId"))),
  // ---- Stratum 1: goal-control overlay exemptions (never weakens cookie/auth/age/newsletter modals) ----
  factRule("web.fact.goal-overlay-agent-opened", "Exempt agent-opened overlay from modal dismissal", 1,
    [when(atom("node_attr", v("ov", "nodeId"), lit("origin"), lit("agent_opened")))],
    atom("web_goal_control_overlay", v("ov", "nodeId"))),
  factRule("web.fact.goal-overlay-wraps-agent-opened", "Exempt non-cookie/auth overlay wrapping an agent-opened layer", 1,
    [when(atom("web_raw_overlay_root", v("ov", "nodeId"))), when(atom("ancestor_of", v("c", "nodeId"), v("ov", "nodeId"))), when(atom("node_attr", v("c", "nodeId"), lit("origin"), lit("agent_opened"))), NOT_NON_GOAL_OV(v("ov", "nodeId"))],
    atom("web_goal_control_overlay", v("ov", "nodeId"))),
  ...(["radio", "option", "menuitem", "button", "link", "clickable"] as const).map((kind) =>
    factRule(`web.fact.goal-overlay-sort-opt-${kind}`, `Exempt non-cookie/auth overlay hosting ${kind} matching sortOption`, 1,
      [when(atom("web_raw_overlay_root", v("ov", "nodeId"))), when(atom("input_binding", lit("sortOption"), v("opt", "string"))), when(atom("ancestor_of", v("c", "nodeId"), v("ov", "nodeId"))), when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit(kind))), when(atom("matches_query", v("c", "nodeId"), v("opt", "string"))), when(atom("phrase_concept", v("c", "nodeId"), lit("dismiss_control"), lit("neutral")), "unknown"), NOT_REC(v("c", "nodeId")), NOT_NON_GOAL_OV(v("ov", "nodeId"))],
      atom("web_goal_control_overlay", v("ov", "nodeId")))
  ),
  ...(["radiogroup", "listbox", "menu", "h1", "h2", "h3", "h4", "legend"] as const).map((kind) =>
    factRule(`web.fact.goal-overlay-sort-hdr-${kind}`, `Exempt non-cookie/auth overlay hosting sort_control ${kind} while sortOption is bound`, 1,
      [when(atom("web_raw_overlay_root", v("ov", "nodeId"))), when(atom("input_binding", lit("sortOption"), v("opt", "string"))), when(atom("ancestor_of", v("h", "nodeId"), v("ov", "nodeId"))), when(atom("node_attr", v("h", "nodeId"), lit("kind"), lit(kind))), when(atom("phrase_concept", v("h", "nodeId"), lit("sort_control"), lit("neutral"))), when(atom("phrase_concept", v("h", "nodeId"), lit("sort_control"), lit("negative")), "unknown"), NOT_NON_GOAL_OV(v("ov", "nodeId"))],
      atom("web_goal_control_overlay", v("ov", "nodeId")))
  ),
  ...(["checkbox", "radio", "option", "menuitem", "button", "link", "clickable"] as const).map((kind) =>
    factRule(`web.fact.goal-overlay-filter-opt-${kind}`, `Exempt non-cookie/auth overlay hosting ${kind} matching filterOption`, 1,
      [when(atom("web_raw_overlay_root", v("ov", "nodeId"))), when(atom("input_binding", lit("filterOption"), v("opt", "string"))), when(atom("ancestor_of", v("c", "nodeId"), v("ov", "nodeId"))), when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit(kind))), when(atom("matches_query", v("c", "nodeId"), v("opt", "string"))), when(atom("phrase_concept", v("c", "nodeId"), lit("dismiss_control"), lit("neutral")), "unknown"), NOT_REC(v("c", "nodeId")), NOT_NON_GOAL_OV(v("ov", "nodeId"))],
      atom("web_goal_control_overlay", v("ov", "nodeId")))
  ),
  factRule("web.fact.goal-overlay-filter-clear", "Exempt non-cookie/auth overlay hosting clear_filters while filterOption is bound", 1,
    [when(atom("web_raw_overlay_root", v("ov", "nodeId"))), when(atom("input_binding", lit("filterOption"), v("opt", "string"))), when(atom("ancestor_of", v("c", "nodeId"), v("ov", "nodeId"))), when(atom("phrase_concept", v("c", "nodeId"), lit("clear_filters"), lit("neutral"))), NOT_NON_GOAL_OV(v("ov", "nodeId"))],
    atom("web_goal_control_overlay", v("ov", "nodeId"))),
  factRule("web.fact.goal-overlay-search-field", "Exempt non-cookie/auth overlay hosting field[search] while searchQuery is bound", 1,
    [when(atom("web_raw_overlay_root", v("ov", "nodeId"))), when(atom("input_binding", lit("searchQuery"), v("q", "string"))), when(atom("ancestor_of", v("f", "nodeId"), v("ov", "nodeId"))), when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit("field[search]"))), NOT_NON_GOAL_OV(v("ov", "nodeId"))],
    atom("web_goal_control_overlay", v("ov", "nodeId"))),
  ...(["destination_query_field", "search_submit"] as const).flatMap((concept) =>
    (["field", "combobox"] as const).map((kind) =>
      factRule(`web.fact.goal-overlay-search-${kind}-${concept}`, `Exempt non-cookie/auth overlay hosting ${concept} ${kind} while searchQuery is bound`, 1,
        [when(atom("web_raw_overlay_root", v("ov", "nodeId"))), when(atom("input_binding", lit("searchQuery"), v("q", "string"))), when(atom("ancestor_of", v("f", "nodeId"), v("ov", "nodeId"))), when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit(kind))), when(atom("phrase_concept", v("f", "nodeId"), lit(concept), lit("neutral"))), ...(concept === "search_submit" ? [when(atom("phrase_concept", v("f", "nodeId"), lit(concept), lit("negative")), "unknown")] : []), NOT_NON_GOAL_OV(v("ov", "nodeId"))],
        atom("web_goal_control_overlay", v("ov", "nodeId")))
    )
  ),
  // ---- Stratum 2: active modal/overlay roots (excluding agent-opened & goal-control overlays) ----
  factRule("web.fact.goal-control-node-self", "Mark goal-control overlay root node itself to shield from dismiss rules", 2,
    [when(atom("web_goal_control_overlay", v("n", "nodeId")))], atom("web_goal_control_node", v("n", "nodeId"))),
  factRule("web.fact.goal-control-node-desc", "Mark descendant of a goal-control overlay to shield from dismiss rules", 2,
    [when(atom("web_goal_control_overlay", v("ov", "nodeId"))), when(atom("ancestor_of", v("n", "nodeId"), v("ov", "nodeId")))],
    atom("web_goal_control_node", v("n", "nodeId"))),
  factRule("web.fact.in-modal-root", "Mark modal dialog root container for nested overlay dismissal ordering (excluding agent-opened/goal-control layers)", 2,
    [when(atom("node_attr", v("dlg", "nodeId"), lit("modal"), lit(true))), NOT_AGENT_OPENED(v("dlg", "nodeId")), NOT_GOAL_OV(v("dlg", "nodeId"))],
    atom("web_in_modal_root", v("dlg", "nodeId"))),
  ...([
    ["modal", atom("node_attr", v("ov", "nodeId"), lit("modal"), lit(true))],
    ["dialog-kind", atom("node_attr", v("ov", "nodeId"), lit("kind"), lit("dialog"))],
    ["dialog-layer", atom("node_attr", v("ov", "nodeId"), lit("layer"), lit("dialog"))],
    ["layer", atom("node_attr", v("ov", "nodeId"), lit("layer"), lit("layer"))],
    ["consent", atom("node_attr", v("ov", "nodeId"), lit("layer"), lit("consent"))],
    ["covers", atom("node_attr", v("ov", "nodeId"), lit("covers"), v("cov", "string"))],
    ["covers-count", atom("node_attr", v("ov", "nodeId"), lit("covers"), v("cov", "number"))],
    ["covering-target", atom("node_attr", v("covered", "nodeId"), lit("coveredBy"), v("ov", "nodeId"))]
  ] as const).map(([slug, clause]) =>
    factRule(`web.fact.overlay-root-${slug}`, `Mark ${slug} node as an active overlay container (excluding agent-opened/goal-control layers)`, 2,
      [when(clause), NOT_AGENT_OPENED(v("ov", "nodeId")), NOT_GOAL_OV(v("ov", "nodeId"))],
      atom("web_in_overlay_root", v("ov", "nodeId")))
  ),
  ...(["region", "alert"] as const).map((kind) =>
    factRule(`web.fact.overlay-root-cookie-${kind}`, `Mark non-record ${kind} carrying cookie/privacy banner copy as an active overlay container`, 2,
      [when(atom("node_attr", v("ov", "nodeId"), lit("kind"), lit(kind))), when(atom("phrase_concept", v("ov", "nodeId"), lit("cookie_banner"), lit("neutral"))), when(atom("record_owner", v("ov", "nodeId"), v("grp", "nodeId")), "unknown"), NOT_AGENT_OPENED(v("ov", "nodeId")), NOT_GOAL_OV(v("ov", "nodeId"))],
      atom("web_in_overlay_root", v("ov", "nodeId")))
  ),
  ...(["main", "nav", "table", "list", "article", "form"] as const).map((kind) =>
    factRule(
      `web.fact.non-banner-container-kind-${kind}`,
      `Exclude ${kind} landmark/data container from non-dialog cookie banner detection`,
      0,
      [when(atom("node_attr", v("ov", "nodeId"), lit("kind"), lit(kind)))],
      atom("web_non_banner_container", v("ov", "nodeId"))
    )
  ),
  factRule(
    "web.fact.non-banner-container-read-list",
    "Exclude extractable list container from non-dialog cookie banner detection",
    0,
    [when(atom("offers_action", v("ov", "nodeId"), lit("read_list")))],
    atom("web_non_banner_container", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.non-banner-container-child-read-list",
    "Exclude page wrapper directly containing an extractable list from non-dialog cookie banner detection",
    0,
    [
      when(atom("child_of", v("c", "nodeId"), v("ov", "nodeId"))),
      when(atom("offers_action", v("c", "nodeId"), lit("read_list")))
    ],
    atom("web_non_banner_container", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.non-banner-container-child-main",
    "Exclude page wrapper directly containing a main landmark from non-dialog cookie banner detection",
    0,
    [
      when(atom("child_of", v("c", "nodeId"), v("ov", "nodeId"))),
      when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit("main")))
    ],
    atom("web_non_banner_container", v("ov", "nodeId"))
  ),

  // ---- Stratum 1 ----
  factRule(
    "web.fact.cookie-banner-text",
    "Mark non-clickable cookie/privacy banner copy outside extractable records",
    1,
    [
      when(atom("phrase_concept", v("txt", "nodeId"), lit("cookie_banner"), lit("neutral"))),
      when(atom("offers_action", v("txt", "nodeId"), lit("click")), "unknown"),
      when(atom("web_in_extractable_record", v("txt", "nodeId")), "unknown")
    ],
    atom("web_cookie_banner_text", v("txt", "nodeId"))
  ),
  ...([
    ["reject", "cookie_reject", "negative", false],
    ["overlay-reject", "cookie_overlay_reject", "negative", false],
    ["accept", "cookie_accept", "positive", true],
    ["overlay-accept", "cookie_overlay_accept", "positive", true]
  ] as const).map(([suffix, concept, polarity, checkNotNegated]) =>
    factRule(
      `web.fact.cookie-banner-button-${suffix}`,
      `Mark clickable ${concept} control outside extractable records for cookie banner container detection`,
      1,
      [
        when(atom("phrase_concept", v("btn", "nodeId"), lit(concept), lit(polarity))),
        ...(checkNotNegated ? [when(atom("phrase_concept", v("btn", "nodeId"), lit(concept), lit("negative")), "unknown")] : []),
        when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
        when(atom("web_in_extractable_record", v("btn", "nodeId")), "unknown")
      ],
      atom("web_cookie_banner_button", v("btn", "nodeId"))
    )
  ),
  factRule(
    "web.fact.overlay-active-modal",
    "Mark modal overlay active (excluding agent-opened and goal-control layers)",
    2,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("modal"), lit(true))),
      NOT_AGENT_OPENED(v("n", "nodeId")),
      NOT_GOAL_OV(v("n", "nodeId"))
    ],
    atom("view_overlay_active", lit("modal"))
  ),
  factRule(
    "web.fact.overlay-active-dialog-layer",
    "Mark non-modal dialog layer active when a cookie/consent button is nested inside it (modal dialogs use overlay-active-modal)",
    2,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("layer"), lit("dialog"))),
      NOT_AGENT_OPENED(v("n", "nodeId")),
      NOT_GOAL_OV(v("n", "nodeId")),
      when(atom("ancestor_of", v("btn", "nodeId"), v("n", "nodeId"))),
      when(atom("web_cookie_banner_button", v("btn", "nodeId")))
    ],
    atom("view_overlay_active", lit("dialog"))
  ),
  factRule(
    "web.fact.overlay-active-dialog-layer-dismiss",
    "Mark non-modal dialog layer active when a dismiss control is nested inside it",
    2,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("layer"), lit("dialog"))),
      NOT_AGENT_OPENED(v("n", "nodeId")),
      NOT_GOAL_OV(v("n", "nodeId")),
      when(atom("ancestor_of", v("btn", "nodeId"), v("n", "nodeId"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("dismiss_control"), lit("neutral"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click")))
    ],
    atom("view_overlay_active", lit("dialog"))
  ),
  factRule(
    "web.fact.overlay-active-dialog-layer-icon-close",
    "Mark non-modal dialog layer active when an icon-only close control is nested inside it",
    2,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("layer"), lit("dialog"))),
      NOT_AGENT_OPENED(v("n", "nodeId")),
      NOT_GOAL_OV(v("n", "nodeId")),
      when(atom("ancestor_of", v("btn", "nodeId"), v("n", "nodeId"))),
      when(atom("node_attr", v("btn", "nodeId"), lit("iconMeaning"), lit("close"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click")))
    ],
    atom("view_overlay_active", lit("dialog"))
  ),
  factRule(
    "web.fact.overlay-active-cookie-layer",
    "Mark cookie banner overlay active from explicit consent layer when a dismiss or consent button is nested inside it (prevents non-modal footer consent bars from deadlocking uncovered controls)",
    2,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("layer"), lit("consent"))),
      when(atom("node_attr", v("n", "nodeId"), lit("origin"), lit("agent_opened")), "unknown"),
      when(atom("ancestor_of", v("btn", "nodeId"), v("n", "nodeId"))),
      when(atom("web_cookie_banner_button", v("btn", "nodeId")))
    ],
    atom("view_overlay_active", lit("cookie_banner"))
  ),
  factRule(
    "web.fact.overlay-active-cookie-layer-dismiss",
    "Mark cookie banner overlay active from explicit consent layer when a dismiss control is nested inside it",
    2,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("layer"), lit("consent"))),
      when(atom("node_attr", v("n", "nodeId"), lit("origin"), lit("agent_opened")), "unknown"),
      when(atom("ancestor_of", v("btn", "nodeId"), v("n", "nodeId"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("dismiss_control"), lit("neutral"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click")))
    ],
    atom("view_overlay_active", lit("cookie_banner"))
  ),
  factRule(
    "web.fact.overlay-active-cookie-layer-icon-close",
    "Mark cookie banner overlay active from explicit consent layer when an icon-only close control is nested inside it",
    2,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("layer"), lit("consent"))),
      when(atom("node_attr", v("n", "nodeId"), lit("origin"), lit("agent_opened")), "unknown"),
      when(atom("ancestor_of", v("btn", "nodeId"), v("n", "nodeId"))),
      when(atom("node_attr", v("btn", "nodeId"), lit("iconMeaning"), lit("close"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click")))
    ],
    atom("view_overlay_active", lit("cookie_banner"))
  ),
  factRule(
    "web.fact.overlay-active-cookie-layer-continue",
    "Mark cookie banner overlay active from explicit consent layer when an overlay_continue button is nested inside it",
    2,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("layer"), lit("consent"))),
      when(atom("node_attr", v("n", "nodeId"), lit("origin"), lit("agent_opened")), "unknown"),
      when(atom("ancestor_of", v("btn", "nodeId"), v("n", "nodeId"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("overlay_continue"), lit("neutral"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click")))
    ],
    atom("view_overlay_active", lit("cookie_banner"))
  ),
  factRule(
    "web.fact.overlay-active-overlay-root-dismiss",
    "Mark active overlay container (backdrop, covering layer, or nested dialog) when a dismiss control sits at any depth inside it",
    3,
    [
      when(atom("web_in_overlay_root", v("ov", "nodeId"))),
      when(atom("ancestor_of", v("btn", "nodeId"), v("ov", "nodeId"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("dismiss_control"), lit("neutral"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click")))
    ],
    atom("view_overlay_active", lit("dialog"))
  ),
  factRule(
    "web.fact.overlay-active-overlay-root-icon-close",
    "Mark active overlay container when an icon-only close control sits at any depth inside it",
    3,
    [
      when(atom("web_in_overlay_root", v("ov", "nodeId"))),
      when(atom("ancestor_of", v("btn", "nodeId"), v("ov", "nodeId"))),
      when(atom("node_attr", v("btn", "nodeId"), lit("iconMeaning"), lit("close"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click")))
    ],
    atom("view_overlay_active", lit("dialog"))
  ),
  factRule(
    "web.fact.overlay-active-overlay-root-continue",
    "Mark active overlay container when an overlay_continue button sits at any depth inside it",
    3,
    [
      when(atom("web_in_overlay_root", v("ov", "nodeId"))),
      when(atom("ancestor_of", v("btn", "nodeId"), v("ov", "nodeId"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("overlay_continue"), lit("neutral"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click")))
    ],
    atom("view_overlay_active", lit("dialog"))
  ),
  factRule(
    "web.fact.overlay-active-cookie-banner",
    "Mark cookie banner overlay active when non-record banner text sits on an overlay root with a nested clickable consent button",
    3,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("cookie_banner"), lit("neutral"))),
      when(atom("web_in_extractable_record", v("n", "nodeId")), "unknown"),
      when(atom("web_in_overlay_root", v("n", "nodeId"))),
      when(atom("ancestor_of", v("btn", "nodeId"), v("n", "nodeId"))),
      when(atom("web_cookie_banner_button", v("btn", "nodeId")))
    ],
    atom("view_overlay_active", lit("cookie_banner"))
  ),
  factRule(
    "web.fact.overlay-active-cookie-banner-root-dismiss",
    "Mark cookie banner overlay active when non-record banner text sits on an overlay root with a nested dismiss control",
    3,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("cookie_banner"), lit("neutral"))),
      when(atom("web_in_extractable_record", v("n", "nodeId")), "unknown"),
      when(atom("web_in_overlay_root", v("n", "nodeId"))),
      when(atom("ancestor_of", v("btn", "nodeId"), v("n", "nodeId"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("dismiss_control"), lit("neutral"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click")))
    ],
    atom("view_overlay_active", lit("cookie_banner"))
  ),
  ...([
    ["reject", "cookie_reject", "negative"],
    ["accept", "cookie_accept", "positive"],
    ["dismiss", "dismiss_control", "neutral"]
  ] as const).map(([suffix, concept, polarity]) =>
    factRule(
      `web.fact.overlay-active-cookie-banner-${suffix}`,
      `Mark cookie banner overlay active when non-record banner text pairs with ${concept} control inside an overlay`,
      15,
      [
        when(atom("phrase_concept", v("n", "nodeId"), lit("cookie_banner"), lit("neutral"))),
        when(atom("offers_action", v("n", "nodeId"), lit("click")), "unknown"),
        when(atom("web_in_extractable_record", v("n", "nodeId")), "unknown"),
        when(atom("phrase_concept", v("ctrl", "nodeId"), lit(concept), lit(polarity))),
        when(atom("web_in_overlay_node", v("ctrl", "nodeId"))),
        when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
        when(atom("web_in_extractable_record", v("ctrl", "nodeId")), "unknown")
      ],
      atom("view_overlay_active", lit("cookie_banner"))
    )
  ),
  factRule(
    "web.fact.in-modal-depth1",
    "Mark direct child of a modal dialog",
    3,
    [
      when(atom("web_in_modal_root", v("dlg", "nodeId"))),
      when(atom("child_of", v("n", "nodeId"), v("dlg", "nodeId")))
    ],
    atom("web_in_modal_depth1", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-modal-ancestor",
    "Mark any descendant nested inside a modal dialog via Core ancestor_of",
    3,
    [when(atom("web_in_modal_root", v("dlg", "nodeId"))), when(atom("ancestor_of", v("n", "nodeId"), v("dlg", "nodeId")))],
    atom("web_in_modal_node", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-overlay-node-ancestor",
    "Expose any descendant nested inside an active overlay container (including nested backdrop -> dialog trees) via Core ancestor_of",
    3,
    [when(atom("web_in_overlay_root", v("ov", "nodeId"))), when(atom("ancestor_of", v("n", "nodeId"), v("ov", "nodeId")))],
    atom("web_in_overlay_node", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-overlay-depth1",
    "Mark direct child inside an active overlay container",
    3,
    [when(atom("web_in_overlay_root", v("ov", "nodeId"))), when(atom("child_of", v("n", "nodeId"), v("ov", "nodeId")))],
    atom("web_in_overlay_depth1", v("n", "nodeId"))
  ),

  // ---- Stratum 4 ----
  factRule(
    "web.fact.in-modal-depth2",
    "Mark second-level descendant inside a modal dialog",
    4,
    [
      when(atom("web_in_modal_depth1", v("p", "nodeId"))),
      when(atom("child_of", v("n", "nodeId"), v("p", "nodeId")))
    ],
    atom("web_in_modal_depth2", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-overlay-depth2",
    "Mark second-level descendant inside an active overlay container",
    4,
    [when(atom("web_in_overlay_depth1", v("p", "nodeId"))), when(atom("child_of", v("n", "nodeId"), v("p", "nodeId")))],
    atom("web_in_overlay_depth2", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.cookie-container-text-d1",
    "Mark non-excluded container directly holding cookie banner copy",
    2,
    [
      when(atom("child_of", v("txt", "nodeId"), v("ov", "nodeId"))),
      when(atom("web_cookie_banner_text", v("txt", "nodeId"))),
      when(atom("web_non_banner_container", v("ov", "nodeId")), "unknown"),
      when(atom("web_in_extractable_record", v("ov", "nodeId")), "unknown")
    ],
    atom("web_cookie_container_has_text_d1", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.cookie-container-btn-d1",
    "Mark non-excluded container directly holding a clickable cookie consent button",
    2,
    [
      when(atom("child_of", v("btn", "nodeId"), v("ov", "nodeId"))),
      when(atom("web_cookie_banner_button", v("btn", "nodeId"))),
      when(atom("web_non_banner_container", v("ov", "nodeId")), "unknown"),
      when(atom("web_in_extractable_record", v("ov", "nodeId")), "unknown")
    ],
    atom("web_cookie_container_has_btn_d1", v("ov", "nodeId"))
  ),

  // ---- Stratum 3-6 (bounded overlay descendant closure up to depth 6 & non-dialog cookie banner detection up to depth 3) ----
  factRule(
    "web.fact.in-overlay-depth3",
    "Mark third-level descendant inside an active overlay container",
    5,
    [when(atom("web_in_overlay_depth2", v("p", "nodeId"))), when(atom("child_of", v("n", "nodeId"), v("p", "nodeId")))],
    atom("web_in_overlay_depth3", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.cookie-container-text-d2",
    "Mark non-excluded container holding cookie banner copy at depth 2 when the intermediate wrapper has no consent button",
    3,
    [
      when(atom("child_of", v("mid", "nodeId"), v("ov", "nodeId"))),
      when(atom("web_cookie_container_has_text_d1", v("mid", "nodeId"))),
      when(atom("web_cookie_container_has_btn_d1", v("mid", "nodeId")), "unknown"),
      when(atom("web_non_banner_container", v("ov", "nodeId")), "unknown"),
      when(atom("web_in_extractable_record", v("ov", "nodeId")), "unknown")
    ],
    atom("web_cookie_container_has_text_d2", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.cookie-container-btn-d2",
    "Mark non-excluded container holding a cookie consent button at depth 2 when the intermediate wrapper has no banner copy",
    3,
    [
      when(atom("child_of", v("mid", "nodeId"), v("ov", "nodeId"))),
      when(atom("web_cookie_container_has_btn_d1", v("mid", "nodeId"))),
      when(atom("web_cookie_container_has_text_d1", v("mid", "nodeId")), "unknown"),
      when(atom("web_non_banner_container", v("ov", "nodeId")), "unknown"),
      when(atom("web_in_extractable_record", v("ov", "nodeId")), "unknown")
    ],
    atom("web_cookie_container_has_btn_d2", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.in-overlay-depth4",
    "Mark fourth-level descendant inside an active overlay container",
    6,
    [when(atom("web_in_overlay_depth3", v("p", "nodeId"))), when(atom("child_of", v("n", "nodeId"), v("p", "nodeId")))],
    atom("web_in_overlay_depth4", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.cookie-container-text-d3",
    "Mark non-excluded container holding cookie banner copy at depth 3 when the intermediate wrapper has no consent button",
    4,
    [
      when(atom("child_of", v("mid", "nodeId"), v("ov", "nodeId"))),
      when(atom("web_cookie_container_has_text_d2", v("mid", "nodeId"))),
      when(atom("web_cookie_container_has_btn_d1", v("mid", "nodeId")), "unknown"),
      when(atom("web_cookie_container_has_btn_d2", v("mid", "nodeId")), "unknown"),
      when(atom("web_non_banner_container", v("ov", "nodeId")), "unknown"),
      when(atom("web_in_extractable_record", v("ov", "nodeId")), "unknown")
    ],
    atom("web_cookie_container_has_text_d3", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.cookie-container-btn-d3",
    "Mark non-excluded container holding a cookie consent button at depth 3 when the intermediate wrapper has no banner copy",
    4,
    [
      when(atom("child_of", v("mid", "nodeId"), v("ov", "nodeId"))),
      when(atom("web_cookie_container_has_btn_d2", v("mid", "nodeId"))),
      when(atom("web_cookie_container_has_text_d1", v("mid", "nodeId")), "unknown"),
      when(atom("web_cookie_container_has_text_d2", v("mid", "nodeId")), "unknown"),
      when(atom("web_non_banner_container", v("ov", "nodeId")), "unknown"),
      when(atom("web_in_extractable_record", v("ov", "nodeId")), "unknown")
    ],
    atom("web_cookie_container_has_btn_d3", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.in-overlay-depth5",
    "Mark fifth-level descendant inside an active overlay container",
    7,
    [when(atom("web_in_overlay_depth4", v("p", "nodeId"))), when(atom("child_of", v("n", "nodeId"), v("p", "nodeId")))],
    atom("web_in_overlay_depth5", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.cookie-container-has-text-self",
    "Recognize container carrying cookie banner copy directly on itself",
    5,
    [
      when(atom("web_cookie_banner_text", v("ov", "nodeId"))),
      when(atom("web_non_banner_container", v("ov", "nodeId")), "unknown"),
      when(atom("web_in_extractable_record", v("ov", "nodeId")), "unknown")
    ],
    atom("web_cookie_container_has_text", v("ov", "nodeId"))
  ),
  ...([1, 2, 3] as const).map((depth) =>
    factRule(
      `web.fact.cookie-container-has-text-d${String(depth)}`,
      `Expose depth-${String(depth)} cookie banner copy container`,
      5,
      [when(atom(`web_cookie_container_has_text_d${String(depth)}`, v("ov", "nodeId")))],
      atom("web_cookie_container_has_text", v("ov", "nodeId"))
    )
  ),
  ...([1, 2, 3] as const).map((depth) =>
    factRule(
      `web.fact.cookie-container-has-btn-d${String(depth)}`,
      `Expose depth-${String(depth)} cookie consent button container`,
      5,
      [when(atom(`web_cookie_container_has_btn_d${String(depth)}`, v("ov", "nodeId")))],
      atom("web_cookie_container_has_btn", v("ov", "nodeId"))
    )
  ),
  factRule(
    "web.fact.in-overlay-depth6",
    "Mark sixth-level descendant inside an active overlay container",
    8,
    [when(atom("web_in_overlay_depth5", v("p", "nodeId"))), when(atom("child_of", v("n", "nodeId"), v("p", "nodeId")))],
    atom("web_in_overlay_depth6", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.cookie-banner-core",
    "Mark non-excluded container holding both cookie banner copy and a clickable consent button",
    6,
    [
      when(atom("web_cookie_container_has_text", v("ov", "nodeId"))),
      when(atom("web_cookie_container_has_btn", v("ov", "nodeId")))
    ],
    atom("web_cookie_banner_core", v("ov", "nodeId"))
  ),

  // ---- Stratum 9-10 (overlay node exposure & innermost non-dialog cookie banner root) ----
  ...([1, 2, 3, 4, 5, 6] as const).map((depth) =>
    factRule(
      `web.fact.in-overlay-node-d${String(depth)}`,
      `Expose depth-${String(depth)} overlay descendant for dismiss gating`,
      9,
      [when(atom(`web_in_overlay_depth${String(depth)}`, v("n", "nodeId")))],
      atom("web_in_overlay_node", v("n", "nodeId"))
    )
  ),
  factRule(
    "web.fact.has-child-cookie-banner",
    "Mark parent container that wraps an inner cookie banner container so outer page wrappers never absorb unrelated buttons",
    7,
    [
      when(atom("child_of", v("child", "nodeId"), v("ov", "nodeId"))),
      when(atom("web_cookie_banner_core", v("child", "nodeId")))
    ],
    atom("web_has_child_cookie_banner", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.has-child-cookie-banner-d2",
    "Mark grandparent container wrapping an inner cookie banner container at depth 2",
    8,
    [
      when(atom("child_of", v("child", "nodeId"), v("ov", "nodeId"))),
      when(atom("web_has_child_cookie_banner", v("child", "nodeId")))
    ],
    atom("web_has_child_cookie_banner_d2", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.has-child-cookie-banner-d3",
    "Mark ancestor container wrapping an inner cookie banner container at depth 3",
    9,
    [
      when(atom("child_of", v("child", "nodeId"), v("ov", "nodeId"))),
      when(atom("web_has_child_cookie_banner_d2", v("child", "nodeId")))
    ],
    atom("web_has_child_cookie_banner_d3", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.cookie-banner-root",
    "Select innermost non-dialog cookie banner container holding both banner copy and consent button (excluding agent-opened layers)",
    10,
    [
      when(atom("web_cookie_banner_core", v("ov", "nodeId"))),
      when(atom("web_has_child_cookie_banner", v("ov", "nodeId")), "unknown"),
      when(atom("web_has_child_cookie_banner_d2", v("ov", "nodeId")), "unknown"),
      when(atom("web_has_child_cookie_banner_d3", v("ov", "nodeId")), "unknown"),
      when(atom("web_in_overlay_root", v("ov", "nodeId")), "unknown"),
      NOT_AGENT_OPENED(v("ov", "nodeId")),
      NOT_GOAL_OV(v("ov", "nodeId"))
    ],
    atom("web_cookie_banner_root", v("ov", "nodeId"))
  ),

  // ---- Stratum 11-14 (non-dialog cookie banner descendant closure & overlay node exposure up to depth 3) ----
  factRule(
    "web.fact.in-cookie-banner-depth1",
    "Mark direct child inside a non-dialog cookie banner container",
    11,
    [
      when(atom("web_cookie_banner_root", v("ov", "nodeId"))),
      when(atom("child_of", v("n", "nodeId"), v("ov", "nodeId")))
    ],
    atom("web_in_cookie_banner_depth1", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-cookie-banner-depth2",
    "Mark second-level descendant inside a non-dialog cookie banner container",
    12,
    [
      when(atom("web_in_cookie_banner_depth1", v("p", "nodeId"))),
      when(atom("child_of", v("n", "nodeId"), v("p", "nodeId")))
    ],
    atom("web_in_cookie_banner_depth2", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-cookie-banner-depth3",
    "Mark third-level descendant inside a non-dialog cookie banner container",
    13,
    [
      when(atom("web_in_cookie_banner_depth2", v("p", "nodeId"))),
      when(atom("child_of", v("n", "nodeId"), v("p", "nodeId")))
    ],
    atom("web_in_cookie_banner_depth3", v("n", "nodeId"))
  ),
  ...([1, 2, 3] as const).map((depth) =>
    factRule(
      `web.fact.in-overlay-node-cookie-banner-d${String(depth)}`,
      `Expose depth-${String(depth)} descendant of a non-dialog cookie banner container for dismiss gating`,
      14,
      [when(atom(`web_in_cookie_banner_depth${String(depth)}`, v("n", "nodeId")))],
      atom("web_in_overlay_node", v("n", "nodeId"))
    )
  ),

  factRule(
    "web.fact.in-overlay-node-cookie-banner-ancestor",
    "Expose any descendant nested inside a non-dialog cookie banner container via Core ancestor_of",
    14,
    [when(atom("web_cookie_banner_root", v("ov", "nodeId"))), when(atom("ancestor_of", v("n", "nodeId"), v("ov", "nodeId")))],
    atom("web_in_overlay_node", v("n", "nodeId"))
  ),
  // ---- Stratum 15 (nested and non-dialog container cookie banner activation) ----
  factRule(
    "web.fact.overlay-active-cookie-banner-descendant",
    "Mark cookie banner overlay active when non-record banner text sits nested inside an overlay container with a clickable consent button inside the overlay",
    15,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("cookie_banner"), lit("neutral"))),
      when(atom("web_in_extractable_record", v("n", "nodeId")), "unknown"),
      when(atom("web_in_overlay_node", v("n", "nodeId"))),
      when(atom("web_in_overlay_node", v("btn", "nodeId"))),
      when(atom("web_cookie_banner_button", v("btn", "nodeId")))
    ],
    atom("view_overlay_active", lit("cookie_banner"))
  ),
  factRule(
    "web.fact.overlay-active-cookie-banner-descendant-dismiss",
    "Mark cookie banner overlay active when non-record banner text sits nested inside an overlay container with a dismiss control inside the overlay",
    15,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("cookie_banner"), lit("neutral"))),
      when(atom("web_in_extractable_record", v("n", "nodeId")), "unknown"),
      when(atom("web_in_overlay_node", v("n", "nodeId"))),
      when(atom("web_in_overlay_node", v("btn", "nodeId"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("dismiss_control"), lit("neutral"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click")))
    ],
    atom("view_overlay_active", lit("cookie_banner"))
  ),
  factRule(
    "web.fact.overlay-active-cookie-banner-container",
    "Mark cookie banner overlay active from a non-dialog cookie banner container holding banner text and consent button",
    15,
    [when(atom("web_cookie_banner_root", v("ov", "nodeId")))],
    atom("view_overlay_active", lit("cookie_banner"))
  ),

  // ---- Stratum 16 (cookie banner gate & unobstructed view state) ----
  factRule(
    "web.fact.cookie-banner-active",
    "Expose active cookie/consent banner gate derived from view_overlay_active",
    16,
    [when(atom("view_overlay_active", lit("cookie_banner")))],
    atom("web_cookie_banner_active", lit(true))
  ),
  factRule(
    "web.fact.view-clear",
    "Derive unobstructed view state when no modal, dialog, cookie banner, or covering layer is active",
    16,
    [
      when(atom("node_present", v("anyNode", "nodeId"))),
      when(atom("view_overlay_active", v("overlayKind", "string")), "unknown")
    ],
    atom("web_view_clear", lit(true))
  )
];
