import type {
  ActionSafetyLevel,
  ConditionClause,
  ConnectionRule,
  FactAtom,
  FactRule,
  FactTerm,
  MethodRule,
  TransitionRule
} from "@fluxiq/contracts/connections";

const L2_SOURCE = "fluxiq.env-web.l2";

function lit(value: string | number | boolean | null): FactTerm {
  return { kind: "literal", value };
}

function v(name: string, valueType?: string): FactTerm {
  return valueType !== undefined ? { kind: "variable", name, valueType } : { kind: "variable", name };
}

function atom(predicate: string, ...args: FactTerm[]): FactAtom {
  return { predicate, args };
}

function when(factAtom: FactAtom, expectedTruth?: "true" | "false" | "unknown"): ConditionClause {
  return expectedTruth !== undefined ? { atom: factAtom, expectedTruth } : { atom: factAtom };
}

function provenance(supportCount: number, specificity: number, distinctContextCount = 12) {
  return {
    supportCount,
    distinctContextCount,
    logicalCounterexampleCount: 0,
    environmentFaultCount: 0,
    specificity,
    recencyMs: 1_000,
    linguisticMatchStrength: 1,
    supportIds: [L2_SOURCE],
    logicalCounterexampleIds: [],
    source: L2_SOURCE
  };
}

function factRule(
  id: string,
  name: string,
  stratum: number,
  clauses: readonly ConditionClause[],
  assertAtom: FactAtom
): FactRule {
  return {
    kind: "fact",
    id,
    name,
    stratum,
    layer: "l2_environment",
    evidenceGrade: "validated",
    provenance: provenance(8, clauses.length),
    when: [...clauses],
    assert: assertAtom,
    enabled: true
  };
}

function transitionRule(
  id: string,
  name: string,
  clauses: readonly ConditionClause[],
  action: string,
  target: FactTerm | undefined,
  safety: ActionSafetyLevel,
  options: {
    readonly params?: Readonly<Record<string, FactTerm>>;
    readonly supportCount?: number;
    readonly specificity?: number;
    readonly description?: string;
  } = {}
): TransitionRule {
  return {
    kind: "transition",
    id,
    name,
    ...(options.description !== undefined ? { description: options.description } : {}),
    layer: "l2_environment",
    evidenceGrade: "validated",
    provenance: provenance(options.supportCount ?? 10, options.specificity ?? clauses.length),
    when: [...clauses],
    do: {
      action,
      ...(target !== undefined ? { target } : {}),
      ...(options.params !== undefined ? { params: { ...options.params } } : {})
    },
    expect: [],
    safety,
    enabled: true
  };
}

function methodRule(
  id: string,
  name: string,
  goal: FactAtom,
  clauses: readonly ConditionClause[],
  steps: MethodRule["steps"],
  verify: readonly ConditionClause[]
): MethodRule {
  return {
    kind: "method",
    id,
    name,
    layer: "l2_environment",
    evidenceGrade: "validated",
    provenance: provenance(6, clauses.length),
    goal,
    when: [...clauses],
    steps: [...steps],
    verify: [...verify],
    lineage: {
      derivedFromRules: [],
      derivedFromObservationIds: []
    },
    enabled: true
  };
}

const NOT_BLOCKED_BY_OVERLAY = when(atom("view_overlay_active", v("overlayKind", "string")), "unknown");
const NOT_UNAVAILABLE = (node: FactTerm) => when(atom("control_unavailable", node), "unknown");
const NOT_AUTH_BLOCKED = when(atom("web_auth_gate_active", lit(true)), "unknown");
const NOT_LOADING = when(atom("web_view_loading", lit(true)), "unknown");
const NOT_VARIANT_PENDING = when(atom("web_variant_pending", lit(true)), "unknown");

/**
 * Generalized, site-agnostic L2 web rules strictly restricted to exposed (`showToModel: true`)
 * `webEnvironment` attributes and real `webEnvironment` actions.
 *
 * Stratification (aligned with L1 `GLOBAL_L1_RULES` strata 0-2):
 * - Stratum 0: base `node_attr` / `phrase_concept` / `input_binding` classification
 * - Stratum 1: derived availability, overlay activation, and field-input requirements
 * - Stratum 2: composite form-completeness and purchasable offer facts
 */
