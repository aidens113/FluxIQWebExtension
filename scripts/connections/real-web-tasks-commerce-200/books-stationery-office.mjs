// Commerce-200 Benchmark - Industry 11: Books, Stationery & Office Supplies (10 live-verified sites).
// Strictly read-only, natural plain-English multi-stage commercial instructions, ZERO pre-authored GoalSpecs.
// Every host verified HTTP 200 with zero anti-bot / WAF / captcha walls and zero overlap with existing suites.

export const COMMERCE_200_BOOKS_STATIONERY_OFFICE = Object.freeze([
  // =========================================================================
  // Archetype A: Search + Sort + Price/Rating Threshold + 2 Pages + Dedup (4)
  // =========================================================================
  Object.freeze({
    id: "c200-books-vari-standing-desks",
    batch: "commerce-200",
    industry: "books-stationery-office",
    niche: "ergonomic-office-desks",
    name: "Vari Standing Desks (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.vari.com/",
    instruction:
      "On Vari, search for 'standing desk', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $250 and $1,200 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Vari for 'standing desk', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $250-$1,200 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-books-quill-paper-shredders",
    batch: "commerce-200",
    industry: "books-stationery-office",
    niche: "office-equipment-supplies",
    name: "Quill Paper Shredders (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.quill.com/",
    instruction:
      "On Quill, search for 'paper shredder', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $50 and $400 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Quill for 'paper shredder', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $50-$400 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-books-officedepot-ergonomic-chairs",
    batch: "commerce-200",
    industry: "books-stationery-office",
    niche: "ergonomic-office-seating",
    name: "Office Depot Ergonomic Chairs (rating sort + 2 pages + range filter)",
    startUrl: "https://www.officedepot.com/",
    instruction:
      "On Office Depot, search for 'ergonomic office chair', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep only chairs priced between $120 and $600 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Office Depot for 'ergonomic office chair', sorts by Rating, and collects pages 1 and 2.",
      "Filters to $120-$600 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-books-moleskine-hardcover-notebooks",
    batch: "commerce-200",
    industry: "books-stationery-office",
    niche: "stationery-notebooks",
    name: "Moleskine Hardcover Notebooks (high-to-low sort + 2 pages + range)",
    startUrl: "https://www.moleskine.com/en-us/",
    instruction:
      "On Moleskine, search for 'hardcover notebook', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep only items priced between $15 and $60, deduplicate in order, and return a table with columns title, color, price, format, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "color", "price", "format", "url"]),
    expect: Object.freeze([
      "Searches Moleskine for 'hardcover notebook', sorts Price: High to Low, and collects pages 1 and 2.",
      "Filters to $15-$60, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype B: Category/Search + Compound Numeric + Negation Filters (3)
  // =========================================================================
  Object.freeze({
    id: "c200-books-taschen-architecture-books",
    batch: "commerce-200",
    industry: "books-stationery-office",
    niche: "art-architecture-books",
    name: "TASCHEN Architecture Books (category + sort + price/negation + 2 pages)",
    startUrl: "https://www.taschen.com/",
    instruction:
      "On TASCHEN, open the Architecture & Design books category, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every book priced between $25 and $250 while excluding 'Collector' and 'Limited Edition', and return a table with columns title, author, price, edition, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "multi_hop_nav",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "author", "price", "edition", "url"]),
    expect: Object.freeze([
      "Navigates to Architecture & Design on TASCHEN, sorts Price: Low to High, and collects pages 1 and 2.",
      "Keeps books priced $25-$250 excluding Collector and Limited Edition titles.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-books-mead-planners-negation",
    batch: "commerce-200",
    industry: "books-stationery-office",
    niche: "academic-planners-binders",
    name: "Mead Weekly Planners (search + sort + range/negation + 2 pages)",
    startUrl: "https://www.mead.com/",
    instruction:
      "On Mead, search for 'planner', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every item priced between $10 and $45 while excluding 'Refill' and 'Bundle', deduplicate in order, and return a table with columns title, format, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "format", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Mead for 'planner', sorts Price: Low to High, and scans pages 1 and 2.",
      "Keeps items priced $10-$45 excluding Refill and Bundle listings.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-books-penguinrandomhouse-history",
    batch: "commerce-200",
    industry: "books-stationery-office",
    niche: "trade-books-publishing",
    name: "Penguin Random House History Books (search + newest + negation + 2 pages)",
    startUrl: "https://www.penguinrandomhouse.com/",
    instruction:
      "On Penguin Random House, search for 'world history', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep every book priced between $15 and $60 while excluding 'Audiobook' and 'Box Set', deduplicate in order, and return a table with columns title, author, format, price, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "author", "format", "price", "url"]),
    expect: Object.freeze([
      "Searches Penguin Random House for 'world history', sorts by Newest, and collects pages 1 and 2.",
      "Filters to $15-$60 excluding Audiobook and Box Set formats.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype C: Search + Sort + Top-3/4 Product Spec Drill-Down (3)
  // =========================================================================
  Object.freeze({
    id: "c200-books-daytimer-organizers-drilldown",
    batch: "commerce-200",
    industry: "books-stationery-office",
    niche: "executive-planners-stationery",
    name: "Day-Timer Leather Planners (sort + top 3 product spec drill-down)",
    startUrl: "https://www.daytimer.com/",
    instruction:
      "On Day-Timer, search for 'leather planner', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, page size and binding specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Day-Timer for 'leather planner', sorts Price: Low to High, and opens the first 3 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-books-manning-distributed-drilldown",
    batch: "commerce-200",
    industry: "books-stationery-office",
    niche: "technical-academic-books",
    name: "Manning Distributed Systems Books (sort + top 4 spec drill-down)",
    startUrl: "https://www.manning.com/",
    instruction:
      "On Manning Publications, search for 'distributed systems', sort the results by Newest, pick the first 4 matching books in order, open each book page to read its title, brand, price, page count and ISBN specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Manning for 'distributed systems', sorts by Newest, and opens the top 4 book pages.",
      "Synthesizes detail-page metadata into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-books-abrams-design-drilldown",
    batch: "commerce-200",
    industry: "books-stationery-office",
    niche: "illustrated-art-books",
    name: "ABRAMS Design Monographs (sort + top 3 book spec drill-down)",
    startUrl: "https://www.abramsbooks.com/",
    instruction:
      "On ABRAMS Books, search for 'graphic design', sort the results by Price: Low to High, pick the first 3 matching books in order, open each book page to read its title, brand, price, trim size and page count specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches ABRAMS Books for 'graphic design', sorts Price: Low to High, and opens the top 3 book pages.",
      "Synthesizes detail-page metadata into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
