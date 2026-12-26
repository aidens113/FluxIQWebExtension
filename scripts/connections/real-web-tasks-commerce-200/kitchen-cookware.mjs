// Commerce-200 Benchmark — Industry 8: Kitchen, Cookware & Appliances (10 live-verified sites).
// Strictly read-only, natural plain-English multi-stage commercial instructions, ZERO pre-authored GoalSpecs.
// Every host verified HTTP 200 with zero anti-bot / WAF / captcha walls and zero overlap with existing suites.

export const COMMERCE_200_KITCHEN_COOKWARE = Object.freeze([
  // =========================================================================
  // Archetype A: Search + Sort + Price/Rating Filter + 2 Pages + Dedup (4)
  // =========================================================================
  Object.freeze({
    id: "c200-kitchen-madein-skillet",
    batch: "commerce-200",
    industry: "kitchen-cookware",
    niche: "stainless-carbon-cookware",
    name: "Made In Cookware Skillets (sort + 2 pages + price/rating filter)",
    startUrl: "https://madeincookware.com/",
    instruction:
      "On Made In Cookware, search for 'skillet', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $75 and $250 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Made In Cookware for 'skillet', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $75-$250 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-kitchen-allclad-fryingpan",
    batch: "commerce-200",
    industry: "kitchen-cookware",
    niche: "clad-stainless-cookware",
    name: "All-Clad Frying Pans (top rated sort + 2 pages + price/rating)",
    startUrl: "https://www.all-clad.com/",
    instruction:
      "On All-Clad, search for 'frying pan', sort the results by Top Rated, go through the first 2 pages of results (stopping after page 2), keep only items priced between $90 and $350 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches All-Clad for 'frying pan', sorts by Top Rated, and collects pages 1 and 2.",
      "Filters to $90-$350 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-kitchen-cutleryandmore-santoku",
    batch: "commerce-200",
    industry: "kitchen-cookware",
    niche: "culinary-knives",
    name: "Cutlery and More Santoku Knives (price high to low + 2 pages + filter)",
    startUrl: "https://cutleryandmore.com/",
    instruction:
      "On Cutlery and More, search for 'santoku knife', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep only items priced between $60 and $300 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Cutlery and More for 'santoku knife', sorts Price: High to Low, and collects pages 1 and 2.",
      "Filters to $60-$300 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-kitchen-thermoworks-thermometer",
    batch: "commerce-200",
    industry: "kitchen-cookware",
    niche: "kitchen-thermometers-gadgets",
    name: "ThermoWorks Digital Thermometers (newest sort + 2 pages + filter)",
    startUrl: "https://www.thermoworks.com/",
    instruction:
      "On ThermoWorks, search for 'thermometer', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep only items priced between $20 and $150 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches ThermoWorks for 'thermometer', sorts by Newest, and collects pages 1 and 2.",
      "Filters to $20-$150 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype B: Category Nav + Search + Compound Numeric & Negation (3)
  // =========================================================================
  Object.freeze({
    id: "c200-kitchen-zwilling-chefknife",
    batch: "commerce-200",
    industry: "kitchen-cookware",
    niche: "german-japanese-knives",
    name: "ZWILLING Chef Knives (category + search + compound negation + 2p)",
    startUrl: "https://www.zwilling.com/us/",
    instruction:
      "On ZWILLING, open the Knives category, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every product priced under $250 with rating >= 4.0 while excluding 'Block Set' and 'Sharpener', and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Knives and searches for 'chef knife' on ZWILLING across pages 1 and 2.",
      "Filters to price under $250, rating >= 4.0, excluding 'Block Set' and 'Sharpener'.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-kitchen-smithey-castiron",
    batch: "commerce-200",
    industry: "kitchen-cookware",
    niche: "cast-iron-cookware",
    name: "Smithey Ironware Cast Iron Skillets (category + search + negation)",
    startUrl: "https://smithey.com/",
    instruction:
      "On Smithey Ironware, search for 'skillet', filter to Cast Iron, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every product priced under $300 with rating >= 4.0 while excluding 'Lid' and 'Gift Card', and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Cast Iron and searches for 'skillet' on Smithey Ironware across pages 1 and 2.",
      "Filters to price under $300, rating >= 4.0, excluding 'Lid' and 'Gift Card'.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-kitchen-caraway-bakeware",
    batch: "commerce-200",
    industry: "kitchen-cookware",
    niche: "ceramic-bakeware",
    name: "Caraway Ceramic Bakeware (category + search + negation + 2 pages)",
    startUrl: "https://www.carawayhome.com/",
    instruction:
      "On Caraway, search for 'baking sheet', filter to Bakeware, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every product priced under $200 with rating >= 4.0 while excluding 'Gift Card' and 'Organizer', and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Bakeware and searches for 'baking sheet' on Caraway across pages 1 and 2.",
      "Filters to price under $200, rating >= 4.0, excluding 'Gift Card' and 'Organizer'.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype C: Product Search + Top 3-4 Product Page Spec Drill-Down (3)
  // =========================================================================
  Object.freeze({
    id: "c200-kitchen-chefknivestogo-gyuto",
    batch: "commerce-200",
    industry: "kitchen-cookware",
    niche: "japanese-chef-knives",
    name: "ChefKnivesToGo Gyuto Knives (sort + top 4 spec drill-down)",
    startUrl: "https://www.chefknivestogo.com/",
    instruction:
      "On ChefKnivesToGo, search for 'gyuto', sort the results by Price: Low to High, pick the first 4 matching products in order, open each product page to read its title, brand, price, and steel or blade length specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches ChefKnivesToGo for 'gyuto', sorts Price: Low to High, and drills into the first 4 product pages.",
      "Synthesizes detail-page blade specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-kitchen-fellow-kettle",
    batch: "commerce-200",
    industry: "kitchen-cookware",
    niche: "coffee-kettles-grinders",
    name: "Fellow Electric Kettles (sort + top 3 spec drill-down)",
    startUrl: "https://fellowproducts.com/",
    instruction:
      "On Fellow, search for 'electric kettle', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, and capacity or temperature specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Fellow for 'electric kettle', sorts Price: Low to High, and drills into the first 3 product pages.",
      "Synthesizes detail-page kettle specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-kitchen-breville-espresso",
    batch: "commerce-200",
    industry: "kitchen-cookware",
    niche: "countertop-appliances",
    name: "Breville Espresso Appliances (sort + top 3 spec drill-down)",
    startUrl: "https://www.breville.com/en-us",
    instruction:
      "On Breville, search for 'espresso', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, and wattage or dimensions specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Breville for 'espresso', sorts Price: Low to High, and drills into the first 3 product pages.",
      "Synthesizes detail-page appliance specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
