import type { FactTerm, TransitionRule } from "@fluxiq/contracts/connections";
import {
  atom,
  lit,
  NOT_AUTH_BLOCKED,
  NOT_BLOCKED_BY_OVERLAY,
  NOT_LOADING,
  NOT_UNAVAILABLE,
  NOT_VARIANT_PENDING,
  transitionRule,
  v,
  when
} from "./rule-builders";

const NOT_READ_ONLY_GOAL = when(atom("web_read_only_goal", lit(true)), "unknown");
const NOT_CAROUSEL_SLIDE = (node: FactTerm) =>
  when(atom("phrase_concept", node, lit("carousel_slide_control"), lit("neutral")), "unknown");
const NOT_INPUT_FIELD = (node: FactTerm) => [
  when(atom("node_attr", node, lit("kind"), lit("field[search]")), "unknown"),
  when(atom("node_attr", node, lit("kind"), lit("field")), "unknown"),
  when(atom("web_search_field", node), "unknown"),
  when(atom("web_text_field", node), "unknown")
];
const NOT_WRITE_OVERLAY_CTRL = (node: FactTerm) => [
  when(atom("phrase_concept", node, lit("delete_permanent"), lit("negative")), "unknown"),
  when(atom("phrase_concept", node, lit("confirm_order"), lit("positive")), "unknown"),
  when(atom("phrase_concept", node, lit("proceed_checkout"), lit("positive")), "unknown"),
  when(atom("phrase_concept", node, lit("publish_content"), lit("neutral")), "unknown"),
  when(atom("phrase_concept", node, lit("add_to_cart"), lit("positive")), "unknown")
];

/**
 * Generalized, site-agnostic L2 web TransitionRules covering SPA loading patience,
 * overlays/modals/cookie banners, search/filter/sort/pagination, catalog/cart/checkout
 * safety, form filling/validation recovery, and explicit-credential auth detours.
 */
