import type { FactRule } from "@fluxiq/contracts/connections";
import { atom, factRule, lit, v, when } from "./rule-builders";

/**
 * Stratified L2 web overlay and modal FactRules (strata 0-7):
 * - Stratum 0: modal and overlay root markers (`web_in_modal_root`, `web_in_overlay_root`)
 * - Stratum 1: active overlay signals (`view_overlay_active`) and depth-1 descendant closure
 * - Stratum 2-4: bounded overlay descendant closure up to depth 4
 * - Stratum 5: unified overlay descendant marker (`web_in_overlay_node`) for dismiss gating
 * - Stratum 6: cookie banner activation when banner text sits nested inside an overlay container
 * - Stratum 7: `web_cookie_banner_active` and unobstructed `web_view_clear`
 */
export const WEB_L2_OVERLAY_FACT_RULES: readonly FactRule[] = [
  // ---- Stratum 0 ----
  factRule(
    "web.fact.in-modal-root",
    "Mark modal dialog root container for nested overlay dismissal ordering",
    0,
    [when(atom("node_attr", v("dlg", "nodeId"), lit("modal"), lit(true)))],
    atom("web_in_modal_root", v("dlg", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-modal",
    "Mark modal root node as an active overlay container",
    0,
    [when(atom("node_attr", v("ov", "nodeId"), lit("modal"), lit(true)))],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-dialog-kind",
    "Mark dialog node as an active overlay container",
    0,
    [when(atom("node_attr", v("ov", "nodeId"), lit("kind"), lit("dialog")))],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-dialog-layer",
    "Mark dialog-layer node as an active overlay container",
    0,
    [when(atom("node_attr", v("ov", "nodeId"), lit("layer"), lit("dialog")))],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-layer",
    "Mark covering layer node as an active overlay container",
    0,
    [when(atom("node_attr", v("ov", "nodeId"), lit("layer"), lit("layer")))],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-consent",
    "Mark consent banner layer node as an active overlay container",
    0,
    [when(atom("node_attr", v("ov", "nodeId"), lit("layer"), lit("consent")))],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-covers",
    "Mark node declaring covers attribute as an active overlay container",
    0,
    [when(atom("node_attr", v("ov", "nodeId"), lit("covers"), v("cov", "string")))],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-cookie-region",
    "Mark non-record region labeled as a cookie/privacy banner as an active overlay container",
    0,
    [
      when(atom("node_attr", v("ov", "nodeId"), lit("kind"), lit("region"))),
      when(atom("phrase_concept", v("ov", "nodeId"), lit("cookie_banner"), lit("neutral"))),
      when(atom("record_owner", v("ov", "nodeId"), v("grp", "nodeId")), "unknown")
    ],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),
  factRule(
    "web.fact.overlay-root-cookie-alert",
    "Mark non-record alert carrying cookie/privacy banner copy as an active overlay container",
    0,
    [
      when(atom("node_attr", v("ov", "nodeId"), lit("kind"), lit("alert"))),
      when(atom("phrase_concept", v("ov", "nodeId"), lit("cookie_banner"), lit("neutral"))),
      when(atom("record_owner", v("ov", "nodeId"), v("grp", "nodeId")), "unknown")
    ],
    atom("web_in_overlay_root", v("ov", "nodeId"))
  ),

  // ---- Stratum 1 ----
  factRule(
    "web.fact.overlay-active-modal",
    "Mark modal overlay active",
    1,
    [when(atom("node_attr", v("n", "nodeId"), lit("modal"), lit(true)))],
    atom("view_overlay_active", lit("modal"))
  ),
  factRule(
    "web.fact.overlay-active-dialog-layer",
    "Mark dialog layer overlay active",
    1,
    [when(atom("node_attr", v("n", "nodeId"), lit("layer"), lit("dialog")))],
    atom("view_overlay_active", lit("dialog"))
  ),
  factRule(
    "web.fact.overlay-active-cookie-layer",
    "Mark cookie banner overlay active from explicit consent layer",
    1,
    [when(atom("node_attr", v("n", "nodeId"), lit("layer"), lit("consent")))],
    atom("view_overlay_active", lit("cookie_banner"))
  ),
  factRule(
    "web.fact.overlay-active-cookie-banner",
    "Mark cookie banner overlay active when non-record banner text sits on an overlay root",
    1,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("cookie_banner"), lit("neutral"))),
      when(atom("web_in_extractable_record", v("n", "nodeId")), "unknown"),
      when(atom("web_in_overlay_root", v("n", "nodeId")))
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
      `Mark cookie banner overlay active when non-record banner text pairs with ${concept} control`,
      1,
      [
        when(atom("phrase_concept", v("n", "nodeId"), lit("cookie_banner"), lit("neutral"))),
        when(atom("offers_action", v("n", "nodeId"), lit("click")), "unknown"),
        when(atom("web_in_extractable_record", v("n", "nodeId")), "unknown"),
        when(atom("phrase_concept", v("ctrl", "nodeId"), lit(concept), lit(polarity))),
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

  // ---- Stratum 3-5 (bounded overlay descendant closure up to depth 4) ----
  factRule(
    "web.fact.in-overlay-depth3",
    "Mark third-level descendant inside an active overlay container",
    3,
    [when(atom("web_in_overlay_depth2", v("p", "nodeId"))), when(atom("child_of", v("n", "nodeId"), v("p", "nodeId")))],
    atom("web_in_overlay_depth3", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-overlay-depth4",
    "Mark fourth-level descendant inside an active overlay container",
    4,
    [when(atom("web_in_overlay_depth3", v("p", "nodeId"))), when(atom("child_of", v("n", "nodeId"), v("p", "nodeId")))],
    atom("web_in_overlay_depth4", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-overlay-node-d1",
    "Expose depth-1 overlay descendant for dismiss gating",
    5,
    [when(atom("web_in_overlay_depth1", v("n", "nodeId")))],
    atom("web_in_overlay_node", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-overlay-node-d2",
    "Expose depth-2 overlay descendant for dismiss gating",
    5,
    [when(atom("web_in_overlay_depth2", v("n", "nodeId")))],
    atom("web_in_overlay_node", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-overlay-node-d3",
    "Expose depth-3 overlay descendant for dismiss gating",
    5,
    [when(atom("web_in_overlay_depth3", v("n", "nodeId")))],
    atom("web_in_overlay_node", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.in-overlay-node-d4",
    "Expose depth-4 overlay descendant for dismiss gating",
    5,
    [when(atom("web_in_overlay_depth4", v("n", "nodeId")))],
    atom("web_in_overlay_node", v("n", "nodeId"))
  ),

  // ---- Stratum 6 (nested cookie banner activation inside overlay containers) ----
  factRule(
    "web.fact.overlay-active-cookie-banner-descendant",
    "Mark cookie banner overlay active when non-record banner text sits nested inside an overlay or dialog container",
    6,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("cookie_banner"), lit("neutral"))),
      when(atom("web_in_extractable_record", v("n", "nodeId")), "unknown"),
      when(atom("web_in_overlay_node", v("n", "nodeId")))
    ],
    atom("view_overlay_active", lit("cookie_banner"))
  ),

  // ---- Stratum 7 (cookie banner gate & unobstructed view state) ----
  factRule(
    "web.fact.cookie-banner-active",
    "Expose active cookie/consent banner gate derived from view_overlay_active",
    7,
    [when(atom("view_overlay_active", lit("cookie_banner")))],
    atom("web_cookie_banner_active", lit(true))
  ),
  factRule(
    "web.fact.view-clear",
    "Derive unobstructed view state when no modal, dialog, cookie banner, or covering layer is active",
    7,
    [
      when(atom("node_present", v("anyNode", "nodeId"))),
      when(atom("view_overlay_active", v("overlayKind", "string")), "unknown")
    ],
    atom("web_view_clear", lit(true))
  )
];
