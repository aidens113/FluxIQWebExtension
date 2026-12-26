// Commerce-200 Benchmark - Industry 19: Cycling, Powersports & Marine Gear (10 live-verified sites).
// Strictly read-only, natural plain-English multi-stage commercial instructions, ZERO pre-authored GoalSpecs.
// Every host verified HTTP 200 with zero anti-bot / WAF / captcha walls and zero overlap with existing suites.

export const COMMERCE_200_CYCLING_POWERSPORTS_MARINE = Object.freeze([
  // =========================================================================
  // Archetype A: Search + Sort + Price/Rating Filter + 2 Pages + Dedup (4)
  // =========================================================================
  Object.freeze({
    id: "c200-cycling-evanscycles-helmets",
    batch: "commerce-200",
    industry: "cycling-powersports-marine",
    niche: "road-mtb-helmets",
    name: "Evans Cycles Bike Helmets (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.evanscycles.com/",
    instruction:
      "On Evans Cycles, search for 'bike helmet', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $40 and $250 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Evans Cycles for 'bike helmet', sorts by Price: Low to High, and collects pages 1 and 2.",
      "Filters to $40-$250 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, basket actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-cycling-sigmasports-pedals",
    batch: "commerce-200",
    industry: "cycling-powersports-marine",
    niche: "road-cycling-components",
    name: "Sigma Sports Road Pedals (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.sigmasports.com/",
    instruction:
      "On Sigma Sports, search for 'road pedals', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $40 and $300 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Sigma Sports for 'road pedals', sorts by Price: Low to High, and collects pages 1 and 2.",
      "Filters to $40-$300 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, basket actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-cycling-biketiresdirect-tires",
    batch: "commerce-200",
    industry: "cycling-powersports-marine",
    niche: "gravel-road-tires",
    name: "BikeTiresDirect Gravel Tires (top rated sort + 2 pages + price/rating)",
    startUrl: "https://www.biketiresdirect.com/",
    instruction:
      "On BikeTiresDirect, search for 'gravel tire', sort the results by Top Rated, go through the first 2 pages of results (stopping after page 2), keep only items priced between $35 and $95 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches BikeTiresDirect for 'gravel tire', sorts by Top Rated, and collects pages 1 and 2.",
      "Filters to $35-$95 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-cycling-fisheriessupply-pumps",
    batch: "commerce-200",
    industry: "cycling-powersports-marine",
    niche: "marine-rigging-pumps",
    name: "Fisheries Supply Bilge Pumps (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.fisheriessupply.com/",
    instruction:
      "On Fisheries Supply, search for 'bilge pump', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $30 and $250 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Fisheries Supply for 'bilge pump', sorts by Price: Low to High, and collects pages 1 and 2.",
      "Filters to $30-$250 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype B: Category Nav + Search/Sort + Numeric & Negation Filters (3)
  // =========================================================================
  Object.freeze({
    id: "c200-cycling-canyon-gravel",
    batch: "commerce-200",
    industry: "cycling-powersports-marine",
    niche: "gravel-adventure-bikes",
    name: "Canyon Gravel Bikes (category + sort + range/negation + 2 pages)",
    startUrl: "https://www.canyon.com/en-us/",
    instruction:
      "On Canyon, open the Gravel Bikes category, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every bike priced between $1,400 and $4,500 while excluding 'Out of Stock' and 'Kids', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "multi_hop_nav",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates Gravel Bikes on Canyon, sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $1,400-$4,500 while excluding 'Out of Stock' and 'Kids', deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-cycling-bellhelmets-moto",
    batch: "commerce-200",
    industry: "cycling-powersports-marine",
    niche: "motorcycle-powersports-helmets",
    name: "Bell Helmets Full-Face Moto Helmets (category + range/negation + 2 pages)",
    startUrl: "https://www.bellhelmets.com/",
    instruction:
      "On Bell Helmets, open the Motorcycle category, search for 'full face helmet', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every helmet priced between $150 and $700 while excluding 'Youth' and 'Shield', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "multi_hop_nav",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates Motorcycle on Bell Helmets, searches 'full face helmet', sorts Price: Low to High, and scans pages 1 and 2.",
      "Filters to $150-$700 while excluding 'Youth' and 'Shield', deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-cycling-giro-goggles",
    batch: "commerce-200",
    industry: "cycling-powersports-marine",
    niche: "snowsports-cycling-protection",
    name: "Giro Snow Ski Goggles (category + sort + range/negation + 2 pages)",
    startUrl: "https://www.giro.com/",
    instruction:
      "On Giro, open the Snow category, search for 'ski goggles', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every item priced between $60 and $260 while excluding 'Youth' and 'Replacement Lens', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "multi_hop_nav",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates Snow on Giro, searches 'ski goggles', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $60-$260 while excluding 'Youth' and 'Replacement Lens', deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype C: Search + Sort + Top-3/4 Cross-Page Spec Drill-Down (3)
  // =========================================================================
  Object.freeze({
    id: "c200-cycling-universalcycles-cassettes-drilldown",
    batch: "commerce-200",
    industry: "cycling-powersports-marine",
    niche: "bicycle-drivetrain-parts",
    name: "Universal Cycles 12-Speed Cassettes (sort + top 4 spec drill-down)",
    startUrl: "https://www.universalcycles.com/",
    instruction:
      "On Universal Cycles, search for '12 speed cassette', sort the results by Price: Low to High, pick the first 4 matching products in order, open each product page to read its title, brand, price, and drivetrain specifications overview, and return a table with columns title, brand, price, specs, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "specs", "url"]),
    expect: Object.freeze([
      "Searches Universal Cycles for '12 speed cassette', sorts Price: Low to High, and opens the first 4 pages.",
      "Synthesizes tooth range and weight specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-cycling-nrs-paddles-drilldown",
    batch: "commerce-200",
    industry: "cycling-powersports-marine",
    niche: "paddlesports-kayak-gear",
    name: "NRS Kayak Paddles (sort + top 3 spec drill-down)",
    startUrl: "https://www.nrs.com/",
    instruction:
      "On NRS, search for 'kayak paddle', sort the results by Price: Low to High, pick the first 3 matching paddles in order, open each product page to read its title, brand, price, and shaft or blade specifications overview, and return a table with columns title, brand, price, specs, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "specs", "url"]),
    expect: Object.freeze([
      "Searches NRS for 'kayak paddle', sorts Price: Low to High, and drills into the first 3 product pages.",
      "Synthesizes paddle material and length specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-cycling-thegpsstore-fishfinders-drilldown",
    batch: "commerce-200",
    industry: "cycling-powersports-marine",
    niche: "marine-electronics-sonar",
    name: "The GPS Store Marine Fishfinders (sort + top 3 spec drill-down)",
    startUrl: "https://www.thegpsstore.com/",
    instruction:
      "On The GPS Store, search for 'marine fishfinder', sort the results by Price: Low to High, pick the first 3 matching units in order, open each product page to read its title, brand, price, and display or sonar specifications overview, and return a table with columns title, brand, price, specs, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "specs", "url"]),
    expect: Object.freeze([
      "Searches The GPS Store for 'marine fishfinder', sorts Price: Low to High, and opens the first 3 pages.",
      "Synthesizes screen size and transducer specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
