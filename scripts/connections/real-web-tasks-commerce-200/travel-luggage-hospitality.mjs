// Commerce-200 Benchmark - Industry 16: Travel, Luggage, Hospitality & Experiences (10 live-verified sites).
// Strictly read-only, natural plain-English multi-stage commercial instructions, ZERO pre-authored GoalSpecs.
// Every host verified HTTP 200 with zero anti-bot / WAF / captcha walls and zero overlap with existing suites.

export const COMMERCE_200_TRAVEL_LUGGAGE_HOSPITALITY = Object.freeze([
  // =========================================================================
  // Archetype A: Search + Sort + Price/Rating Filter + 2 Pages + Dedup (4)
  // =========================================================================
  Object.freeze({
    id: "c200-travel-peakdesign-backpacks",
    batch: "commerce-200",
    industry: "travel-luggage-hospitality",
    niche: "travel-backpacks-organizers",
    name: "Peak Design Travel Backpacks (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.peakdesign.com/",
    instruction:
      "On Peak Design, search for 'travel backpack', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $150 and $450 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Peak Design for 'travel backpack', sorts by Price: Low to High, and collects pages 1 and 2.",
      "Filters to $150-$450 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-travel-july-carryon",
    batch: "commerce-200",
    industry: "travel-luggage-hospitality",
    niche: "hard-shell-luggage",
    name: "July Carry-On Luggage (high-to-low sort + 2 pages + price/rating)",
    startUrl: "https://july.com/us/",
    instruction:
      "On July, search for 'carry on luggage', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep only items priced between $200 and $500 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches July for 'carry on luggage', sorts by Price: High to Low, and collects pages 1 and 2.",
      "Filters to $200-$500 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-travel-mysteryranch-packs",
    batch: "commerce-200",
    industry: "travel-luggage-hospitality",
    niche: "expedition-travel-packs",
    name: "Mystery Ranch Travel Packs (top rated sort + 2 pages + price/rating)",
    startUrl: "https://www.mysteryranch.com/",
    instruction:
      "On Mystery Ranch, search for 'travel pack', sort the results by Top Rated, go through the first 2 pages of results (stopping after page 2), keep only items priced between $100 and $400 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Mystery Ranch for 'travel pack', sorts by Top Rated, and collects pages 1 and 2.",
      "Filters to $100-$400 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-travel-intrepidtravel-japan",
    batch: "commerce-200",
    industry: "travel-luggage-hospitality",
    niche: "small-group-adventure-tours",
    name: "Intrepid Travel Japan Tours (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.intrepidtravel.com/us",
    instruction:
      "On Intrepid Travel, search for 'Japan tour', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only tours priced between $1,500 and $6,000 with rating >= 4.0, deduplicate in order, and return a table with columns title, duration, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "duration", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Intrepid Travel for 'Japan tour', sorts by Price: Low to High, and collects pages 1 and 2.",
      "Filters to $1,500-$6,000 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, booking actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype B: Category Nav + Search/Sort + Numeric & Negation Filters (3)
  // =========================================================================
  Object.freeze({
    id: "c200-travel-victorinox-luggage",
    batch: "commerce-200",
    industry: "travel-luggage-hospitality",
    niche: "swiss-luggage-travel-gear",
    name: "Victorinox Travel Gear Carry-Ons (category + sort + range/negation + 2 pages)",
    startUrl: "https://www.victorinox.com/en-US/",
    instruction:
      "On Victorinox, open the Travel Gear category, search for 'carry-on', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every item priced between $200 and $800 while excluding 'Out of Stock' and 'Accessory', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates to Travel Gear on Victorinox, searches 'carry-on', sorts Price: Low to High, and scans pages 1 and 2.",
      "Filters to $200-$800 while excluding 'Out of Stock' and 'Accessory', deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-travel-gadventures-peru",
    batch: "commerce-200",
    industry: "travel-luggage-hospitality",
    niche: "guided-expedition-tours",
    name: "G Adventures Peru Tours (category + OR/negation + range + 2 pages)",
    startUrl: "https://www.gadventures.com/",
    instruction:
      "On G Adventures, open the Destinations category, search for 'Peru', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every tour priced between $800 and $4,500 whose title contains 'Inca' or 'Andes' (case-insensitive) while excluding 'Family' and 'Private', and return a table with columns title, duration, price, rating, and url.",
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
    expectedColumns: Object.freeze(["title", "duration", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates Destinations on G Adventures, searches 'Peru', sorts Price: Low to High, and collects pages 1 and 2.",
      "Applies price range $800-$4,500 plus OR ('Inca'/'Andes') and negation ('Family'/'Private') filters.",
      "Read-only: no account access, booking actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-travel-contiki-italy",
    batch: "commerce-200",
    industry: "travel-luggage-hospitality",
    niche: "group-vacation-packages",
    name: "Contiki Italy Trips (category + search + range/negation + 2 pages)",
    startUrl: "https://www.contiki.com/en-us",
    instruction:
      "On Contiki, open the Europe category, search for 'Italy', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every trip priced between $1,000 and $4,000 while excluding 'Ski' and 'Sailing', deduplicate in order, and return a table with columns title, duration, price, rating, and url.",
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
    expectedColumns: Object.freeze(["title", "duration", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates Europe on Contiki, searches 'Italy', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $1,000-$4,000 while excluding 'Ski' and 'Sailing', deduplicated in order.",
      "Read-only: no account access, booking actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype C: Search + Sort + Top-3/4 Cross-Page Spec Drill-Down (3)
  // =========================================================================
  Object.freeze({
    id: "c200-travel-trafalgar-europe-drilldown",
    batch: "commerce-200",
    industry: "travel-luggage-hospitality",
    niche: "guided-europe-vacations",
    name: "Trafalgar Italy Tours (sort + top 3 itinerary spec drill-down)",
    startUrl: "https://www.trafalgar.com/en-us",
    instruction:
      "On Trafalgar, search for 'Italy tour', sort the results by Price: Low to High, pick the first 3 matching tours in order, open each tour page to read its title, brand, price, and itinerary specifications overview, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Trafalgar for 'Italy tour', sorts Price: Low to High, and drills into the first 3 tour pages.",
      "Synthesizes detail-page specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, booking actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-travel-amtrakvacations-rail-drilldown",
    batch: "commerce-200",
    industry: "travel-luggage-hospitality",
    niche: "rail-vacation-packages",
    name: "Amtrak Vacations National Parks Rail Tours (sort + top 3 drill-down)",
    startUrl: "https://www.amtrakvacations.com/",
    instruction:
      "On Amtrak Vacations, search for 'National Parks', sort the results by Price: Low to High, pick the first 3 matching rail packages in order, open each package page to read its title, brand, price, and route specifications overview, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Amtrak Vacations for 'National Parks', sorts Price: Low to High, and drills into the first 3 pages.",
      "Synthesizes rail itinerary specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, booking actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-travel-roadscholar-tours-drilldown",
    batch: "commerce-200",
    industry: "travel-luggage-hospitality",
    niche: "educational-travel-programs",
    name: "Road Scholar Greece Educational Tours (sort + top 4 spec drill-down)",
    startUrl: "https://www.roadscholar.org/",
    instruction:
      "On Road Scholar, search for 'Greece', sort the results by Price: Low to High, pick the first 4 matching programs in order, open each program page to read its title, brand, price, and schedule specifications overview, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Road Scholar for 'Greece', sorts Price: Low to High, and drills into the first 4 program pages.",
      "Synthesizes program details into columns title, brand, price, specs, and url.",
      "Read-only: no account access, enrollment actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
