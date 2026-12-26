// Commerce-200 Industry 3 (10 tasks): Furniture, Lighting & Home Decor.
// Strictly read-only, live HTTP-200 verified, zero anti-bot walls, plain-English instructions only.

export const COMMERCE_200_FURNITURE_DECOR = Object.freeze([
  Object.freeze({
    id: "c200-furniture-article-sofas-2p",
    niche: "furniture-decor",
    batch: 3,
    industry: "furniture-decor",
    name: "Article Modern Sofas (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.article.com/",
    instruction:
      "On Article, search for 'sofa', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only sofas priced between $800 and $2,500 with rating >= 4.0, deduplicate in order, and return a table with columns title, material, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "material", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Article for 'sofa', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $800-$2,500 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-furniture-upliftdesk-desks-2p",
    niche: "furniture-decor",
    batch: 3,
    industry: "furniture-decor",
    name: "UPLIFT Desk Standing Desks (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.upliftdesk.com/",
    instruction:
      "On UPLIFT Desk, search for 'standing desk', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only desks priced between $500 and $1,500 with rating >= 4.5, deduplicate in order, and return a table with columns title, category, price, rating, and url.",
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
      "Searches UPLIFT Desk for 'standing desk', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $500-$1,500 and rating >= 4.5, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-furniture-roomandboard-lamps-2p",
    niche: "furniture-decor",
    batch: 3,
    industry: "furniture-decor",
    name: "Room & Board Table Lamps (sort + 2 pages + price range)",
    startUrl: "https://www.roomandboard.com/",
    instruction:
      "On Room & Board, search for 'table lamp', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only lamps priced between $150 and $700, deduplicate in order, and return a table with columns title, style, price, availability, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "style", "price", "availability", "url"]),
    expect: Object.freeze([
      "Searches Room & Board for 'table lamp', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $150-$700, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-furniture-blinds-shades-2p",
    niche: "furniture-decor",
    batch: 3,
    industry: "furniture-decor",
    name: "Blinds.com Cellular Shades (rating sort + 2 pages + price/rating)",
    startUrl: "https://www.blinds.com/",
    instruction:
      "On Blinds.com, search for 'cellular shades', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep only shades priced between $40 and $250 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Blinds.com for 'cellular shades', sorts by Rating, and collects pages 1 and 2.",
      "Filters to $40-$250 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-furniture-castlery-dining-negation-2p",
    niche: "furniture-decor",
    batch: 3,
    industry: "furniture-decor",
    name: "Castlery Dining Tables (category + sort + compound numeric/negation)",
    startUrl: "https://www.castlery.com/us",
    instruction:
      "On Castlery, open the Dining category, search for 'dining table', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every table priced between $500 and $2,000 while excluding 'Chair' and 'Out of Stock', deduplicate in order, and return a table with columns title, material, price, rating, and url.",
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
    expectedColumns: Object.freeze(["title", "material", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates Dining, searches 'dining table', sorts Price: Low to High across 2 pages.",
      "Keeps $500-$2,000 tables excluding Chair and Out of Stock.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-furniture-flexispot-chairs-negation-2p",
    niche: "furniture-decor",
    batch: 3,
    industry: "furniture-decor",
    name: "FlexiSpot Ergonomic Office Chairs (category + compound/negation)",
    startUrl: "https://www.flexispot.com/",
    instruction:
      "On FlexiSpot, open the Office Chairs category, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every chair priced between $150 and $650 with rating >= 4.0 while excluding 'Stool' and 'Refurbished', deduplicate in order, and return a table with columns title, category, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "multi_hop_nav",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "category", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates Office Chairs, sorts Price: Low to High, and collects pages 1 and 2.",
      "Keeps $150-$650 chairs with rating >= 4.0 excluding Stool and Refurbished.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-furniture-steelcase-chairs-negation-2p",
    niche: "furniture-decor",
    batch: 3,
    industry: "furniture-decor",
    name: "Steelcase Store Ergonomic Chairs (category + sort + range/negation)",
    startUrl: "https://store.steelcase.com/",
    instruction:
      "On Steelcase Store, open the Seating category, sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep every chair priced between $400 and $1,800 while excluding 'Stool' and 'Accessory', deduplicate in order, and return a table with columns title, series, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "multi_hop_nav",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "series", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates Seating, sorts Price: High to Low, and collects pages 1 and 2.",
      "Keeps $400-$1,800 chairs excluding Stool and Accessory.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-furniture-joybird-chairs-drilldown",
    niche: "furniture-decor",
    batch: 3,
    industry: "furniture-decor",
    name: "Joybird Accent Chairs (sort + top 3 product spec drill-down)",
    startUrl: "https://joybird.com/",
    instruction:
      "On Joybird, search for 'accent chair', sort the results by Price: Low to High, pick the first 3 matching chairs in order, open each product page to read its title, brand, price, and dimensions or upholstery specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Joybird for 'accent chair', sorts Price: Low to High, and opens top 3 pages.",
      "Synthesizes detail-page specs into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-furniture-ethanallen-rugs-drilldown",
    niche: "furniture-decor",
    batch: 3,
    industry: "furniture-decor",
    name: "Ethan Allen Wool Area Rugs (sort + top 4 product spec drill-down)",
    startUrl: "https://www.ethanallen.com/",
    instruction:
      "On Ethan Allen, search for 'wool rug', sort the results by Price: Low to High, pick the first 4 matching rugs in order, open each product page to read its title, brand, price, and weave or size specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Ethan Allen for 'wool rug', sorts Price: Low to High, and opens top 4 pages.",
      "Synthesizes detail-page specs into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-furniture-lazboy-recliners-drilldown",
    niche: "furniture-decor",
    batch: 3,
    industry: "furniture-decor",
    name: "La-Z-Boy Recliners (sort + top 3 product spec drill-down)",
    startUrl: "https://www.la-z-boy.com/",
    instruction:
      "On La-Z-Boy, search for 'power recliner', sort the results by Price: Low to High, pick the first 3 matching recliners in order, open each product page to read its title, brand, price, and dimensions or frame specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches La-Z-Boy for 'power recliner', sorts Price: Low to High, and opens top 3 pages.",
      "Synthesizes detail-page specs into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
