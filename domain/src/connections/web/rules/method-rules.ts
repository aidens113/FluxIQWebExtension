import type { MethodRule } from "@fluxiq/contracts/connections";
import {
  atom,
  lit,
  methodRule,
  NOT_BLOCKED_BY_OVERLAY,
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
      NOT_UNAVAILABLE(v("list", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY
    ],
    [{ kind: "action", action: { action: "read_list", target: v("list", "nodeId") } }],
    [when(atom("node_present", v("list", "nodeId")))]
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
