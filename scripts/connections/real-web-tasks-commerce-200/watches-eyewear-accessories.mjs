// Commerce-200 Benchmark - Industry 20: Watches, Eyewear, Jewelry & Accessories (10 live-verified sites).
// Strictly read-only, natural plain-English multi-stage commercial instructions, ZERO pre-authored GoalSpecs.
// Every host verified HTTP 200 with zero anti-bot / WAF / captcha walls and zero overlap with existing suites.

export const COMMERCE_200_WATCHES_EYEWEAR_ACCESSORIES = Object.freeze([
  // =========================================================================
  // Archetype A: Search + Sort + Price/Rating Filter + 2 Pages + Dedup (4)
  // =========================================================================
  Object.freeze({
    id: "c200-watches-citizenwatch-ecodrive",
    batch: "commerce-200",
    industry: "watches-eyewear-accessories",
    niche: "solar-chronograph-watches",
    name: "Citizen Eco-Drive Chronographs (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.citizenwatch.com/us/en/",
    instruction:
      "On Citizen Watch, search for 'Eco-Drive chronograph', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only watches priced between $200 and $750 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Citizen Watch for 'Eco-Drive chronograph', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $200-$750 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-watches-bulova-automatic",
    batch: "commerce-200",
    industry: "watches-eyewear-accessories",
    niche: "mechanical-dress-watches",
    name: "Bulova Automatic Watches (high-to-low sort + 2 pages + price/rating)",
    startUrl: "https://www.bulova.com/us/en/",
    instruction:
      "On Bulova, search for 'automatic watch', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep only watches priced between $250 and $900 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Bulova for 'automatic watch', sorts Price: High to Low, and collects pages 1 and 2.",
      "Filters to $250-$900 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-watches-zennioptical-glasses",
    batch: "commerce-200",
    industry: "watches-eyewear-accessories",
    niche: "prescription-eyewear",
    name: "Zenni Optical Titanium Eyeglasses (top rated sort + 2 pages + range)",
    startUrl: "https://www.zennioptical.com/",
    instruction:
      "On Zenni Optical, search for 'titanium eyeglasses', sort the results by Top Rated, go through the first 2 pages of results (stopping after page 2), keep only frames priced between $25 and $120 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Zenni Optical for 'titanium eyeglasses', sorts by Top Rated, and collects pages 1 and 2.",
      "Filters to $25-$120 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-watches-bluenile-earrings",
    batch: "commerce-200",
    industry: "watches-eyewear-accessories",
    niche: "fine-gold-jewelry",
    name: "Blue Nile Gold Hoop Earrings (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.bluenile.com/",
    instruction:
      "On Blue Nile, search for 'gold hoop earrings', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $100 and $600 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Blue Nile for 'gold hoop earrings', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $100-$600 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype B: Category Nav + Search/Sort + Numeric & Negation Filters (3)
  // =========================================================================
  Object.freeze({
    id: "c200-watches-tissot-mens",
    batch: "commerce-200",
    industry: "watches-eyewear-accessories",
    niche: "swiss-automatic-watches",
    name: "Tissot Men's Automatic Watches (category + sort + range/negation + 2 pages)",
    startUrl: "https://www.tissotwatches.com/en-us/",
    instruction:
      "On Tissot, open the Men category, search for 'automatic', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every watch priced between $350 and $1,200 while excluding 'Out of Stock' and 'Strap', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Men on Tissot, searches 'automatic', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $350-$1,200 while excluding 'Out of Stock' and 'Strap', deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-watches-swatch-chronograph",
    batch: "commerce-200",
    industry: "watches-eyewear-accessories",
    niche: "swiss-everyday-watches",
    name: "Swatch Chronographs (category + search + range/negation + 2 pages)",
    startUrl: "https://www.swatch.com/en-us/",
    instruction:
      "On Swatch, open the Watches category, search for 'chronograph', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every watch priced between $80 and $350 while excluding 'Kids' and 'Battery', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Watches on Swatch, searches 'chronograph', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $80-$350 while excluding 'Kids' and 'Battery', deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-watches-framesdirect-sunglasses",
    batch: "commerce-200",
    industry: "watches-eyewear-accessories",
    niche: "designer-polarized-sunglasses",
    name: "FramesDirect Polarized Aviators (category + sort + range/negation + 2 pages)",
    startUrl: "https://www.framesdirect.com/",
    instruction:
      "On FramesDirect, open the Sunglasses category, search for 'polarized aviator', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every frame priced between $90 and $350 while excluding 'Youth' and 'Case', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Sunglasses on FramesDirect, searches 'polarized aviator', sorts Price: Low to High, and scans pages 1 and 2.",
      "Filters to $90-$350 while excluding 'Youth' and 'Case', deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype C: Search + Sort + Top-3/4 Cross-Page Spec Drill-Down (3)
  // =========================================================================
  Object.freeze({
    id: "c200-watches-creationwatches-seiko-drilldown",
    batch: "commerce-200",
    industry: "watches-eyewear-accessories",
    niche: "mechanical-diver-watches",
    name: "CreationWatches Seiko Automatic Divers (sort + top 4 spec drill-down)",
    startUrl: "https://www.creationwatches.com/",
    instruction:
      "On CreationWatches, search for 'Seiko automatic diver', sort the results by Price: Low to High, pick the first 4 matching watches in order, open each product page to read its title, brand, price, and movement or water resistance specifications overview, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches CreationWatches for 'Seiko automatic diver', sorts Price: Low to High, and opens the first 4 pages.",
      "Synthesizes caliber and case specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-watches-crownandbuckle-straps-drilldown",
    batch: "commerce-200",
    industry: "watches-eyewear-accessories",
    niche: "watch-straps-accessories",
    name: "Crown & Buckle Leather Watch Straps (sort + top 3 spec drill-down)",
    startUrl: "https://www.crownandbuckle.com/",
    instruction:
      "On Crown & Buckle, search for 'leather watch strap', sort the results by Price: Low to High, pick the first 3 matching straps in order, open each product page to read its title, brand, price, and lug width or leather specifications overview, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Crown & Buckle for 'leather watch strap', sorts Price: Low to High, and drills into the first 3 pages.",
      "Synthesizes lug width, length, and buckle specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-watches-swarovski-necklaces-drilldown",
    batch: "commerce-200",
    industry: "watches-eyewear-accessories",
    niche: "crystal-jewelry-accessories",
    name: "Swarovski Crystal Pendant Necklaces (sort + top 3 spec drill-down)",
    startUrl: "https://www.swarovski.com/en-US",
    instruction:
      "On Swarovski, search for 'crystal pendant necklace', sort the results by Price: Low to High, pick the first 3 matching necklaces in order, open each product page to read its title, brand, price, and chain length or material specifications overview, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Swarovski for 'crystal pendant necklace', sorts Price: Low to High, and opens the first 3 pages.",
      "Synthesizes plating, length, and crystal specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, bag actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
