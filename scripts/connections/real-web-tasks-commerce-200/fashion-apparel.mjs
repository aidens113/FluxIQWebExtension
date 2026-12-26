// Commerce-200 Industry 4 (10 tasks): Fashion, Apparel & Footwear.
// Strictly read-only, live HTTP-200 verified, zero anti-bot walls, plain-English instructions only.

export const COMMERCE_200_FASHION_APPAREL = Object.freeze([
  Object.freeze({
    id: "c200-fashion-jcrew-sweaters-2p",
    niche: "fashion-apparel",
    batch: 4,
    industry: "fashion-apparel",
    name: "J.Crew Cashmere Sweaters (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.jcrew.com/",
    instruction:
      "On J.Crew, search for 'cashmere sweater', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only sweaters priced between $80 and $280 with rating >= 4.0, deduplicate in order, and return a table with columns title, colors, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "colors", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches J.Crew for 'cashmere sweater', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $80-$280 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-fashion-madewell-denim-2p",
    niche: "fashion-apparel",
    batch: 4,
    industry: "fashion-apparel",
    name: "Madewell Denim Jeans (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.madewell.com/",
    instruction:
      "On Madewell, search for 'straight jeans', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only jeans priced between $75 and $180 with rating >= 4.0, deduplicate in order, and return a table with columns title, fit, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "fit", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Madewell for 'straight jeans', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $75-$180 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-fashion-brooksrunning-shoes-2p",
    niche: "fashion-apparel",
    batch: 4,
    industry: "fashion-apparel",
    name: "Brooks Running Shoes (rating sort + 2 pages + price/rating filter)",
    startUrl: "https://www.brooksrunning.com/",
    instruction:
      "On Brooks Running, search for 'running shoes', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep only items priced between $100 and $200 with rating >= 4.2, deduplicate in order, and return a table with columns title, category, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "category", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Brooks Running for 'running shoes', sorts by Rating, and collects pages 1 and 2.",
      "Filters to $100-$200 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-fashion-saucony-sneakers-2p",
    niche: "fashion-apparel",
    batch: 4,
    industry: "fashion-apparel",
    name: "Saucony Trail Sneakers (newest sort + 2 pages + price/rating)",
    startUrl: "https://www.saucony.com/",
    instruction:
      "On Saucony, search for 'trail running shoe', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep only items priced between $90 and $220 with rating >= 4.0, deduplicate in order, and return a table with columns title, gender, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "gender", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Saucony for 'trail running shoe', sorts by Newest, and collects pages 1 and 2.",
      "Filters to $90-$220 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-fashion-carhartt-jackets-negation-2p",
    niche: "fashion-apparel",
    batch: 4,
    industry: "fashion-apparel",
    name: "Carhartt Work Jackets (category + search + compound/negation)",
    startUrl: "https://www.carhartt.com/",
    instruction:
      "On Carhartt, open the Men category, search for 'duck jacket', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every jacket priced between $80 and $260 with rating >= 4.0 while excluding 'Kids' and 'Vest', deduplicate in order, and return a table with columns title, colors, price, rating, and url.",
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
    expectedColumns: Object.freeze(["title", "colors", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates Men, searches 'duck jacket', sorts Price: Low to High across 2 pages.",
      "Keeps $80-$260 jackets with rating >= 4.0 excluding Kids and Vest.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-fashion-merrell-boots-negation-2p",
    niche: "fashion-apparel",
    batch: 4,
    industry: "fashion-apparel",
    name: "Merrell Waterproof Boots (category + search + compound/negation)",
    startUrl: "https://www.merrell.com/",
    instruction:
      "On Merrell, open the Hiking category, search for 'waterproof boot', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every boot priced between $100 and $250 with rating >= 4.0 while excluding 'Kids' and 'Sandal', deduplicate in order, and return a table with columns title, gender, price, rating, and url.",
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
    expectedColumns: Object.freeze(["title", "gender", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates Hiking, searches 'waterproof boot', sorts Price: Low to High across 2 pages.",
      "Keeps $100-$250 boots with rating >= 4.0 excluding Kids and Sandal.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-fashion-brooksbrothers-shirts-negation-2p",
    niche: "fashion-apparel",
    batch: 4,
    industry: "fashion-apparel",
    name: "Brooks Brothers Dress Shirts (category + sort + range/negation)",
    startUrl: "https://www.brooksbrothers.com/",
    instruction:
      "On Brooks Brothers, open the Men category, search for 'oxford shirt', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep every shirt priced between $70 and $200 while excluding 'Boys' and 'Short Sleeve', deduplicate in order, and return a table with columns title, fit, price, colors, and url.",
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
    expectedColumns: Object.freeze(["title", "fit", "price", "colors", "url"]),
    expect: Object.freeze([
      "Navigates Men, searches 'oxford shirt', sorts Price: High to Low across 2 pages.",
      "Keeps $70-$200 shirts excluding Boys and Short Sleeve.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-fashion-timberland-boots-drilldown",
    niche: "fashion-apparel",
    batch: 4,
    industry: "fashion-apparel",
    name: "Timberland Leather Boots (sort + top 3 product spec drill-down)",
    startUrl: "https://www.timberland.com/en-us",
    instruction:
      "On Timberland, search for 'waterproof leather boot', sort the results by Price: Low to High, pick the first 3 matching boots in order, open each product page to read its title, brand, price, and leather or insulation specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Timberland for 'waterproof leather boot', sorts Price: Low to High, and opens top 3 pages.",
      "Synthesizes detail-page specs into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-fashion-pendleton-wool-drilldown",
    niche: "fashion-apparel",
    batch: 4,
    industry: "fashion-apparel",
    name: "Pendleton Wool Shirts (sort + top 4 product spec drill-down)",
    startUrl: "https://www.pendleton-usa.com/",
    instruction:
      "On Pendleton, search for 'wool shirt', sort the results by Price: Low to High, pick the first 4 matching shirts in order, open each product page to read its title, brand, price, and fabric weight or wool care specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Pendleton for 'wool shirt', sorts Price: Low to High, and opens top 4 pages.",
      "Synthesizes detail-page specs into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-fashion-kuhl-pants-drilldown",
    niche: "fashion-apparel",
    batch: 4,
    industry: "fashion-apparel",
    name: "KUHL Performance Pants (sort + top 3 product spec drill-down)",
    startUrl: "https://www.kuhl.com/",
    instruction:
      "On KUHL, search for 'hiking pants', sort the results by Price: Low to High, pick the first 3 matching pants in order, open each product page to read its title, brand, price, and fabric blend or UPF specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches KUHL for 'hiking pants', sorts Price: Low to High, and opens top 3 pages.",
      "Synthesizes detail-page specs into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
