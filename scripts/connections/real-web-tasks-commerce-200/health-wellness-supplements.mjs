// Commerce-200 Benchmark - Industry 14: Health, Pharmacy & Wellness Supplements (10 live-verified sites).
// Strictly read-only, natural plain-English multi-stage commercial instructions, ZERO pre-authored GoalSpecs.
// Every host verified HTTP 200 with zero anti-bot / WAF / captcha walls and zero overlap with existing suites.

export const COMMERCE_200_HEALTH_WELLNESS_SUPPLEMENTS = Object.freeze([
  // =========================================================================
  // Archetype A: Search + Sort + Price/Rating Threshold + 2 Pages + Dedup (4)
  // =========================================================================
  Object.freeze({
    id: "c200-health-thorne-magnesium",
    batch: "commerce-200",
    industry: "health-wellness-supplements",
    niche: "clinical-vitamins-minerals",
    name: "Thorne Magnesium Supplements (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.thorne.com/",
    instruction:
      "On Thorne, search for 'magnesium', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only supplements priced between $18 and $75 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Thorne for 'magnesium', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $18-$75 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-health-lifeextension-omega3",
    batch: "commerce-200",
    industry: "health-wellness-supplements",
    niche: "longevity-vitamins-supplements",
    name: "Life Extension Omega-3 Supplements (sort + 2 pages + price/rating)",
    startUrl: "https://www.lifeextension.com/",
    instruction:
      "On Life Extension, search for 'omega-3', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $15 and $65 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Life Extension for 'omega-3', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $15-$65 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-health-myprotein-whey-protein",
    batch: "commerce-200",
    industry: "health-wellness-supplements",
    niche: "sports-nutrition-protein",
    name: "Myprotein US Whey Protein (rating sort + 2 pages + price/rating filter)",
    startUrl: "https://us.myprotein.com/",
    instruction:
      "On Myprotein US, search for 'whey protein', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep only products priced between $25 and $120 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Myprotein US for 'whey protein', sorts by Rating, and collects pages 1 and 2.",
      "Filters to $25-$120 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-health-pureformulas-probiotics",
    batch: "commerce-200",
    industry: "health-wellness-supplements",
    niche: "practitioner-wellness-probiotics",
    name: "PureFormulas Probiotics (high-to-low sort + 2 pages + range filter)",
    startUrl: "https://www.pureformulas.com/",
    instruction:
      "On PureFormulas, search for 'probiotic', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep only supplements priced between $20 and $85 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches PureFormulas for 'probiotic', sorts Price: High to Low, and collects pages 1 and 2.",
      "Filters to $20-$85 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype B: Category/Search + Compound Numeric + Negation Filters (3)
  // =========================================================================
  Object.freeze({
    id: "c200-health-allstarhealth-electrolytes",
    batch: "commerce-200",
    industry: "health-wellness-supplements",
    niche: "electrolytes-hydration",
    name: "AllStarHealth Electrolyte Powders (search + sort + negation + 2 pages)",
    startUrl: "https://www.allstarhealth.com/",
    instruction:
      "On AllStarHealth, search for 'electrolyte', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every product priced between $10 and $50 while excluding 'Sample' and 'Bundle', deduplicate in order, and return a table with columns title, brand, price, size, and url.",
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
      "Searches AllStarHealth for 'electrolyte', sorts Price: Low to High, and collects pages 1 and 2.",
      "Keeps products priced $10-$50 excluding Sample and Bundle listings.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-health-bulk-creatine-negation",
    batch: "commerce-200",
    industry: "health-wellness-supplements",
    niche: "sports-nutrition-creatine",
    name: "Bulk Creatine & Hydration (category + sort + range/negation + 2 pages)",
    startUrl: "https://www.bulk.com/uk/",
    instruction:
      "On Bulk, search for 'creatine', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every item priced between 10 and 60 while excluding 'Sample' and 'Shaker', deduplicate in order, and return a table with columns title, price, rating, weight, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "weight", "url"]),
    expect: Object.freeze([
      "Searches Bulk for 'creatine', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to 10-60 excluding Sample and Shaker items.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-health-orthomed-knee-braces",
    batch: "commerce-200",
    industry: "health-wellness-supplements",
    niche: "orthopedic-ergonomic-braces",
    name: "OrthoMed Knee Braces (category + sort + price/negation + 2 pages)",
    startUrl: "https://www.orthomed.ca/",
    instruction:
      "On OrthoMed, open the Knee Braces category, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every brace priced between $30 and $250 while excluding 'Sleeve' and 'Youth', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates to Knee Braces on OrthoMed, sorts Price: Low to High, and collects pages 1 and 2.",
      "Keeps braces priced $30-$250 excluding Sleeve and Youth products.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype C: Search + Sort + Top-3/4 Product Spec Drill-Down (3)
  // =========================================================================
  Object.freeze({
    id: "c200-health-spinlife-wheelchairs-drilldown",
    batch: "commerce-200",
    industry: "health-wellness-supplements",
    niche: "mobility-medical-equipment",
    name: "SpinLife Lightweight Wheelchairs (sort + top 4 spec drill-down)",
    startUrl: "https://www.spinlife.com/",
    instruction:
      "On SpinLife, search for 'lightweight wheelchair', sort the results by Price: Low to High, pick the first 4 matching wheelchairs in order, open each product page to read its title, brand, price, weight capacity and seat width specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches SpinLife for 'lightweight wheelchair', sorts Price: Low to High, and opens the top 4 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-health-allegromedical-bp-drilldown",
    batch: "commerce-200",
    industry: "health-wellness-supplements",
    niche: "home-medical-diagnostics",
    name: "Allegro Medical Blood Pressure Monitors (sort + top 3 spec drill-down)",
    startUrl: "https://www.allegromedical.com/",
    instruction:
      "On Allegro Medical, search for 'blood pressure monitor', sort the results by Price: Low to High, pick the first 3 matching monitors in order, open each product page to read its title, brand, price, cuff size and measurement specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Allegro Medical for 'blood pressure monitor', sorts Price: Low to High, and opens the top 3 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-health-healthspan-vitamins-drilldown",
    batch: "commerce-200",
    industry: "health-wellness-supplements",
    niche: "otc-wellness-vitamins",
    name: "Healthspan Joint & Vitamin Supplements (sort + top 3 spec drill-down)",
    startUrl: "https://www.healthspan.co.uk/",
    instruction:
      "On Healthspan, search for 'glucosamine', sort the results by Price: Low to High, pick the first 3 matching supplements in order, open each product page to read its title, brand, price, dosage and capsule count specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Healthspan for 'glucosamine', sorts Price: Low to High, and opens the top 3 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
