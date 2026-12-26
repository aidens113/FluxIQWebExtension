import type { FactRule } from "@fluxiq/contracts/connections";
import { atom, factRule, lit, v, when } from "./rule-builders";

const PENDING_APPLY_GUARD = when(atom("web_in_pending_apply_overlay", v("c", "nodeId")), "unknown");

const SORT_PARAM_PREFIXES = [
  "sort_by", "sort", "order", "orderby", "sortby", "sortorder", "sort_order", "sortkey", "s"
] as const;

const PRICE_DESC_URL_MARKERS = [
  "orderby=price-desc", "orderby=price-descending", "sort_by=price-descending", "sort_by=price-desc",
  "sort=price-descending", "sort=price-desc", "order=price-descending", "order=price-desc",
  "order=desc", "sort.direction=desc", "dir=desc", "product_list_dir=desc"
] as const;

const CURRENCY_ARROW_ASC_VALUES = [
  "$ → $$$$", "$ -> $$$$", "$-$$$$", "$ - $$$$", "$→$$$$", "$->$$$$",
  "$ → $$$", "$ -> $$$", "$-$$$", "$ - $$$", "$→$$$", "$->$$$"
] as const;

const CURRENCY_ARROW_DESC_VALUES = [
  "$$$$ → $", "$$$$ -> $", "$$$$-$", "$$$$ - $", "$$$$→$", "$$$$->$",
  "$$$ → $", "$$$ -> $", "$$$-$", "$$$ - $", "$$$→$", "$$$->$"
] as const;

const GOAL_SORT_OPTIONS_BY_INTENT = {
  price_asc: [
    "Price: Low to High", "Price low to high", "Price: low to high", "price: low to high", "price low to high",
    "Price, low to high", "Price, Low to High", "Price (low to high)", "Price (Low to High)",
    "Price - Low to High", "Price: Low-to-High", "Price: Lowest to Highest",
    "Lowest price", "lowest price", "Lowest Price", "Price: Lowest first",
    "Price ascending", "price ascending", "Price: Ascending", "Price asc", "price asc",
    "$ → $$$$", "$ -> $$$$", "$-$$$$"
  ],
  price_desc: [
    "Price: High to Low", "Price high to low", "Price: high to low", "price: high to low", "price high to low",
    "Price, high to low", "Price, High to Low", "Price (high to low)", "Price (High to Low)",
    "Price - High to Low", "Price: High-to-Low", "Price: Highest to Lowest",
    "Highest price", "highest price", "Highest Price", "Price: Highest first",
    "Price descending", "price descending", "Price: Descending", "Price desc", "price desc",
    "$$$$ → $", "$$$$ -> $", "$$$$-$"
  ],
  newest: [
    "Newest", "newest", "Newest first", "Newest arrivals", "Date", "date",
    "Date: New to Old", "Date, new to old", "Date: new to old", "Date descending",
    "Most recent", "Most Recent", "most recent", "Latest", "latest", "Recent", "recent", "New", "new"
  ],
  popular: [
    "Best selling", "Best Selling", "best selling", "Best sellers", "Best Sellers", "best sellers",
    "Bestselling", "bestselling", "Most popular", "Most Popular", "most popular",
    "Popular", "popular", "Popularity", "popularity"
  ],
  title_asc: [
    "Alphabetically, A-Z", "Alphabetically: A-Z", "Alphabetically A-Z", "Alphabetical", "Alphabetical (A-Z)",
    "A-Z", "A to Z", "A → Z", "A -> Z",
    "Title: A to Z", "Title: A-Z", "Title ascending", "Title: Ascending",
    "Name: A to Z", "Name: A-Z", "Name ascending"
  ],
  title_desc: [
    "Alphabetically, Z-A", "Alphabetically: Z-A", "Alphabetically Z-A", "Alphabetical (Z-A)",
    "Z-A", "Z to A", "Z → A", "Z -> A",
    "Title: Z to A", "Title: Z-A", "Title descending", "Title: Descending",
    "Name: Z to A", "Name: Z-A", "Name descending"
  ]
} as const;

