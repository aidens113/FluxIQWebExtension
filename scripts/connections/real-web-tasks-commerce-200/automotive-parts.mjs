// Commerce-200 Benchmark — Industry 9: Automotive Parts & Accessories (10 live-verified sites).
// Strictly read-only, natural plain-English multi-stage commercial instructions, ZERO pre-authored GoalSpecs.
// Every host verified HTTP 200 with zero anti-bot / WAF / captcha walls and zero overlap with existing suites.

export const COMMERCE_200_AUTOMOTIVE_PARTS = Object.freeze([
  // =========================================================================
  // Archetype A: Search + Sort + Price/Rating Filter + 2 Pages + Dedup (4)
  // =========================================================================
  Object.freeze({
    id: "c200-auto-fcpeuro-brakepads",
    batch: "commerce-200",
    industry: "automotive-parts",
    niche: "oem-brake-parts",
    name: "FCP Euro Ceramic Brake Pads (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.fcpeuro.com/",
    instruction:
      "On FCP Euro, search for 'brake pads', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $40 and $220 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches FCP Euro for 'brake pads', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $40-$220 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, garage saves, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-auto-chemicalguys-carwash",
    batch: "commerce-200",
    industry: "automotive-parts",
    niche: "auto-detailing",
    name: "Chemical Guys Car Wash Soaps (top rated sort + 2 pages + price/rating)",
    startUrl: "https://www.chemicalguys.com/",
    instruction:
      "On Chemical Guys, search for 'car wash soap', sort the results by Top Rated, go through the first 2 pages of results (stopping after page 2), keep only items priced between $10 and $60 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Chemical Guys for 'car wash soap', sorts by Top Rated, and collects pages 1 and 2.",
      "Filters to $10-$60 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-auto-lasfit-floormats",
    batch: "commerce-200",
    industry: "automotive-parts",
    niche: "floor-mats-lighting",
    name: "Lasfit All-Weather Floor Mats (price high to low + 2 pages + filter)",
    startUrl: "https://www.lasfit.com/",
    instruction:
      "On Lasfit, search for 'floor mats', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep only items priced between $80 and $250 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Lasfit for 'floor mats', sorts Price: High to Low, and collects pages 1 and 2.",
      "Filters to $80-$250 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-auto-diodedynamics-foglight",
    batch: "commerce-200",
    industry: "automotive-parts",
    niche: "offroad-led-lighting",
    name: "Diode Dynamics LED Fog Lights (newest sort + 2 pages + price/rating)",
    startUrl: "https://www.diodedynamics.com/",
    instruction:
      "On Diode Dynamics, search for 'fog light', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep only items priced between $50 and $400 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Diode Dynamics for 'fog light', sorts by Newest, and collects pages 1 and 2.",
      "Filters to $50-$400 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype B: Category Nav + Search + Compound Numeric & Negation (3)
  // =========================================================================
  Object.freeze({
    id: "c200-auto-ragcompany-microfiber",
    batch: "commerce-200",
    industry: "automotive-parts",
    niche: "detailing-microfiber",
    name: "The Rag Company Microfiber Towels (category + search + negation + 2p)",
    startUrl: "https://theragcompany.com/",
    instruction:
      "On The Rag Company, open the Microfiber category, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every product priced under $60 with rating >= 4.0 while excluding 'Sample' and 'Gift Card', and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Microfiber and searches for 'microfiber towel' on The Rag Company across pages 1 and 2.",
      "Filters to price under $60, rating >= 4.0, excluding 'Sample' and 'Gift Card'.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-auto-urotuning-brakes",
    batch: "commerce-200",
    industry: "automotive-parts",
    niche: "european-performance-parts",
    name: "UroTuning Performance Brakes (category + search + negation + 2 pages)",
    startUrl: "https://www.urotuning.com/",
    instruction:
      "On UroTuning, search for 'brake pads', filter to Brakes, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every product priced under $200 with rating >= 4.0 while excluding 'Sensor' and 'Hardware', and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Brakes and searches for 'brake pads' on UroTuning across pages 1 and 2.",
      "Filters to price under $200, rating >= 4.0, excluding 'Sensor' and 'Hardware'.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-auto-alpinestars-gloves",
    batch: "commerce-200",
    industry: "automotive-parts",
    niche: "motorcycle-riding-gear",
    name: "Alpinestars Motorcycle Gloves (category + search + negation + 2 pages)",
    startUrl: "https://www.alpinestars.com/",
    instruction:
      "On Alpinestars, search for 'gloves', filter to Motorcycle, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every product priced under $180 with rating >= 4.0 while excluding 'Youth' and 'Gift Card', and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Motorcycle and searches for 'gloves' on Alpinestars across pages 1 and 2.",
      "Filters to price under $180, rating >= 4.0, excluding 'Youth' and 'Gift Card'.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype C: Product Search + Top 3-4 Product Page Spec Drill-Down (3)
  // =========================================================================
  Object.freeze({
    id: "c200-auto-blackboxmycar-dashcam",
    batch: "commerce-200",
    industry: "automotive-parts",
    niche: "dash-cams-electronics",
    name: "BlackboxMyCar 4K Dash Cams (sort + top 4 spec drill-down)",
    startUrl: "https://www.blackboxmycar.com/",
    instruction:
      "On BlackboxMyCar, search for 'dash cam', sort the results by Price: Low to High, pick the first 4 matching products in order, open each product page to read its title, brand, price, and resolution or sensor specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches BlackboxMyCar for 'dash cam', sorts Price: Low to High, and drills into the first 4 product pages.",
      "Synthesizes detail-page dash cam specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-auto-skaraudio-subwoofer",
    batch: "commerce-200",
    industry: "automotive-parts",
    niche: "car-audio-subwoofers",
    name: "Skar Audio Car Subwoofers (sort + top 3 spec drill-down)",
    startUrl: "https://www.skaraudio.com/",
    instruction:
      "On Skar Audio, search for 'subwoofer', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, and RMS wattage or impedance specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Skar Audio for 'subwoofer', sorts Price: Low to High, and drills into the first 3 product pages.",
      "Synthesizes detail-page audio specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-auto-maperformance-exhaust",
    batch: "commerce-200",
    industry: "automotive-parts",
    niche: "performance-exhaust",
    name: "MAPerformance Catback Exhausts (sort + top 3 spec drill-down)",
    startUrl: "https://www.maperformance.com/",
    instruction:
      "On MAPerformance, search for 'exhaust', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, and fitment or material specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches MAPerformance for 'exhaust', sorts Price: Low to High, and drills into the first 3 product pages.",
      "Synthesizes detail-page exhaust specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
