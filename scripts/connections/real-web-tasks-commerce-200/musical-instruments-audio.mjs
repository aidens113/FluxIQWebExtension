// Commerce-200 Benchmark - Industry 12: Musical Instruments & Pro Audio (10 live-verified sites).
// Strictly read-only, natural plain-English multi-stage commercial instructions, ZERO pre-authored GoalSpecs.
// Every host verified HTTP 200 with zero anti-bot / WAF / captcha walls and zero overlap with existing suites.

export const COMMERCE_200_MUSICAL_INSTRUMENTS_AUDIO = Object.freeze([
  // =========================================================================
  // Archetype A: Search + Sort + Price/Rating Threshold + 2 Pages + Dedup (4)
  // =========================================================================
  Object.freeze({
    id: "c200-music-gear4music-synthesizers",
    batch: "commerce-200",
    industry: "musical-instruments-audio",
    niche: "synthesizers-keyboards",
    name: "Gear4music Synthesizers (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.gear4music.com/us/en/",
    instruction:
      "On Gear4music, search for 'synthesizer', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $150 and $1,200 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Gear4music for 'synthesizer', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $150-$1,200 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-music-pitbullaudio-guitar-pedals",
    batch: "commerce-200",
    industry: "musical-instruments-audio",
    niche: "guitar-effects-pedals",
    name: "Pitbull Audio Guitar Pedals (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.pitbullaudio.com/",
    instruction:
      "On Pitbull Audio, search for 'overdrive pedal', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only pedals priced between $60 and $350 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Pitbull Audio for 'overdrive pedal', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $60-$350 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-music-musicarts-microphones",
    batch: "commerce-200",
    industry: "musical-instruments-audio",
    niche: "microphones-recording",
    name: "Music & Arts Studio Microphones (rating sort + 2 pages + range filter)",
    startUrl: "https://www.musicarts.com/",
    instruction:
      "On Music & Arts, search for 'condenser microphone', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep only microphones priced between $80 and $500 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Music & Arts for 'condenser microphone', sorts by Rating, and collects pages 1 and 2.",
      "Filters to $80-$500 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-music-longmcquade-interfaces",
    batch: "commerce-200",
    industry: "musical-instruments-audio",
    niche: "studio-audio-interfaces",
    name: "Long & McQuade Audio Interfaces (high-to-low sort + 2 pages + range)",
    startUrl: "https://www.long-mcquade.com/",
    instruction:
      "On Long & McQuade, search for 'USB audio interface', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep only interfaces priced between $100 and $800, deduplicate in order, and return a table with columns title, brand, price, availability, and url.",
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
      "Searches Long & McQuade for 'USB audio interface', sorts Price: High to Low, and collects pages 1 and 2.",
      "Filters to $100-$800, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype B: Category/Search + Compound Numeric + Negation Filters (3)
  // =========================================================================
  Object.freeze({
    id: "c200-music-schneidersladen-oscillators",
    batch: "commerce-200",
    industry: "musical-instruments-audio",
    niche: "eurorack-modular-synths",
    name: "SchneidersLaden Eurorack Oscillators (sort + price/negation + 2 pages)",
    startUrl: "https://schneidersladen.de/en/",
    instruction:
      "On SchneidersLaden, search for 'oscillator', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every module priced between 100 and 550 while excluding 'DIY' and 'Kit', deduplicate in order, and return a table with columns title, brand, price, availability, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "availability", "url"]),
    expect: Object.freeze([
      "Searches SchneidersLaden for 'oscillator', sorts Price: Low to High, and collects pages 1 and 2.",
      "Keeps modules priced 100-550 excluding DIY and Kit entries.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-music-markertek-xlr-mics",
    batch: "commerce-200",
    industry: "musical-instruments-audio",
    niche: "pro-broadcast-audio",
    name: "Markertek Dynamic Microphones (search + sort + range/negation + 2 pages)",
    startUrl: "https://www.markertek.com/",
    instruction:
      "On Markertek, search for 'dynamic microphone', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every microphone priced between $50 and $450 while excluding 'Bundle' and 'Cable', deduplicate in order, and return a table with columns title, brand, price, sku, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "brand", "price", "sku", "url"]),
    expect: Object.freeze([
      "Searches Markertek for 'dynamic microphone', sorts Price: Low to High, and collects pages 1 and 2.",
      "Keeps microphones priced $50-$450 excluding Bundle and Cable accessories.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-music-halleonard-jazz-sheetmusic",
    batch: "commerce-200",
    industry: "musical-instruments-audio",
    niche: "sheet-music-songbooks",
    name: "Hal Leonard Jazz Piano Sheet Music (search + sort + negation + 2 pages)",
    startUrl: "https://www.halleonard.com/",
    instruction:
      "On Hal Leonard, search for 'jazz piano', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep every songbook priced between $10 and $45 while excluding 'Digital' and 'Audio Only', deduplicate in order, and return a table with columns title, series, format, price, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "series", "format", "price", "url"]),
    expect: Object.freeze([
      "Searches Hal Leonard for 'jazz piano', sorts by Newest, and collects pages 1 and 2.",
      "Filters to $10-$45 excluding Digital and Audio Only formats.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype C: Search + Sort + Top-3/4 Product Spec Drill-Down (3)
  // =========================================================================
  Object.freeze({
    id: "c200-music-stewmac-pickups-drilldown",
    batch: "commerce-200",
    industry: "musical-instruments-audio",
    niche: "luthier-guitar-parts",
    name: "StewMac Humbucker Pickups (sort + top 3 spec drill-down)",
    startUrl: "https://www.stewmac.com/",
    instruction:
      "On StewMac, search for 'humbucker pickup', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, magnet type and DC resistance specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches StewMac for 'humbucker pickup', sorts Price: Low to High, and opens the top 3 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-music-storedj-controllers-drilldown",
    batch: "commerce-200",
    industry: "musical-instruments-audio",
    niche: "dj-gear-controllers",
    name: "Store DJ Controllers (sort + top 4 product spec drill-down)",
    startUrl: "https://www.storedj.com.au/",
    instruction:
      "On Store DJ, search for 'DJ controller', sort the results by Price: Low to High, pick the first 4 matching products in order, open each product page to read its title, brand, price, channels and audio output specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Store DJ for 'DJ controller', sorts Price: Low to High, and opens the top 4 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-music-kirstein-edrums-drilldown",
    batch: "commerce-200",
    industry: "musical-instruments-audio",
    niche: "electronic-drums-percussion",
    name: "Musikhaus Kirstein Electronic Drum Kits (sort + top 3 spec drill-down)",
    startUrl: "https://www.kirstein.de/en/",
    instruction:
      "On Musikhaus Kirstein, search for 'electronic drum', sort the results by Price: Low to High, pick the first 3 matching drum kits in order, open each product page to read its title, brand, price, pad count and module sound specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Musikhaus Kirstein for 'electronic drum', sorts Price: Low to High, and opens the top 3 product pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
