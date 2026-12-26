// Commerce-200 Benchmark — Industry 10: Toys, Games, Hobbies & Collectibles (10 live-verified sites).
// Strictly read-only, natural plain-English multi-stage commercial instructions, ZERO pre-authored GoalSpecs.
// Every host verified HTTP 200 with zero anti-bot / WAF / captcha walls and zero overlap with existing suites.

export const COMMERCE_200_TOYS_HOBBIES_GAMES = Object.freeze([
  // =========================================================================
  // Archetype A: Search + Sort + Price/Rating Filter + 2 Pages + Dedup (4)
  // =========================================================================
  Object.freeze({
    id: "c200-toys-nobleknight-rpg",
    batch: "commerce-200",
    industry: "toys-hobbies-games",
    niche: "tabletop-rpg-boardgames",
    name: "Noble Knight Games Tabletop RPGs (sort + 2 pages + price/rating)",
    startUrl: "https://www.nobleknight.com/",
    instruction:
      "On Noble Knight Games, search for 'Dungeons and Dragons', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $15 and $90 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Noble Knight Games for 'Dungeons and Dragons', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $15-$90 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-toys-fatbrain-stem",
    batch: "commerce-200",
    industry: "toys-hobbies-games",
    niche: "stem-educational-toys",
    name: "Fat Brain Toys Magnetic Tiles (top rated sort + 2 pages + price/rating)",
    startUrl: "https://www.fatbraintoys.com/",
    instruction:
      "On Fat Brain Toys, search for 'magnetic tiles', sort the results by Top Rated, go through the first 2 pages of results (stopping after page 2), keep only items priced between $20 and $120 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Fat Brain Toys for 'magnetic tiles', sorts by Top Rated, and collects pages 1 and 2.",
      "Filters to $20-$120 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-toys-puzzlewarehouse-jigsaw",
    batch: "commerce-200",
    industry: "toys-hobbies-games",
    niche: "jigsaw-puzzles",
    name: "Puzzle Warehouse 1000-Piece Puzzles (price high to low + 2 pages)",
    startUrl: "https://www.puzzlewarehouse.com/",
    instruction:
      "On Puzzle Warehouse, search for '1000 piece puzzle', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep only items priced between $12 and $45 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Puzzle Warehouse for '1000 piece puzzle', sorts Price: High to Low, and collects pages 1 and 2.",
      "Filters to $12-$45 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-toys-usagundam-kits",
    batch: "commerce-200",
    industry: "toys-hobbies-games",
    niche: "gunpla-model-kits",
    name: "USA Gundam Store Model Kits (newest sort + 2 pages + price/rating)",
    startUrl: "https://www.usagundamstore.com/",
    instruction:
      "On USA Gundam Store, search for 'Gundam', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep only items priced between $15 and $120 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches USA Gundam Store for 'Gundam', sorts by Newest, and collects pages 1 and 2.",
      "Filters to $15-$120 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype B: Category Nav + Search + Compound Numeric & Negation (3)
  // =========================================================================
  Object.freeze({
    id: "c200-toys-newtype-gunpla",
    batch: "commerce-200",
    industry: "toys-hobbies-games",
    niche: "gunpla-hobby-tools",
    name: "Newtype Gunpla Kits (category + search + compound negation + 2p)",
    startUrl: "https://newtype.us/",
    instruction:
      "On Newtype, open the Model Kits category, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every product priced under $100 with rating >= 4.0 while excluding 'Decal' and 'Stand', and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Model Kits and searches for 'Master Grade' on Newtype across pages 1 and 2.",
      "Filters to price under $100, rating >= 4.0, excluding 'Decal' and 'Stand'.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-toys-megahobby-kits",
    batch: "commerce-200",
    industry: "toys-hobbies-games",
    niche: "plastic-scale-models",
    name: "Mega Hobby Plastic Model Kits (category + search + negation + 2p)",
    startUrl: "https://megahobby.com/",
    instruction:
      "On Mega Hobby, search for 'aircraft model kit', filter to Plastic Models, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every product priced under $85 with rating >= 4.0 while excluding 'Paint' and 'Glue', and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Plastic Models and searches for 'aircraft model kit' on Mega Hobby across pages 1 and 2.",
      "Filters to price under $85, rating >= 4.0, excluding 'Paint' and 'Glue'.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-toys-melissaanddoug-wooden",
    batch: "commerce-200",
    industry: "toys-hobbies-games",
    niche: "wooden-kids-toys",
    name: "Melissa & Doug Wooden Puzzles (category + search + negation + 2p)",
    startUrl: "https://www.melissaanddoug.com/",
    instruction:
      "On Melissa & Doug, search for 'wooden puzzle', filter to Puzzles, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every product priced under $40 with rating >= 4.0 while excluding 'Gift Card' and 'Storage Rack', and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Puzzles and searches for 'wooden puzzle' on Melissa & Doug across pages 1 and 2.",
      "Filters to price under $40, rating >= 4.0, excluding 'Gift Card' and 'Storage Rack'.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype C: Product Search + Top 3-4 Product Page Spec Drill-Down (3)
  // =========================================================================
  Object.freeze({
    id: "c200-toys-hlj-gundam",
    batch: "commerce-200",
    industry: "toys-hobbies-games",
    niche: "collectible-figures-models",
    name: "HobbyLink Japan Gundam Kits (sort + top 4 spec drill-down)",
    startUrl: "https://www.hlj.com/",
    instruction:
      "On HobbyLink Japan, search for 'Gundam', sort the results by Price: Low to High, pick the first 4 matching products in order, open each product page to read its title, brand, price, and scale or release date specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches HobbyLink Japan for 'Gundam', sorts Price: Low to High, and drills into the first 4 product pages.",
      "Synthesizes detail-page kit specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-toys-scalehobbyist-models",
    batch: "commerce-200",
    industry: "toys-hobbies-games",
    niche: "scale-model-kits",
    name: "ScaleHobbyist Tamiya Model Kits (sort + top 3 spec drill-down)",
    startUrl: "https://www.scalehobbyist.com/",
    instruction:
      "On ScaleHobbyist, search for 'Tamiya', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, and scale or kit specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches ScaleHobbyist for 'Tamiya', sorts Price: Low to High, and drills into the first 3 product pages.",
      "Synthesizes detail-page model specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-toys-hobbylinc-rc",
    batch: "commerce-200",
    industry: "toys-hobbies-games",
    niche: "rc-vehicles-models",
    name: "Hobbylinc RC Vehicles & Kits (sort + top 3 spec drill-down)",
    startUrl: "https://www.hobbylinc.com/",
    instruction:
      "On Hobbylinc, search for 'RC truck', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, and scale or motor specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Hobbylinc for 'RC truck', sorts Price: Low to High, and drills into the first 3 product pages.",
      "Synthesizes detail-page RC specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
