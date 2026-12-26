// Commerce-200 Benchmark — Industry 7: Grocery, Specialty Food, Coffee & Tea (10 live-verified sites).
// Strictly read-only, natural plain-English multi-stage commercial instructions, ZERO pre-authored GoalSpecs.
// Every host verified HTTP 200 with zero anti-bot / WAF / captcha walls and zero overlap with existing suites.

export const COMMERCE_200_SPECIALTY_FOOD_BEVERAGE = Object.freeze([
  // =========================================================================
  // Archetype A: Search + Sort + Price/Rating Filter + 2 Pages + Dedup (4)
  // =========================================================================
  Object.freeze({
    id: "c200-food-counterculture-coffee",
    batch: "commerce-200",
    industry: "specialty-food-beverage",
    niche: "specialty-coffee-roaster",
    name: "Counter Culture Coffee Beans (sort + 2 pages + price/rating filter)",
    startUrl: "https://counterculturecoffee.com/",
    instruction:
      "On Counter Culture Coffee, search for 'whole bean coffee', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $15 and $40 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Counter Culture Coffee for 'whole bean coffee', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $15-$40 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, subscription signups, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-food-adagio-oolong",
    batch: "commerce-200",
    industry: "specialty-food-beverage",
    niche: "loose-leaf-tea",
    name: "Adagio Teas Oolong Collection (top rated sort + 2 pages + price/rating)",
    startUrl: "https://www.adagio.com/",
    instruction:
      "On Adagio Teas, search for 'oolong tea', sort the results by Top Rated, go through the first 2 pages of results (stopping after page 2), keep only items priced between $8 and $50 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Adagio Teas for 'oolong tea', sorts by Top Rated, and collects pages 1 and 2.",
      "Filters to $8-$50 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-food-heatonist-hotsauce",
    batch: "commerce-200",
    industry: "specialty-food-beverage",
    niche: "craft-hot-sauce",
    name: "HEATONIST Habanero Hot Sauces (price high to low + 2 pages + filter)",
    startUrl: "https://heatonist.com/",
    instruction:
      "On HEATONIST, search for 'habanero hot sauce', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep only items priced between $10 and $35 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches HEATONIST for 'habanero hot sauce', sorts Price: High to Low, and collects pages 1 and 2.",
      "Filters to $10-$35 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-food-nutscom-almonds",
    batch: "commerce-200",
    industry: "specialty-food-beverage",
    niche: "gourmet-pantry-snacks",
    name: "Nuts.com Roasted Almonds (newest sort + 2 pages + price/rating)",
    startUrl: "https://nuts.com/",
    instruction:
      "On Nuts.com, search for 'almonds', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep only items priced between $10 and $45 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Nuts.com for 'almonds', sorts by Newest, and collects pages 1 and 2.",
      "Filters to $10-$45 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype B: Category Nav + Search + Compound Numeric & Negation (3)
  // =========================================================================
  Object.freeze({
    id: "c200-food-rishitea-matcha",
    batch: "commerce-200",
    industry: "specialty-food-beverage",
    niche: "organic-tea-matcha",
    name: "Rishi Tea Organic Matcha (category + search + compound negation)",
    startUrl: "https://www.rishi-tea.com/",
    instruction:
      "On Rishi Tea, open the Matcha category, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every product priced under $65 with rating >= 4.0 while excluding 'Gift Card' and 'Sample', and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Tea and searches for 'matcha' on Rishi Tea across pages 1 and 2.",
      "Filters to price under $65, rating >= 4.0, excluding 'Gift Card' and 'Sample'.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-food-stonewallkitchen-jam",
    batch: "commerce-200",
    industry: "specialty-food-beverage",
    niche: "gourmet-jams-baking",
    name: "Stonewall Kitchen Specialty Jams (category + search + negation + 2p)",
    startUrl: "https://www.stonewallkitchen.com/",
    instruction:
      "On Stonewall Kitchen, search for 'jam', filter to Jams, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every product priced under $30 with rating >= 4.0 while excluding 'Gift Basket' and 'Gift Card', and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Jams and searches for 'jam' on Stonewall Kitchen across pages 1 and 2.",
      "Filters to price under $30, rating >= 4.0, excluding 'Gift Basket' and 'Gift Card'.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-food-uptontea-earlgrey",
    batch: "commerce-200",
    industry: "specialty-food-beverage",
    niche: "single-estate-tea",
    name: "Upton Tea Imports Earl Grey (category + search + negation + 2 pages)",
    startUrl: "https://www.uptontea.com/",
    instruction:
      "On Upton Tea Imports, search for 'Earl Grey', filter to Black Tea, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every tea priced under $50 with rating >= 4.0 while excluding 'Sample Packet' and 'Decaf', and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Black Tea and searches for 'Earl Grey' on Upton Tea Imports across pages 1 and 2.",
      "Filters to price under $50, rating >= 4.0, excluding 'Sample Packet' and 'Decaf'.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype C: Product Search + Top 3-4 Product Page Spec Drill-Down (3)
  // =========================================================================
  Object.freeze({
    id: "c200-food-stumptown-espresso",
    batch: "commerce-200",
    industry: "specialty-food-beverage",
    niche: "specialty-coffee-roaster",
    name: "Stumptown Coffee Espresso Blends (sort + top 3 spec drill-down)",
    startUrl: "https://www.stumptowncoffee.com/",
    instruction:
      "On Stumptown Coffee Roasters, search for 'espresso', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, and tasting notes or roast specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Stumptown Coffee Roasters for 'espresso', sorts Price: Low to High, and drills into the first 3 product pages.",
      "Synthesizes detail-page roast specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, subscription signups, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-food-dandelion-chocolate",
    batch: "commerce-200",
    industry: "specialty-food-beverage",
    niche: "artisan-chocolate",
    name: "Dandelion Chocolate Single-Origin Bars (sort + top 4 spec drill-down)",
    startUrl: "https://www.dandelionchocolate.com/",
    instruction:
      "On Dandelion Chocolate, search for 'chocolate bar', sort the results by Price: Low to High, pick the first 4 matching products in order, open each product page to read its title, brand, price, and origin or cacao percentage specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Dandelion Chocolate for 'chocolate bar', sorts Price: Low to High, and drills into the first 4 product pages.",
      "Synthesizes origin and cacao specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-food-zingermans-oliveoil",
    batch: "commerce-200",
    industry: "specialty-food-beverage",
    niche: "artisan-olive-oil-pantry",
    name: "Zingerman's Extra Virgin Olive Oil (sort + top 3 spec drill-down)",
    startUrl: "https://www.zingermans.com/",
    instruction:
      "On Zingerman's, search for 'olive oil', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, and origin or bottle size specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Zingerman's for 'olive oil', sorts Price: Low to High, and drills into the first 3 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