const OTHER_NON_PRICE_SORT_OPTIONS = [
  "Relevance", "relevance", "Best match", "Best Match", "Featured", "featured",
  "Recommended", "recommended", "Rating", "rating", "Top rated", "Top Rated",
  "Highest rated", "Highest Rated", "Customer rating", "Default",
  "Oldest", "oldest", "Date, old to new", "Date: old to new"
] as const;

function slugify(raw: string): string {
  return raw
    .replace(/→/g, "to")
    .replace(/->/g, "to")
    .replace(/\$/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildCanonicalSortIntentRules(): readonly FactRule[] {
  const rules: FactRule[] = [];

  for (const marker of PRICE_DESC_URL_MARKERS) {
    rules.push(
      factRule(
        `web.fact.url-has-price-desc-${slugify(marker)}`,
        `Mark URL carrying descending price marker '${marker}' so bare orderby=price never false-matches ascending`,
        0,
        [when(atom("context_matches", lit("url"), lit(marker)))],
        atom("web_url_has_price_desc", lit(true))
      )
    );
  }

  // Note: core normalizeContextText folds '_' and '-' to spaces, so '-asc' covers '_asc' and '-desc' covers '_desc'.
  const urlIntentPatterns: readonly {
    readonly intent: string;
    readonly patterns: readonly string[];
  }[] = [
    {
      intent: "price_asc",
      patterns: SORT_PARAM_PREFIXES.flatMap((p) => [`${p}=price-ascending`, `${p}=price-asc`])
    },
    {
      intent: "price_desc",
      patterns: SORT_PARAM_PREFIXES.flatMap((p) => [`${p}=price-descending`, `${p}=price-desc`])
    },
    {
      intent: "newest",
      patterns: [
        "sort_by=created-descending",
        "sort_by=date-descending",
        "sort_by=newest",
        "orderby=date",
        "orderby=newest"
      ]
    },
    {
      intent: "popular",
      patterns: ["sort_by=best-selling", "sort_by=popular", "orderby=popularity"]
    },
    {
      intent: "title_asc",
      patterns: [
        "sort_by=title-ascending",
        "sort_by=title-asc",
        "sort=title-ascending",
        "sort=title-asc",
        "orderby=title-asc"
      ]
    },
    {
      intent: "title_desc",
      patterns: [
        "sort_by=title-descending",
        "sort_by=title-desc",
        "sort=title-descending",
        "sort=title-desc",
        "orderby=title-desc"
      ]
    }
  ];

  for (const { intent, patterns } of urlIntentPatterns) {
    for (const pattern of patterns) {
      rules.push(
        factRule(
          `web.fact.sort-intent-url-${intent}-${slugify(pattern)}`,
          `Derive observed sort intent '${intent}' when URL matches canonical pattern '${pattern}'`,
          1,
          [when(atom("context_matches", lit("url"), lit(pattern)))],
          atom("web_sort_intent_observed", lit(intent))
        )
      );
    }
  }

  // WooCommerce bare ?orderby=price means ascending only when no descending price marker is present.
  rules.push(
    factRule(
      "web.fact.sort-intent-url-woo-orderby-price-asc",
      "Derive observed sort intent 'price_asc' for WooCommerce orderby=price when no descending price marker is present",
      1,
      [
        when(atom("context_matches", lit("url"), lit("orderby=price"))),
        when(atom("web_url_has_price_desc", lit(true)), "unknown")
      ],
      atom("web_sort_intent_observed", lit("price_asc"))
    ),
    factRule(
      "web.fact.sort-intent-url-magento-price-asc",
      "Derive observed sort intent 'price_asc' for Magento product_list_order=price with product_list_dir=asc",
      1,
      [
        when(atom("context_matches", lit("url"), lit("product_list_order=price"))),
        when(atom("context_matches", lit("url"), lit("product_list_dir=asc"))),
        when(atom("web_url_has_price_desc", lit(true)), "unknown")
      ],
      atom("web_sort_intent_observed", lit("price_asc"))
    ),
    factRule(
      "web.fact.sort-intent-url-magento-price-desc",
      "Derive observed sort intent 'price_desc' for Magento product_list_order=price with product_list_dir=desc",
      1,
      [
        when(atom("context_matches", lit("url"), lit("product_list_order=price"))),
        when(atom("context_matches", lit("url"), lit("product_list_dir=desc")))
      ],
      atom("web_sort_intent_observed", lit("price_desc"))
    )
  );

  for (const kind of ["select", "combobox"] as const) {
    for (const [idx, value] of CURRENCY_ARROW_ASC_VALUES.entries()) {
      rules.push(
        factRule(
          `web.fact.sort-intent-${kind}-currency-asc-${String(idx)}`,
          `Derive observed sort intent 'price_asc' when ${kind} value is '${value}'`,
          1,
          [
            when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit(kind))),
            when(atom("node_attr", v("sel", "nodeId"), lit("value"), lit(value)))
          ],
          atom("web_sort_intent_observed", lit("price_asc"))
        )
      );
    }
    for (const [idx, value] of CURRENCY_ARROW_DESC_VALUES.entries()) {
      rules.push(
        factRule(
          `web.fact.sort-intent-${kind}-currency-desc-${String(idx)}`,
          `Derive observed sort intent 'price_desc' when ${kind} value is '${value}'`,
          1,
          [
            when(atom("node_attr", v("sel", "nodeId"), lit("kind"), lit(kind))),
            when(atom("node_attr", v("sel", "nodeId"), lit("value"), lit(value)))
          ],
          atom("web_sort_intent_observed", lit("price_desc"))
        )
      );
    }
  }

  for (const [intent, options] of Object.entries(GOAL_SORT_OPTIONS_BY_INTENT) as readonly [
    keyof typeof GOAL_SORT_OPTIONS_BY_INTENT,
    readonly string[]
  ][]) {
    for (const [idx, opt] of options.entries()) {
      rules.push(
        factRule(
          `web.fact.goal-sort-explicit-${intent}-${String(idx)}`,
          `Classify sortOption '${opt}' as canonical goal intent '${intent}'`,
          0,
          [when(atom("input_binding", lit("sortOption"), lit(opt)))],
          atom("web_goal_sort_explicit_intent", lit(intent))
        )
      );
      if (intent !== "price_asc" && intent !== "price_desc") {
        rules.push(
          factRule(
            `web.fact.goal-sort-non-price-${intent}-${String(idx)}`,
            `Mark sortOption '${opt}' as non-price so sortDirection fallback never false-matches price URLs`,
            0,
            [when(atom("input_binding", lit("sortOption"), lit(opt)))],
            atom("web_goal_sort_non_price", lit(true))
          )
        );
      }
    }
  }

  for (const [idx, opt] of OTHER_NON_PRICE_SORT_OPTIONS.entries()) {
    rules.push(
      factRule(
        `web.fact.goal-sort-non-price-other-${String(idx)}`,
        `Mark sortOption '${opt}' as non-price so sortDirection fallback never false-matches price URLs`,
        0,
        [when(atom("input_binding", lit("sortOption"), lit(opt)))],
        atom("web_goal_sort_non_price", lit(true))
      )
    );
  }

  rules.push(
    factRule(
      "web.fact.goal-sort-intent-explicit",
      "Promote explicit canonical goal sort intent to stratum 1",
      1,
      [when(atom("web_goal_sort_explicit_intent", v("intent", "string")))],
      atom("web_goal_sort_intent", v("intent", "string"))
    ),
    factRule(
      "web.fact.goal-sort-intent-dir-asc",
      "Infer goal sort intent 'price_asc' from sortDirection='asc' when sortOption is not explicitly non-price or descending price",
      1,
      [
        when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
        when(atom("input_binding", lit("sortDirection"), lit("asc"))),
        when(atom("web_goal_sort_non_price", lit(true)), "unknown"),
        when(atom("web_goal_sort_explicit_intent", lit("price_desc")), "unknown")
      ],
      atom("web_goal_sort_intent", lit("price_asc"))
    ),
    factRule(
      "web.fact.goal-sort-intent-dir-desc",
      "Infer goal sort intent 'price_desc' from sortDirection='desc' when sortOption is not explicitly non-price or ascending price",
      1,
      [
        when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
        when(atom("input_binding", lit("sortDirection"), lit("desc"))),
        when(atom("web_goal_sort_non_price", lit(true)), "unknown"),
        when(atom("web_goal_sort_explicit_intent", lit("price_asc")), "unknown")
      ],
      atom("web_goal_sort_intent", lit("price_desc"))
    ),
    factRule(
      "web.fact.view-state-sorted-canonical-intent",
      "Detect sorted_results when observed canonical storefront URL or currency-symbol select value matches goal sort intent (stratum 2)",
      2,
      [
        when(atom("web_sort_intent_observed", v("intent", "string"))),
        when(atom("web_goal_sort_intent", v("intent", "string")))
      ],
      atom("view_state", lit("sorted_results"))
    )
  );

  return rules;
}

