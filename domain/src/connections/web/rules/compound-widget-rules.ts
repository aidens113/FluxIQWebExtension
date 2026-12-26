import type { ConnectionRule, FactRule, TransitionRule } from "@fluxiq/contracts/connections";
import {
  atom,
  factRule,
  lit,
  NOT_AUTH_BLOCKED,
  NOT_BLOCKED_BY_OVERLAY,
  NOT_LOADING,
  NOT_UNAVAILABLE,
  transitionRule,
  v,
  when
} from "./rule-builders";

const WIDGET_GUARDS = (node: ReturnType<typeof v>) => [
  NOT_UNAVAILABLE(node),
  NOT_BLOCKED_BY_OVERLAY,
  NOT_AUTH_BLOCKED,
  NOT_LOADING
];

/**
 * Stratified L2 web FactRules for canonical compound widgets (`autocomplete`,
 * `range_slider`, `date_picker`), using strictly exposed `webEnvironment` attributes
 * and actions so all rules pass the observability gate on unmodified `webEnvironment`.
 */
export const WEB_L2_COMPOUND_WIDGET_FACT_RULES: readonly FactRule[] = [
  // ---- Stratum 0: autocomplete ----
  factRule(
    "web.fact.compound-autocomplete-listbox",
    "Classify open ARIA listbox node for autocomplete suggestion selection",
    0,
    [when(atom("node_attr", v("lb", "nodeId"), lit("kind"), lit("listbox")))],
    atom("web_autocomplete_listbox", v("lb", "nodeId"))
  ),
  factRule(
    "web.fact.compound-autocomplete-expanded",
    "Classify expanded ARIA combobox input whose suggestion popup is open",
    0,
    [
      when(atom("node_attr", v("cb", "nodeId"), lit("kind"), lit("combobox"))),
      when(atom("node_attr", v("cb", "nodeId"), lit("open"), lit(true)))
    ],
    atom("web_autocomplete_expanded", v("cb", "nodeId"))
  ),
  factRule(
    "web.fact.compound-autocomplete-option",
    "Classify non-record listbox option node as an autocomplete candidate",
    1,
    [
      when(atom("node_attr", v("opt", "nodeId"), lit("kind"), lit("option"))),
      when(atom("web_in_extractable_record", v("opt", "nodeId")), "unknown")
    ],
    atom("web_autocomplete_option", v("opt", "nodeId"))
  ),
  factRule(
    "web.fact.compound-autocomplete-query-entered",
    "Mark combobox input that already contains the requested searchQuery",
    0,
    [
      when(atom("node_attr", v("cb", "nodeId"), lit("kind"), lit("combobox"))),
      when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
      when(atom("matches_query", v("cb", "nodeId"), lit("value"), v("q", "string")))
    ],
    atom("web_autocomplete_query_entered", v("cb", "nodeId"))
  ),
  factRule(
    "web.fact.compound-autocomplete-selected-option",
    "Derive autocomplete_selected when an option matching autocompleteOption is selected",
    0,
    [
      when(atom("input_binding", lit("autocompleteOption"), v("optText", "string"))),
      when(atom("node_attr", v("opt", "nodeId"), lit("kind"), lit("option"))),
      when(atom("node_attr", v("opt", "nodeId"), lit("selected"), lit(true))),
      when(atom("matches_query", v("opt", "nodeId"), v("optText", "string")))
    ],
    atom("view_state", lit("autocomplete_selected"))
  ),
  factRule(
    "web.fact.compound-autocomplete-selected-combobox",
    "Derive autocomplete_selected when a closed combobox holds autocompleteOption",
    0,
    [
      when(atom("input_binding", lit("autocompleteOption"), v("optText", "string"))),
      when(atom("node_attr", v("cb", "nodeId"), lit("kind"), lit("combobox"))),
      when(atom("node_attr", v("cb", "nodeId"), lit("open"), lit(true)), "unknown"),
      when(atom("matches_query", v("cb", "nodeId"), lit("value"), v("optText", "string")))
    ],
    atom("view_state", lit("autocomplete_selected"))
  ),

  // ---- Stratum 0: range_slider ----
  factRule(
    "web.fact.compound-range-slider-control",
    "Classify range slider control exposed with kind slider",
    0,
    [when(atom("node_attr", v("s", "nodeId"), lit("kind"), lit("slider")))],
    atom("web_range_slider", v("s", "nodeId"))
  ),
  factRule(
    "web.fact.compound-range-min-number-name",
    "Classify numeric min input by name cue",
    0,
    [
      when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit("field:number"))),
      when(atom("matches_query", v("f", "nodeId"), lit("name"), lit("min")))
    ],
    atom("web_range_min_input", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.compound-range-min-number-placeholder",
    "Classify numeric min input by placeholder cue",
    0,
    [
      when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit("field:number"))),
      when(atom("matches_query", v("f", "nodeId"), lit("placeholder"), lit("min")))
    ],
    atom("web_range_min_input", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.compound-range-max-number-name",
    "Classify numeric max input by name cue",
    0,
    [
      when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit("field:number"))),
      when(atom("matches_query", v("f", "nodeId"), lit("name"), lit("max")))
    ],
    atom("web_range_max_input", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.compound-range-max-number-placeholder",
    "Classify numeric max input by placeholder cue",
    0,
    [
      when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit("field:number"))),
      when(atom("matches_query", v("f", "nodeId"), lit("placeholder"), lit("max")))
    ],
    atom("web_range_max_input", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.compound-range-min-text-paired",
    "Classify paired text min input alongside a visible slider control",
    0,
    [
      when(atom("node_attr", v("s", "nodeId"), lit("kind"), lit("slider"))),
      when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit("field"))),
      when(atom("matches_query", v("f", "nodeId"), lit("name"), lit("min")))
    ],
    atom("web_range_min_input", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.compound-range-max-text-paired",
    "Classify paired text max input alongside a visible slider control",
    0,
    [
      when(atom("node_attr", v("s", "nodeId"), lit("kind"), lit("slider"))),
      when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit("field"))),
      when(atom("matches_query", v("f", "nodeId"), lit("name"), lit("max")))
    ],
    atom("web_range_max_input", v("f", "nodeId"))
  ),
  factRule(
    "web.fact.compound-range-min-applied-slider",
    "Mark rangeMin applied when slider value equals requested bound",
    0,
    [
      when(atom("node_attr", v("s", "nodeId"), lit("kind"), lit("slider"))),
      when(atom("input_binding", lit("rangeMin"), v("minVal", "string"))),
      when(atom("node_attr", v("s", "nodeId"), lit("value"), v("minVal", "string")))
    ],
    atom("web_range_min_applied", lit(true))
  ),
  factRule(
    "web.fact.compound-range-max-applied-slider",
    "Mark rangeMax applied when slider value equals requested bound",
    0,
    [
      when(atom("node_attr", v("s", "nodeId"), lit("kind"), lit("slider"))),
      when(atom("input_binding", lit("rangeMax"), v("maxVal", "string"))),
      when(atom("node_attr", v("s", "nodeId"), lit("value"), v("maxVal", "string")))
    ],
    atom("web_range_max_applied", lit(true))
  ),

  // ---- Stratum 0: date_picker ----
  ...([
    ["date", "date", "field:date"],
    ["datetime", "datetime-local", "field:datetime-local"],
    ["month", "month", "field:month"]
  ] as const).map(([suffix, label, kind]) =>
    factRule(
      `web.fact.compound-date-input-${suffix}`,
      `Classify native ${label} input field`,
      0,
      [when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit(kind)))],
      atom("web_date_input", v("f", "nodeId"))
    )
  ),
  factRule(
    "web.fact.compound-date-grid",
    "Classify visible calendar grid dialog node",
    0,
    [when(atom("node_attr", v("g", "nodeId"), lit("kind"), lit("grid")))],
    atom("web_date_grid", v("g", "nodeId"))
  ),
  factRule(
    "web.fact.compound-date-day-cell",
    "Classify clickable calendar day gridcell",
    0,
    [
      when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit("gridcell"))),
      when(atom("offers_action", v("c", "nodeId"), lit("click")))
    ],
    atom("web_date_day_cell", v("c", "nodeId"))
  ),
  ...([
    ["button-calendar", "button", "calendar"],
    ["combobox-calendar", "combobox", "calendar"],
    ["button-date", "button", "date"],
    ["combobox-date", "combobox", "date"]
  ] as const).map(([suffix, kind, cue]) =>
    factRule(
      `web.fact.compound-date-trigger-${suffix}`,
      `Classify closed ${kind} date picker trigger matching ${cue}`,
      0,
      [
        when(atom("node_attr", v("btn", "nodeId"), lit("kind"), lit(kind))),
        when(atom("node_attr", v("btn", "nodeId"), lit("closed"), lit(true))),
        when(atom("matches_query", v("btn", "nodeId"), lit("name"), lit(cue)))
      ],
      atom("web_date_trigger", v("btn", "nodeId"))
    )
  ),
  factRule(
    "web.fact.compound-date-target-applied-cell",
    "Mark targetDate applied when matching calendar day cell is selected",
    0,
    [
      when(atom("input_binding", lit("targetDate"), v("d", "string"))),
      when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit("gridcell"))),
      when(atom("node_attr", v("c", "nodeId"), lit("selected"), lit(true))),
      when(atom("matches_query", v("c", "nodeId"), v("d", "string")))
    ],
    atom("web_date_target_applied", lit(true))
  ),
  factRule(
    "web.fact.compound-date-start-applied-cell",
    "Mark startDate applied when matching calendar day cell is selected",
    0,
    [
      when(atom("input_binding", lit("startDate"), v("d", "string"))),
      when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit("gridcell"))),
      when(atom("node_attr", v("c", "nodeId"), lit("selected"), lit(true))),
      when(atom("matches_query", v("c", "nodeId"), v("d", "string")))
    ],
    atom("web_date_start_applied", lit(true))
  ),
  factRule(
    "web.fact.compound-date-end-applied-cell",
    "Mark endDate applied when matching calendar day cell is selected",
    0,
    [
      when(atom("input_binding", lit("endDate"), v("d", "string"))),
      when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit("gridcell"))),
      when(atom("node_attr", v("c", "nodeId"), lit("selected"), lit(true))),
      when(atom("matches_query", v("c", "nodeId"), v("d", "string")))
    ],
    atom("web_date_end_applied", lit(true))
  ),

  // ---- Stratum 1: derived compound widget readiness & applied states ----
  factRule(
    "web.fact.compound-autocomplete-listbox-active-lb",
    "Flag active autocomplete suggestion list when a listbox node is visible",
    1,
    [when(atom("web_autocomplete_listbox", v("lb", "nodeId")))],
    atom("web_autocomplete_listbox_active", lit(true))
  ),
  factRule(
    "web.fact.compound-autocomplete-listbox-active-opt",
    "Flag active autocomplete suggestion list when a non-record option node is visible",
    2,
    [when(atom("web_autocomplete_option", v("opt", "nodeId")))],
    atom("web_autocomplete_listbox_active", lit(true))
  ),
  factRule(
    "web.fact.compound-autocomplete-listbox-active-cb",
    "Flag active autocomplete suggestion list when a combobox reports open",
    1,
    [when(atom("web_autocomplete_expanded", v("cb", "nodeId")))],
    atom("web_autocomplete_listbox_active", lit(true))
  ),
  factRule(
    "web.fact.compound-range-min-applied-input",
    "Mark rangeMin applied when paired min numeric input holds requested bound",
    1,
    [
      when(atom("web_range_min_input", v("f", "nodeId"))),
      when(atom("input_binding", lit("rangeMin"), v("minVal", "string"))),
      when(atom("node_attr", v("f", "nodeId"), lit("value"), v("minVal", "string")))
    ],
    atom("web_range_min_applied", lit(true))
  ),
  factRule(
    "web.fact.compound-range-max-applied-input",
    "Mark rangeMax applied when paired max numeric input holds requested bound",
    1,
    [
      when(atom("web_range_max_input", v("f", "nodeId"))),
      when(atom("input_binding", lit("rangeMax"), v("maxVal", "string"))),
      when(atom("node_attr", v("f", "nodeId"), lit("value"), v("maxVal", "string")))
    ],
    atom("web_range_max_applied", lit(true))
  ),
  factRule(
    "web.fact.compound-date-target-applied-input",
    "Mark targetDate applied when native date input holds requested value",
    1,
    [
      when(atom("web_date_input", v("f", "nodeId"))),
      when(atom("input_binding", lit("targetDate"), v("d", "string"))),
      when(atom("node_attr", v("f", "nodeId"), lit("value"), v("d", "string")))
    ],
    atom("web_date_target_applied", lit(true))
  ),
  factRule(
    "web.fact.compound-date-start-applied-input",
    "Mark startDate applied when start date input holds requested value",
    1,
    [
      when(atom("web_date_input", v("f", "nodeId"))),
      when(atom("matches_query", v("f", "nodeId"), lit("start"))),
      when(atom("input_binding", lit("startDate"), v("d", "string"))),
      when(atom("node_attr", v("f", "nodeId"), lit("value"), v("d", "string")))
    ],
    atom("web_date_start_applied", lit(true))
  ),
  factRule(
    "web.fact.compound-date-end-applied-input",
    "Mark endDate applied when end date input holds requested value",
    1,
    [
      when(atom("web_date_input", v("f", "nodeId"))),
      when(atom("matches_query", v("f", "nodeId"), lit("end"))),
      when(atom("input_binding", lit("endDate"), v("d", "string"))),
      when(atom("node_attr", v("f", "nodeId"), lit("value"), v("d", "string")))
    ],
    atom("web_date_end_applied", lit(true))
  )
];

