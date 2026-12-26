import type { ConditionClause, FactRule } from "@fluxiq/contracts/connections";
import { atom, factRule, lit, v, when } from "./rule-builders";

function navViewStatePair(
  suffix: string,
  description: string,
  clauses: readonly ConditionClause[]
): readonly FactRule[] {
  return [
    factRule(
      `web.fact.view-state-nav-cat-${suffix}`,
      `${description} (derives navCategory view_state)`,
      0,
      [when(atom("input_binding", lit("navCategory"), v("cat", "string"))), ...clauses],
      atom("view_state", v("cat", "string"))
    ),
    factRule(
      `web.fact.view-state-nav-slug-${suffix}`,
      `${description} (derives targetSection view_state)`,
      0,
      [
        when(atom("input_binding", lit("navCategory"), v("cat", "string"))),
        when(atom("input_binding", lit("targetSection"), v("slug", "string"))),
        ...clauses
      ],
      atom("view_state", v("slug", "string"))
    )
  ];
}

function buildNavActiveViewStateRules(): readonly FactRule[] {
  const rules: FactRule[] = [];
  for (const kind of ["link", "tab", "button", "menuitem", "option", "treeitem"] as const) {
    for (const stateAttr of ["current", "selected", "pressed"] as const) {
      rules.push(
        ...navViewStatePair(
          `${kind}-${stateAttr}`,
          `Detect active nav section from ${stateAttr} ${kind} matching navCategory`,
          [
            when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit(kind))),
            when(atom("node_attr", v("c", "nodeId"), lit(stateAttr), lit(true))),
            when(atom("matches_query", v("c", "nodeId"), v("cat", "string")))
          ]
        )
      );
    }
  }
  rules.push(
    ...navViewStatePair(
      "h1",
      "Detect active nav section from primary heading matching navCategory",
      [
        when(atom("node_attr", v("h", "nodeId"), lit("kind"), lit("h1"))),
        when(atom("matches_query", v("h", "nodeId"), v("cat", "string")))
      ]
    ),
    ...navViewStatePair(
      "title",
      "Detect active nav section from page title context matching navCategory",
      [when(atom("context_matches", lit("title"), v("cat", "string")))]
    ),
    ...navViewStatePair(
      "url",
      "Detect active nav section from page URL context matching navCategory",
      [when(atom("context_matches", lit("url"), v("cat", "string")))]
    )
  );
  return rules;
}

function buildSortedResultsViewStateRules(): readonly FactRule[] {
  const rules: FactRule[] = [];
  for (const kind of ["select", "combobox"] as const) {
    rules.push(
      factRule(
        `web.fact.view-state-sorted-${kind}-value`,
        `Detect sorted_results when ${kind} value matches sortOption`,
        0,
        [
          when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
          when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit(kind))),
          when(atom("matches_query", v("sel", "nodeId"), lit("value"), v("opt", "string")))
        ],
        atom("view_state", lit("sorted_results"))
      )
    );
  }
  for (const kind of ["option", "menuitem", "tab", "link", "button", "clickable"] as const) {
    for (const stateAttr of ["selected", "current", "pressed"] as const) {
      rules.push(
        factRule(
          `web.fact.view-state-sorted-${kind}-${stateAttr}`,
          `Detect sorted_results when ${stateAttr} ${kind} matches sortOption`,
          0,
          [
            when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
            when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit(kind))),
            when(atom("node_attr", v("c", "nodeId"), lit(stateAttr), lit(true))),
            when(atom("matches_query", v("c", "nodeId"), v("opt", "string")))
          ],
          atom("view_state", lit("sorted_results"))
        )
      );
    }
  }
  rules.push(
    factRule(
      "web.fact.view-state-sorted-button-closed",
      "Detect sorted_results when a closed dropdown trigger button outside repeating records displays sortOption",
      0,
      [
        when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
        when(atom("node_attr", v("b", "nodeId"), lit("kind"), lit("button"))),
        when(atom("node_attr", v("b", "nodeId"), lit("closed"), lit(true))),
        when(atom("matches_query", v("b", "nodeId"), v("opt", "string"))),
        when(atom("record_owner", v("b", "nodeId"), v("grp", "nodeId")), "unknown")
      ],
      atom("view_state", lit("sorted_results"))
    ),
    factRule(
      "web.fact.view-state-sorted-button-sort-control",
      "Detect sorted_results when a non-open sort_control trigger button outside repeating records displays sortOption",
      0,
      [
        when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
        when(atom("node_attr", v("b", "nodeId"), lit("kind"), lit("button"))),
        when(atom("phrase_concept", v("b", "nodeId"), lit("sort_control"), lit("neutral"))),
        when(atom("phrase_concept", v("b", "nodeId"), lit("sort_control"), lit("negative")), "unknown"),
        when(atom("node_attr", v("b", "nodeId"), lit("open"), lit(true)), "unknown"),
        when(atom("matches_query", v("b", "nodeId"), v("opt", "string"))),
        when(atom("record_owner", v("b", "nodeId"), v("grp", "nodeId")), "unknown")
      ],
      atom("view_state", lit("sorted_results"))
    ),
    factRule(
      "web.fact.sort-control-mismatch-select-options",
      "Detect sort control mismatch when a select whose options match sortOption still shows a different value",
      0,
      [
        when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
        when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit("select"))),
        when(atom("matches_query", v("sel", "nodeId"), lit("options"), v("opt", "string"))),
        when(atom("matches_query", v("sel", "nodeId"), lit("value"), v("opt", "string")), "unknown")
      ],
      atom("web_sort_control_mismatch", lit(true))
    ),
    factRule(
      "web.fact.sort-control-mismatch-combobox",
      "Detect sort control mismatch when a sort combobox still shows a different value than sortOption",
      0,
      [
        when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
        when(atom("node_attr", v("cb", "nodeId"), lit("kind"), lit("combobox"))),
        when(atom("phrase_concept", v("cb", "nodeId"), lit("sort_control"), lit("neutral"))),
        when(atom("phrase_concept", v("cb", "nodeId"), lit("sort_control"), lit("negative")), "unknown"),
        when(atom("matches_query", v("cb", "nodeId"), lit("value"), v("opt", "string")), "unknown")
      ],
      atom("web_sort_control_mismatch", lit(true))
    ),
    factRule(
      "web.fact.view-state-sorted-url-sort-param",
      "Detect sorted_results when sortOption matches URL context carrying sort= (stays stratum 0 for L1 view_state consumers)",
      0,
      [
        when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
        when(atom("context_matches", lit("url"), lit("sort="))),
        when(atom("context_matches", lit("url"), v("opt", "string")))
      ],
      atom("view_state", lit("sorted_results"))
    ),
    factRule(
      "web.fact.view-state-sorted-url-order-param",
      "Detect sorted_results when sortOption matches URL context carrying order= (stays stratum 0 for L1 view_state consumers)",
      0,
      [
        when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
        when(atom("context_matches", lit("url"), lit("order="))),
        when(atom("context_matches", lit("url"), v("opt", "string")))
      ],
      atom("view_state", lit("sorted_results"))
    )
  );
  return rules;
}