/**
 * FactRules deriving `sorted_results`, `web_sort_control_mismatch`, and canonical
 * Shopify/WooCommerce/Magento URL and currency-symbol sort recognition.
 */
export const WEB_L2_SORTED_RESULTS_FACT_RULES: readonly FactRule[] = [
  ...(["select", "combobox"] as const).map((kind) =>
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
  ),
  factRule(
    "web.fact.view-state-sorted-combobox-text",
    "Detect sorted_results when a non-open combobox outside repeating records displays sortOption in its text/name",
    0,
    [
      when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
      when(atom("node_attr", v("cb", "nodeId"), lit("kind"), lit("combobox"))),
      when(atom("matches_query", v("cb", "nodeId"), v("opt", "string"))),
      when(atom("node_attr", v("cb", "nodeId"), lit("open"), lit(true)), "unknown"),
      when(atom("record_owner", v("cb", "nodeId"), v("grp", "nodeId")), "unknown")
    ],
    atom("view_state", lit("sorted_results"))
  ),
  ...(["option", "menuitem", "tab", "link", "button", "clickable"] as const).flatMap((kind) =>
    (["selected", "current", "pressed"] as const).map((stateAttr) => {
      const deferPendingApply =
        stateAttr === "selected" && (kind === "option" || kind === "menuitem" || kind === "button");
      return factRule(
        `web.fact.view-state-sorted-${kind}-${stateAttr}`,
        deferPendingApply
          ? `Detect sorted_results when ${stateAttr} ${kind} matches sortOption outside pending-apply overlays (stratum 3)`
          : `Detect sorted_results when ${stateAttr} ${kind} matches sortOption`,
        deferPendingApply ? 3 : 0,
        [
          when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
          when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit(kind))),
          when(atom("node_attr", v("c", "nodeId"), lit(stateAttr), lit(true))),
          when(atom("matches_query", v("c", "nodeId"), v("opt", "string"))),
          ...(deferPendingApply ? [PENDING_APPLY_GUARD] : [])
        ],
        atom("view_state", lit("sorted_results"))
      );
    })
  ),
  ...(["button", "clickable", "link"] as const).flatMap((kind) => [
    factRule(
      `web.fact.view-state-sorted-${kind}-closed`,
      `Detect sorted_results when a closed dropdown trigger ${kind} outside repeating records displays sortOption`,
      0,
      [
        when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
        when(atom("node_attr", v("b", "nodeId"), lit("kind"), lit(kind))),
        when(atom("node_attr", v("b", "nodeId"), lit("closed"), lit(true))),
        when(atom("matches_query", v("b", "nodeId"), v("opt", "string"))),
        when(atom("record_owner", v("b", "nodeId"), v("grp", "nodeId")), "unknown")
      ],
      atom("view_state", lit("sorted_results"))
    ),
    factRule(
      `web.fact.view-state-sorted-${kind}-sort-control`,
      `Detect sorted_results when a non-open sort_control ${kind} outside repeating records displays sortOption`,
      0,
      [
        when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
        when(atom("node_attr", v("b", "nodeId"), lit("kind"), lit(kind))),
        when(atom("phrase_concept", v("b", "nodeId"), lit("sort_control"), lit("neutral"))),
        when(atom("phrase_concept", v("b", "nodeId"), lit("sort_control"), lit("negative")), "unknown"),
        when(atom("node_attr", v("b", "nodeId"), lit("open"), lit(true)), "unknown"),
        when(atom("matches_query", v("b", "nodeId"), v("opt", "string"))),
        when(atom("record_owner", v("b", "nodeId"), v("grp", "nodeId")), "unknown")
      ],
      atom("view_state", lit("sorted_results"))
    ),
    factRule(
      `web.fact.view-state-sorted-${kind}-in-sort-control`,
      `Detect sorted_results when a non-open ${kind} whose text matches sortOption sits inside a non-open sort_control parent outside repeating records`,
      0,
      [
        when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
        when(atom("node_attr", v("c", "nodeId"), lit("kind"), lit(kind))),
        when(atom("child_of", v("c", "nodeId"), v("p", "nodeId"))),
        when(atom("phrase_concept", v("p", "nodeId"), lit("sort_control"), lit("neutral"))),
        when(atom("phrase_concept", v("p", "nodeId"), lit("sort_control"), lit("negative")), "unknown"),
        when(atom("node_attr", v("p", "nodeId"), lit("open"), lit(true)), "unknown"),
        when(atom("node_attr", v("c", "nodeId"), lit("open"), lit(true)), "unknown"),
        when(atom("node_attr", v("p", "nodeId"), lit("kind"), lit("listbox")), "unknown"),
        when(atom("node_attr", v("p", "nodeId"), lit("kind"), lit("menu")), "unknown"),
        when(atom("node_attr", v("p", "nodeId"), lit("kind"), lit("dialog")), "unknown"),
        when(atom("node_attr", v("p", "nodeId"), lit("kind"), lit("radiogroup")), "unknown"),
        when(atom("matches_query", v("c", "nodeId"), lit("text"), v("opt", "string"))),
        when(atom("record_owner", v("c", "nodeId"), v("grp", "nodeId")), "unknown")
      ],
      atom("view_state", lit("sorted_results"))
    )
  ]),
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
  ),
  ...([
    ["sort-key", "sort.key="],
    ["sort-direction", "sort.direction="],
    ["sort-order", "sort.order="],
    ["sort-by", "sort.by="]
  ] as const).map(([slug, param]) =>
    factRule(
      `web.fact.view-state-sorted-url-${slug}-param`,
      `Detect sorted_results when sortOption matches URL context carrying ${param} (stays stratum 0 for L1 view_state consumers)`,
      0,
      [
        when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
        when(atom("context_matches", lit("url"), lit(param))),
        when(atom("context_matches", lit("url"), v("opt", "string")))
      ],
      atom("view_state", lit("sorted_results"))
    )
  ),
  ...(["asc", "desc"] as const).flatMap((dir) => [
    factRule(
      `web.fact.view-state-sorted-url-sort-direction-${dir}`,
      `Detect sorted_results when sortDirection=${dir} matches URL context carrying sort.direction=${dir} (stratum 0)`,
      0,
      [
        when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
        when(atom("input_binding", lit("sortDirection"), lit(dir))),
        when(atom("context_matches", lit("url"), lit(`sort.direction=${dir}`)))
      ],
      atom("view_state", lit("sorted_results"))
    ),
    factRule(
      `web.fact.view-state-sorted-url-s-price-${dir}-dir`,
      `Detect sorted_results when sortDirection=${dir} matches URL context carrying s=price-${dir} (stratum 0)`,
      0,
      [
        when(atom("input_binding", lit("sortOption"), v("opt", "string"))),
        when(atom("input_binding", lit("sortDirection"), lit(dir))),
        when(atom("context_matches", lit("url"), lit(`s=price-${dir}`)))
      ],
      atom("view_state", lit("sorted_results"))
    )
  ]),
  ...([
    {
      slug: "price-asc",
      dir: "asc",
      options: [
        ["Price: Low to High", "price-low-to-high"],
        ["Price low to high", "price-low-to-high-plain"],
        ["Lowest price", "lowest-price"]
      ]
    },
    {
      slug: "price-desc",
      dir: "desc",
      options: [
        ["Price: High to Low", "price-high-to-low"],
        ["Price high to low", "price-high-to-low-plain"],
        ["Highest price", "highest-price"]
      ]
    }
  ] as const).flatMap(({ slug, dir, options }) =>
    options.flatMap(([opt, optSlug]) => [
      factRule(
        `web.fact.view-state-sorted-url-dotted-${slug}-${optSlug}`,
        `Detect sorted_results for '${opt}' when URL carries sort.key=price and sort.direction=${dir} (stratum 0)`,
        0,
        [
          when(atom("input_binding", lit("sortOption"), lit(opt))),
          when(atom("context_matches", lit("url"), lit("sort.key=price"))),
          when(atom("context_matches", lit("url"), lit(`sort.direction=${dir}`)))
        ],
        atom("view_state", lit("sorted_results"))
      ),
      factRule(
        `web.fact.view-state-sorted-url-s-${slug}-${optSlug}`,
        `Detect sorted_results for '${opt}' when URL carries s=price-${dir} (stratum 0)`,
        0,
        [
          when(atom("input_binding", lit("sortOption"), lit(opt))),
          when(atom("context_matches", lit("url"), lit(`s=price-${dir}`)))
        ],
        atom("view_state", lit("sorted_results"))
      )
    ])
  ),
  ...([
    {
      codes: ["d", "date"],
      options: [
        ["Date", "date"],
        ["date", "date-lc"],
        ["Newest", "newest"],
        ["Most recent", "most-recent"],
        ["Latest", "latest"]
      ]
    },
    {
      codes: ["p"],
      options: [
        ["Price", "price"],
        ["price", "price-lc"],
        ["Price: Low to High", "price-low-to-high"],
        ["Price low to high", "price-low-to-high-lc"],
        ["Lowest price", "lowest-price"]
      ]
    },
    {
      codes: ["price"],
      options: [
        ["Price", "price"],
        ["price", "price-lc"]
      ]
    },
    {
      codes: ["r", "rel"],
      options: [
        ["Relevance", "relevance"],
        ["relevance", "relevance-lc"],
        ["Best match", "best-match"],
        ["Best Match", "best-match-tc"]
      ]
    },
    {
      codes: ["n", "new"],
      options: [
        ["New", "new"],
        ["new", "new-lc"],
        ["Newest", "newest"],
        ["newest", "newest-lc"],
        ["Latest", "latest"],
        ["latest", "latest-lc"],
        ["Recent", "recent"],
        ["recent", "recent-lc"]
      ]
    }
  ] as const).flatMap(({ codes, options }) =>
    codes.flatMap((code) =>
      options.map(([opt, optSlug]) =>
        factRule(
          `web.fact.view-state-sorted-url-s-${code}-${optSlug}`,
          `Detect sorted_results for '${opt}' when URL context carries short sort param s=${code} (stratum 0)`,
          0,
          [
            when(atom("input_binding", lit("sortOption"), lit(opt))),
            when(atom("context_matches", lit("url"), lit(`s=${code}`)))
          ],
          atom("view_state", lit("sorted_results"))
        )
      )
    )
  ),
  ...buildCanonicalSortIntentRules()
];
