// Commerce-200 Benchmark — Industry 6: Beauty, Cosmetics & Personal Care (10 live-verified sites).
// Strictly read-only, natural plain-English multi-stage commercial instructions, ZERO pre-authored GoalSpecs.
// Every host verified HTTP 200 with zero anti-bot / WAF / captcha walls and zero overlap with existing suites.

export const COMMERCE_200_BEAUTY_PERSONAL_CARE = Object.freeze([
  // =========================================================================
  // Archetype A: Search + Sort + Price/Rating Filter + 2 Pages + Dedup (4)
  // =========================================================================
  Object.freeze({
    id: "c200-beauty-dermstore-sunscreen",
    batch: "commerce-200",
    industry: "beauty-personal-care",
    niche: "skincare-sunscreen",
    name: "Dermstore Mineral Sunscreen (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.dermstore.com/",
    instruction:
      "On Dermstore, search for 'mineral sunscreen', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $18 and $75 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Dermstore for 'mineral sunscreen', sorts by Price: Low to High, and collects pages 1 and 2.",
      "Filters to $18-$75 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-beauty-colourpop-eyeshadow",
    batch: "commerce-200",
    industry: "beauty-personal-care",
    niche: "cosmetics-makeup",
    name: "ColourPop Eyeshadow Palettes (top rated sort + 2 pages + price/rating)",
    startUrl: "https://colourpop.com/",
    instruction:
      "On ColourPop, search for 'eyeshadow palette', sort the results by Top Rated, go through the first 2 pages of results (stopping after page 2), keep only items priced between $10 and $45 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches ColourPop for 'eyeshadow palette', sorts by Top Rated, and collects pages 1 and 2.",
      "Filters to $10-$45 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-beauty-elfcosmetics-primer",
    batch: "commerce-200",
    industry: "beauty-personal-care",
    niche: "cosmetics-makeup",
    name: "e.l.f. Cosmetics Face Primers (price high to low + 2 pages + filter)",
    startUrl: "https://www.elfcosmetics.com/",
    instruction:
      "On e.l.f. Cosmetics, search for 'face primer', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep only items priced under $25 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches e.l.f. Cosmetics for 'face primer', sorts Price: High to Low, and collects pages 1 and 2.",
      "Filters to price under $25 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-beauty-supergoop-spf",
    batch: "commerce-200",
    industry: "beauty-personal-care",
    niche: "sunscreen-spf",
    name: "Supergoop! SPF Sunscreens (newest sort + 2 pages + price/rating)",
    startUrl: "https://supergoop.com/",
    instruction:
      "On Supergoop, search for 'sunscreen', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep only items priced between $20 and $65 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Supergoop for 'sunscreen', sorts by Newest, and collects pages 1 and 2.",
      "Filters to $20-$65 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype B: Category Nav + Search + Compound Numeric & Negation (3)
  // =========================================================================
  Object.freeze({
    id: "c200-beauty-theordinary-serum",
    batch: "commerce-200",
    industry: "beauty-personal-care",
    niche: "clinical-skincare",
    name: "The Ordinary Skincare Serums (category + compound numeric/negation)",
    startUrl: "https://theordinary.com/en-us",
    instruction:
      "On The Ordinary, open the Skincare category, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every product priced under $40 with rating >= 4.0 while excluding 'Gift Card' and 'Set', and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Skincare and searches for 'serum' on The Ordinary, scanning pages 1 and 2.",
      "Filters to price under $40, rating >= 4.0, excluding 'Gift Card' and 'Set'.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-beauty-theouai-shampoo",
    batch: "commerce-200",
    industry: "beauty-personal-care",
    niche: "haircare-styling",
    name: "OUAI Hair Care Shampoos (category + search + negation + 2 pages)",
    startUrl: "https://theouai.com/",
    instruction:
      "On OUAI, search for 'shampoo', filter to Hair, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every product priced under $60 with rating >= 4.0 while excluding 'Travel Size' and 'Refill', and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Hair and searches for 'shampoo' on OUAI, collecting pages 1 and 2.",
      "Filters to price under $60, rating >= 4.0, excluding 'Travel Size' and 'Refill'.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-beauty-sokoglam-skincare",
    batch: "commerce-200",
    industry: "beauty-personal-care",
    niche: "kbeauty-skincare",
    name: "Soko Glam Moisturizers (category + OR/negation + price/rating)",
    startUrl: "https://sokoglam.com/",
    instruction:
      "On Soko Glam, search for 'moisturizer', filter to Skincare, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every product priced under $70 with rating >= 4.0 while excluding 'Sample' and 'Gift Card', and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Skincare and searches for 'moisturizer' on Soko Glam across pages 1 and 2.",
      "Filters to price under $70, rating >= 4.0, excluding 'Sample' and 'Gift Card'.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype C: Product Search + Top 3-4 Product Page Spec Drill-Down (3)
  // =========================================================================
  Object.freeze({
    id: "c200-beauty-maggardrazors-razor",
    batch: "commerce-200",
    industry: "beauty-personal-care",
    niche: "grooming-wet-shaving",
    name: "Maggard Razors Safety Razors (sort + top 4 spec drill-down)",
    startUrl: "https://maggardrazors.com/",
    instruction:
      "On Maggard Razors, search for 'safety razor', sort the results by Price: Low to High, pick the first 4 matching products in order, open each product page to read its title, brand, price, and key specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Maggard Razors for 'safety razor', sorts Price: Low to High, and drills into the first 4 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-beauty-luckyscent-perfume",
    batch: "commerce-200",
    industry: "beauty-personal-care",
    niche: "niche-fragrance",
    name: "Luckyscent Vanilla Fragrances (sort + top 3 spec drill-down)",
    startUrl: "https://www.luckyscent.com/",
    instruction:
      "On Luckyscent, search for 'vanilla perfume', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, and fragrance notes specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Luckyscent for 'vanilla perfume', sorts Price: Low to High, and drills into the first 3 product pages.",
      "Synthesizes detail-page fragrance specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-beauty-biossance-serum",
    batch: "commerce-200",
    industry: "beauty-personal-care",
    niche: "clean-skincare-squalane",
    name: "Biossance Squalane Serums (sort + top 3 spec drill-down)",
    startUrl: "https://www.biossance.com/",
    instruction:
      "On Biossance, search for 'serum', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, and key specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Biossance for 'serum', sorts Price: Low to High, and drills into the first 3 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