function buildTargetQueryActiveRules(): readonly FactRule[] {
  const rules: FactRule[] = [];
  for (const kind of ["link", "tab", "button"] as const) {
    for (const stateAttr of ["current", "selected", "pressed"] as const) {
      rules.push(
        factRule(
          `web.fact.target-query-active-${kind}-${stateAttr}`,
          `Detect active targetQuery from ${stateAttr} ${kind}`,
          0,
          [
            when(atom("input_binding", lit("targetQuery"), v("q", "string"))),
            when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit(kind))),
            when(atom("node_attr", v("c", "nodeId"), lit(stateAttr), lit(true))),
            when(atom("matches_query", v("c", "nodeId"), v("q", "string")))
          ],
          atom("web_target_query_active", lit(true))
        )
      );
    }
  }
  rules.push(
    factRule(
      "web.fact.target-query-active-h1",
      "Detect active targetQuery from primary heading",
      0,
      [
        when(atom("input_binding", lit("targetQuery"), v("q", "string"))),
        when(atom("node_attr", v("h", "nodeId"), lit("kind"), lit("h1"))),
        when(atom("matches_query", v("h", "nodeId"), v("q", "string")))
      ],
      atom("web_target_query_active", lit(true))
    ),
    factRule(
      "web.fact.target-query-active-title",
      "Detect active targetQuery from page title context",
      0,
      [
        when(atom("input_binding", lit("targetQuery"), v("q", "string"))),
        when(atom("context_matches", lit("title"), v("q", "string")))
      ],
      atom("web_target_query_active", lit(true))
    ),
    factRule(
      "web.fact.target-query-active-url",
      "Detect active targetQuery from page URL context",
      0,
      [
        when(atom("input_binding", lit("targetQuery"), v("q", "string"))),
        when(atom("context_matches", lit("url"), v("q", "string")))
      ],
      atom("web_target_query_active", lit(true))
    )
  );
  return rules;
}

