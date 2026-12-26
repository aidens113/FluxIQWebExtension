// Commerce-200 Industry 5 (10 tasks): Outdoor Gear, Camping & Sports.
// Strictly read-only, live HTTP-200 verified, zero anti-bot walls, plain-English instructions only.

export const COMMERCE_200_OUTDOOR_SPORTS = Object.freeze([
  Object.freeze({
    id: "c200-outdoor-fishusa-reels-2p",
    niche: "outdoor-sports",
    batch: 5,
    industry: "outdoor-sports",
    name: "FishUSA Spinning Reels (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.fishusa.com/",
    instruction:
      "On FishUSA, search for 'spinning reel', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only reels priced between $50 and $250 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches FishUSA for 'spinning reel', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $50-$250 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-outdoor-tgw-drivers-2p",
    niche: "outdoor-sports",
    batch: 5,
    industry: "outdoor-sports",
    name: "TGW Golf Drivers (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.tgw.com/",
    instruction:
      "On TGW, search for 'golf driver', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only drivers priced between $200 and $650 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches TGW for 'golf driver', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $200-$650 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-outdoor-christysports-skis-2p",
    niche: "outdoor-sports",
    batch: 5,
    industry: "outdoor-sports",
    name: "Christy Sports All-Mountain Skis (sort + 2 pages + price range)",
    startUrl: "https://www.christysports.com/",
    instruction:
      "On Christy Sports, search for 'all-mountain ski', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep only skis priced between $350 and $1,100, deduplicate in order, and return a table with columns title, brand, price, availability, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "availability", "url"]),
    expect: Object.freeze([
      "Searches Christy Sports for 'all-mountain ski', sorts Price: High to Low, and collects pages 1 and 2.",
      "Filters to $350-$1,100, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-outdoor-roguefitness-kettlebells-2p",
    niche: "outdoor-sports",
    batch: 5,
    industry: "outdoor-sports",
    name: "Rogue Fitness Barbells & Kettlebells (rating sort + 2 pages + range)",
    startUrl: "https://www.roguefitness.com/",
    instruction:
      "On Rogue Fitness, search for 'kettlebell', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep only items priced between $30 and $300 with rating >= 4.5, deduplicate in order, and return a table with columns title, weight, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "weight", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Rogue Fitness for 'kettlebell', sorts by Rating, and collects pages 1 and 2.",
      "Filters to $30-$300 and rating >= 4.5, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-outdoor-deuter-backpacks-negation-2p",
    niche: "outdoor-sports",
    batch: 5,
    industry: "outdoor-sports",
    name: "Deuter Hiking Backpacks (category + search + compound/negation)",
    startUrl: "https://www.deuter.com/us-en",
    instruction:
      "On Deuter, open the Backpacks category, search for 'hiking backpack', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every pack priced between $100 and $350 while excluding 'Kids' and 'Rain Cover', deduplicate in order, and return a table with columns title, volume, price, rating, and url.",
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
    expectedColumns: Object.freeze(["title", "volume", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates Backpacks, searches 'hiking backpack', sorts Price: Low to High across 2 pages.",
      "Keeps $100-$350 packs excluding Kids and Rain Cover.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-outdoor-trekbikes-helmets-negation-2p",
    niche: "outdoor-sports",
    batch: 5,
    industry: "outdoor-sports",
    name: "Trek Bikes Helmets (category + search + compound numeric/negation)",
    startUrl: "https://www.trekbikes.com/us/en_US/",
    instruction:
      "On Trek Bikes, open the Equipment category, search for 'bike helmet', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every helmet priced between $60 and $300 with rating >= 4.0 while excluding 'Kids' and 'Pad', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Equipment, searches 'bike helmet', sorts Price: Low to High across 2 pages.",
      "Keeps $60-$300 helmets with rating >= 4.0 excluding Kids and Pad.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-outdoor-rawlings-gloves-negation-2p",
    niche: "outdoor-sports",
    batch: 5,
    industry: "outdoor-sports",
    name: "Rawlings Baseball Gloves (category + sort + compound/negation)",
    startUrl: "https://www.rawlings.com/",
    instruction:
      "On Rawlings, open the Gloves category, search for 'baseball glove', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep every glove priced between $80 and $400 with rating >= 4.0 while excluding 'Youth' and 'Tee Ball', deduplicate in order, and return a table with columns title, series, price, rating, and url.",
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
    expectedColumns: Object.freeze(["title", "series", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates Gloves, searches 'baseball glove', sorts by Newest across 2 pages.",
      "Keeps $80-$400 gloves with rating >= 4.0 excluding Youth and Tee Ball.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-outdoor-petzl-headlamps-drilldown",
    niche: "outdoor-sports",
    batch: 5,
    industry: "outdoor-sports",
    name: "Petzl Climbing Headlamps (sort + top 3 product spec drill-down)",
    startUrl: "https://www.petzl.com/US/en",
    instruction:
      "On Petzl, search for 'headlamp', sort the results by Price: Low to High, pick the first 3 matching headlamps in order, open each product page to read its title, brand, price, and lumens or weight specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Petzl for 'headlamp', sorts Price: Low to High, and opens top 3 product pages.",
      "Synthesizes detail-page specs into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-outdoor-camelbak-packs-drilldown",
    niche: "outdoor-sports",
    batch: 5,
    industry: "outdoor-sports",
    name: "CamelBak Hydration Packs (sort + top 4 product spec drill-down)",
    startUrl: "https://www.camelbak.com/",
    instruction:
      "On CamelBak, search for 'hydration pack', sort the results by Price: Low to High, pick the first 4 matching packs in order, open each product page to read its title, brand, price, and reservoir capacity or weight specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches CamelBak for 'hydration pack', sorts Price: Low to High, and opens top 4 pages.",
      "Synthesizes detail-page specs into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-outdoor-powder7-skiboots-drilldown",
    niche: "outdoor-sports",
    batch: 5,
    industry: "outdoor-sports",
    name: "Powder7 Alpine Ski Boots (sort + top 3 product spec drill-down)",
    startUrl: "https://www.powder7.com/",
    instruction:
      "On Powder7, search for 'ski boot', sort the results by Price: Low to High, pick the first 3 matching ski boots in order, open each product page to read its title, brand, price, and flex rating or last width specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Powder7 for 'ski boot', sorts Price: Low to High, and opens top 3 product pages.",
      "Synthesizes detail-page specs into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
