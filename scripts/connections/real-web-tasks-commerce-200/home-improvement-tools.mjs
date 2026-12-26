// Commerce-200 Industry 2 (10 tasks): Home Improvement, Tools & Hardware.
// Strictly read-only, live HTTP-200 verified, zero anti-bot walls, plain-English instructions only.

export const COMMERCE_200_HOME_IMPROVEMENT_TOOLS = Object.freeze([
  Object.freeze({
    id: "c200-tools-grizzly-tablesaws-2p",
    niche: "home-improvement-tools",
    batch: 2,
    industry: "home-improvement-tools",
    name: "Grizzly Industrial Table Saws (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.grizzly.com/",
    instruction:
      "On Grizzly Industrial, search for 'table saw', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only saws priced between $400 and $2,500 with rating >= 4.0, deduplicate in order, and return a table with columns title, model, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "model", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Grizzly Industrial for 'table saw', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $400-$2,500 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-tools-superbrightleds-shoplights-2p",
    niche: "home-improvement-tools",
    batch: 2,
    industry: "home-improvement-tools",
    name: "Super Bright LEDs Shop Lights (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.superbrightleds.com/",
    instruction:
      "On Super Bright LEDs, search for 'LED shop light', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only fixtures priced between $20 and $150 with rating >= 4.0, deduplicate in order, and return a table with columns title, sku, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "sku", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Super Bright LEDs for 'LED shop light', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $20-$150 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-tools-travers-endmills-2p",
    niche: "home-improvement-tools",
    batch: 2,
    industry: "home-improvement-tools",
    name: "Travers Tool Carbide End Mills (sort + 2 pages + price range)",
    startUrl: "https://www.travers.com/",
    instruction:
      "On Travers Tool, search for 'carbide end mill', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only tools priced between $15 and $120, deduplicate in order, and return a table with columns title, brand, sku, price, and url.",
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
      "Searches Travers Tool for 'carbide end mill', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $15-$120, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-tools-deltafaucet-kitchen-2p",
    niche: "home-improvement-tools",
    batch: 2,
    industry: "home-improvement-tools",
    name: "Delta Faucet Kitchen Faucets (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.deltafaucet.com/",
    instruction:
      "On Delta Faucet, search for 'pull-down kitchen faucet', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep only faucets priced between $200 and $900 with rating >= 4.0, deduplicate in order, and return a table with columns title, model, color, price, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "model", "color", "price", "url"]),
    expect: Object.freeze([
      "Searches Delta Faucet for 'pull-down kitchen faucet', sorts Price: High to Low, and collects pages 1 and 2.",
      "Filters to $200-$900 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-tools-antiquehardware-pulls-negation-2p",
    niche: "home-improvement-tools",
    batch: 2,
    industry: "home-improvement-tools",
    name: "House of Antique Hardware Cabinet Pulls (category + negation + 2p)",
    startUrl: "https://www.houseofantiquehardware.com/",
    instruction:
      "On House of Antique Hardware, open the Cabinet Hardware category, search for 'brass cabinet pull', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every item priced between $10 and $60 while excluding 'Out of Stock' and 'Knob', deduplicate in order, and return a table with columns title, style, price, rating, and url.",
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
    expectedColumns: Object.freeze(["title", "style", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates Cabinet Hardware, searches 'brass cabinet pull', sorts Price: Low to High across 2 pages.",
      "Keeps $10-$60 items excluding Out of Stock and Knob.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-tools-fastenersuperstore-bolts-negation-2p",
    niche: "home-improvement-tools",
    batch: 2,
    industry: "home-improvement-tools",
    name: "Fastener SuperStore Hex Bolts (category + search + range/negation)",
    startUrl: "https://www.fastenersuperstore.com/",
    instruction:
      "On Fastener SuperStore, open the Bolts category, search for 'stainless hex bolt', go through the first 2 pages of results (stopping after page 2), keep every pack priced between $15 and $150 while excluding 'Zinc' and 'Out of Stock', deduplicate in order, and return a table with columns title, partNumber, material, price, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "multi_hop_nav",
      "search_input",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "partNumber", "material", "price", "url"]),
    expect: Object.freeze([
      "Navigates Bolts, searches 'stainless hex bolt', and collects pages 1 and 2.",
      "Keeps $15-$150 packs excluding Zinc and Out of Stock.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-tools-kraususa-sinks-negation-2p",
    niche: "home-improvement-tools",
    batch: 2,
    industry: "home-improvement-tools",
    name: "Kraus USA Kitchen Sinks (category + sort + compound numeric/negation)",
    startUrl: "https://www.kraususa.com/",
    instruction:
      "On Kraus USA, open the Kitchen category, search for 'undermount sink', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep every sink priced between $200 and $1,200 with rating >= 4.0 while excluding 'Discontinued' and 'Rack', deduplicate in order, and return a table with columns title, model, price, rating, and url.",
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
    expectedColumns: Object.freeze(["title", "model", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates Kitchen, searches 'undermount sink', sorts by Rating across 2 pages.",
      "Keeps $200-$1,200 sinks with rating >= 4.0 excluding Discontinued and Rack.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-tools-dremel-rotary-drilldown",
    niche: "home-improvement-tools",
    batch: 2,
    industry: "home-improvement-tools",
    name: "Dremel Rotary Tools (sort + top 3 product spec drill-down)",
    startUrl: "https://www.dremel.com/us/en",
    instruction:
      "On Dremel, search for 'rotary tool', sort the results by Price: Low to High, pick the first 3 matching tools in order, open each product page to read its title, brand, price, and RPM or voltage specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Dremel for 'rotary tool', sorts Price: Low to High, and opens top 3 product pages.",
      "Synthesizes detail-page specs into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-tools-kregtool-jigs-drilldown",
    niche: "home-improvement-tools",
    batch: 2,
    industry: "home-improvement-tools",
    name: "Kreg Tool Pocket-Hole Jigs (sort + top 4 product spec drill-down)",
    startUrl: "https://www.kregtool.com/",
    instruction:
      "On Kreg Tool, search for 'pocket-hole jig', sort the results by Price: Low to High, pick the first 4 matching products in order, open each product page to read its title, brand, price, and material thickness or kit specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Kreg Tool for 'pocket-hole jig', sorts Price: Low to High, and opens top 4 pages.",
      "Synthesizes detail-page specs into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-tools-festool-sanders-drilldown",
    niche: "home-improvement-tools",
    batch: 2,
    industry: "home-improvement-tools",
    name: "Festool USA Orbital Sanders (sort + top 3 product spec drill-down)",
    startUrl: "https://www.festoolusa.com/",
    instruction:
      "On Festool USA, search for 'orbital sander', sort the results by Price: Low to High, pick the first 3 matching sanders in order, open each product page to read its title, brand, price, and sanding pad or wattage specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Festool USA for 'orbital sander', sorts Price: Low to High, and opens top 3 pages.",
      "Synthesizes detail-page specs into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
