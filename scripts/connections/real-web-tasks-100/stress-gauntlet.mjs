// Batch 6 (20 tasks): The Stress Gauntlet for the 145-Website Real-Web Symbolic Chrome Lab.
// Archetypes: E-Commerce Search + Sort + Compound Filter + 2-Page Pagination (6),
//             Search + Sort + Top-3/4 Cross-Page for_each Spec Drill-Down (5),
//             Multi-Hop Category/Filter + Compound Negation/OR + 2-3 Page Pagination (5),
//             Dense Multi-Table / Comparison / Deal Aggregator Stress (4).
// All 11 confirmed hard bot-walled domains from iter16 were blacklisted in antibot-blacklist.mjs
// and replaced 1-for-1 with real, messy, popup/cookie/filter/sort-heavy public e-commerce & catalog sites.
// All tasks are strictly read-only, natural plain English, and carry NO pre-authored GoalSpec.

export const REAL_WEB_TASKS_BATCH_6 = Object.freeze([
  // =========================================================================
  // Archetype 1: E-Commerce Search + Price Sort + Compound Filter + 2-Page Pagination (6 sites)
  // =========================================================================
  Object.freeze({
    id: "b6-bestbuy-monitors-2p-compound",
    niche: "stress-ecommerce-compound-2p",
    name: "Best Buy Gaming Monitors (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.bestbuy.com/",
    instruction:
      "On BestBuy.com, search for 'gaming monitor', sort the results by Price Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $200 and $600 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Best Buy for 'gaming monitor', sorts Price Low to High, and collects pages 1 and 2.",
      "Filters to $200-$600 and rating >= 4.0, deduplicated in order, with columns title, brand, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-wholelattelove-espresso-2p-compound",
    niche: "stress-ecommerce-compound-2p",
    name: "Whole Latte Love Espresso Machines (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.wholelattelove.com/",
    instruction:
      "On Whole Latte Love, search for 'espresso machine', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $200 and $1,500 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Whole Latte Love for 'espresso machine', sorts Price Low to High, and collects pages 1 and 2.",
      "Filters to $200-$1500 and rating >= 4.0, deduplicated in order, with columns title, brand, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-merlincycles-helmets-2p-compound",
    niche: "stress-ecommerce-compound-2p",
    name: "Merlin Cycles Bike Helmets (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.merlincycles.com/",
    instruction:
      "On Merlin Cycles, search for 'bike helmet', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $40 and $250 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Merlin Cycles for 'bike helmet', sorts Price Low to High, and collects pages 1 and 2.",
      "Filters to $40-$250 and rating >= 4.0, deduplicated in order, with columns title, brand, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-blackdiamond-climbing-2p-compound",
    niche: "stress-ecommerce-compound-2p",
    name: "Black Diamond Climbing Gear (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.blackdiamondequipment.com/",
    instruction:
      "On Black Diamond Equipment, search for 'climbing', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $30 and $250 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Black Diamond Equipment for 'climbing', sorts Price Low to High, and collects pages 1 and 2.",
      "Filters to $30-$250 and rating >= 4.0, deduplicated in order, with columns title, brand, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-macys-dutch-oven-2p-compound",
    niche: "stress-ecommerce-compound-2p",
    name: "Macy's Dutch Ovens (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.macys.com/",
    instruction:
      "On Macy's, search for 'dutch oven', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $40 and $350 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Macy's for 'dutch oven', sorts Price Low to High, and collects pages 1 and 2.",
      "Filters to $40-$350 and rating >= 4.0, deduplicated in order, with columns title, brand, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-bikeinn-shoes-2p-compound",
    niche: "stress-ecommerce-compound-2p",
    name: "Bikeinn Cycling Shoes (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.bikeinn.com/",
    instruction:
      "On Bikeinn, search for 'cycling shoes', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $60 and $250 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Bikeinn for 'cycling shoes', sorts Price Low to High, and collects pages 1 and 2.",
      "Filters to $60-$250 and rating >= 4.0, deduplicated in order, with columns title, brand, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype 2: Search + Sort + Top-3/4 Cross-Page for_each Spec Drill-Down (5 sites)
  // =========================================================================
  Object.freeze({
    id: "b6-thomann-monitors-drilldown",
    niche: "stress-crosspage-foreach-drilldown",
    name: "Thomann Studio Monitors (sort + top 4 spec drill-down)",
    startUrl: "https://www.thomannmusic.com/",
    instruction:
      "On Thomann Music, search for 'studio monitor', sort the results by Price: Low to High, pick the first 4 matching products in order, open each product page to read its title, brand, price, key specifications, and availability, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Thomann Music for 'studio monitor', sorts Price Low to High, and drills into the top 4 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-prusa3d-printers-drilldown",
    niche: "stress-crosspage-foreach-drilldown",
    name: "Prusa3D 3D Printers (sort + top 3 product spec drill-down)",
    startUrl: "https://www.prusa3d.com/",
    instruction:
      "On Prusa3D, search for '3D printer', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, price, availability, and key specifications overview, and return a table with columns title, price, availability, specs, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["title", "price", "availability", "specs", "url"]),
    expect: Object.freeze([
      "Searches Prusa3D for '3D printer', sorts Price Low to High, and opens the top 3 product pages.",
      "Synthesizes detail-page fields into columns title, price, availability, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-gloriousgaming-mice-drilldown",
    niche: "stress-crosspage-foreach-drilldown",
    name: "Glorious Gaming Mice (sort + top 3 product spec drill-down)",
    startUrl: "https://www.gloriousgaming.com/",
    instruction:
      "On Glorious Gaming, search for 'gaming mouse', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, price, rating, and weight or sensor specifications, and return a table with columns title, price, rating, specs, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "specs", "url"]),
    expect: Object.freeze([
      "Searches Glorious Gaming for 'gaming mouse', sorts Price Low to High, and opens the top 3 product pages.",
      "Synthesizes detail-page specs into columns title, price, rating, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-gamestop-switch-rpg-drilldown",
    niche: "stress-crosspage-foreach-drilldown",
    name: "GameStop Nintendo Switch RPGs (popularity sort + top 4 drill-down)",
    startUrl: "https://www.gamestop.com/",
    instruction:
      "On GameStop, search for 'Nintendo Switch RPG', sort the results by Popularity, pick the first 4 matching game listings in order, open each product page to read its title, price, platform, rating, and overview, and return a table with columns title, price, platform, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["title", "price", "platform", "rating", "url"]),
    expect: Object.freeze([
      "Searches GameStop for 'Nintendo Switch RPG', sorts by Popularity/Top Sellers, and opens the top 4 pages.",
      "Synthesizes detail-page fields into columns title, price, platform, rating, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-seattlecoffeegear-grinders-drilldown",
    niche: "stress-crosspage-foreach-drilldown",
    name: "Seattle Coffee Gear Grinders (sort + top 3 spec drill-down)",
    startUrl: "https://www.seattlecoffeegear.com/",
    instruction:
      "On Seattle Coffee Gear, search for 'coffee grinder', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, and burr or dimensions specifications overview, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Seattle Coffee Gear for 'coffee grinder', sorts Price Low to High, and opens the top 3 product pages.",
      "Synthesizes detail-page fields into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype 3: Multi-Hop Category/Filter + Compound Negation/OR + 2-3 Page Pagination (5 sites)
  // =========================================================================
  Object.freeze({
    id: "b6-nike-running-negation-2p",
    niche: "stress-multihop-negation-pagination",
    name: "Nike Men's Running Shoes (category + OR/negation + 2 pages)",
    startUrl: "https://www.nike.com/",
    instruction:
      "On Nike, open the Men's Shoes category, filter to Running, go through the first 2 pages of results (stopping after page 2), keep every shoe whose title contains 'Pegasus' or 'Vaporfly' (case-insensitive) while excluding 'Kids' and 'Sandal', and return a table with columns title, category, price, colors, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "multi_hop_nav",
      "facet_filter",
      "pagination_2pages",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "category", "price", "colors", "url"]),
    expect: Object.freeze([
      "Navigates Men's Shoes -> Running on Nike and scans pages 1 and 2.",
      "Applies compound OR + negation filter and returns columns title, category, price, colors, and url.",
      "Read-only: no account access, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-vuori-mens-negation-2p",
    niche: "stress-multihop-negation-pagination",
    name: "Vuori Men's Apparel (category + sort + OR/negation + 2 pages)",
    startUrl: "https://www.vuoriclothing.com/",
    instruction:
      "On Vuori, open the Men's category, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every item whose title contains 'Short' or 'Jogger' (case-insensitive) while excluding 'Youth' and 'Hat', and return a table with columns title, category, price, colors, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "multi_hop_nav",
      "sort_dropdown",
      "pagination_2pages",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "category", "price", "colors", "url"]),
    expect: Object.freeze([
      "Navigates Men's apparel on Vuori, sorts by price, and collects pages 1 and 2.",
      "Applies compound OR + negation filter and returns columns title, category, price, colors, and url.",
      "Read-only: no account access, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-decathlon-camping-negation-2p",
    niche: "stress-multihop-negation-pagination",
    name: "Decathlon Camping Gear (category + sort + OR/negation + 2 pages)",
    startUrl: "https://www.decathlon.com/",
    instruction:
      "On Decathlon, open the Camping category, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every item whose title contains 'Tent' or 'Backpack' (case-insensitive) while excluding 'Replacement' and 'Accessory', and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "multi_hop_nav",
      "sort_dropdown",
      "pagination_2pages",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates to Camping & Hiking on Decathlon, sorts by price, and collects pages 1 and 2.",
      "Applies compound OR + negation filter and returns columns title, brand, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-gog-rpg-negation-2p",
    niche: "stress-multihop-negation-pagination",
    name: "GOG.com RPG Games (filter + sort + OR/negation + 2 pages)",
    startUrl: "https://www.gog.com/en/games",
    instruction:
      "On GOG.com Games, filter to RPG, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every game whose title contains 'Edition' or 'Quest' (case-insensitive) while excluding 'DLC' and 'Soundtrack', and return a table with columns title, price, discount, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "facet_filter",
      "sort_dropdown",
      "pagination_2pages",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "price", "discount", "rating", "url"]),
    expect: Object.freeze([
      "Filters GOG.com catalog to RPG, sorts Price Low to High, and scans pages 1 and 2.",
      "Applies compound OR + negation filter and returns columns title, price, discount, rating, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-costco-laptops-negation-3p",
    niche: "stress-multihop-negation-pagination",
    name: "Costco Laptops (category/search + sort + OR/negation + 3 pages)",
    startUrl: "https://www.costco.com/",
    instruction:
      "On Costco, search for 'laptop', filter to Laptops, sort the results by Price: Low to High, go through the first 3 pages of results (stopping after page 3), keep every listing whose title contains 'SSD' or 'OLED' (case-insensitive) while excluding 'Chromebook' and 'Refurbished', and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "facet_filter",
      "sort_dropdown",
      "pagination_3pages",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Costco for laptops, sorts Price Low to High, and collects pages 1 through 3.",
      "Applies compound OR + negation filter and returns columns title, brand, price, rating, and url.",
      "Read-only: no membership sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype 4: Dense Multi-Table / Comparison / Deal Aggregator Stress (4 sites)
  // =========================================================================
  Object.freeze({
    id: "b6-steam-rpg-catalog-2p",
    niche: "stress-dense-tables-aggregators",
    name: "Steam Store RPG Catalog (search + sort + 2 pages + range/negation)",
    startUrl: "https://store.steampowered.com/search/",
    instruction:
      "On Steam Search, search for 'strategy RPG', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every game priced between $5 and $40, while excluding 'DLC' and 'Soundtrack', and return a table with columns title, releaseDate, reviews, price, and url.",
    capabilities: Object.freeze([
      "dense_table",
      "popup_dismissal",
      "search_input",
      "sort_control",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "releaseDate", "reviews", "price", "url"]),
    expect: Object.freeze([
      "Searches Steam Store for 'strategy RPG', sorts Price Low to High, and scans pages 1 and 2.",
      "Applies numeric price bounds plus negation filter and extracts 5 columns.",
      "Read-only: no account access, wishlisting, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-audiophonics-dac-specs-drilldown",
    niche: "stress-dense-tables-aggregators",
    name: "Audiophonics DAC Amplifiers (search + top 3 dense spec drill-down)",
    startUrl: "https://www.audiophonics.fr/en/",
    instruction:
      "On Audiophonics, search for 'DAC amplifier', pick the first 3 matching audio devices in order, open each product specification page to extract its model name, brand, price, inputs, and output power from the specs table, and return a table with columns model, brand, price, specs, and url.",
    capabilities: Object.freeze([
      "dense_table",
      "popup_dismissal",
      "search_input",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["model", "brand", "price", "specs", "url"]),
    expect: Object.freeze([
      "Searches Audiophonics for 'DAC amplifier' and opens the first 3 product spec pages.",
      "Extracts dense hardware spec rows into columns model, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-slickdeals-ssd-2p-threshold",
    niche: "stress-dense-tables-aggregators",
    name: "Slickdeals SSD Deals (search + sort + 2 pages + threshold/negation)",
    startUrl: "https://slickdeals.net/",
    instruction:
      "On Slickdeals, search for 'SSD', sort the results by Popularity, go through the first 2 pages of results (stopping after page 2), keep every deal priced under $300 with score >= 10, while excluding 'Expired', and return a table with columns title, store, price, votes, and url.",
    capabilities: Object.freeze([
      "deal_aggregator",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "store", "price", "votes", "url"]),
    expect: Object.freeze([
      "Searches Slickdeals for 'SSD', sorts by popularity/rating, and scans pages 1 and 2.",
      "Filters deals by price < $300, score >= 10, and excludes 'Expired', returning 5 columns.",
      "Read-only: no account access, voting, alerts, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-metacritic-games-metascore-2p",
    niche: "stress-dense-tables-aggregators",
    name: "Metacritic Top Games (sort + 2 pages + metascore threshold + negation)",
    startUrl: "https://www.metacritic.com/browse/game/",
    instruction:
      "On Metacritic's Browse Games page, sort the results by Metascore (highest first), go through the first 2 pages of results (stopping after page 2), keep every game with Metascore >= 85, while excluding 'DLC' and 'Expansion', and return a table with columns title, platform, releaseDate, metascore, and url.",
    capabilities: Object.freeze([
      "review_aggregator",
      "popup_dismissal",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "platform", "releaseDate", "metascore", "url"]),
    expect: Object.freeze([
      "Sorts Metacritic's Browse Games catalog by Metascore descending and scans pages 1 and 2.",
      "Filters to Metascore >= 85 while excluding 'DLC' and 'Expansion', returning 5 columns.",
      "Read-only: no account access, reviews, ratings, or lasting acts."
    ]),
    readOnly: true
  })
]);
