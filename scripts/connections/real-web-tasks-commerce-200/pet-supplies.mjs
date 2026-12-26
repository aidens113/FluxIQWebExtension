// Commerce-200 Benchmark - Industry 13: Pet Supplies & Veterinary Retail (10 live-verified sites).
// Strictly read-only, natural plain-English multi-stage commercial instructions, ZERO pre-authored GoalSpecs.
// Every host verified HTTP 200 with zero anti-bot / WAF / captcha walls and zero overlap with existing suites.

export const COMMERCE_200_PET_SUPPLIES = Object.freeze([
  // =========================================================================
  // Archetype A: Search + Sort + Price/Rating Threshold + 2 Pages + Dedup (4)
  // =========================================================================
  Object.freeze({
    id: "c200-pet-petsmart-dry-dogfood",
    batch: "commerce-200",
    industry: "pet-supplies",
    niche: "dog-nutrition-food",
    name: "PetSmart Dry Dog Food (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.petsmart.com/",
    instruction:
      "On PetSmart, search for 'dry dog food', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $25 and $110 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches PetSmart for 'dry dog food', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $25-$110 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-pet-1800petmeds-joint-care",
    batch: "commerce-200",
    industry: "pet-supplies",
    niche: "veterinary-pharmacy-supplements",
    name: "1-800-PetMeds Dog Joint Supplements (sort + 2 pages + price/rating)",
    startUrl: "https://www.1800petmeds.com/",
    instruction:
      "On 1-800-PetMeds, search for 'joint supplement', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $20 and $95 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches 1-800-PetMeds for 'joint supplement', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $20-$95 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account access, prescription actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-pet-zooplus-cat-trees",
    batch: "commerce-200",
    industry: "pet-supplies",
    niche: "cat-furniture-litter",
    name: "Zooplus Cat Trees (rating sort + 2 pages + price/rating filter)",
    startUrl: "https://www.zooplus.co.uk/",
    instruction:
      "On Zooplus, search for 'cat tree', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep only cat trees priced between 35 and 220 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Zooplus for 'cat tree', sorts by Rating, and collects pages 1 and 2.",
      "Filters to 35-220 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-pet-vetrxdirect-skin-coat",
    batch: "commerce-200",
    industry: "pet-supplies",
    niche: "veterinary-dermatology-care",
    name: "VetRxDirect Pet Skin & Coat Care (high-to-low sort + 2 pages + range)",
    startUrl: "https://www.vetrxdirect.com/",
    instruction:
      "On VetRxDirect, search for 'omega supplement', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep only items priced between $15 and $80, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches VetRxDirect for 'omega supplement', sorts Price: High to Low, and collects pages 1 and 2.",
      "Filters to $15-$80, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype B: Category/Search + Compound Numeric + Negation Filters (3)
  // =========================================================================
  Object.freeze({
    id: "c200-pet-kurgo-dog-harnesses",
    batch: "commerce-200",
    industry: "pet-supplies",
    niche: "dog-harnesses-travel",
    name: "Kurgo Dog Harnesses (category + sort + price/negation + 2 pages)",
    startUrl: "https://www.kurgo.com/",
    instruction:
      "On Kurgo, open the Dog Harnesses category, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every harness priced between $25 and $120 while excluding 'Leash' and 'Replacement', deduplicate in order, and return a table with columns title, price, rating, color, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "multi_hop_nav",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "color", "url"]),
    expect: Object.freeze([
      "Navigates to Dog Harnesses on Kurgo, sorts Price: Low to High, and collects pages 1 and 2.",
      "Keeps items priced $25-$120 excluding Leash and Replacement entries.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-pet-thatpetplace-aquarium-filters",
    batch: "commerce-200",
    industry: "pet-supplies",
    niche: "freshwater-aquarium-gear",
    name: "That Pet Place Canister Filters (search + sort + negation + 2 pages)",
    startUrl: "https://www.thatpetplace.com/",
    instruction:
      "On That Pet Place, search for 'canister filter', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every filter priced between $60 and $350 while excluding 'Media' and 'Replacement', deduplicate in order, and return a table with columns title, brand, price, availability, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "availability", "url"]),
    expect: Object.freeze([
      "Searches That Pet Place for 'canister filter', sorts Price: Low to High, and collects pages 1 and 2.",
      "Keeps filters priced $60-$350 excluding Media and Replacement parts.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-pet-heartlandvet-dog-collars",
    batch: "commerce-200",
    industry: "pet-supplies",
    niche: "veterinary-retail-supplies",
    name: "Heartland Vet Supply Flea & Tick Care (search + sort + negation + 2 pages)",
    startUrl: "https://www.heartlandvetsupply.com/",
    instruction:
      "On Heartland Veterinary Supply, search for 'flea collar', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every item priced between $15 and $90 while excluding 'Cat' and 'Shampoo', deduplicate in order, and return a table with columns title, brand, price, size, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "size", "url"]),
    expect: Object.freeze([
      "Searches Heartland Veterinary Supply for 'flea collar', sorts Price: Low to High, and scans pages 1 and 2.",
      "Filters to $15-$90 excluding Cat and Shampoo items.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype C: Search + Sort + Top-3/4 Product Spec Drill-Down (3)
  // =========================================================================
  Object.freeze({
    id: "c200-pet-bulkreefsupply-skimmers-drilldown",
    batch: "commerce-200",
    industry: "pet-supplies",
    niche: "reef-marine-aquarium",
    name: "Bulk Reef Supply Protein Skimmers (sort + top 3 spec drill-down)",
    startUrl: "https://www.bulkreefsupply.com/",
    instruction:
      "On Bulk Reef Supply, search for 'protein skimmer', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, tank rating and footprint specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Bulk Reef Supply for 'protein skimmer', sorts Price: Low to High, and opens the top 3 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-pet-petedge-clippers-drilldown",
    batch: "commerce-200",
    industry: "pet-supplies",
    niche: "professional-pet-grooming",
    name: "PetEdge Dog Grooming Clippers (sort + top 4 spec drill-down)",
    startUrl: "https://www.petedge.com/",
    instruction:
      "On PetEdge, search for 'grooming clipper', sort the results by Price: Low to High, pick the first 4 matching clippers in order, open each product page to read its title, brand, price, motor speed and blade compatibility specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches PetEdge for 'grooming clipper', sorts Price: Low to High, and opens the top 4 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-pet-gundogsupply-collars-drilldown",
    batch: "commerce-200",
    industry: "pet-supplies",
    niche: "dog-collars-training",
    name: "Gun Dog Supply Training Collars (sort + top 3 spec drill-down)",
    startUrl: "https://www.gundogsupply.com/",
    instruction:
      "On Gun Dog Supply, search for 'GPS dog collar', sort the results by Price: Low to High, pick the first 3 matching collars in order, open each product page to read its title, brand, price, range and waterproof specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Gun Dog Supply for 'GPS dog collar', sorts Price: Low to High, and opens the top 3 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