export const WEB_L2_RULES: readonly ConnectionRule[] = [
  // ---- Stratum 0 FactRules ----
  factRule(
    "web.fact.text-field-plain",
    "Classify plain text input field",
    0,
    [when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit("field")))],
    atom("web_text_field", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.text-field-email",
    "Classify email input field",
    0,
    [when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit("field:email")))],
    atom("web_text_field", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.text-field-tel",
    "Classify telephone input field",
    0,
    [when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit("field:tel")))],
    atom("web_text_field", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.text-field-number",
    "Classify numeric input field",
    0,
    [when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit("field:number")))],
    atom("web_text_field", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.text-field-url",
    "Classify URL input field",
    0,
    [when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit("field:url")))],
    atom("web_text_field", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.text-field-date",
    "Classify date input field",
    0,
    [when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit("field:date")))],
    atom("web_text_field", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.search-field",
    "Classify search input field",
    0,
    [when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit("field[search]")))],
    atom("web_search_field", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.field-empty-value",
    "Detect field whose exposed value is empty string",
    0,
    [when(atom("node_attr", v("f", "nodeId"), lit("value"), lit("")))],
    atom("web_field_empty", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.view-state-cookie-banner",
    "Detect cookie/consent banner text",
    0,
    [when(atom("phrase_concept", v("n", "nodeId"), lit("cookie_banner"), lit("neutral")))],
    atom("view_state", lit("cookie_banner"))
  ),
  factRule(
    "web.fact.view-state-cookie-layer",
    "Detect consent layer attribute",
    0,
    [when(atom("node_attr", v("n", "nodeId"), lit("layer"), lit("consent")))],
    atom("view_state", lit("cookie_banner"))
  ),
  factRule(
    "web.fact.view-state-cart-view-h1",
    "Detect shopping cart view from primary heading (avoids false positives on Add to cart buttons)",
    0,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("h1"))),
      when(atom("phrase_concept", v("n", "nodeId"), lit("cart_view"), lit("neutral")))
    ],
    atom("view_state", lit("cart_view"))
  ),
  factRule(
    "web.fact.view-state-cart-view-h2",
    "Detect shopping cart view from secondary heading (avoids false positives on Add to cart buttons)",
    0,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("h2"))),
      when(atom("phrase_concept", v("n", "nodeId"), lit("cart_view"), lit("neutral")))
    ],
    atom("view_state", lit("cart_view"))
  ),
  factRule(
    "web.fact.auth-gate-password-field",
    "Detect active authentication gate from visible password input field",
    0,
    [when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("field:password")))],
    atom("web_auth_gate_active", lit(true))
  ),
  factRule(
    "web.fact.auth-gate-heading-h1",
    "Detect active authentication gate from primary heading (avoids false positives on nav links)",
    0,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("h1"))),
      when(atom("phrase_concept", v("n", "nodeId"), lit("auth_gate"), lit("neutral")))
    ],
    atom("web_auth_gate_active", lit(true))
  ),
  factRule(
    "web.fact.auth-gate-heading-h2",
    "Detect active authentication gate from secondary heading (avoids false positives on nav links)",
    0,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("h2"))),
      when(atom("phrase_concept", v("n", "nodeId"), lit("auth_gate"), lit("neutral")))
    ],
    atom("web_auth_gate_active", lit(true))
  ),
  factRule(
    "web.fact.auth-gate-dialog",
    "Detect active authentication gate from dialog prompt",
    0,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("dialog"))),
      when(atom("phrase_concept", v("n", "nodeId"), lit("auth_gate"), lit("neutral")))
    ],
    atom("web_auth_gate_active", lit(true))
  ),
  factRule(
    "web.fact.auth-gate-prompt",
    "Detect active authentication gate from explicit gate prompt phrasing",
    0,
    [when(atom("phrase_concept", v("n", "nodeId"), lit("auth_gate_prompt"), lit("neutral")))],
    atom("web_auth_gate_active", lit(true))
  ),
  factRule(
    "web.fact.view-state-signup-h1",
    "Detect account signup page landmark from primary heading",
    0,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("kind"), lit("h1"))),
      when(atom("phrase_concept", v("n", "nodeId"), lit("signup_view"), lit("positive")))
    ],
    atom("view_state", lit("signup_view"))
  ),
  factRule(
    "web.fact.view-state-form-submitted",
    "Detect form submission confirmation on non-clickable nodes (avoids matching Submit buttons)",
    0,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("form_submitted"), lit("positive"))),
      when(atom("offers_action", v("n", "nodeId"), lit("click")), "unknown")
    ],
    atom("view_state", lit("form_submitted"))
  ),
  factRule(
    "web.fact.view-state-form-submitted-status",
    "Detect exact Submitted status text on non-clickable nodes",
    0,
    [
      when(atom("node_attr", v("n", "nodeId"), lit("text"), lit("Submitted"))),
      when(atom("offers_action", v("n", "nodeId"), lit("click")), "unknown")
    ],
    atom("view_state", lit("form_submitted"))
  ),
  factRule(
    "web.fact.view-state-search-results",
    "Detect search results view",
    0,
    [when(atom("phrase_concept", v("n", "nodeId"), lit("search_results"), lit("neutral")))],
    atom("view_state", lit("search_results"))
  ),
  factRule(
    "web.fact.view-state-filtered-results",
    "Detect filtered catalog/table results view on non-clickable status text (avoids matching Apply filters buttons)",
    0,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("filtered_results"), lit("neutral"))),
      when(atom("offers_action", v("n", "nodeId"), lit("click")), "unknown")
    ],
    atom("view_state", lit("filtered_results"))
  ),
  factRule(
    "web.fact.view-state-loading-status",
    "Detect active dynamic SPA loading indicator on non-clickable status text",
    0,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("loading_indicator"), lit("neutral"))),
      when(atom("offers_action", v("n", "nodeId"), lit("click")), "unknown")
    ],
    atom("view_state", lit("loading"))
  ),
  factRule(
    "web.fact.view-state-loading-disabled-btn",
    "Detect active dynamic SPA loading indicator on a disabled control",
    0,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("loading_indicator"), lit("neutral"))),
      when(atom("node_attr", v("n", "nodeId"), lit("disabled"), lit(true)))
    ],
    atom("view_state", lit("loading"))
  ),
  factRule(
    "web.fact.in-modal-root",
    "Mark modal dialog root container for nested overlay dismissal ordering",
    0,
    [when(atom("node_attr", v("dlg", "nodeId"), lit("modal"), lit(true)))],
    atom("web_in_modal_root", v("dlg", "nodeId"))
  ),
  factRule(
    "web.fact.card-matches-target",
    "Mark parent card whose child matches targetQuery binding",
    0,
    [
      when(atom("input_binding", lit("targetQuery"), v("q", "string"))),
      when(atom("child_of", v("child", "nodeId"), v("card", "nodeId"))),
      when(atom("matches_query", v("child", "nodeId"), v("q", "string")))
    ],
    atom("web_card_matches_target", v("card", "nodeId"))
  ),
  factRule(
    "web.fact.variant-control-candidate",
    "Detect unselected interactive variant swatch/button matching variantOption",
    0,
    [
      when(atom("input_binding", lit("variantOption"), v("opt", "string"))),
      when(atom("matches_query", v("ctrl", "nodeId"), v("opt", "string"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("kind"), lit("button"))),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("pressed"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("current"), lit(true)), "unknown"),
      when(atom("node_attr", v("ctrl", "nodeId"), lit("marked"), lit(true)), "unknown")
    ],
    atom("web_variant_button_pending", v("ctrl", "nodeId"), v("opt", "string"))
  ),
  factRule(
    "web.fact.field-matches-name",
    "Match input binding against exposed field name",
    0,
    [
      when(atom("input_binding", v("k", "string"), v("val", "string"))),
      when(atom("matches_query", v("f", "nodeId"), lit("name"), v("k", "string")))
    ],
    atom("web_field_binding", v("f", "nodeId"), v("k", "string"), v("val", "string"))
  ),
  factRule(
    "web.fact.field-matches-placeholder",
    "Match input binding against exposed field placeholder",
    0,
    [
      when(atom("input_binding", v("k", "string"), v("val", "string"))),
      when(atom("matches_query", v("f", "nodeId"), lit("placeholder"), v("k", "string")))
    ],
    atom("web_field_binding", v("f", "nodeId"), v("k", "string"), v("val", "string"))
  ),
  factRule(
    "web.fact.field-matches-text",
    "Match input binding against exposed field text",
    0,
    [
      when(atom("input_binding", v("k", "string"), v("val", "string"))),
      when(atom("matches_query", v("f", "nodeId"), lit("text"), v("k", "string")))
    ],
    atom("web_field_binding", v("f", "nodeId"), v("k", "string"), v("val", "string"))
  ),
  factRule(
    "web.fact.field-matches-description",
    "Match input binding against exposed field description",
    0,
    [
      when(atom("input_binding", v("k", "string"), v("val", "string"))),
      when(atom("matches_query", v("f", "nodeId"), lit("description"), v("k", "string")))
    ],
    atom("web_field_binding", v("f", "nodeId"), v("k", "string"), v("val", "string"))
  ),

  // ---- Stratum 1 FactRules (matches L1 control_unavailable stratum 1 with base predicates only) ----
  factRule(
    "web.fact.control-unavailable-covered",
    "Flag covered control as unavailable",
    1,
    [when(atom("node_attr", v("n", "nodeId"), lit("covered"), lit(true)))],
    atom("control_unavailable", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.control-unavailable-readonly",
    "Flag readonly control as unavailable",
    1,
    [when(atom("node_attr", v("n", "nodeId"), lit("readonly"), lit(true)))],
    atom("control_unavailable", v("n", "nodeId"))
  ),
  factRule(
    "web.fact.control-unavailable-frame",
    "Flag unavailable frame node as unavailable",
    1,
    [when(atom("node_attr", v("n", "nodeId"), lit("unavailable"), lit(true)))],
    atom("control_unavailable", v("n", "nodeId"))
  ),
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
    "web.fact.overlay-active-cookie",
    "Mark cookie banner overlay active",
    1,
    [when(atom("view_state", lit("cookie_banner")))],
    atom("view_overlay_active", lit("cookie_banner"))
  ),
  factRule(
    "web.fact.overlay-active-covered",
    "Mark viewport overlay active when controls are covered",
    1,
    [when(atom("node_attr", v("n", "nodeId"), lit("covered"), lit(true)))],
    atom("view_overlay_active", lit("covering_layer"))
  ),
  factRule(
    "web.fact.field-needs-required",
    "Mark empty required text field as needing input",
    1,
    [
      when(atom("web_text_field", v("f", "nodeId"))),
      when(atom("node_attr", v("f", "nodeId"), lit("required"), lit(true))),
      when(atom("web_field_empty", v("f", "nodeId")))
    ],
    atom("web_field_needs_input", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.field-needs-invalid",
    "Mark invalid text field as needing recovery input",
    1,
    [
      when(atom("web_text_field", v("f", "nodeId"))),
      when(atom("node_attr", v("f", "nodeId"), lit("invalid"), lit(true)))
    ],
    atom("web_field_needs_input", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.checkbox-needs-consent",
    "Mark unchecked required checkbox as needing check",
    1,
    [
      when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit("checkbox"))),
      when(atom("node_attr", v("c", "nodeId"), lit("required"), lit(true))),
      when(atom("node_attr", v("c", "nodeId"), lit("unchecked"), lit(true)))
    ],
    atom("web_checkbox_needs_check", v("c", "nodeId"))
  ),
  factRule(
    "web.fact.view-loading-active",
    "Expose active SPA/async loading gate for transition guards",
    1,
    [when(atom("view_state", lit("loading")))],
    atom("web_view_loading", lit(true))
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
    "web.fact.variant-pending-flag",
    "Block add-to-cart until pending variant button is selected",
    1,
    [when(atom("web_variant_button_pending", v("ctrl", "nodeId"), v("opt", "string")))],
    atom("web_variant_pending", lit(true))
  ),
  factRule(
    "web.fact.offer-excluded-price",
    "Exclude offer whose price exceeds maxPrice binding via Core math_eval",
    1,
    [
      when(atom("container_price", v("card", "nodeId"), v("price", "number"), v("currency", "string"))),
      when(atom("input_binding", lit("maxPrice"), v("maxP", "number"))),
      when(atom("math_eval", lit("gt"), v("price", "number"), v("maxP", "number")))
    ],
    atom("web_offer_excluded", v("card", "nodeId"))
  ),
  factRule(
    "web.fact.offer-excluded-rating",
    "Exclude offer whose rating is below minRating binding via Core math_eval",
    1,
    [
      when(atom("container_rating", v("card", "nodeId"), v("rating", "number"), v("scale", "number"))),
      when(atom("input_binding", lit("minRating"), v("minR", "number"))),
      when(atom("math_eval", lit("lt"), v("rating", "number"), v("minR", "number")))
    ],
    atom("web_offer_excluded", v("card", "nodeId"))
  ),

  // ---- Stratum 2 FactRules ----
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
    "web.fact.form-incomplete-required",
    "Mark form incomplete when any required field needs input",
    2,
    [when(atom("web_field_needs_input", v("f", "nodeId")))],
    atom("web_form_incomplete", lit("required"))
  ),
  factRule(
    "web.fact.form-incomplete-consent",
    "Mark form incomplete when a required checkbox is unchecked",
    2,
    [when(atom("web_checkbox_needs_check", v("c", "nodeId")))],
    atom("web_form_incomplete", lit("consent"))
  ),
  factRule(
    "web.fact.available-offer",
    "Derive available product offer from L1 container price and availability",
    2,
    [
      when(atom("container_price", v("card", "nodeId"), v("price", "number"), v("currency", "string"))),
      when(atom("item_available", v("card", "nodeId")), "true")
    ],
    atom("web_available_offer", v("card", "nodeId"), v("price", "number"), v("currency", "string"))
  ),
  factRule(
    "web.fact.view-clear",
    "Derive unobstructed view state when no modal, dialog, cookie banner, or covering layer is active",
    2,
    [
      when(atom("node_present", v("anyNode", "nodeId"))),
      when(atom("view_overlay_active", v("overlayKind", "string")), "unknown")
    ],
    atom("web_view_clear", lit(true))
  ),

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
    "Close/dismiss active modal, dialog, or interrupting overlay",
    [
      when(atom("view_overlay_active", v("overlayKind", "string"))),
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("dismiss_overlay"), lit("neutral"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId"))
    ],
    "click",
    v("ctrl", "nodeId"),
    "reversible",
    { supportCount: 16, specificity: 6 }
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
    { supportCount: 12, specificity: 7 }
  ),

  // ---- TransitionRules: Search, Multi-Facet Filter, Sort & Pagination ----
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
    "Read structured rows from a visible list or table",
    [
      when(atom("active_goal_kind", lit("extract_data"))),
      when(atom("offers_action", v("list", "nodeId"), lit("read_list"))),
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
      when(atom("phrase_concept", v("ctrl", "nodeId"), lit("next_page_control"), lit("neutral"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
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
    "Click link or control matching targetQuery binding",
    [
      when(atom("active_goal_kind", lit("achieve_facts"))),
      when(atom("input_binding", lit("targetQuery"), v("query", "string"))),
      when(atom("matches_query", v("ctrl", "nodeId"), v("query", "string"))),
      when(atom("offers_action", v("ctrl", "nodeId"), lit("click"))),
      NOT_UNAVAILABLE(v("ctrl", "nodeId")),
      NOT_BLOCKED_BY_OVERLAY,
      NOT_AUTH_BLOCKED,
      NOT_LOADING
    ],
    "click",
    v("ctrl", "nodeId"),
    "read_only",
    { supportCount: 14, specificity: 7 }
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
  ),

  // ---- Reusable MethodRule Chunks ----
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
