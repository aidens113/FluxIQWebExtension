// Listings-200 Batch 1 (25 tasks): Major -> Mid-Size E-Commerce Retailers.
// Covers sporting goods, auto parts, pet supplies, beauty, kitchenware, books, outdoor, toys, office, and pharma/wellness.
// Ordered largest-to-smallest by retail scale (13 major -> 12 mid).
// Strictly read-only, plain-English human instructions only, ZERO pre-authored GoalSpecs.

export const LISTINGS_200_ECOM_MAJOR_TO_MID = Object.freeze([
  Object.freeze({
    id: "l200-ecom-cvs-vitamins-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "pharma-wellness",
    tier: "major",
    name: "CVS Vitamin D Supplements (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.cvs.com/",
    instruction:
      "On CVS, dismiss any cookie or store-picker popup, search for 'vitamin D3 supplement', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $8 and $40 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches CVS for 'vitamin D3 supplement', sorts Price: Low to High across 2 pages.",
      "Keeps items priced $8-$40 with rating >= 4.2, deduplicated in order.",
      "Read-only: no account sign-in, pharmacy forms, or cart actions."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-walgreens-bloodpressure-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "pharma-wellness",
    tier: "major",
    name: "Walgreens Blood Pressure Monitors (popup + sort + 2 pages + range)",
    startUrl: "https://www.walgreens.com/",
    instruction:
      "On Walgreens, dismiss any cookie or promo modal, search for 'blood pressure monitor', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only monitors priced between $25 and $120 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Walgreens for 'blood pressure monitor', sorts Price: Low to High across 2 pages.",
      "Keeps monitors priced $25-$120 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, pharmacy forms, or cart actions."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-staples-officechairs-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "office-supplies",
    tier: "major",
    name: "Staples Ergonomic Mesh Office Chairs (popup + sort + 2 pages + range)",
    startUrl: "https://www.staples.com/",
    instruction:
      "On Staples, dismiss any cookie or coupon popup, search for 'ergonomic mesh office chair', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only chairs priced between $100 and $450 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Staples for 'ergonomic mesh office chair', sorts Price: Low to High across 2 pages.",
      "Keeps chairs priced $100-$450 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-autozone-brakepads-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "auto-parts",
    tier: "major",
    name: "AutoZone Ceramic Brake Pads (popup + sort + 2 pages + negation)",
    startUrl: "https://www.autozone.com/",
    instruction:
      "On AutoZone, dismiss any vehicle-picker or cookie popup, search for 'ceramic brake pads', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only brake pad sets priced between $25 and $140 while excluding 'Hardware Kit' and 'Sensor', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches AutoZone for 'ceramic brake pads', sorts Price: Low to High across 2 pages.",
      "Keeps sets priced $25-$140 excluding Hardware Kit and Sensor.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-oreillyauto-batteries-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "auto-parts",
    tier: "major",
    name: "O'Reilly Auto Parts Battery Chargers (popup + sort + 2 pages + range)",
    startUrl: "https://www.oreillyauto.com/",
    instruction:
      "On O'Reilly Auto Parts, dismiss any store or cookie popup, search for 'battery charger', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only chargers priced between $30 and $220 while excluding 'Cable' and 'Clamp', deduplicate in order, and return a table with columns title, brand, price, partNumber, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "partNumber", "url"]),
    expect: Object.freeze([
      "Searches O'Reilly Auto Parts for 'battery charger', sorts Price: Low to High across 2 pages.",
      "Keeps chargers priced $30-$220 excluding Cable and Clamp.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-petco-catlitter-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "pet-supplies",
    tier: "major",
    name: "Petco Cat Trees and Towers (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.petco.com/",
    instruction:
      "On Petco, dismiss any cookie or promo modal, search for 'cat tree tower', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only cat trees priced between $35 and $220 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Petco for 'cat tree tower', sorts Price: Low to High across 2 pages.",
      "Keeps trees priced $35-$220 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, repeat delivery, or cart actions."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-academy-kayaks-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "sporting-goods",
    tier: "major",
    name: "Academy Sports Sit-On-Top Kayaks (popup + sort + 2 pages + range)",
    startUrl: "https://www.academy.com/",
    instruction:
      "On Academy Sports, dismiss any location or promo popup, search for 'fishing kayak', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only kayaks priced between $200 and $1,200 while excluding 'Paddle' and 'Cover', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Academy Sports for 'fishing kayak', sorts Price: Low to High across 2 pages.",
      "Keeps kayaks priced $200-$1,200 excluding Paddle and Cover.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-basspro-fishingreels-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "outdoor-sporting",
    tier: "major",
    name: "Bass Pro Shops Spinning Reels (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.basspro.com/",
    instruction:
      "On Bass Pro Shops, dismiss any cookie or email popup, search for 'spinning fishing reel', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only reels priced between $35 and $280 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Bass Pro Shops for 'spinning fishing reel', sorts Price: Low to High across 2 pages.",
      "Keeps reels priced $35-$280 with rating >= 4.2, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-cabelas-coolers-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "outdoor-sporting",
    tier: "major",
    name: "Cabela's Rotomolded Coolers (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.cabelas.com/",
    instruction:
      "On Cabela's, dismiss any cookie or signup banner, search for 'rotomolded cooler', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only coolers priced between $80 and $450 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Cabela's for 'rotomolded cooler', sorts Price: Low to High across 2 pages.",
      "Keeps coolers priced $80-$450 with rating >= 4.2, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-lego-technic-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "toys-building",
    tier: "major",
    name: "LEGO Technic Building Sets (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.lego.com/en-us",
    instruction:
      "On LEGO, dismiss any region or cookie popup, search for 'Technic', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only building sets priced between $20 and $250 while excluding 'Keychain', deduplicate in order, and return a table with columns title, pieces, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "pieces", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches LEGO for 'Technic', sorts Price: Low to High across 2 pages.",
      "Keeps sets priced $20-$250 excluding Keychain.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-iherb-omega3-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "pharma-wellness",
    tier: "major",
    name: "iHerb Omega-3 Fish Oil (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.iherb.com/",
    instruction:
      "On iHerb, dismiss any country or cookie modal, search for 'omega 3 fish oil', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only supplements priced between $10 and $55 with rating >= 4.4, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches iHerb for 'omega 3 fish oil', sorts Price: Low to High across 2 pages.",
      "Keeps items priced $10-$55 with rating >= 4.4, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-sallybeauty-clippers-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "beauty-retail",
    tier: "major",
    name: "Sally Beauty Hair Clippers (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.sallybeauty.com/",
    instruction:
      "On Sally Beauty, dismiss any coupon or cookie popup, search for 'cordless hair clipper', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only clippers priced between $25 and $180 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Sally Beauty for 'cordless hair clipper', sorts Price: Low to High across 2 pages.",
      "Keeps clippers priced $25-$180 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-containerstore-shelving-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "office-organization",
    tier: "major",
    name: "The Container Store Desk Organizers (popup + sort + 2 pages + range)",
    startUrl: "https://www.containerstore.com/",
    instruction:
      "On The Container Store, dismiss any email or cookie popup, search for 'desk organizer', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only organizers priced between $12 and $95 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches The Container Store for 'desk organizer', sorts Price: Low to High across 2 pages.",
      "Keeps organizers priced $12-$95 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-rockauto-alternators-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "auto-parts",
    tier: "mid",
    name: "RockAuto Spark Plugs (popup + search + 2 pages + range/negation)",
    startUrl: "https://www.rockauto.com/",
    instruction:
      "On RockAuto, dismiss any notice banner, search for 'NGK iridium spark plug', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only parts priced between $5 and $45 while excluding 'Wire Set', deduplicate in order, and return a table with columns title, manufacturer, partNumber, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "manufacturer", "partNumber", "price", "url"]),
    expect: Object.freeze([
      "Searches RockAuto for 'NGK iridium spark plug', sorts Price: Low to High across 2 pages.",
      "Keeps parts priced $5-$45 excluding Wire Set.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-summitracing-headers-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "auto-parts",
    tier: "mid",
    name: "Summit Racing Cold Air Intakes (popup + sort + 2 pages + range)",
    startUrl: "https://www.summitracing.com/",
    instruction:
      "On Summit Racing, dismiss any cookie or vehicle modal, search for 'cold air intake kit', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only intake kits priced between $150 and $550 while excluding 'Filter Only', deduplicate in order, and return a table with columns title, brand, partNumber, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "partNumber", "price", "url"]),
    expect: Object.freeze([
      "Searches Summit Racing for 'cold air intake kit', sorts Price: Low to High across 2 pages.",
      "Keeps kits priced $150-$550 excluding Filter Only.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-scheels-golfbags-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "sporting-goods",
    tier: "mid",
    name: "Scheels Golf Stand Bags (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.scheels.com/",
    instruction:
      "On Scheels, dismiss any cookie or store popup, search for 'golf stand bag', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only bags priced between $120 and $400 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Scheels for 'golf stand bag', sorts Price: Low to High across 2 pages.",
      "Keeps bags priced $120-$400 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-sportsmans-sleepingbags-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "outdoor-sporting",
    tier: "mid",
    name: "Sportsman's Warehouse Sleeping Bags (popup + sort + 2 pages + range)",
    startUrl: "https://www.sportsmans.com/",
    instruction:
      "On Sportsman's Warehouse, dismiss any promo or cookie modal, search for 'down sleeping bag', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only sleeping bags priced between $80 and $420 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Sportsman's Warehouse for 'down sleeping bag', sorts Price: Low to High across 2 pages.",
      "Keeps bags priced $80-$420 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-evo-snowboards-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "outdoor-sporting",
    tier: "mid",
    name: "Evo All-Mountain Snowboards (popup + sort + 2 pages + negation)",
    startUrl: "https://www.evo.com/",
    instruction:
      "On Evo, dismiss any cookie or newsletter modal, search for 'all mountain snowboard', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only snowboards priced between $250 and $750 while excluding 'Kids' and 'Youth', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Evo for 'all mountain snowboard', sorts Price: Low to High across 2 pages.",
      "Keeps boards priced $250-$750 excluding Kids and Youth.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-bookshop-scifibooks-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "books-retail",
    tier: "mid",
    name: "Bookshop.org Science Fiction Books (popup + sort + 2 pages + range)",
    startUrl: "https://bookshop.org/",
    instruction:
      "On Bookshop.org, dismiss any cookie or signup banner, search for 'science fiction hardcover', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only books priced between $14 and $45 while excluding 'Box Set', deduplicate in order, and return a table with columns title, author, format, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "author", "format", "price", "url"]),
    expect: Object.freeze([
      "Searches Bookshop.org for 'science fiction hardcover', sorts Price: Low to High across 2 pages.",
      "Keeps books priced $14-$45 excluding Box Set.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-thriftbooks-historybooks-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "books-retail",
    tier: "mid",
    name: "ThriftBooks World History Books (popup + sort + 2 pages + range)",
    startUrl: "https://www.thriftbooks.com/",
    instruction:
      "On ThriftBooks, dismiss any cookie or signup modal, search for 'world history paperback', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only books priced between $4 and $25 while excluding 'Workbook', deduplicate in order, and return a table with columns title, author, condition, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "author", "condition", "price", "url"]),
    expect: Object.freeze([
      "Searches ThriftBooks for 'world history paperback', sorts Price: Low to High across 2 pages.",
      "Keeps books priced $4-$25 excluding Workbook.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-webstaurantstore-sheetpans-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "kitchenware-retail",
    tier: "mid",
    name: "WebstaurantStore Aluminum Sheet Pans (popup + sort + 2 pages + range)",
    startUrl: "https://www.webstaurantstore.com/",
    instruction:
      "On WebstaurantStore, dismiss any cookie or promo popup, search for 'half size sheet pan', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only pans priced between $4 and $45 while excluding 'Rack' and 'Cover', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches WebstaurantStore for 'half size sheet pan', sorts Price: Low to High across 2 pages.",
      "Keeps pans priced $4-$45 excluding Rack and Cover.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-kitchenaid-standmixers-drilldown",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "kitchenware-retail",
    tier: "mid",
    name: "KitchenAid Stand Mixers (popup + sort + top 3 spec drill-down)",
    startUrl: "https://www.kitchenaid.com/",
    instruction:
      "On KitchenAid, dismiss any cookie or email popup, search for 'tilt-head stand mixer', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, model, price, and bowl capacity specifications, and return a table with columns title, model, price, specs, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "top_n_drilldown", "cross_page_synthesis"]),
    expectedColumns: Object.freeze(["title", "model", "price", "specs", "url"]),
    expect: Object.freeze([
      "Searches KitchenAid for 'tilt-head stand mixer', sorts Price: Low to High, and opens top 3 pages.",
      "Synthesizes bowl capacity specifications into title, model, price, specs, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-bluemercury-serums-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "beauty-retail",
    tier: "mid",
    name: "Bluemercury Vitamin C Serums (popup + sort + 2 pages + range/rating)",
    startUrl: "https://bluemercury.com/",
    instruction:
      "On Bluemercury, dismiss any cookie or signup popup, search for 'vitamin C serum', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only serums priced between $30 and $185 while excluding 'Refill', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Bluemercury for 'vitamin C serum', sorts Price: Low to High across 2 pages.",
      "Keeps serums priced $30-$185 excluding Refill.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-mattel-boardgames-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "toys-retail",
    tier: "mid",
    name: "Mattel Shop Hot Wheels Sets (popup + sort + 2 pages + range)",
    startUrl: "https://shop.mattel.com/",
    instruction:
      "On Mattel Shop, dismiss any cookie or email modal, search for 'Hot Wheels track set', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only sets priced between $15 and $120 while excluding 'Apparel', deduplicate in order, and return a table with columns title, brand, price, ageRange, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "ageRange", "url"]),
    expect: Object.freeze([
      "Searches Mattel Shop for 'Hot Wheels track set', sorts Price: Low to High across 2 pages.",
      "Keeps sets priced $15-$120 excluding Apparel.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-ecom-vitacost-probiotics-2p",
    batch: 1,
    category: "ecom-major-to-mid",
    industry: "pharma-wellness",
    tier: "mid",
    name: "Vitacost Daily Probiotics (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.vitacost.com/",
    instruction:
      "On Vitacost, dismiss any promo or cookie popup, search for 'daily probiotic capsules', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only probiotics priced between $12 and $65 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Vitacost for 'daily probiotic capsules', sorts Price: Low to High across 2 pages.",
      "Keeps probiotics priced $12-$65 with rating >= 4.2, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
