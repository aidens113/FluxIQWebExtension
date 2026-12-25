import type { TransitionRule } from "@fluxiq/contracts/connections";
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
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId"))
    ],
    "click",
    v("ctrl", "nodeId"),
    "reversible",
    { supportCount: 30, specificity: 10 }
  ),
  transitionRule(
    "web.trans.dismiss-nested-modal-d2",
    "Dismiss active modal dialog before background cookie banners or overlays (nested child)",
    [
      when(atom("web_in_modal_depth2", v("ctrl", "nodeId"))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("dismiss_overlay"), lit("neutral"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId"))
    ],
    "click",
    v("ctrl", "nodeId"),
    "reversible",
    { supportCount: 30, specificity: 10 }
  ),
  transitionRule(
    "web.trans.dismiss-cookie-reject",
    "Reject optional cookies on interrupting cookie/consent banner",
    [
      when(atom("view_state", lit("cookie_banner"))),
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
    "web.trans.dismiss-modal-close",
    "Close/dismiss control inside an active modal, dialog, or covering overlay",
    [
      when(atom("view_overlay_active", v("overlayKind", "string"))),
      when(atom("web_in_overlay_node", v("ctrl", "nodeId"))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("dismiss_control"), lit("neutral"))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId"))
    ],
    "click",
    v("ctrl", "nodeId"),
    "reversible",
    { supportCount: 16, specificity: 7 }
  ),
  transitionRule(
    "web.trans.dismiss-cookie-accept-fallback",
    "Accept cookie banner only when no reject or dismiss control is offered",
    [
      when(atom("view_state", lit("cookie_banner"))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("cookie_accept"), lit("positive"))),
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
    "web.trans.click-nav-category",
    "Click navigation category link or tab matching navCategory input binding",
    [
      when(atom("web_nav_category_control", v("ctrl", "nodeId"))),
      when(atom("input_binding", lit("navCategory"), v("cat", "string"))),
      when(atom("matches_query", v("ctrl", "nodeId"), v("cat", "string"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("pressed"), lit(true)), "unknown"),
      when(atom("web_pagination_control", v("ctrl", "nodeId")), "unknown"),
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
  transitionRule(
    "web.trans.type-search-query",
    "Enter searchQuery into search input field and submit (state-guarded)",
    [
      when(atom("web_search_field", v("field", "nodeId"))),
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("matches_query", v("field", "nodeId"), lit("value"), v("query", "string")), "unknown"),
      when(atom("offers_action", v("field", "nodeId"), lit("type"))),
      NOT_UNAVAILABLE(v("field", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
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
    "web.trans.click-search-submit",
    "Activate search submit button after search input",
    [
      when(atom("web_search_field", v("field", "nodeId"))),
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("search_submit"), lit("neutral"))),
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
    "web.trans.choose-combobox-sort-option",
    "Choose matching option inside an opened ARIA combobox listbox for sortOption",
    [
      when(atom("node_attr", v("optNode", "nodeId"), lit("kind"), lit("option"))),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("optNode", "nodeId"), v("opt", "string"))),
      when(atom("node_attr", v("optNode", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("offers_action", v("optNode", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("optNode", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("optNode", "nodeId"),
    "read_only",
    { supportCount: 21, specificity: 9 }
  ),
  transitionRule(
    "web.trans.choose-menuitem-sort-option",
    "Choose matching menuitem inside an opened ARIA sort menu for sortOption",
    [
      when(atom("node_attr", v("optNode", "nodeId"), lit("kind"), lit("menuitem"))),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("optNode", "nodeId"), v("opt", "string"))),
      when(atom("node_attr", v("optNode", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("offers_action", v("optNode", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("optNode", "nodeId")), NOT_BLOCKED_BY_OVERLAY, NOT_AUTH_BLOCKED, NOT_LOADING
    ],
    "click",
    v("optNode", "nodeId"),
    "read_only",
    { supportCount: 21, specificity: 9 }
  ),
  transitionRule(
    "web.trans.select-sort-option",
    "Choose sort order option in a sort select dropdown (state-guarded)",
    [
      when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit("select"))),
      when(atom("phrase_concept", v("sel", "nodeId"), lit("sort_control"), lit("neutral"))),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("sel", "nodeId"), lit("value"), v("opt", "string")), "unknown"),
      when(atom("offers_action", v("sel", "nodeId"), lit("select"))),
      NOT_UNAVAILABLE(v("sel", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_LOADING
    ],
    "select",
    v("sel", "nodeId"),
    "read_only",
    { params: { option: v("opt", "string") }, supportCount: 20, specificity: 9 }
  ),
  transitionRule(
    "web.trans.open-sort-combobox",
    "Open ARIA combobox sort trigger matching sort_control when sortOption differs",
    [
      when(atom("web_combobox_control", v("cb", "nodeId"))),
      when(atom("phrase_concept", v("cb", "nodeId"), lit("sort_control"), lit("neutral"))),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("cb", "nodeId"), lit("value"), v("opt", "string")), "unknown"),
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
    "web.trans.click-sort-option",
    "Click sort tab, link, or button matching sortOption input binding",
    [
      when(atom("web_sort_control", v("ctrl", "nodeId"))),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("matches_query", v("ctrl", "nodeId"), v("opt", "string"))),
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
      NOT_UNAVAILABLE(v("sel", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_LOADING
    ],
    "select",
    v("sel", "nodeId"),
    "read_only",
    { params: { option: v("opt", "string") }, supportCount: 20, specificity: 9 }
  ),
  transitionRule(
    "web.trans.select-sort-or-filter",
    "Choose sort/filter option in a select dropdown (state-guarded)",
    [
      when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit("select"))),
      when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
      when(atom("matches_query", v("sel", "nodeId"), lit("value"), v("opt", "string")), "unknown"),
      when(atom("offers_action", v("sel", "nodeId"), lit("select"))),
      NOT_UNAVAILABLE(v("sel", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_LOADING
    ],
    "select",
    v("sel", "nodeId"),
    "read_only",
    { params: { option: v("opt", "string") }, supportCount: 14, specificity: 7 }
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
      NOT_UNAVAILABLE(v("cb", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_LOADING
    ],
    "check",
    v("cb", "nodeId"),
    "read_only",
    { params: { checked: lit(true) }, supportCount: 19, specificity: 9 }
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
      NOT_UNAVAILABLE(v("btn", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_LOADING
    ],
    "click",
    v("btn", "nodeId"),
    "read_only",
    { supportCount: 22, specificity: 8 }
  ),
  transitionRule(
    "web.trans.read-list-extract",
    "Read structured rows from a visible list or table without colliding with pagination controls",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("offers_action", v("list", "nodeId"), lit("read_list"))),
      when(atom("web_pagination_control", v("list", "nodeId")), "unknown"),
      NOT_UNAVAILABLE(v("list", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING
    ],
    "read_list",
    v("list", "nodeId"),
    "read_only",
    { supportCount: 20, specificity: 7 }
  ),
  transitionRule(
    "web.trans.next-page-action",
    "Advance paginated list using webEnvironment next_page action",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("offers_action", v("list", "nodeId"), lit("next_page"))),
      NOT_UNAVAILABLE(v("list", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING
    ],
    "next_page",
    v("list", "nodeId"),
    "read_only",
    { supportCount: 10, specificity: 5 }
  ),
  transitionRule(
    "web.trans.click-next-page-link",
    "Click explicit Next Page control",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("web_pagination_control", v("ctrl", "nodeId"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING
    ],
    "click",
    v("ctrl", "nodeId"),
    "read_only",
    { supportCount: 8, specificity: 4 }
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
    "web.trans.open-matching-target",
    "Click link or control matching targetQuery binding across achieve_facts, extract_data, and sequence goals",
    [
      when(atom("input_binding", lit("targetQuery"), v("query", "string"))),
      when(atom("matches_query", v("ctrl", "nodeId"), v("query", "string"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("pressed"), lit(true)), "unknown"),
      when(atom("web_pagination_control", v("ctrl", "nodeId")), "unknown"),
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
