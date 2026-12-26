// Batch 6 (20 tasks): The Stress Gauntlet for the 145-Website Real-Web Symbolic Chrome Lab.
// Archetypes: E-Commerce Search + Sort + Compound Filter + 2-Page Pagination (6),
//             Search + Sort + Top-3/4 Cross-Page for_each Spec Drill-Down (5),
//             Multi-Hop Category/Filter + Compound Negation/OR + 2-3 Page Pagination (5),
//             Dense Multi-Table / Comparison / Deal Aggregator Stress (4).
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
    id: "b6-lowes-drills-2p-compound",
    niche: "stress-ecommerce-compound-2p",
    name: "Lowe's Cordless Drills (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.lowes.com/",
    instruction:
      "On Lowe's, search for 'cordless drill', sort the results by Price Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $50 and $250 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Lowe's for 'cordless drill', sorts Price Low to High, and collects pages 1 and 2.",
      "Filters to $50-$250 and rating >= 4.2, deduplicated in order, with columns title, brand, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-wayfair-chairs-2p-compound",
    niche: "stress-ecommerce-compound-2p",
    name: "Wayfair Ergonomic Office Chairs (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.wayfair.com/",
    instruction:
      "On Wayfair, search for 'ergonomic office chair', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $120 and $450 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Wayfair for 'ergonomic office chair', sorts Price Low to High, and collects pages 1 and 2.",
      "Filters to $120-$450 and rating >= 4.0, deduplicated in order, with columns title, brand, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-zappos-trail-shoes-2p-compound",
    niche: "stress-ecommerce-compound-2p",
    name: "Zappos Trail Running Shoes (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.zappos.com/",
    instruction:
      "On Zappos, search for 'trail running shoes', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $60 and $180 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Zappos for 'trail running shoes', sorts Price Low to High, and collects pages 1 and 2.",
      "Filters to $60-$180 and rating >= 4.0, deduplicated in order, with columns title, brand, price, rating, and url.",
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
    id: "b6-nordstrom-backpacks-2p-compound",
    niche: "stress-ecommerce-compound-2p",
    name: "Nordstrom Laptop Backpacks (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.nordstrom.com/",
    instruction:
      "On Nordstrom, search for 'laptop backpack', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $50 and $250 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Nordstrom for 'laptop backpack', sorts Price Low to High, and collects pages 1 and 2.",
      "Filters to $50-$250 and rating >= 4.0, deduplicated in order, with columns title, brand, price, rating, and url.",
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
    id: "b6-reverb-synths-drilldown",
    niche: "stress-crosspage-foreach-drilldown",
    name: "Reverb Analog Synthesizers (sort + top 3 listing drill-down)",
    startUrl: "https://reverb.com/",
    instruction:
      "On Reverb, search for 'analog synthesizer', sort the results by Price: Low to High, pick the first 3 matching listings in order, open each listing page to read its title, price, condition, seller location, and description overview, and return a table with columns title, price, condition, location, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["title", "price", "condition", "location", "url"]),
    expect: Object.freeze([
      "Searches Reverb for 'analog synthesizer', sorts Price Low to High, and opens the first 3 listing pages.",
      "Extracts detail-page fields into columns title, price, condition, location, and url.",
      "Read-only: no account access, offers, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-patagonia-jackets-drilldown",
    niche: "stress-crosspage-foreach-drilldown",
    name: "Patagonia Rain Jackets (sort + top 3 product spec drill-down)",
    startUrl: "https://www.patagonia.com/",
    instruction:
      "On Patagonia, search for 'rain jacket', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, price, rating, and weight or materials specifications, and return a table with columns title, price, rating, specs, and url.",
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
      "Searches Patagonia for 'rain jacket', sorts Price Low to High, and opens the top 3 product pages.",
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
    id: "b6-williamssonoma-espresso-drilldown",
    niche: "stress-crosspage-foreach-drilldown",
    name: "Williams Sonoma Espresso Machines (sort + top 3 spec drill-down)",
    startUrl: "https://www.williams-sonoma.com/",
    instruction:
      "On Williams Sonoma, search for 'espresso machine', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, and dimensions or specifications overview, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Williams Sonoma for 'espresso machine', sorts Price Low to High, and opens the top 3 product pages.",
      "Synthesizes detail-page fields into columns title, brand, price, specs, and url.",
      "Read-only: no account access, registry, cart actions, or lasting acts."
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
    id: "b6-adidas-sneakers-negation-2p",
    niche: "stress-multihop-negation-pagination",
    name: "Adidas Men's Shoes (category + OR/negation + 2 pages)",
    startUrl: "https://www.adidas.com/us",
    instruction:
      "On Adidas, open the Men's Shoes category, filter to Running, go through the first 2 pages of results (stopping after page 2), keep every shoe whose title contains 'Ultraboost' or 'Samba' (case-insensitive) while excluding 'Slide' and 'Kids', and return a table with columns title, category, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "multi_hop_nav",
      "facet_filter",
      "pagination_2pages",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "category", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates Men's Shoes on Adidas, narrows category, and collects pages 1 and 2.",
      "Applies compound OR + negation filter and returns columns title, category, price, rating, and url.",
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
    id: "b6-crateandbarrel-dining-negation-2p",
    niche: "stress-multihop-negation-pagination",
    name: "Crate & Barrel Dining Tables (category + sort + OR/negation + 2 pages)",
    startUrl: "https://www.crateandbarrel.com/",
    instruction:
      "On Crate & Barrel, open the Dining Tables category, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every table whose title contains 'Wood' or 'Oak' (case-insensitive) while excluding 'Outdoor' and 'Bar', and return a table with columns title, material, price, dimensions, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "multi_hop_nav",
      "sort_dropdown",
      "pagination_2pages",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "material", "price", "dimensions", "url"]),
    expect: Object.freeze([
      "Navigates Furniture -> Dining Tables on Crate & Barrel, sorts by price, and scans pages 1 and 2.",
      "Applies compound OR + negation filter and returns columns title, material, price, dimensions, and url.",
      "Read-only: no account access, registry, cart actions, or lasting acts."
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
    id: "b6-pcpartpicker-gpus-table-2p",
    niche: "stress-dense-tables-aggregators",
    name: "PCPartPicker Video Cards Dense Table (sort + 2 pages + range/negation)",
    startUrl: "https://pcpartpicker.com/products/video-card/",
    instruction:
      "On PCPartPicker's Video Cards table, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every video card priced between $250 and $800 with rating >= 4.0, while excluding 'GT 1030', and return a table with columns name, chipset, memory, price, rating, and url.",
    capabilities: Object.freeze([
      "dense_table",
      "popup_dismissal",
      "sort_control",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["name", "chipset", "memory", "price", "rating", "url"]),
    expect: Object.freeze([
      "Sorts PCPartPicker's dense GPU table by Price Low to High and scans pages 1 and 2.",
      "Applies numeric price/rating bounds plus negation filter and extracts 6 columns.",
      "Read-only: no account access, build edits, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b6-gsmarena-galaxy-specs-drilldown",
    niche: "stress-dense-tables-aggregators",
    name: "GSMArena Galaxy S24 Phone Specs (search + top 3 dense spec drill-down)",
    startUrl: "https://www.gsmarena.com/",
    instruction:
      "On GSMArena, search for 'Samsung Galaxy S24', pick the first 3 matching phone models in order, open each phone specification page to extract its model name, release date, display size, battery capacity, and chipset from the specs table, and return a table with columns model, releaseDate, display, battery, chipset, and url.",
    capabilities: Object.freeze([
      "dense_table",
      "popup_dismissal",
      "search_input",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["model", "releaseDate", "display", "battery", "chipset", "url"]),
    expect: Object.freeze([
      "Searches GSMArena for 'Samsung Galaxy S24' and opens the first 3 phone spec pages.",
      "Extracts dense hardware spec rows into columns model, releaseDate, display, battery, chipset, and url.",
      "Read-only: no account access, comments, or lasting acts."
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
