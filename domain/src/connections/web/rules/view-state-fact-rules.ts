import type { ConditionClause, FactRule } from "@fluxiq/contracts/connections";
import { atom, factRule, lit, v, when } from "./rule-builders";
import { WEB_L2_SORTED_RESULTS_FACT_RULES } from "./view-state-sort-rules";

export { WEB_L2_SORTED_RESULTS_FACT_RULES } from "./view-state-sort-rules";

const PENDING_APPLY_GUARD = when(atom("web_in_pending_apply_overlay", v("c", "nodeId")), "unknown");

function buildPendingApplyOverlayFactRules(): readonly FactRule[] {
  const btn = v("btn", "nodeId");
  const ov = v("ov", "nodeId");
  const commonBtnGuards: readonly ConditionClause[] = [
    when(atom("web_raw_overlay_root", ov)),
    when(atom("ancestor_of", btn, ov)),
    when(atom("node_attr", btn, lit("kind"), lit("button"))),
    when(atom("node_attr", btn, lit("closed"), lit(true)), "unknown"),
    when(atom("node_attr", btn, lit("selected"), lit(true)), "unknown"),
    when(atom("node_attr", btn, lit("current"), lit(true)), "unknown"),
    when(atom("node_attr", btn, lit("pressed"), lit(true)), "unknown"),
    when(atom("node_attr", btn, lit("coveredBy"), v("cov", "nodeId")), "unknown"),
    when(atom("node_attr", btn, lit("covered"), lit(true)), "unknown"),
    when(atom("node_attr", btn, lit("disabled"), lit(true)), "unknown"),
    when(atom("node_attr", btn, lit("readonly"), lit(true)), "unknown"),
    when(atom("node_attr", btn, lit("unavailable"), lit(true)), "unknown"),
    when(atom("web_in_extractable_record", btn), "unknown"),
    when(atom("phrase_concept", btn, lit("dismiss_control"), lit("neutral")), "unknown"),
    when(atom("phrase_concept", btn, lit("clear_filters"), lit("neutral")), "unknown"),
    when(atom("phrase_concept", btn, lit("cookie_reject"), lit("negative")), "unknown"),
    when(atom("phrase_concept", btn, lit("cookie_accept"), lit("positive")), "unknown"),
    when(atom("phrase_concept", btn, lit("confirm_order"), lit("positive")), "unknown"),
    when(atom("phrase_concept", btn, lit("delete_permanent"), lit("negative")), "unknown"),
    when(atom("phrase_concept", btn, lit("publish_content"), lit("neutral")), "unknown"),
    when(atom("offers_action", btn, lit("click")))
  ];
  const commitMatchers = [
    [
      "apply-filter",
      [
        when(atom("phrase_concept", btn, lit("apply_filter"), lit("positive"))),
        when(atom("node_attr", btn, lit("text"), lit("Filter")), "unknown"),
        when(atom("node_attr", btn, lit("text"), lit("Filters")), "unknown")
      ]
    ] as const,
    ["view-results", [when(atom("matches_query", btn, lit("view results")))]] as const,
    ["done", [when(atom("matches_query", btn, lit("done")))]] as const,
    ["update", [when(atom("matches_query", btn, lit("update")))]] as const
  ];

  return [
    ...commitMatchers.map(([slug, matchClauses]) =>
      factRule(
        `web.fact.overlay-has-apply-button-${slug}`,
        `Mark raw overlay root hosting a visible uncovered ${slug} commit button (stratum 1)`,
        1,
        [...commonBtnGuards, ...matchClauses],
        atom("web_overlay_has_apply_button", ov)
      )
    ),
    factRule(
      "web.fact.in-pending-apply-overlay",
      "Mark control inside a goal-control overlay with a visible uncovered Apply/Show Results/View Results/Done/Update button (stratum 2)",
      2,
      [
        when(atom("web_goal_control_overlay", ov)),
        when(atom("web_overlay_has_apply_button", ov)),
        when(atom("ancestor_of", v("c", "nodeId"), ov))
      ],
      atom("web_in_pending_apply_overlay", v("c", "nodeId"))
    )
  ];
}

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
        `Detect filtered_results when checked ${kind} matches filterOption outside pending-apply overlays (stratum 3)`,
        3,
        [
          when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
          when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit(kind))),
          when(atom("node_attr", v("c", "nodeId"), lit("checked"), lit(true))),
          when(atom("matches_query", v("c", "nodeId"), v("opt", "string"))),
          PENDING_APPLY_GUARD
        ],
        atom("view_state", lit("filtered_results"))
      )
    );
  }
  for (const kind of ["option", "menuitem", "tab", "link", "button"] as const) {
    for (const stateAttr of ["selected", "current", "pressed"] as const) {
      const deferPendingApply =
        (stateAttr === "selected" && (kind === "option" || kind === "menuitem" || kind === "button")) ||
        (stateAttr === "pressed" && kind === "button");
      rules.push(
        factRule(
          `web.fact.view-state-filtered-${kind}-${stateAttr}`,
          deferPendingApply
            ? `Detect filtered_results when ${stateAttr} ${kind} matches filterOption outside pending-apply overlays (stratum 3)`
            : `Detect filtered_results when ${stateAttr} ${kind} matches filterOption`,
          deferPendingApply ? 3 : 0,
          [
            when(atom("input_binding", lit("filterOption"), v("opt", "string"))),
            when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit(kind))),
            when(atom("node_attr", v("c", "nodeId"), lit(stateAttr), lit(true))),
            when(atom("matches_query", v("c", "nodeId"), v("opt", "string"))),
            ...(deferPendingApply ? [PENDING_APPLY_GUARD] : [])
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

function buildSearchResultsViewStateRules(): readonly FactRule[] {
  const rules: FactRule[] = [];
  for (const [slug, param] of [
    ["s", "s="],
    ["k", "k="],
    ["keyword", "keyword="],
    ["keywords", "keywords="],
    ["term", "term="],
    ["terms", "terms="],
    ["find", "find="],
    ["text", "text="]
  ] as const) {
    rules.push(
      factRule(
        `web.fact.view-state-search-results-url-${slug}-param`,
        `Detect search_results when URL context carries ${param} and matches searchQuery`,
        0,
        [
          when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
          when(atom("context_matches", lit("url"), lit(param))),
          when(atom("context_matches", lit("url"), v("q", "string")))
        ],
        atom("view_state", lit("search_results"))
      )
    );
  }
  for (const [suffix, fieldKind] of [
    ["search-field", "field[search]"],
    ["text-field", "field"]
  ] as const) {
    const fieldClauses: readonly ConditionClause[] = [
      when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
      when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit(fieldKind))),
      when(atom("matches_query", v("f", "nodeId"), lit("value"), v("q", "string"))),
      when(atom("offers_action", v("list", "nodeId"), lit("read_list")))
    ];
    rules.push(
      factRule(
        `web.fact.view-state-search-results-instant-${suffix}-list`,
        `Detect instant-search SPA search_results when ${fieldKind} holds searchQuery and extractable read_list matches it`,
        0,
        [...fieldClauses, when(atom("matches_query", v("list", "nodeId"), v("q", "string")))],
        atom("view_state", lit("search_results"))
      ),
      factRule(
        `web.fact.view-state-search-results-instant-${suffix}-list-child`,
        `Detect instant-search SPA search_results when ${fieldKind} holds searchQuery and a direct child of read_list matches it`,
        0,
        [
          ...fieldClauses,
          when(atom("child_of", v("item", "nodeId"), v("list", "nodeId"))),
          when(atom("matches_query", v("item", "nodeId"), v("q", "string")))
        ],
        atom("view_state", lit("search_results"))
      ),
      factRule(
        `web.fact.view-state-search-results-instant-${suffix}-list-grandchild`,
        `Detect instant-search SPA search_results when ${fieldKind} holds searchQuery and a depth-2 item inside read_list matches it`,
        0,
        [
          ...fieldClauses,
          when(atom("child_of", v("row", "nodeId"), v("list", "nodeId"))),
          when(atom("child_of", v("item", "nodeId"), v("row", "nodeId"))),
          when(atom("matches_query", v("item", "nodeId"), v("q", "string")))
        ],
        atom("view_state", lit("search_results"))
      ),
      factRule(
        `web.fact.view-state-search-results-instant-${suffix}-list-record`,
        `Detect instant-search SPA search_results when ${fieldKind} holds searchQuery and a repeating record under read_list matches it`,
        0,
        [
          ...fieldClauses,
          when(atom("repeating_group", v("list", "nodeId"), v("grp", "nodeId"), v("w", "string"))),
          when(atom("record_owner", v("item", "nodeId"), v("grp", "nodeId"))),
          when(atom("matches_query", v("item", "nodeId"), v("q", "string")))
        ],
        atom("view_state", lit("search_results"))
      ),
      factRule(
        `web.fact.view-state-search-results-instant-${suffix}-list-nested-record`,
        `Detect instant-search SPA search_results when ${fieldKind} holds searchQuery and a nested repeating record under read_list matches it`,
        0,
        [
          ...fieldClauses,
          when(atom("child_of", v("inner", "nodeId"), v("list", "nodeId"))),
          when(atom("repeating_group", v("inner", "nodeId"), v("grp", "nodeId"), v("w", "string"))),
          when(atom("record_owner", v("item", "nodeId"), v("grp", "nodeId"))),
          when(atom("matches_query", v("item", "nodeId"), v("q", "string")))
        ],
        atom("view_state", lit("search_results"))
      )
    );
  }
  return rules;
}

const SEARCH_RESULTS_URL_CUES = [
  ["query-mark", "?"],
  ["search", "search"],
  ["find", "find"],
  ["results", "results"],
  ["jobs", "jobs"],
  ["shop", "shop"],
  ["collections", "collections"],
  ["products", "products"],
  ["catalog", "catalog"],
  ["browse", "browse"],
  ["category", "category"],
  ["listings", "listings"],
  ["s-param", "s="],
  ["q-param", "q="]
] as const;

const SEARCH_RESULTS_EXPLICIT_CUES = [
  ["search", "search"],
  ["results-for", "results for"],
  ["showing", "showing"]
] as const;

function buildSearchTitleAndH1ViewStateRules(): readonly FactRule[] {
  const rules: FactRule[] = [];
  for (const [slug, urlCue] of SEARCH_RESULTS_URL_CUES) {
    rules.push(
      factRule(
        `web.fact.view-state-search-results-title-url-${slug}`,
        `Detect search_results when page title matches searchQuery on a URL carrying '${urlCue}'`,
        0,
        [
          when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
          when(atom("context_matches", lit("url"), lit(urlCue))),
          when(atom("context_matches", lit("title"), v("q", "string")))
        ],
        atom("view_state", lit("search_results"))
      ),
      factRule(
        `web.fact.view-state-search-results-h1-url-${slug}`,
        `Detect search_results when primary heading matches searchQuery on a URL carrying '${urlCue}'`,
        0,
        [
          when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
          when(atom("context_matches", lit("url"), lit(urlCue))),
          when(atom("node_attr", v("h", "nodeId"), lit("kind"), lit("h1"))),
          when(atom("matches_query", v("h", "nodeId"), v("q", "string")))
        ],
        atom("view_state", lit("search_results"))
      )
    );
  }
  for (const [slug, cue] of SEARCH_RESULTS_EXPLICIT_CUES) {
    rules.push(
      factRule(
        `web.fact.view-state-search-results-title-cue-${slug}`,
        `Detect search_results when page title carries '${cue}' and matches searchQuery`,
        0,
        [
          when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
          when(atom("context_matches", lit("title"), lit(cue))),
          when(atom("context_matches", lit("title"), v("q", "string")))
        ],
        atom("view_state", lit("search_results"))
      ),
      factRule(
        `web.fact.view-state-search-results-h1-cue-${slug}`,
        `Detect search_results when primary heading carries '${cue}' and matches searchQuery`,
        0,
        [
          when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
          when(atom("node_attr", v("h", "nodeId"), lit("kind"), lit("h1"))),
          when(atom("matches_query", v("h", "nodeId"), lit(cue))),
          when(atom("matches_query", v("h", "nodeId"), v("q", "string")))
        ],
        atom("view_state", lit("search_results"))
      )
    );
  }
  rules.push(
    factRule(
      "web.fact.view-state-search-results-title-query-entered",
      "Detect search_results when a search field holds searchQuery and page title matches it (stratum 2)",
      2,
      [
        when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
        when(atom("web_search_query_entered", lit(true))),
        when(atom("context_matches", lit("title"), v("q", "string")))
      ],
      atom("view_state", lit("search_results"))
    ),
    factRule(
      "web.fact.view-state-search-results-h1-query-entered",
      "Detect search_results when a search field holds searchQuery and primary heading matches it (stratum 2)",
      2,
      [
        when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
        when(atom("web_search_query_entered", lit(true))),
        when(atom("node_attr", v("h", "nodeId"), lit("kind"), lit("h1"))),
        when(atom("matches_query", v("h", "nodeId"), v("q", "string")))
      ],
      atom("view_state", lit("search_results"))
    )
  );
  return rules;
}

/**
 * Stratum-0 view-state completion FactRules detecting `search_results`, active nav sections,
 * `sorted_results`, and `filtered_results` across real-world URL/title/heading/state patterns without site specifics.
 */
export const WEB_L2_VIEW_STATE_FACT_RULES: readonly FactRule[] = [
  factRule(
    "web.fact.view-state-search-results-url-search",
    "Detect search_results when a /search/ URL carries query parameters matching searchQuery (excludes empty /search/ landing pages)",
    0,
    [
      when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
      when(atom("context_matches", lit("url"), lit("search"))),
      when(atom("context_matches", lit("url"), lit("?"))),
      when(atom("context_matches", lit("url"), lit("="))),
      when(atom("context_matches", lit("url"), v("q", "string")))
    ],
    atom("view_state", lit("search_results"))
  ),
  ...([
    ["search-field", "field[search]"],
    ["text-field", "field"]
  ] as const).map(([suffix, fieldKind]) =>
    factRule(
      `web.fact.view-state-search-results-url-search-${suffix}`,
      `Detect search_results on path-based /search/ URLs when ${fieldKind} actively holds searchQuery`,
      0,
      [
        when(atom("input_binding", lit("searchQuery"), v("q", "string"))),
        when(atom("context_matches", lit("url"), lit("search"))),
        when(atom("context_matches", lit("url"), v("q", "string"))),
        when(atom("node_attr", v("f", "nodeId"), lit("kind"), lit(fieldKind))),
        when(atom("matches_query", v("f", "nodeId"), lit("value"), v("q", "string")))
      ],
      atom("view_state", lit("search_results"))
    )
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
  ...buildSearchResultsViewStateRules(),
  ...buildSearchTitleAndH1ViewStateRules(),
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
  ...buildPendingApplyOverlayFactRules(),
  ...buildNavActiveViewStateRules(),
  ...WEB_L2_SORTED_RESULTS_FACT_RULES,
  ...buildFilteredResultsViewStateRules(),
  ...buildTargetQueryActiveRules()
];
