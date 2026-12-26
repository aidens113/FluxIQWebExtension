import type { FactTerm, TransitionRule } from "@fluxiq/contracts/connections";
import {
  atom,
  lit,
  NOT_UNAVAILABLE,
  transitionRule,
  v,
  when
} from "./rule-builders";

const NOT_WRITE_OVERLAY_CTRL = (node: FactTerm) => [
  when(atom("phrase_concept", node, lit("delete_permanent"), lit("negative")), "unknown"),
  when(atom("phrase_concept", node, lit("confirm_order"), lit("positive")), "unknown"),
  when(atom("phrase_concept", node, lit("proceed_checkout"), lit("positive")), "unknown"),
  when(atom("phrase_concept", node, lit("publish_content"), lit("neutral")), "unknown"),
  when(atom("phrase_concept", node, lit("add_to_cart"), lit("positive")), "unknown")
];
const NOT_GOAL_CONTROL_NODE = (node: FactTerm) => when(atom("web_goal_control_node", node), "unknown");

/**
 * Generalized, site-agnostic L2 web TransitionRules for dismissing overlays,
 * nested modal dialogs, cookie/consent banners, and non-modal toast notices.
 */
export const WEB_L2_OVERLAY_TRANSITION_RULES: readonly TransitionRule[] = [
  transitionRule(
    "web.trans.dismiss-nested-modal-d1",
    "Dismiss active modal dialog before background cookie banners or overlays (direct child)",
    [
      when(atom("web_in_modal_depth1", v("ctrl", "nodeId"))),
      NOT_GOAL_CONTROL_NODE(v("ctrl", "nodeId")),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("dismiss_overlay"), lit("neutral"))),
      ...NOT_WRITE_OVERLAY_CTRL(v("ctrl", "nodeId")),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId"))
    ],
    "click", v("ctrl", "nodeId"), "read_only", { supportCount: 30, specificity: 10 }
  ),
  transitionRule(
    "web.trans.dismiss-nested-modal-d2",
    "Dismiss active modal dialog before background cookie banners or overlays (nested child)",
    [
      when(atom("web_in_modal_depth2", v("ctrl", "nodeId"))),
      NOT_GOAL_CONTROL_NODE(v("ctrl", "nodeId")),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("dismiss_overlay"), lit("neutral"))),
      ...NOT_WRITE_OVERLAY_CTRL(v("ctrl", "nodeId")),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId"))
    ],
    "click", v("ctrl", "nodeId"), "read_only", { supportCount: 30, specificity: 10 }
  ),
  transitionRule(
    "web.trans.dismiss-nested-modal-ancestor",
    "Dismiss active modal dialog before background cookie banners or overlays at any nesting depth",
    [
      when(atom("web_in_modal_node", v("ctrl", "nodeId"))),
      NOT_GOAL_CONTROL_NODE(v("ctrl", "nodeId")),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("dismiss_overlay"), lit("neutral"))),
      ...NOT_WRITE_OVERLAY_CTRL(v("ctrl", "nodeId")),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId"))
    ],
    "click", v("ctrl", "nodeId"), "read_only", { supportCount: 29, specificity: 9 }
  ),
  transitionRule(
    "web.trans.dismiss-cookie-reject",
    "Reject optional cookies on interrupting cookie/consent banner",
    [
      when(atom("web_cookie_banner_active", lit(true))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("cookie_reject"), lit("negative"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId"))
    ],
    "click",
    v("ctrl", "nodeId"),
    "reversible",
    { supportCount: 24, specificity: 8 }
  ),
  transitionRule(
    "web.trans.dismiss-cookie-overlay-reject",
    "Reject optional cookies via short Reject/Decline button strictly inside an active cookie banner overlay",
    [
      when(atom("web_cookie_banner_active", lit(true))),
      when(atom("web_in_overlay_node", v("ctrl", "nodeId"))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("cookie_overlay_reject"), lit("negative"))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId"))
    ],
    "click",
    v("ctrl", "nodeId"),
    "reversible",
    { supportCount: 23, specificity: 9 }
  ),
  transitionRule(
    "web.trans.dismiss-modal-close",
    "Close/dismiss control inside an active modal, dialog, or covering overlay",
    [
      when(atom("view_overlay_active", v("overlayKind", "string"))),
      when(atom("web_in_overlay_node", v("ctrl", "nodeId"))),
      NOT_GOAL_CONTROL_NODE(v("ctrl", "nodeId")),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("dismiss_control"), lit("neutral"))),
      ...NOT_WRITE_OVERLAY_CTRL(v("ctrl", "nodeId")),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId"))
    ],
    "click", v("ctrl", "nodeId"), "read_only", { supportCount: 16, specificity: 7 }
  ),
  transitionRule(
    "web.trans.dismiss-modal-close-icon",
    "Close/dismiss icon-only control (decoded close iconMeaning) inside an active overlay below labeled Close buttons",
    [
      when(atom("view_overlay_active", v("overlayKind", "string"))),
      when(atom("web_in_overlay_node", v("ctrl", "nodeId"))),
      NOT_GOAL_CONTROL_NODE(v("ctrl", "nodeId")),
      when(atom("web_close_icon_control", v("ctrl", "nodeId"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId"))
    ],
    "click", v("ctrl", "nodeId"), "reversible", { supportCount: 14, specificity: 6 }
  ),
  transitionRule(
    "web.trans.dismiss-overlay-continue",
    "Dismiss active blocking overlay via Continue / Stay button strictly inside the overlay when no reject or close control is offered",
    [
      when(atom("view_overlay_active", v("overlayKind", "string"))),
      when(atom("web_in_overlay_node", v("ctrl", "nodeId"))),
      NOT_GOAL_CONTROL_NODE(v("ctrl", "nodeId")),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("overlay_continue"), lit("neutral"))),
      ...NOT_WRITE_OVERLAY_CTRL(v("ctrl", "nodeId")),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId"))
    ],
    "click", v("ctrl", "nodeId"), "read_only", { supportCount: 13, specificity: 6 }
  ),
  transitionRule(
    "web.trans.dismiss-overlay-escape",
    "Dismiss active non-cookie modal, dialog, or overlay with Escape when no higher-ranked dismiss button matched",
    [
      when(atom("view_overlay_active", v("overlayKind", "string"))),
      when(atom("web_in_overlay_node", v("ovNode", "nodeId"))),
      NOT_GOAL_CONTROL_NODE(v("ovNode", "nodeId")),
      when(atom("web_cookie_banner_active", lit(true)), "unknown")
    ],
    "keypress",
    undefined,
    "reversible",
    { params: { key: lit("Escape") }, supportCount: 12, specificity: 5 }
  ),
  transitionRule(
    "web.trans.dismiss-cookie-overlay-accept",
    "Dismiss active cookie banner overlay via short Ok/Accept button strictly inside the banner when no reject or close control is offered",
    [
      when(atom("web_cookie_banner_active", lit(true))),
      when(atom("web_in_overlay_node", v("ctrl", "nodeId"))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("cookie_overlay_accept"), lit("positive"))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("cookie_overlay_accept"), lit("negative")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId"))
    ],
    "click",
    v("ctrl", "nodeId"),
    "reversible",
    { supportCount: 6, specificity: 5 }
  ),
  transitionRule(
    "web.trans.dismiss-cookie-accept-fallback",
    "Accept cookie banner only when no reject or dismiss control is offered",
    [
      when(atom("web_cookie_banner_active", lit(true))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("cookie_accept"), lit("positive"))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("cookie_accept"), lit("negative")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId"))
    ],
    "click",
    v("ctrl", "nodeId"),
    "reversible",
    { supportCount: 4, specificity: 3 }
  ),
  transitionRule(
    "web.trans.dismiss-toast-notice",
    "Dismiss non-modal toast or alert notification banner",
    [
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("toast_notice"), lit("neutral"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId"))
    ],
    "click",
    v("ctrl", "nodeId"),
    "reversible",
    { supportCount: 18, specificity: 8 }
  )
];
