import type { FactRule } from "@fluxiq/contracts/connections";
import { atom, factRule, lit, v, when } from "./rule-builders";

/**
 * Stratified L2 web overlay and modal FactRules (strata 0-16):
 * - Stratum 0: modal/overlay roots (`web_in_modal_root`, `web_in_overlay_root`) and non-banner exclusions
 * - Stratum 1: active overlay signals (`view_overlay_active`), depth-1 closure, and non-record cookie cues
 * - Stratum 2-6: bounded overlay descendant closure up to depth 6, depth-1..3 cookie container cues, and core banner detection
 * - Stratum 7-10: overlay node exposure (depth 1..6) and innermost non-dialog cookie banner root (excluding outer wrappers up to depth 3)
 * - Stratum 11-14: bounded non-dialog cookie banner descendant closure (depth 1..3) and overlay node exposure
 * - Stratum 15: nested and container cookie banner activation (`view_overlay_active("cookie_banner")`)
 * - Stratum 16: `web_cookie_banner_active` and unobstructed `web_view_clear`
 */
export const WEB_L2_OVERLAY_FACT_RULES: readonly FactRule[] = [
  // ---- Stratum 0 ----
  factRule(
    "web.fact.in-modal-root",
    "Mark modal dialog root container for nested overlay dismissal ordering (excluding agent-opened layers)",
    0,
    [
      when(atom("node_attr", v("dlg", "nodeId"), lit("modal"), lit(true))),
      when(atom("node_attr", v("dlg", "nodeId"), lit("origin"), lit("agent_opened")), "unknown")
    ],
    atom("web_in_modal_root", v("dlg", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-modal",
    "Mark modal root node as an active overlay container (excluding agent-opened layers)",
    0,
    [
      when(atom("node_attr", v("ov", "nodeId"), lit("modal"), lit(true))),
      when(atom("node_attr", v("ov", "nodeId"), lit("origin"), lit("agent_opened")), "unknown")
    ],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-dialog-kind",
    "Mark dialog node as an active overlay container (excluding agent-opened layers)",
    0,
    [
      when(atom("node_attr", v("ov", "nodeId"), lit("kind"), lit("dialog"))),
      when(atom("node_attr", v("ov", "nodeId"), lit("origin"), lit("agent_opened")), "unknown")
    ],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-dialog-layer",
    "Mark dialog-layer node as an active overlay container (excluding agent-opened layers)",
    0,
    [
      when(atom("node_attr", v("ov", "nodeId"), lit("layer"), lit("dialog"))),
      when(atom("node_attr", v("ov", "nodeId"), lit("origin"), lit("agent_opened")), "unknown")
    ],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-layer",
    "Mark covering layer node as an active overlay container (excluding agent-opened layers)",
    0,
    [
      when(atom("node_attr", v("ov", "nodeId"), lit("layer"), lit("layer"))),
      when(atom("node_attr", v("ov", "nodeId"), lit("origin"), lit("agent_opened")), "unknown")
    ],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-consent",
    "Mark consent banner layer node as an active overlay container (excluding agent-opened layers)",
    0,
    [
      when(atom("node_attr", v("ov", "nodeId"), lit("layer"), lit("consent"))),
      when(atom("node_attr", v("ov", "nodeId"), lit("origin"), lit("agent_opened")), "unknown")
    ],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-covers",
    "Mark node declaring covers attribute as an active overlay container (excluding agent-opened layers)",
    0,
    [
      when(atom("node_attr", v("ov", "nodeId"), lit("covers"), v("cov", "string"))),
      when(atom("node_attr", v("ov", "nodeId"), lit("origin"), lit("agent_opened")), "unknown")
    ],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-covers-count",
    "Mark node declaring numeric covers count as an active overlay container (excluding agent-opened layers)",
    0,
    [
      when(atom("node_attr", v("ov", "nodeId"), lit("covers"), v("cov", "number"))),
      when(atom("node_attr", v("ov", "nodeId"), lit("origin"), lit("agent_opened")), "unknown")
    ],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-covering-target",
    "Mark non-agent-opened node referenced by another node's coveredBy attribute as an active overlay container",
    0,
    [
      when(atom("node_attr", v("covered", "nodeId"), lit("coveredBy"), v("ov", "nodeId"))),
      when(atom("node_attr", v("ov", "nodeId"), lit("origin"), lit("agent_opened")), "unknown")
    ],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-cookie-region",
    "Mark non-record region labeled as a cookie/privacy banner as an active overlay container (excluding agent-opened layers)",
    0,
    [
      when(atom("node_attr", v("ov", "nodeId"), lit("kind"), lit("region"))),
      when(atom("phrase_concept", v("ov", "nodeId"), lit("cookie_banner"), lit("neutral"))),
      when(atom("record_owner", v("ov", "nodeId"), v("grp", "nodeId")), "unknown"),
      when(atom("node_attr", v("ov", "nodeId"), lit("origin"), lit("agent_opened")), "unknown")
    ],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-cookie-alert",
    "Mark non-record alert carrying cookie/privacy banner copy as an active overlay container (excluding agent-opened layers)",
    0,
    [
      when(atom("node_attr", v("ov", "nodeId"), lit("kind"), lit("alert"))),
      when(atom("phrase_concept", v("ov", "nodeId"), lit("cookie_banner"), lit("neutral"))),
      when(atom("record_owner", v("ov", "nodeId"), v("grp", "nodeId")), "unknown"),
      when(atom("node_attr", v("ov", "nodeId"), lit("origin"), lit("agent_opened")), "unknown")
    ],
    atom("web_in_overlay_root", v("ov", "nodeId"))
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
    "Mark modal overlay active (excluding agent-opened layers)",
    1,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("modal"), lit(true))),
      when(atom("node_attr", v("n", "nodeId"), lit("origin"), lit("agent_opened")), "unknown")
    ],
    atom("view_overlay_active", lit("modal"))
  ),
  factRule(
    "web.fact.overlay-active-dialog-layer",
    "Mark non-modal dialog layer active when a cookie/consent button is nested inside it (modal dialogs use overlay-active-modal)",
    2,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("layer"), lit("dialog"))),
      when(atom("node_attr", v("n", "nodeId"), lit("origin"), lit("agent_opened")), "unknown"),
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
      when(atom("node_attr", v("n", "nodeId"), lit("origin"), lit("agent_opened")), "unknown"),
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
      when(atom("node_attr", v("n", "nodeId"), lit("origin"), lit("agent_opened")), "unknown"),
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
    2,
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
    2,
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
    2,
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
    2,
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
    2,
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
    1,
    [
      when(atom("web_in_modal_root", v("dlg", "nodeId"))),
      when(atom("child_of", v("n", "nodeId"), v("dlg", "nodeId")))
    ],
    atom("web_in_modal_depth1", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-modal-ancestor",
    "Mark any descendant nested inside a modal dialog via Core ancestor_of",
    1,
    [when(atom("web_in_modal_root", v("dlg", "nodeId"))), when(atom("ancestor_of", v("n", "nodeId"), v("dlg", "nodeId")))],
    atom("web_in_modal_node", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-overlay-node-ancestor",
    "Expose any descendant nested inside an active overlay container (including nested backdrop -> dialog trees) via Core ancestor_of",
    1,
    [when(atom("web_in_overlay_root", v("ov", "nodeId"))), when(atom("ancestor_of", v("n", "nodeId"), v("ov", "nodeId")))],
    atom("web_in_overlay_node", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-overlay-depth1",
    "Mark direct child inside an active overlay container",
    1,
    [when(atom("web_in_overlay_root", v("ov", "nodeId"))), when(atom("child_of", v("n", "nodeId"), v("ov", "nodeId")))],
    atom("web_in_overlay_depth1", v("n", "nodeId"))
  ),

  // ---- Stratum 2 ----
  factRule(
    "web.fact.in-modal-depth2",
    "Mark second-level descendant inside a modal dialog",
    2,
    [
      when(atom("web_in_modal_depth1", v("p", "nodeId"))),
      when(atom("child_of", v("n", "nodeId"), v("p", "nodeId")))
    ],
    atom("web_in_modal_depth2", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-overlay-depth2",
    "Mark second-level descendant inside an active overlay container",
    2,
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
    3,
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
    4,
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
    5,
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
    6,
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

  // ---- Stratum 7-10 (overlay node exposure & innermost non-dialog cookie banner root) ----
  ...([1, 2, 3, 4, 5, 6] as const).map((depth) =>
    factRule(
      `web.fact.in-overlay-node-d${String(depth)}`,
      `Expose depth-${String(depth)} overlay descendant for dismiss gating`,
      7,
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
      when(atom("node_attr", v("ov", "nodeId"), lit("origin"), lit("agent_opened")), "unknown")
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