/**
 * Generalized, site-agnostic L2 web TransitionRules for `autocomplete`,
 * `range_slider`, and `date_picker` widgets.
 */
export const WEB_L2_COMPOUND_WIDGET_TRANSITION_RULES: readonly TransitionRule[] = [
  // ---- Autocomplete: type without blind Enter -> observe listbox -> click matching option ----
  transitionRule(
    "web.trans.autocomplete-click-listbox-option",
    "Click matching option inside an open ARIA listbox for searchQuery (beats blind Enter)",
    [
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
      when(atom("web_autocomplete_listbox", v("lb", "nodeId"))),
      when(atom("child_of", v("opt", "nodeId"), v("lb", "nodeId"))),
      when(atom("web_autocomplete_option", v("opt", "nodeId"))),
      when(atom("matches_query", v("opt", "nodeId"), v("q", "string"))),
      when(atom("node_attr", v("opt", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("offers_action", v("opt", "nodeId"), lit("click"))),
      ...WIDGET_GUARDS(v("opt", "nodeId"))
    ],
    "click",
    v("opt", "nodeId"),
    "read_only",
    { supportCount: 28, specificity: 12 }
  ),
  transitionRule(
    "web.trans.autocomplete-click-matching-option",
    "Click matching non-record option for searchQuery when popup listbox is open",
    [
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
      when(atom("web_autocomplete_option", v("opt", "nodeId"))),
      when(atom("matches_query", v("opt", "nodeId"), v("q", "string"))),
      when(atom("node_attr", v("opt", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("offers_action", v("opt", "nodeId"), lit("click"))),
      ...WIDGET_GUARDS(v("opt", "nodeId"))
    ],
    "click",
    v("opt", "nodeId"),
    "read_only",
    { supportCount: 27, specificity: 11 }
  ),
  transitionRule(
    "web.trans.autocomplete-click-explicit-listbox-option",
    "Click matching option inside an open ARIA listbox for autocompleteOption binding",
    [
      when(atom("view_state", lit("autocomplete_selected")), "unknown"),
      when(atom("input_binding", lit("autocompleteOption"), v("optText", "string"))),
      when(atom("web_autocomplete_listbox", v("lb", "nodeId"))),
      when(atom("child_of", v("opt", "nodeId"), v("lb", "nodeId"))),
      when(atom("web_autocomplete_option", v("opt", "nodeId"))),
      when(atom("matches_query", v("opt", "nodeId"), v("optText", "string"))),
      when(atom("node_attr", v("opt", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("offers_action", v("opt", "nodeId"), lit("click"))),
      ...WIDGET_GUARDS(v("opt", "nodeId"))
    ],
    "click",
    v("opt", "nodeId"),
    "read_only",
    { supportCount: 28, specificity: 12 }
  ),
  transitionRule(
    "web.trans.autocomplete-click-explicit-option",
    "Click matching non-record option for autocompleteOption binding",
    [
      when(atom("view_state", lit("autocomplete_selected")), "unknown"),
      when(atom("input_binding", lit("autocompleteOption"), v("optText", "string"))),
      when(atom("web_autocomplete_option", v("opt", "nodeId"))),
      when(atom("matches_query", v("opt", "nodeId"), v("optText", "string"))),
      when(atom("node_attr", v("opt", "nodeId"), lit("selected"), lit(true)), "unknown"),
      when(atom("offers_action", v("opt", "nodeId"), lit("click"))),
      ...WIDGET_GUARDS(v("opt", "nodeId"))
    ],
    "click",
    v("opt", "nodeId"),
    "read_only",
    { supportCount: 27, specificity: 11 }
  ),
  transitionRule(
    "web.trans.autocomplete-type-search-query",
    "Type searchQuery into ARIA combobox without blind Enter so suggestion listbox can open",
    [
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("web_search_query_entered", lit(true)), "unknown"),
      when(atom("node_attr", v("cb", "nodeId"), lit("kind"), lit("combobox"))),
      when(atom("web_location_search_field", v("cb", "nodeId")), "unknown"),
      when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
      when(atom("matches_query", v("cb", "nodeId"), lit("value"), v("q", "string")), "unknown"),
      when(atom("phrase_concept", v("cb", "nodeId"), lit("sort_control"), lit("neutral")), "unknown"),
      when(atom("offers_action", v("cb", "nodeId"), lit("type"))),
      ...WIDGET_GUARDS(v("cb", "nodeId"))
    ],
    "type",
    v("cb", "nodeId"),
    "read_only",
    { params: { text: v("q", "string"), submit: lit(false) }, supportCount: 25, specificity: 10 }
  ),
  transitionRule(
    "web.trans.autocomplete-type-explicit-query",
    "Type autocompleteQuery into ARIA combobox without blind Enter so suggestion listbox can open",
    [
      when(atom("view_state", lit("autocomplete_selected")), "unknown"),
      when(atom("node_attr", v("cb", "nodeId"), lit("kind"), lit("combobox"))),
      when(atom("input_binding", lit("autocompleteQuery"), v("q", "string"))),
      when(atom("matches_query", v("cb", "nodeId"), lit("value"), v("q", "string")), "unknown"),
      when(atom("phrase_concept", v("cb", "nodeId"), lit("sort_control"), lit("neutral")), "unknown"),
      when(atom("offers_action", v("cb", "nodeId"), lit("type"))),
      ...WIDGET_GUARDS(v("cb", "nodeId"))
    ],
    "type",
    v("cb", "nodeId"),
    "read_only",
    { params: { text: v("q", "string"), submit: lit(false) }, supportCount: 25, specificity: 10 }
  ),
  transitionRule(
    "web.trans.autocomplete-wait-for-option",
    "Wait for requested autocompleteOption text after typing autocompleteQuery when no listbox is open yet",
    [
      when(atom("view_state", lit("autocomplete_selected")), "unknown"),
      when(atom("input_binding", lit("autocompleteQuery"), v("q", "string"))),
      when(atom("input_binding", lit("autocompleteOption"), v("optText", "string"))),
      when(atom("node_attr", v("cb", "nodeId"), lit("kind"), lit("combobox"))),
      when(atom("matches_query", v("cb", "nodeId"), lit("value"), v("q", "string"))),
      when(atom("web_autocomplete_listbox_active", lit(true)), "unknown"),
      ...WIDGET_GUARDS(v("cb", "nodeId"))
    ],
    "wait_for_text",
    undefined,
    "read_only",
    { params: { text: v("optText", "string") }, supportCount: 23, specificity: 10 }
  ),
  transitionRule(
    "web.trans.autocomplete-submit-enter-fallback",
    "Fallback: press Enter on combobox after typing searchQuery only when no suggestion listbox is active",
    [
      when(atom("view_state", lit("search_results")), "unknown"),
      when(atom("web_autocomplete_query_entered", v("cb", "nodeId"))),
      when(atom("web_autocomplete_listbox_active", lit(true)), "unknown"),
      when(atom("offers_action", v("cb", "nodeId"), lit("keypress"))),
      ...WIDGET_GUARDS(v("cb", "nodeId"))
    ],
    "keypress",
    v("cb", "nodeId"),
    "read_only",
    { params: { key: lit("Enter") }, supportCount: 14, specificity: 7 }
  ),

  // ---- Range slider: prefer paired min/max numeric inputs; fallback to slider keypress ----
  transitionRule(
    "web.trans.range-type-min-input",
    "Enter rangeMin into paired min numeric input (preferred over slider keyboard stepping)",
    [
      when(atom("web_range_min_input", v("f", "nodeId"))),
      when(atom("input_binding", lit("rangeMin"), v("minVal", "string"))),
      when(atom("web_range_min_applied", lit(true)), "unknown"),
      when(atom("node_attr", v("f", "nodeId"), lit("value"), v("minVal", "string")), "unknown"),
      when(atom("offers_action", v("f", "nodeId"), lit("type"))),
      ...WIDGET_GUARDS(v("f", "nodeId"))
    ],
    "type",
    v("f", "nodeId"),
    "read_only",
    { params: { text: v("minVal", "string") }, supportCount: 26, specificity: 11 }
  ),
  transitionRule(
    "web.trans.range-type-max-input",
    "Enter rangeMax into paired max numeric input (preferred over slider keyboard stepping)",
    [
      when(atom("web_range_max_input", v("f", "nodeId"))),
      when(atom("input_binding", lit("rangeMax"), v("maxVal", "string"))),
      when(atom("web_range_max_applied", lit(true)), "unknown"),
      when(atom("node_attr", v("f", "nodeId"), lit("value"), v("maxVal", "string")), "unknown"),
      when(atom("offers_action", v("f", "nodeId"), lit("type"))),
      ...WIDGET_GUARDS(v("f", "nodeId"))
    ],
    "type",
    v("f", "nodeId"),
    "read_only",
    { params: { text: v("maxVal", "string") }, supportCount: 25, specificity: 11 }
  ),
  transitionRule(
    "web.trans.range-slider-step-max",
    "Fallback: step range slider downward via ArrowLeft when no paired max numeric input is present",
    [
      when(atom("web_range_slider", v("s", "nodeId"))),
      when(atom("web_range_max_input", v("anyMax", "nodeId")), "unknown"),
      when(atom("input_binding", lit("rangeMax"), v("maxVal", "string"))),
      when(atom("web_range_max_applied", lit(true)), "unknown"),
      when(atom("offers_action", v("s", "nodeId"), lit("keypress"))),
      ...WIDGET_GUARDS(v("s", "nodeId"))
    ],
    "keypress",
    v("s", "nodeId"),
    "read_only",
    { params: { key: lit("ArrowLeft") }, supportCount: 16, specificity: 7 }
  ),
  transitionRule(
    "web.trans.range-slider-step-min",
    "Fallback: step range slider upward via ArrowRight when no paired min numeric input is present",
    [
      when(atom("web_range_slider", v("s", "nodeId"))),
      when(atom("web_range_min_input", v("anyMin", "nodeId")), "unknown"),
      when(atom("input_binding", lit("rangeMin"), v("minVal", "string"))),
      when(atom("web_range_min_applied", lit(true)), "unknown"),
      when(atom("offers_action", v("s", "nodeId"), lit("keypress"))),
      ...WIDGET_GUARDS(v("s", "nodeId"))
    ],
    "keypress",
    v("s", "nodeId"),
    "read_only",
    { params: { key: lit("ArrowRight") }, supportCount: 15, specificity: 7 }
  ),

  // ---- Date picker: prefer native date input; else open trigger and select matching day cell ----
  transitionRule(
    "web.trans.date-type-target-input",
    "Enter targetDate into native date/datetime-local/month input field",
    [
      when(atom("web_date_input", v("f", "nodeId"))),
      when(atom("input_binding", lit("targetDate"), v("d", "string"))),
      when(atom("web_date_target_applied", lit(true)), "unknown"),
      when(atom("node_attr", v("f", "nodeId"), lit("value"), v("d", "string")), "unknown"),
      when(atom("offers_action", v("f", "nodeId"), lit("type"))),
      ...WIDGET_GUARDS(v("f", "nodeId"))
    ],
    "type",
    v("f", "nodeId"),
    "read_only",
    { params: { text: v("d", "string") }, supportCount: 26, specificity: 11 }
  ),
  transitionRule(
    "web.trans.date-type-start-input",
    "Enter startDate into native start date input field",
    [
      when(atom("web_date_input", v("f", "nodeId"))),
      when(atom("matches_query", v("f", "nodeId"), lit("start"))),
      when(atom("input_binding", lit("startDate"), v("d", "string"))),
      when(atom("web_date_start_applied", lit(true)), "unknown"),
      when(atom("node_attr", v("f", "nodeId"), lit("value"), v("d", "string")), "unknown"),
      when(atom("offers_action", v("f", "nodeId"), lit("type"))),
      ...WIDGET_GUARDS(v("f", "nodeId"))
    ],
    "type",
    v("f", "nodeId"),
    "read_only",
    { params: { text: v("d", "string") }, supportCount: 26, specificity: 11 }
  ),
  transitionRule(
    "web.trans.date-type-end-input",
    "Enter endDate into native end date input field",
    [
      when(atom("web_date_input", v("f", "nodeId"))),
      when(atom("matches_query", v("f", "nodeId"), lit("end"))),
      when(atom("input_binding", lit("endDate"), v("d", "string"))),
      when(atom("web_date_end_applied", lit(true)), "unknown"),
      when(atom("node_attr", v("f", "nodeId"), lit("value"), v("d", "string")), "unknown"),
      when(atom("offers_action", v("f", "nodeId"), lit("type"))),
      ...WIDGET_GUARDS(v("f", "nodeId"))
    ],
    "type",
    v("f", "nodeId"),
    "read_only",
    { params: { text: v("d", "string") }, supportCount: 25, specificity: 11 }
  ),
  transitionRule(
    "web.trans.date-select-target-day-cell",
    "Select calendar day cell matching targetDate inside an open date picker grid",
    [
      when(atom("input_binding", lit("targetDate"), v("d", "string"))),
      when(atom("web_date_target_applied", lit(true)), "unknown"),
      when(atom("web_date_day_cell", v("c", "nodeId"))),
      when(atom("matches_query", v("c", "nodeId"), v("d", "string"))),
      when(atom("node_attr", v("c", "nodeId"), lit("selected"), lit(true)), "unknown"),
      ...WIDGET_GUARDS(v("c", "nodeId"))
    ],
    "click",
    v("c", "nodeId"),
    "read_only",
    { supportCount: 24, specificity: 10 }
  ),
  transitionRule(
    "web.trans.date-select-start-day-cell",
    "Select calendar day cell matching startDate inside an open date picker grid",
    [
      when(atom("input_binding", lit("startDate"), v("d", "string"))),
      when(atom("web_date_start_applied", lit(true)), "unknown"),
      when(atom("web_date_day_cell", v("c", "nodeId"))),
      when(atom("matches_query", v("c", "nodeId"), v("d", "string"))),
      when(atom("node_attr", v("c", "nodeId"), lit("selected"), lit(true)), "unknown"),
      ...WIDGET_GUARDS(v("c", "nodeId"))
    ],
    "click",
    v("c", "nodeId"),
    "read_only",
    { supportCount: 24, specificity: 10 }
  ),
  transitionRule(
    "web.trans.date-select-end-day-cell",
    "Select calendar day cell matching endDate inside an open date picker grid",
    [
      when(atom("input_binding", lit("endDate"), v("d", "string"))),
      when(atom("web_date_end_applied", lit(true)), "unknown"),
      when(atom("web_date_day_cell", v("c", "nodeId"))),
      when(atom("matches_query", v("c", "nodeId"), v("d", "string"))),
      when(atom("node_attr", v("c", "nodeId"), lit("selected"), lit(true)), "unknown"),
      ...WIDGET_GUARDS(v("c", "nodeId"))
    ],
    "click",
    v("c", "nodeId"),
    "read_only",
    { supportCount: 23, specificity: 10 }
  ),
  transitionRule(
    "web.trans.date-open-target-trigger",
    "Open closed date picker trigger when targetDate is bound and no date input or calendar grid is visible",
    [
      when(atom("input_binding", lit("targetDate"), v("d", "string"))),
      when(atom("web_date_target_applied", lit(true)), "unknown"),
      when(atom("web_date_input", v("anyInput", "nodeId")), "unknown"),
      when(atom("web_date_grid", v("anyGrid", "nodeId")), "unknown"),
      when(atom("web_date_trigger", v("btn", "nodeId"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      ...WIDGET_GUARDS(v("btn", "nodeId"))
    ],
    "click",
    v("btn", "nodeId"),
    "read_only",
    { supportCount: 19, specificity: 8 }
  ),
  transitionRule(
    "web.trans.date-open-start-trigger",
    "Open closed date picker trigger when startDate is bound and no date input or calendar grid is visible",
    [
      when(atom("input_binding", lit("startDate"), v("d", "string"))),
      when(atom("web_date_start_applied", lit(true)), "unknown"),
      when(atom("web_date_input", v("anyInput", "nodeId")), "unknown"),
      when(atom("web_date_grid", v("anyGrid", "nodeId")), "unknown"),
      when(atom("web_date_trigger", v("btn", "nodeId"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      ...WIDGET_GUARDS(v("btn", "nodeId"))
    ],
    "click",
    v("btn", "nodeId"),
    "read_only",
    { supportCount: 19, specificity: 8 }
  ),
  transitionRule(
    "web.trans.date-open-end-trigger",
    "Open closed date picker trigger when endDate is bound and no date input or calendar grid is visible",
    [
      when(atom("input_binding", lit("endDate"), v("d", "string"))),
      when(atom("web_date_end_applied", lit(true)), "unknown"),
      when(atom("web_date_input", v("anyInput", "nodeId")), "unknown"),
      when(atom("web_date_grid", v("anyGrid", "nodeId")), "unknown"),
      when(atom("web_date_trigger", v("btn", "nodeId"))),
      when(atom("offers_action", v("btn", "nodeId"), lit("click"))),
      ...WIDGET_GUARDS(v("btn", "nodeId"))
    ],
    "click",
    v("btn", "nodeId"),
    "read_only",
    { supportCount: 18, specificity: 8 }
  )
];

export const WEB_L2_COMPOUND_WIDGET_RULES: readonly ConnectionRule[] = [
  ...WEB_L2_COMPOUND_WIDGET_FACT_RULES,
  ...WEB_L2_COMPOUND_WIDGET_TRANSITION_RULES
];