function buildFilteredResultsViewStateRules(): readonly FactRule[] {
  const rules: FactRule[] = [];
  for (const kind of ["select", "combobox"] as const) {
    rules.push(
      factRule(
        `web.fact.view-state-filtered-${kind}-value`,
        `Detect filtered_results when ${kind} value matches filterOption`,
        0,
        [
          when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
          when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit(kind))),
          when(atom("matches_query", v("sel", "nodeId"), lit("value"), v("opt", "string")))
        ],
        atom("view_state", lit("filtered_results"))
      )
    );
  }
  for (const kind of ["checkbox", "radio"] as const) {
    rules.push(
      factRule(
        `web.fact.view-state-filtered-${kind}-checked`,
        `Detect filtered_results when checked ${kind} matches filterOption`,
        0,
        [
          when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
          when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit(kind))),
          when(atom("node_attr", v("c", "nodeId"), lit("checked"), lit(true))),
          when(atom("matches_query", v("c", "nodeId"), v("opt", "string")))
        ],
        atom("view_state", lit("filtered_results"))
      )
    );
  }
  for (const kind of ["option", "menuitem", "tab", "link", "button"] as const) {
    for (const stateAttr of ["selected", "current", "pressed"] as const) {
      rules.push(
        factRule(
          `web.fact.view-state-filtered-${kind}-${stateAttr}`,
          `Detect filtered_results when ${stateAttr} ${kind} matches filterOption`,
          0,
          [
            when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
            when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit(kind))),
            when(atom("node_attr", v("c", "nodeId"), lit(stateAttr), lit(true))),
            when(atom("matches_query", v("c", "nodeId"), v("opt", "string")))
          ],
          atom("view_state", lit("filtered_results"))
        )
      );
    }
  }
  rules.push(
    factRule(
      "web.fact.view-state-filtered-h1",
      "Detect filtered_results when primary heading matches filterOption",
      0,
      [
        when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
        when(atom("node_attr", v("h", "nodeId"), lit("kind"), lit("h1"))),
        when(atom("matches_query", v("h", "nodeId"), v("opt", "string")))
      ],
      atom("view_state", lit("filtered_results"))
    )
  );
  for (const cue of ["filter", "category", "tag", "topic", "type", "state", "facet", "lang", "language", "status"] as const) {
    rules.push(
      factRule(
        `web.fact.view-state-filtered-url-${cue}`,
        `Detect filtered_results when URL context carries ${cue} and matches filterOption`,
        0,
        [
          when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
          when(atom("context_matches", lit("url"), lit(cue))),
          when(atom("context_matches", lit("url"), v("opt", "string")))
        ],
        atom("view_state", lit("filtered_results"))
      )
    );
  }
  return rules;
}

/**
 * Stratum-0 view-state completion FactRules detecting `search_results`, active nav sections,
 * `sorted_results`, and `filtered_results` across real-world URL/title/heading/state patterns without site specifics.
 */
export const WEB_L2_VIEW_STATE_FACT_RULES: readonly FactRule[] = [
  factRule(
    "web.fact.view-state-search-results-url-search",
    "Detect search_results when URL context indicates search and matches searchQuery",
    0,
    [
      when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
      when(atom("context_matches", lit("url"), lit("search"))),
      when(atom("context_matches", lit("url"), v("q", "string")))
    ],
    atom("view_state", lit("search_results"))
  ),
  factRule(
    "web.fact.view-state-search-results-url-query-param",
    "Detect search_results when URL context carries query= and matches searchQuery",
    0,
    [
      when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
      when(atom("context_matches", lit("url"), lit("query="))),
      when(atom("context_matches", lit("url"), v("q", "string")))
    ],
    atom("view_state", lit("search_results"))
  ),
  factRule(
    "web.fact.view-state-search-results-url-q-param",
    "Detect search_results when URL context carries q= and matches searchQuery",
    0,
    [
      when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
      when(atom("context_matches", lit("url"), lit("q="))),
      when(atom("context_matches", lit("url"), v("q", "string")))
    ],
    atom("view_state", lit("search_results"))
  ),
  factRule(
    "web.fact.view-state-search-results-title",
    "Detect search_results when page title context matches searchQuery (including direct article redirects)",
    0,
    [
      when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
      when(atom("context_matches", lit("title"), v("q", "string")))
    ],
    atom("view_state", lit("search_results"))
  ),
  factRule(
    "web.fact.view-state-search-results-h1",
    "Detect search_results when primary heading matches searchQuery",
    0,
    [
      when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
      when(atom("node_attr", v("h", "nodeId"), lit("kind"), lit("h1"))),
      when(atom("matches_query", v("h", "nodeId"), v("q", "string")))
    ],
    atom("view_state", lit("search_results"))
  ),
  factRule(
    "web.fact.empty-search-results",
    "Detect empty search results from non-clickable zero-results text",
    0,
    [
      when(atom("phrase_concept", v("n", "nodeId"), lit("empty_search_results"), lit("neutral"))),
      when(atom("offers_action", v("n", "nodeId"), lit("click")), "unknown")
    ],
    atom("web_empty_search_results", lit(true))
  ),
  ...buildNavActiveViewStateRules(),
  ...buildSortedResultsViewStateRules(),
  ...buildFilteredResultsViewStateRules(),
  ...buildTargetQueryActiveRules()
];