export const WEB_L2_TRANSITION_RULES: readonly TransitionRule[] = [
  // ---- TransitionRules: Dynamic SPA / Loading Patience ----
  transitionRule(
    "web.trans.wait-for-loading-settle",
    "Wait for readyText when a dynamic SPA loading indicator is active",
    [
      when(atom("web_view_loading", lit(true))),
      when(atom("input_binding", lit("readyText"), v("ready", "string")))
    ],
    "wait_for_text",
    undefined,
    "read_only",
    { params: { text: v("ready", "string") }, supportCount: 28, specificity: 11 }
  ),
  transitionRule(
    "web.trans.wait-for-async-text",
    "Wait for an explicit async target text binding when not yet present on the page",
    [
      when(atom("input_binding", lit("waitForText"), v("expected", "string"))),
      when(atom("text_contains", v("anyNode", "nodeId"), v("expected", "string")), "unknown")
    ],
    "wait_for_text",
    undefined,
    "read_only",
    { params: { text: v("expected", "string") }, supportCount: 14, specificity: 8 }
  ),

  // ---- TransitionRules: Overlay / Modal / Cookie Banner / Toast Dismissal ----
  transitionRule(
    "web.trans.dismiss-nested-modal-d1",
    "Dismiss active modal dialog before background cookie banners or overlays (direct child)",
    [
      when(atom("web_in_modal_depth1", v("ctrl", "nodeId"))),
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
  ),

  // ---- TransitionRules: Search, Multi-Facet Filter, Sort & Pagination ----
  transitionRule(
    "web.trans.open-search-icon-meaning-trigger",
    "Open search trigger identified by decoded search iconMeaning (above generic header icon, below labeled search_submit)",
    [
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("web_search_field", v("f", "nodeId")), "unknown"),
      when(atom("web_search_icon_control", v("btn", "nodeId"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("btn", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click", v("btn", "nodeId"), "read_only", { supportCount: 16, specificity: 7 }
  ),
  transitionRule(
    "web.trans.click-next-page-pager-chevron-after-read",
    "Click chevron_next icon inside a pager region after batch_read (below labeled next-page controls)",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("batch_read", v("prevList"), v("stateSig", "string"))),
      when(atom("node_attr", v("pager", "nodeId"), lit("regionRole"), lit("pager"))),
      when(atom("child_of", v("ctrl", "nodeId"), v("pager", "nodeId"))),
      when(atom("web_pagination_next_icon_control", v("ctrl", "nodeId"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click", v("ctrl", "nodeId"), "read_only", { supportCount: 17, specificity: 8 }
  ),
  transitionRule(
    "web.trans.click-next-page-chevron-after-read",
    "Click chevron_next icon outside carousels/overlays after batch_read when no labeled next-page control matched",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("batch_read", v("prevList"), v("stateSig", "string"))),
      when(atom("web_pagination_next_icon_control", v("ctrl", "nodeId"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click", v("ctrl", "nodeId"), "read_only", { supportCount: 14, specificity: 7 }
  ),
  transitionRule(
    "web.trans.click-nav-category-header-exact",
    "Prefer header control whose exact text matches navCategory binding over footer or body duplicates",
    [
      when(atom("input_binding", lit("navCategory"), v("cat", "string"))),
      when(atom("view_state", v("cat", "string")), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("zone"), lit("header"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("text"), v("cat", "string"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("pressed"), lit(true)), "unknown"),
      when(atom("web_pagination_control", v("ctrl", "nodeId")), "unknown"),
      NOT_CAROUSEL_SLIDE(v("ctrl", "nodeId")),
      ...NOT_INPUT_FIELD(v("ctrl", "nodeId")),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("confirm_order"), lit("positive")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("publish_content"), lit("neutral")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("ctrl", "nodeId"),
    "read_only",
    { supportCount: 25, specificity: 11 }
  ),
  ...(["link", "tab", "button", "menuitem", "option", "clickable", "toggle", "treeitem"] as const).map((kind) =>
    transitionRule(
      `web.trans.click-nav-category-exact-${kind}`,
      `Click ${kind} whose exact text matches navCategory binding (prefers short nav controls over long titles)`,
      [
        when(atom("input_binding", lit("navCategory"), v("cat", "string"))),
        when(atom("view_state", v("cat", "string")), "unknown"),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit(kind))),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("text"), v("cat", "string"))),
        ...(kind === "menuitem" ? [when(atom("web_menuitem_has_child_link", v("ctrl", "nodeId")), "unknown")] : []),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("pressed"), lit(true)), "unknown"),
        when(atom("web_pagination_control", v("ctrl", "nodeId")), "unknown"),
        NOT_CAROUSEL_SLIDE(v("ctrl", "nodeId")),
        when(atom("phrase_concept", v("ctrl", "nodeId"), lit("confirm_order"), lit("positive")), "unknown"),
        when(atom("phrase_concept", v("ctrl", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
        when(atom("phrase_concept", v("ctrl", "nodeId"), lit("publish_content"), lit("neutral")), "unknown"),
        when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
        NOT_UNAVAILABLE(v("ctrl", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
      ],
      "click",
      v("ctrl", "nodeId"),
      "read_only",
      { supportCount: 24, specificity: 10 }
    )
  ),
  transitionRule(
    "web.trans.click-nav-category-header-concept",
    "Prefer header navigation category control matching navCategory over footer or body duplicates",
    [
      when(atom("web_nav_category_control", v("ctrl", "nodeId"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("zone"), lit("header"))),
      when(atom("input_binding", lit("navCategory"), v("cat", "string"))),
      when(atom("view_state", v("cat", "string")), "unknown"),
      when(atom("matches_query", v("ctrl", "nodeId"), v("cat", "string"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("pressed"), lit(true)), "unknown"),
      when(atom("web_pagination_control", v("ctrl", "nodeId")), "unknown"),
      NOT_CAROUSEL_SLIDE(v("ctrl", "nodeId")),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("confirm_order"), lit("positive")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("publish_content"), lit("neutral")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("ctrl", "nodeId"),
    "read_only",
    { supportCount: 23, specificity: 10 }
  ),
  transitionRule(
    "web.trans.click-nav-category",
    "Click navigation category link, tab, or button matching navCategory input binding",
    [
      when(atom("web_nav_category_control", v("ctrl", "nodeId"))),
      when(atom("input_binding", lit("navCategory"), v("cat", "string"))),
      when(atom("view_state", v("cat", "string")), "unknown"),
      when(atom("matches_query", v("ctrl", "nodeId"), v("cat", "string"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("pressed"), lit(true)), "unknown"),
      when(atom("web_pagination_control", v("ctrl", "nodeId")), "unknown"),
      NOT_CAROUSEL_SLIDE(v("ctrl", "nodeId")),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("confirm_order"), lit("positive")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("publish_content"), lit("neutral")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("ctrl", "nodeId"),
    "read_only",
    { supportCount: 23, specificity: 9 }
  ),
  ...(["link", "tab", "button"] as const).map((kind) =>
    transitionRule(
      `web.trans.click-nav-category-header-${kind}`,
      `Prefer header ${kind} matching navCategory binding over footer or body duplicates`,
      [
        when(atom("input_binding", lit("navCategory"), v("cat", "string"))),
        when(atom("view_state", v("cat", "string")), "unknown"),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("zone"), lit("header"))),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit(kind))),
        when(atom("matches_query", v("ctrl", "nodeId"), v("cat", "string"))),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("pressed"), lit(true)), "unknown"),
        when(atom("web_pagination_control", v("ctrl", "nodeId")), "unknown"),
        NOT_CAROUSEL_SLIDE(v("ctrl", "nodeId")),
        ...NOT_INPUT_FIELD(v("ctrl", "nodeId")),
        when(atom("phrase_concept", v("ctrl", "nodeId"), lit("confirm_order"), lit("positive")), "unknown"),
        when(atom("phrase_concept", v("ctrl", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
        when(atom("phrase_concept", v("ctrl", "nodeId"), lit("publish_content"), lit("neutral")), "unknown"),
        when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
        NOT_UNAVAILABLE(v("ctrl", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
      ],
      "click",
      v("ctrl", "nodeId"),
      "read_only",
      { supportCount: 22, specificity: 9 }
    )
  ),
  ...(["link", "tab", "button", "menuitem", "option", "clickable", "toggle", "treeitem"] as const).map((kind) =>
    transitionRule(
      `web.trans.click-nav-category-${kind}`,
      `Click any visible ${kind} matching navCategory binding (works outside nav landmarks and for unlisted categories)`,
      [
        when(atom("input_binding", lit("navCategory"), v("cat", "string"))),
        when(atom("view_state", v("cat", "string")), "unknown"),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit(kind))),
        when(atom("matches_query", v("ctrl", "nodeId"), v("cat", "string"))),
        ...(kind === "menuitem" ? [when(atom("web_menuitem_has_child_link", v("ctrl", "nodeId")), "unknown")] : []),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
        when(atom("node_attr", v("ctrl", "nodeId"), lit("pressed"), lit(true)), "unknown"),
        when(atom("web_pagination_control", v("ctrl", "nodeId")), "unknown"),
        NOT_CAROUSEL_SLIDE(v("ctrl", "nodeId")),
        when(atom("phrase_concept", v("ctrl", "nodeId"), lit("confirm_order"), lit("positive")), "unknown"),
        when(atom("phrase_concept", v("ctrl", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
        when(atom("phrase_concept", v("ctrl", "nodeId"), lit("publish_content"), lit("neutral")), "unknown"),
        when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
        NOT_UNAVAILABLE(v("ctrl", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
      ],
      "click",
      v("ctrl", "nodeId"),
      "read_only",
      { supportCount: 21, specificity: 8 }
    )
  ),

  // ---- TransitionRules: Variants, Catalog, Cart, Checkout (Lasting Safety Preserved!) ----
  transitionRule(
    "web.trans.select-variant-button",
    "Select requested product variant swatch/button before adding to cart",
    [
      when(atom("web_variant_button_pending", v("ctrl", "nodeId"), v("opt", "string"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING
    ],
    "click",
    v("ctrl", "nodeId"),
    "reversible",
    { supportCount: 28, specificity: 11 }
  ),
  transitionRule(
    "web.trans.add-to-cart-targeted",
    "Click Add to Cart inside targetQuery-matched available card respecting maxPrice/minRating",
    [
      when(atom("active_goal_kind", lit("achieve_facts"))),
      NOT_READ_ONLY_GOAL,
      when(atom("view_state", lit("item_in_cart")), "unknown"),
      when(atom("web_available_offer", v("card", "nodeId"), v("price", "number"), v("currency", "string"))),
      when(atom("web_card_matches_target", v("card", "nodeId"))),
      when(atom("web_offer_excluded", v("card", "nodeId")), "unknown"),
      when(atom("child_of", v("btn", "nodeId"), v("card", "nodeId"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("add_to_cart"), lit("positive"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("btn", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING,
      NOT_VARIANT_PENDING
    ],
    "click",
    v("btn", "nodeId"),
    "reversible",
    { supportCount: 28, specificity: 12 }
  ),
  transitionRule(
    "web.trans.add-to-cart-from-card",
    "Click Add to Cart inside an available product card respecting maxPrice/minRating",
    [
      when(atom("active_goal_kind", lit("achieve_facts"))),
      NOT_READ_ONLY_GOAL,
      when(atom("view_state", lit("item_in_cart")), "unknown"),
      when(atom("web_available_offer", v("card", "nodeId"), v("price", "number"), v("currency", "string"))),
      when(atom("web_offer_excluded", v("card", "nodeId")), "unknown"),
      when(atom("child_of", v("btn", "nodeId"), v("card", "nodeId"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("add_to_cart"), lit("positive"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("btn", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING,
      NOT_VARIANT_PENDING
    ],
    "click",
    v("btn", "nodeId"),
    "reversible",
    { supportCount: 22, specificity: 9 }
  ),
  transitionRule(
    "web.trans.add-to-cart-standalone",
    "Click Add to Cart on a product detail page after variant selection",
    [
      when(atom("active_goal_kind", lit("achieve_facts"))),
      NOT_READ_ONLY_GOAL,
      when(atom("view_state", lit("item_in_cart")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("add_to_cart"), lit("positive"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("btn", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING,
      NOT_VARIANT_PENDING
    ],
    "click",
    v("btn", "nodeId"),
    "reversible",
    { supportCount: 10, specificity: 5 }
  ),
  transitionRule(
    "web.trans.open-matching-target-exact",
    "Click control whose exact text matches targetQuery binding (prefers short exact labels over long titles)",
    [
      when(atom("input_binding", lit("targetQuery"), v("query", "string"))),
      when(atom("web_target_query_active", lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("text"), v("query", "string"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("pressed"), lit(true)), "unknown"),
      when(atom("web_pagination_control", v("ctrl", "nodeId")), "unknown"),
      NOT_CAROUSEL_SLIDE(v("ctrl", "nodeId")),
      ...NOT_INPUT_FIELD(v("ctrl", "nodeId")),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("confirm_order"), lit("positive")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("publish_content"), lit("neutral")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("ctrl", "nodeId"),
    "read_only",
    { supportCount: 21, specificity: 9 }
  ),
  transitionRule(
    "web.trans.open-matching-nav-category",
    "Click nav category link, tab, or button matching targetQuery binding (prefers short nav labels via matchStrength)",
    [
      when(atom("web_nav_category_control", v("ctrl", "nodeId"))),
      when(atom("input_binding", lit("targetQuery"), v("query", "string"))),
      when(atom("web_target_query_active", lit(true)), "unknown"),
      when(atom("matches_query", v("ctrl", "nodeId"), v("query", "string"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("pressed"), lit(true)), "unknown"),
      when(atom("web_pagination_control", v("ctrl", "nodeId")), "unknown"),
      NOT_CAROUSEL_SLIDE(v("ctrl", "nodeId")),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("confirm_order"), lit("positive")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("publish_content"), lit("neutral")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("ctrl", "nodeId"),
    "read_only",
    { supportCount: 20, specificity: 9 }
  ),
  transitionRule(
    "web.trans.open-matching-target",
    "Click link or control matching targetQuery binding across achieve_facts, extract_data, and sequence goals",
    [
      when(atom("input_binding", lit("targetQuery"), v("query", "string"))),
      when(atom("web_target_query_active", lit(true)), "unknown"),
      when(atom("matches_query", v("ctrl", "nodeId"), v("query", "string"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("pressed"), lit(true)), "unknown"),
      when(atom("web_pagination_control", v("ctrl", "nodeId")), "unknown"),
      NOT_CAROUSEL_SLIDE(v("ctrl", "nodeId")),
      ...NOT_INPUT_FIELD(v("ctrl", "nodeId")),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("confirm_order"), lit("positive")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("publish_content"), lit("neutral")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("ctrl", "nodeId"),
    "read_only",
    { supportCount: 18, specificity: 8 }
  ),
  transitionRule(
    "web.trans.proceed-to-checkout",
    "Advance from cart to checkout summary",
    [
      when(atom("active_goal_kind", lit("achieve_facts"))),
      NOT_READ_ONLY_GOAL,
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("proceed_checkout"), lit("positive"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING
    ],
    "click",
    v("ctrl", "nodeId"),
    "reversible",
    { supportCount: 15, specificity: 6 }
  ),
  transitionRule(
    "web.trans.commit-order-lasting",
    "Confirm purchase order (lasting financial act requiring explicit permission)",
    [
      when(atom("active_goal_kind", lit("achieve_facts"))),
      NOT_READ_ONLY_GOAL,
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("confirm_order"), lit("positive"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING
    ],
    "click",
    v("ctrl", "nodeId"),
    "lasting",
    { supportCount: 20, specificity: 8, description: "Never fires without explicit lasting permission." }
  ),
  transitionRule(
    "web.trans.delete-permanent-lasting",
    "Permanent deletion control (lasting destructive act requiring explicit permission)",
    [
      when(atom("active_goal_kind", lit("achieve_facts"))),
      NOT_READ_ONLY_GOAL,
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("delete_permanent"), lit("negative"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING
    ],
    "click",
    v("ctrl", "nodeId"),
    "lasting",
    { supportCount: 20, specificity: 8 }
  ),
  transitionRule(
    "web.trans.publish-content-lasting",
    "Public publishing control (lasting external act requiring explicit permission)",
    [
      when(atom("active_goal_kind", lit("achieve_facts"))),
      NOT_READ_ONLY_GOAL,
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("publish_content"), lit("neutral"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING
    ],
    "click",
    v("ctrl", "nodeId"),
    "lasting",
    { supportCount: 20, specificity: 8 }
  ),

  // ---- TransitionRules: Forms & Validation Error Recovery ----
  transitionRule(
    "web.trans.recover-invalid-field",
    "Overwrite an invalid form field with a matching input binding (state-guarded)",
    [
      when(atom("web_text_field", v("field", "nodeId"))),
      when(atom("node_attr", v("field", "nodeId"), lit("invalid"), lit(true))),
      when(atom("web_field_binding", v("field", "nodeId"), v("key", "string"), v("val", "string"))),
      when(atom("node_attr", v("field", "nodeId"), lit("value"), v("val", "string")), "unknown"),
      when(atom("offers_action", v("field", "nodeId"), lit("type"))),
      NOT_UNAVAILABLE(v("field", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_LOADING
    ],
    "type",
    v("field", "nodeId"),
    "reversible",
    { params: { text: v("val", "string") }, supportCount: 24, specificity: 10 }
  ),
  transitionRule(
    "web.trans.fill-required-field",
    "Fill empty required form field from matching input binding",
    [
      when(atom("web_text_field", v("field", "nodeId"))),
      when(atom("node_attr", v("field", "nodeId"), lit("required"), lit(true))),
      when(atom("web_field_empty", v("field", "nodeId"))),
      when(atom("web_field_binding", v("field", "nodeId"), v("key", "string"), v("val", "string"))),
      when(atom("offers_action", v("field", "nodeId"), lit("type"))),
      NOT_UNAVAILABLE(v("field", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_LOADING
    ],
    "type",
    v("field", "nodeId"),
    "reversible",
    { params: { text: v("val", "string") }, supportCount: 20, specificity: 8 }
  ),
  transitionRule(
    "web.trans.check-required-checkbox",
    "Check required unchecked consent/agreement checkbox",
    [
      when(atom("active_goal_kind", lit("achieve_facts"))),
      NOT_READ_ONLY_GOAL,
      when(atom("web_checkbox_needs_check", v("cb", "nodeId"))),
      when(atom("offers_action", v("cb", "nodeId"), lit("check"))),
      NOT_UNAVAILABLE(v("cb", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_LOADING
    ],
    "check",
    v("cb", "nodeId"),
    "reversible",
    { params: { checked: lit(true) }, supportCount: 18, specificity: 8 }
  ),
  transitionRule(
    "web.trans.select-radio-option",
    "Select matching unchecked radio option from input binding",
    [
      when(atom("node_attr", v("r", "nodeId"), lit("kind"), lit("radio"))),
      when(atom("node_attr", v("r", "nodeId"), lit("unchecked"), lit(true))),
      when(atom("input_binding", v("k", "string"), v("val", "string"))),
      when(atom("matches_query", v("r", "nodeId"), v("val", "string"))),
      when(atom("offers_action", v("r", "nodeId"), lit("check"))),
      NOT_UNAVAILABLE(v("r", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_LOADING
    ],
    "check",
    v("r", "nodeId"),
    "reversible",
    { params: { checked: lit(true) }, supportCount: 18, specificity: 8 }
  ),
  transitionRule(
    "web.trans.fill-optional-field",
    "Fill optional empty field before submitting",
    [
      when(atom("web_text_field", v("field", "nodeId"))),
      when(atom("web_field_empty", v("field", "nodeId"))),
      when(atom("web_field_binding", v("field", "nodeId"), v("key", "string"), v("val", "string"))),
      when(atom("web_form_incomplete", lit("required")), "unknown"),
      when(atom("offers_action", v("field", "nodeId"), lit("type"))),
      NOT_UNAVAILABLE(v("field", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_LOADING
    ],
    "type",
    v("field", "nodeId"),
    "reversible",
    { params: { text: v("val", "string") }, supportCount: 18, specificity: 8 }
  ),
  transitionRule(
    "web.trans.select-form-field",
    "Select option on a labeled select control from matching input binding (state-guarded)",
    [
      when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit("select"))),
      when(atom("web_field_binding", v("sel", "nodeId"), v("key", "string"), v("val", "string"))),
      when(atom("matches_query", v("sel", "nodeId"), lit("value"), v("val", "string")), "unknown"),
      when(atom("offers_action", v("sel", "nodeId"), lit("select"))),
      NOT_UNAVAILABLE(v("sel", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_LOADING
    ],
    "select",
    v("sel", "nodeId"),
    "reversible",
    { params: { option: v("val", "string") }, supportCount: 17, specificity: 8 }
  ),
  transitionRule(
    "web.trans.submit-form",
    "Submit completed form when no required or consent items remain incomplete",
    [
      when(atom("active_goal_kind", lit("achieve_facts"))),
      NOT_READ_ONLY_GOAL,
      when(atom("web_text_field", v("anyField", "nodeId"))),
      when(atom("web_form_incomplete", lit("required")), "unknown"),
      when(atom("web_form_incomplete", lit("consent")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("submit_form"), lit("positive"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("btn", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING
    ],
    "click",
    v("btn", "nodeId"),
    "reversible",
    { supportCount: 10, specificity: 5 }
  ),

  // ---- TransitionRules: Auth / Login Detour Handling ----
  // Only fires when a password binding is explicitly supplied; otherwise auth_gate
  // triggers safe refusal/pause (`knowledge_gap` / `waiting_for_person`).
  transitionRule(
    "web.trans.auth-enter-credential",
    "Enter credential only when an explicit authPassword binding is supplied at an auth gate",
    [
      when(atom("web_auth_gate_active", lit(true))),
      when(atom("node_attr", v("pw", "nodeId"), lit("kind"), lit("field:password"))),
      when(atom("input_binding", lit("authPassword"), v("secret", "string"))),
      when(atom("offers_action", v("pw", "nodeId"), lit("type"))),
      NOT_UNAVAILABLE(v("pw", "nodeId"))
    ],
    "type",
    v("pw", "nodeId"),
    "reversible",
    { params: { text: v("secret", "string") }, supportCount: 6, specificity: 7 }
  )
];
