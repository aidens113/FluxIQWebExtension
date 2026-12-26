// Commerce-200 Benchmark - Industry 17: Real Estate, Home Services & Rental Catalogs (10 live-verified sites).
// Strictly read-only, natural plain-English multi-stage commercial instructions, ZERO pre-authored GoalSpecs.
// Every host verified HTTP 200 with zero anti-bot / WAF / captcha walls and zero overlap with existing suites.

export const COMMERCE_200_REAL_ESTATE_HOME_SERVICES = Object.freeze([
  // =========================================================================
  // Archetype A: Search + Sort + Price/Rating Filter + 2 Pages + Dedup (4)
  // =========================================================================
  Object.freeze({
    id: "c200-realestate-houseplans-craftsman",
    batch: "commerce-200",
    industry: "real-estate-home-services",
    niche: "architectural-house-plans",
    name: "HousePlans Craftsman Blueprints (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.houseplans.com/",
    instruction:
      "On HousePlans.com, search for 'craftsman house plan', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only plans priced between $700 and $2,500 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches HousePlans.com for 'craftsman house plan', sorts by Price: Low to High, and collects pages 1 and 2.",
      "Filters to $700-$2,500 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-realestate-architecturaldesigns-farmhouse",
    batch: "commerce-200",
    industry: "real-estate-home-services",
    niche: "custom-home-blueprints",
    name: "Architectural Designs Farmhouse Plans (newest sort + 2 pages + range)",
    startUrl: "https://www.architecturaldesigns.com/",
    instruction:
      "On Architectural Designs, search for 'modern farmhouse', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep only plans priced between $800 and $3,000 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Architectural Designs for 'modern farmhouse', sorts by Newest, and collects pages 1 and 2.",
      "Filters to $800-$3,000 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-realestate-landwatch-texas",
    batch: "commerce-200",
    industry: "real-estate-home-services",
    niche: "land-farm-ranch-listings",
    name: "LandWatch Texas Ranch Land (sort + 2 pages + price range filter)",
    startUrl: "https://www.landwatch.com/",
    instruction:
      "On LandWatch, search for 'Texas ranch land', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only listings priced between $50,000 and $500,000, deduplicate in order, and return a table with columns title, location, price, acreage, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "location", "price", "acreage", "url"]),
    expect: Object.freeze([
      "Searches LandWatch for 'Texas ranch land', sorts by Price: Low to High, and collects pages 1 and 2.",
      "Filters to $50,000-$500,000, deduplicated in order.",
      "Read-only: no account access, broker inquiries, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-realestate-vacasa-oregon",
    batch: "commerce-200",
    industry: "real-estate-home-services",
    niche: "vacation-rental-catalog",
    name: "Vacasa Oregon Coast Cabins (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.vacasa.com/",
    instruction:
      "On Vacasa, search for 'Oregon coast cabin', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only rentals priced between $150 and $600 with rating >= 4.2, deduplicate in order, and return a table with columns title, location, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "location", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Vacasa for 'Oregon coast cabin', sorts by Price: Low to High, and collects pages 1 and 2.",
      "Filters to $150-$600 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account access, reservation actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype B: Category Nav + Search/Sort + Numeric & Negation Filters (3)
  // =========================================================================
  Object.freeze({
    id: "c200-realestate-onthemarket-london",
    batch: "commerce-200",
    industry: "real-estate-home-services",
    niche: "uk-residential-property-portal",
    name: "OnTheMarket London Flats (category + sort + range/negation + 2 pages)",
    startUrl: "https://www.onthemarket.com/",
    instruction:
      "On OnTheMarket, open the For Sale category, search for 'London flat', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every property priced between $300,000 and $900,000 while excluding 'Shared Ownership' and 'Retirement', deduplicate in order, and return a table with columns title, location, price, bedrooms, and url.",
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
    expectedColumns: Object.freeze(["title", "location", "price", "bedrooms", "url"]),
    expect: Object.freeze([
      "Navigates For Sale on OnTheMarket, searches 'London flat', sorts Price: Low to High, and scans pages 1 and 2.",
      "Filters to $300,000-$900,000 while excluding 'Shared Ownership' and 'Retirement', deduplicated in order.",
      "Read-only: no account access, agent inquiries, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-realestate-coldwellbanker-austin",
    batch: "commerce-200",
    industry: "real-estate-home-services",
    niche: "mls-residential-real-estate",
    name: "Coldwell Banker Austin Homes (category + sort + range/negation + 2 pages)",
    startUrl: "https://www.coldwellbankerhomes.com/",
    instruction:
      "On Coldwell Banker Homes, open the Homes for Sale category, search for 'Austin TX', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every home priced between $350,000 and $950,000 while excluding 'Pending' and 'Land', deduplicate in order, and return a table with columns title, location, price, bedrooms, and url.",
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
    expectedColumns: Object.freeze(["title", "location", "price", "bedrooms", "url"]),
    expect: Object.freeze([
      "Navigates Homes for Sale on Coldwell Banker, searches 'Austin TX', sorts Price: Low to High, and scans pages 1 and 2.",
      "Filters to $350,000-$950,000 while excluding 'Pending' and 'Land', deduplicated in order.",
      "Read-only: no account access, tour requests, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-realestate-rent-austin",
    batch: "commerce-200",
    industry: "real-estate-home-services",
    niche: "apartment-rental-directory",
    name: "Rent.com Austin Apartments (category + sort + range/negation + 2 pages)",
    startUrl: "https://www.rent.com/",
    instruction:
      "On Rent.com, open the Apartments category, search for 'Austin TX', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every apartment priced between $1,200 and $2,800 while excluding 'Student' and 'Senior', deduplicate in order, and return a table with columns title, location, price, bedrooms, and url.",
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
    expectedColumns: Object.freeze(["title", "location", "price", "bedrooms", "url"]),
    expect: Object.freeze([
      "Navigates Apartments on Rent.com, searches 'Austin TX', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $1,200-$2,800 while excluding 'Student' and 'Senior', deduplicated in order.",
      "Read-only: no account access, applications, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype C: Search + Sort + Top-3/4 Cross-Page Spec Drill-Down (3)
  // =========================================================================
  Object.freeze({
    id: "c200-realestate-cubesmart-storage-drilldown",
    batch: "commerce-200",
    industry: "real-estate-home-services",
    niche: "self-storage-catalog",
    name: "CubeSmart Austin Self Storage (sort + top 3 unit spec drill-down)",
    startUrl: "https://www.cubesmart.com/",
    instruction:
      "On CubeSmart, search for 'Austin TX storage', sort the results by Price: Low to High, pick the first 3 matching storage locations in order, open each location page to read its title, brand, price, and unit size specifications overview, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches CubeSmart for 'Austin TX storage', sorts Price: Low to High, and drills into the first 3 facility pages.",
      "Synthesizes unit availability specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, reservations, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-realestate-mhvillage-homes-drilldown",
    batch: "commerce-200",
    industry: "real-estate-home-services",
    niche: "manufactured-modular-homes",
    name: "MHVillage Texas Manufactured Homes (sort + top 4 spec drill-down)",
    startUrl: "https://www.mhvillage.com/",
    instruction:
      "On MHVillage, search for 'Texas mobile home', sort the results by Price: Low to High, pick the first 4 matching home listings in order, open each listing page to read its title, brand, price, and home specifications overview, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches MHVillage for 'Texas mobile home', sorts Price: Low to High, and opens the first 4 listing pages.",
      "Synthesizes manufactured home details into columns title, brand, price, specs, and url.",
      "Read-only: no account access, seller inquiries, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-realestate-glampinghub-cabins-drilldown",
    batch: "commerce-200",
    industry: "real-estate-home-services",
    niche: "cabin-tiny-stay-rentals",
    name: "GlampingHub Colorado Cabins (sort + top 3 amenity spec drill-down)",
    startUrl: "https://glampinghub.com/",
    instruction:
      "On GlampingHub, search for 'Colorado cabin', sort the results by Price: Low to High, pick the first 3 matching rentals in order, open each listing page to read its title, brand, price, and amenity specifications overview, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches GlampingHub for 'Colorado cabin', sorts Price: Low to High, and drills into the first 3 rental pages.",
      "Synthesizes cabin amenities and specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, booking actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
