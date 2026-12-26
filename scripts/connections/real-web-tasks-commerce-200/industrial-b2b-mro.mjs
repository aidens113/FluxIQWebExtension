// Commerce-200 Benchmark - Industry 15: Industrial, B2B & MRO Supply (10 live-verified sites).
// Strictly read-only, natural plain-English multi-stage commercial instructions, ZERO pre-authored GoalSpecs.
// Every host verified HTTP 200 with zero anti-bot / WAF / captcha walls and zero overlap with existing suites.

export const COMMERCE_200_INDUSTRIAL_B2B_MRO = Object.freeze([
  // =========================================================================
  // Archetype A: Search + Sort + Price/Rating Threshold + 2 Pages + Dedup (4)
  // =========================================================================
  Object.freeze({
    id: "c200-industrial-fullsource-safety-vests",
    batch: "commerce-200",
    industry: "industrial-b2b-mro",
    niche: "safety-ppe-workwear",
    name: "Full Source ANSI Safety Vests (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.fullsource.com/",
    instruction:
      "On Full Source, search for 'Class 2 safety vest', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only vests priced between $8 and $60 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Full Source for 'Class 2 safety vest', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $8-$60 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-industrial-uline-shipping-boxes",
    batch: "commerce-200",
    industry: "industrial-b2b-mro",
    niche: "shipping-packaging-warehouse",
    name: "ULINE Corrugated Shipping Boxes (sort + 2 pages + price range filter)",
    startUrl: "https://www.uline.com/",
    instruction:
      "On ULINE, search for 'corrugated boxes', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only boxes priced between $1 and $5, deduplicate in order, and return a table with columns sku, title, dimensions, price, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["sku", "title", "dimensions", "price", "url"]),
    expect: Object.freeze([
      "Searches ULINE for 'corrugated boxes', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $1-$5 per unit, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-industrial-123bearing-ball-bearings",
    batch: "commerce-200",
    industry: "industrial-b2b-mro",
    niche: "bearings-power-transmission",
    name: "123Bearing Deep Groove Ball Bearings (sort + 2 pages + price range)",
    startUrl: "https://www.123bearing.com/",
    instruction:
      "On 123Bearing, search for '6205 bearing', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only bearings priced between $5 and $80, deduplicate in order, and return a table with columns title, brand, dimensions, price, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "dimensions", "price", "url"]),
    expect: Object.freeze([
      "Searches 123Bearing for '6205 bearing', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $5-$80, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-industrial-cromwell-end-mills",
    batch: "commerce-200",
    industry: "industrial-b2b-mro",
    niche: "cnc-machining-cutting-tools",
    name: "Cromwell Carbide End Mills (high-to-low sort + 2 pages + price range)",
    startUrl: "https://www.cromwell.co.uk/",
    instruction:
      "On Cromwell, search for 'carbide end mill', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep only tools priced between 15 and 150, deduplicate in order, and return a table with columns title, brand, sku, price, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "sku", "price", "url"]),
    expect: Object.freeze([
      "Searches Cromwell for 'carbide end mill', sorts Price: High to Low, and collects pages 1 and 2.",
      "Filters to 15-150, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype B: Category/Search + Compound Numeric + Negation Filters (3)
  // =========================================================================
  Object.freeze({
    id: "c200-industrial-mcmaster-hex-bolts",
    batch: "commerce-200",
    industry: "industrial-b2b-mro",
    niche: "industrial-fasteners-bolts",
    name: "McMaster-Carr Stainless Hex Bolts (search + sort + negation + 2 pages)",
    startUrl: "https://www.mcmaster.com/",
    instruction:
      "On McMaster-Carr, search for 'stainless steel hex bolt', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every bolt priced between $5 and $60 while excluding 'Metric' and 'Left-Hand', deduplicate in order, and return a table with columns sku, title, material, price, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["sku", "title", "material", "price", "url"]),
    expect: Object.freeze([
      "Searches McMaster-Carr for 'stainless steel hex bolt', sorts Price: Low to High, and collects pages 1 and 2.",
      "Keeps bolts priced $5-$60 excluding Metric and Left-Hand entries.",
      "Read-only: no account access, order actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-industrial-biscoind-hex-standoffs",
    batch: "commerce-200",
    industry: "industrial-b2b-mro",
    niche: "electronic-hardware-fasteners",
    name: "bisco industries Hex Standoffs (category + sort + negation + 2 pages)",
    startUrl: "https://www.biscoind.com/",
    instruction:
      "On bisco industries, search for 'hex standoff', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every standoff priced between $0.25 and $15 while excluding 'Nylon' and 'Assortment', deduplicate in order, and return a table with columns sku, brand, title, price, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["sku", "brand", "title", "price", "url"]),
    expect: Object.freeze([
      "Searches bisco industries for 'hex standoff', sorts Price: Low to High, and scans pages 1 and 2.",
      "Filters to $0.25-$15 excluding Nylon and Assortment kits.",
      "Read-only: no account access, quote actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-industrial-tedpella-lab-tweezers",
    batch: "commerce-200",
    industry: "industrial-b2b-mro",
    niche: "laboratory-microscopy-supplies",
    name: "Ted Pella Precision Lab Tweezers (search + sort + negation + 2 pages)",
    startUrl: "https://www.tedpella.com/",
    instruction:
      "On Ted Pella, search for 'precision tweezers', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every item priced between $10 and $95 while excluding 'Plastic' and 'Set', deduplicate in order, and return a table with columns sku, title, material, price, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["sku", "title", "material", "price", "url"]),
    expect: Object.freeze([
      "Searches Ted Pella for 'precision tweezers', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $10-$95 excluding Plastic and Set entries.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype C: Search + Sort + Top-3/4 Product Spec Drill-Down (3)
  // =========================================================================
  Object.freeze({
    id: "c200-industrial-magidglove-cutgloves-drilldown",
    batch: "commerce-200",
    industry: "industrial-b2b-mro",
    niche: "industrial-hand-protection-ppe",
    name: "Magid Cut-Resistant Work Gloves (sort + top 3 spec drill-down)",
    startUrl: "https://www.magidglove.com/",
    instruction:
      "On Magid Glove & Safety, search for 'cut resistant gloves', sort the results by Price: Low to High, pick the first 3 matching gloves in order, open each product page to read its title, brand, price, ANSI cut level and coating specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Magid Glove & Safety for 'cut resistant gloves', sorts Price: Low to High, and opens the top 3 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-industrial-globaltestsupply-multimeters-drilldown",
    batch: "commerce-200",
    industry: "industrial-b2b-mro",
    niche: "industrial-test-measurement",
    name: "Global Test Supply Digital Multimeters (sort + top 4 spec drill-down)",
    startUrl: "https://www.globaltestsupply.com/",
    instruction:
      "On Global Test Supply, search for 'digital multimeter', sort the results by Price: Low to High, pick the first 4 matching meters in order, open each product page to read its title, brand, price, CAT safety rating and DC voltage accuracy specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Global Test Supply for 'digital multimeter', sorts Price: Low to High, and opens the top 4 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-industrial-sager-powersupplies-drilldown",
    batch: "commerce-200",
    industry: "industrial-b2b-mro",
    niche: "electronic-components-power",
    name: "Sager Electronics DIN Rail Power Supplies (sort + top 3 spec drill-down)",
    startUrl: "https://www.sager.com/",
    instruction:
      "On Sager Electronics, search for 'DIN rail power supply', sort the results by Price: Low to High, pick the first 3 matching power supplies in order, open each product page to read its title, brand, price, output voltage and wattage specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Sager Electronics for 'DIN rail power supply', sorts Price: Low to High, and opens the top 3 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, quote actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
