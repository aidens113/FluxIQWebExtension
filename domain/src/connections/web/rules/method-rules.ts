import type { MethodRule } from "@fluxiq/contracts/connections";
import {
  atom,
  lit,
  methodRule,
  NOT_AUTH_BLOCKED,
  NOT_BLOCKED_BY_OVERLAY,
  NOT_LOADING,
  NOT_UNAVAILABLE,
  v,
  when
} from "./rule-builders";

/** Reusable L2 web MethodRule chunks. */
export const WEB_L2_METHOD_RULES: readonly MethodRule[] = [
  methodRule(
    "web.method.dismiss-cookie-banner",
    "Dismiss cookie/consent overlay preferring reject-all",
    atom("overlay_dismissed", lit("cookie_banner")),
    [
      when(atom("view_state", lit("cookie_banner"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("cookie_reject"), lit("negative"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click")))
    ],
    [{ kind: "action", action: { action: "click", target: v("btn", "nodeId") } }],
    [when(atom("view_overlay_active", lit("cookie_banner")), "unknown")]
  ),
  methodRule(
    "web.method.extract-list-records",
    "Read structured records from a visible list or table",
    atom("records_extracted", v("list", "nodeId")),
    [
      when(atom("offers_action", v("list", "nodeId"), lit("read_list"))),
      when(atom("web_pagination_control", v("list", "nodeId")), "unknown"),
      NOT_UNAVAILABLE(v("list", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY
    ],
    [{ kind: "action", action: { action: "read_list", target: v("list", "nodeId") } }],
    [when(atom("node_present", v("list", "nodeId")))]
  ),
  methodRule(
    "web.method.navigate-search-sort-extract",
    "Navigate to a section, run search, apply sort order, and extract matching list records",
    atom("sorted_search_results_extracted", lit(true)),
    [
      when(atom("web_nav_category_control", v("nav", "nodeId"))),
      when(atom("input_binding", lit("navCategory"), v("cat", "string"))),
      when(atom("matches_query", v("nav", "nodeId"), v("cat", "string"))),
      when(atom("offers_action", v("nav", "nodeId"), lit("click"))),
      when(atom("web_search_field", v("search", "nodeId"))),
      when(atom("input_binding", lit("searchQuery"), v("query", "string"))),
      when(atom("offers_action", v("search", "nodeId"), lit("type"))),
      when(atom("node_attr", v("sortSel", "nodeId"), lit("kind"), lit("select"))),
      when(atom("phrase_concept", v("sortSel", "nodeId"), lit("sort_control"), lit("neutral"))),
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("offers_action", v("sortSel", "nodeId"), lit("select"))),
      when(atom("offers_action", v("list", "nodeId"), lit("read_list"))),
      when(atom("web_pagination_control", v("list", "nodeId")), "unknown"),
      NOT_UNAVAILABLE(v("nav", "nodeId")),
      NOT_UNAVAILABLE(v("search", "nodeId")),
      NOT_UNAVAILABLE(v("sortSel", "nodeId")),
      NOT_UNAVAILABLE(v("list", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING
    ],
    [
      { kind: "action", action: { action: "click", target: v("nav", "nodeId") } },
      { kind: "action", action: { action: "type", target: v("search", "nodeId"), params: { text: v("query", "string"), submit: lit(true) } } },
      { kind: "action", action: { action: "select", target: v("sortSel", "nodeId"), params: { option: v("opt", "string") } } },
      { kind: "action", action: { action: "read_list", target: v("list", "nodeId") } }
    ],
    [
      when(atom("view_state", lit("search_results"))),
      when(atom("node_present", v("list", "nodeId")))
    ]
  ),
  methodRule(
    "web.method.extract-batch-next-page-repeat",
    "Extract a batch of list records, advance to the next page, and repeat until pagination ends",
    atom("paginated_records_extracted", v("list", "nodeId")),
    [
      when(atom("offers_action", v("list", "nodeId"), lit("read_list"))),
      when(atom("offers_action", v("list", "nodeId"), lit("next_page"))),
      when(atom("node_attr", v("list", "nodeId"), lit("zone"), lit("header")), "unknown"),
      when(atom("node_attr", v("list", "nodeId"), lit("zone"), lit("footer")), "unknown"),
      when(atom("node_attr", v("list", "nodeId"), lit("listRole"), lit("carousel")), "unknown"),
      when(atom("node_attr", v("list", "nodeId"), lit("listRole"), lit("nav_list")), "unknown"),
      when(atom("node_attr", v("list", "nodeId"), lit("listRole"), lit("facet_list")), "unknown"),
      when(atom("web_pagination_control", v("list", "nodeId")), "unknown"),
      NOT_UNAVAILABLE(v("list", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING
    ],
    [
      { kind: "action", action: { action: "read_list", target: v("list", "nodeId") } },
      { kind: "action", action: { action: "next_page", target: v("list", "nodeId") } },
      { kind: "subgoal", goal: atom("paginated_records_extracted", v("list", "nodeId")) }
    ],
    [when(atom("node_present", v("list", "nodeId")))]
  ),
  methodRule(
    "web.method.open-item-read-back",
    "Drill into a matching item, read its details, and navigate back to the listing",
    atom("item_details_read", v("ctrl", "nodeId")),
    [
      when(atom("input_binding", lit("targetQuery"), v("query", "string"))),
      when(atom("matches_query", v("ctrl", "nodeId"), v("query", "string"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("read"))),
      when(atom("web_pagination_control", v("ctrl", "nodeId")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("confirm_order"), lit("positive")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("delete_permanent"), lit("negative")), "unknown"),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("publish_content"), lit("neutral")), "unknown"),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING
    ],
    [
      { kind: "action", action: { action: "click", target: v("ctrl", "nodeId") } },
      { kind: "action", action: { action: "read", target: v("ctrl", "nodeId") } },
      { kind: "action", action: { action: "back" } }
    ],
    [when(atom("node_present", v("ctrl", "nodeId")))]
  ),
  methodRule(
    "web.method.add-available-item-to-cart",
    "Add an available priced item to the shopping cart",
    atom("item_in_cart", v("card", "nodeId")),
    [
      when(atom("web_available_offer", v("card", "nodeId"), v("price", "number"), v("currency", "string"))),
      when(atom("child_of", v("btn", "nodeId"), v("card", "nodeId"))),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("add_to_cart"), lit("positive"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click")))
    ],
    [{ kind: "action", action: { action: "click", target: v("btn", "nodeId") } }],
    [when(atom("view_state", lit("cart_view")))]
  ),
  methodRule(
    "web.method.submit-completed-form",
    "Submit a form once required fields and consent checks are satisfied",
    atom("view_state", lit("form_submitted")),
    [
      when(atom("web_text_field", v("anyField", "nodeId"))),
      when(atom("web_form_incomplete", lit("required")), "unknown"),
      when(atom("web_form_incomplete", lit("consent")), "unknown"),
      when(atom("phrase_concept", v("btn", "nodeId"), lit("submit_form"), lit("positive"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click")))
    ],
    [{ kind: "action", action: { action: "click", target: v("btn", "nodeId") } }],
    [when(atom("view_state", lit("form_submitted")))]
  )
];
