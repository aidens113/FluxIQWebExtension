// Commerce-200 Benchmark - Industry 18: Crafts, Fabric, Sewing & Art Supplies (10 live-verified sites).
// Strictly read-only, natural plain-English multi-stage commercial instructions, ZERO pre-authored GoalSpecs.
// Every host verified HTTP 200 with zero anti-bot / WAF / captcha walls and zero overlap with existing suites.

export const COMMERCE_200_CRAFTS_ART_SUPPLIES = Object.freeze([
  // =========================================================================
  // Archetype A: Search + Sort + Price/Rating Filter + 2 Pages + Dedup (4)
  // =========================================================================
  Object.freeze({
    id: "c200-crafts-dickblick-acrylic",
    batch: "commerce-200",
    industry: "crafts-art-supplies",
    niche: "fine-art-paints",
    name: "BLICK Art Materials Acrylic Paint Sets (sort + 2 pages + price/rating)",
    startUrl: "https://www.dickblick.com/",
    instruction:
      "On BLICK Art Materials, search for 'acrylic paint set', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $15 and $120 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches BLICK Art Materials for 'acrylic paint set', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $15-$120 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-crafts-utrechtart-oilpaint",
    batch: "commerce-200",
    industry: "crafts-art-supplies",
    niche: "studio-oil-paints",
    name: "Utrecht Art Supplies Oil Paints (high-to-low sort + 2 pages + range)",
    startUrl: "https://www.utrechtart.com/",
    instruction:
      "On Utrecht Art Supplies, search for 'oil paint', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep only items priced between $12 and $150 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Utrecht Art Supplies for 'oil paint', sorts Price: High to Low, and collects pages 1 and 2.",
      "Filters to $12-$150 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-crafts-woolwarehouse-merino",
    batch: "commerce-200",
    industry: "crafts-art-supplies",
    niche: "knitting-crochet-yarn",
    name: "Wool Warehouse Merino Yarn (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.woolwarehouse.co.uk/",
    instruction:
      "On Wool Warehouse, search for 'merino yarn', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $5 and $40 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Wool Warehouse for 'merino yarn', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $5-$40 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, basket actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-crafts-fatquartershop-quilting",
    batch: "commerce-200",
    industry: "crafts-art-supplies",
    niche: "quilting-fabric-bundles",
    name: "Fat Quarter Shop Quilting Fabric Bundles (newest sort + 2 pages + range)",
    startUrl: "https://www.fatquartershop.com/",
    instruction:
      "On Fat Quarter Shop, search for 'quilting fabric bundle', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep only items priced between $20 and $140 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Fat Quarter Shop for 'quilting fabric bundle', sorts by Newest, and collects pages 1 and 2.",
      "Filters to $20-$140 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype B: Category Nav + Search/Sort + Numeric & Negation Filters (3)
  // =========================================================================
  Object.freeze({
    id: "c200-crafts-knitpicks-yarn",
    batch: "commerce-200",
    industry: "crafts-art-supplies",
    niche: "wool-knitting-supplies",
    name: "Knit Picks Worsted Wool Yarn (category + sort + range/negation + 2 pages)",
    startUrl: "https://www.knitpicks.com/",
    instruction:
      "On Knit Picks, open the Yarn category, search for 'worsted wool', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every yarn priced between $4 and $35 while excluding 'Out of Stock' and 'Pattern', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Yarn on Knit Picks, searches 'worsted wool', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $4-$35 while excluding 'Out of Stock' and 'Pattern', deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-crafts-connectingthreads-fabric",
    batch: "commerce-200",
    industry: "crafts-art-supplies",
    niche: "quilting-cotton-thread",
    name: "Connecting Threads Cotton Quilt Fabric (category + range/negation + 2 pages)",
    startUrl: "https://www.connectingthreads.com/",
    instruction:
      "On Connecting Threads, open the Fabrics category, search for 'cotton quilt', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every item priced between $10 and $90 while excluding 'Out of Stock' and 'Backing', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Fabrics on Connecting Threads, searches 'cotton quilt', sorts Price: Low to High, and scans pages 1 and 2.",
      "Filters to $10-$90 while excluding 'Out of Stock' and 'Backing', deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-crafts-onlinefabricstore-linen",
    batch: "commerce-200",
    industry: "crafts-art-supplies",
    niche: "apparel-upholstery-fabric",
    name: "OnlineFabricStore Linen Fabric (category + sort + range/negation + 2 pages)",
    startUrl: "https://www.onlinefabricstore.com/",
    instruction:
      "On OnlineFabricStore, open the Fabric category, search for 'linen fabric', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every fabric priced between $8 and $45 while excluding 'Sample' and 'Remnant', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Navigates Fabric on OnlineFabricStore, searches 'linen fabric', sorts Price: Low to High, and scans pages 1 and 2.",
      "Filters to $8-$45 while excluding 'Sample' and 'Remnant', deduplicated in order.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Archetype C: Search + Sort + Top-3/4 Cross-Page Spec Drill-Down (3)
  // =========================================================================
  Object.freeze({
    id: "c200-crafts-misterart-brushes-drilldown",
    batch: "commerce-200",
    industry: "crafts-art-supplies",
    niche: "brushes-watercolor-tools",
    name: "MisterArt Watercolor Brush Sets (sort + top 3 spec drill-down)",
    startUrl: "https://www.misterart.com/",
    instruction:
      "On MisterArt, search for 'watercolor brush set', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, and bristle specifications overview, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches MisterArt for 'watercolor brush set', sorts Price: Low to High, and opens the first 3 product pages.",
      "Synthesizes brush specifications into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-crafts-firemountaingems-beads-drilldown",
    batch: "commerce-200",
    industry: "crafts-art-supplies",
    niche: "beads-jewelry-making",
    name: "Fire Mountain Gems Sterling Silver Beads (sort + top 4 spec drill-down)",
    startUrl: "https://www.firemountaingems.com/",
    instruction:
      "On Fire Mountain Gems, search for 'sterling silver beads', sort the results by Price: Low to High, pick the first 4 matching products in order, open each product page to read its title, brand, price, and bead specifications overview, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Fire Mountain Gems for 'sterling silver beads', sorts Price: Low to High, and opens the first 4 pages.",
      "Synthesizes bead size and material specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-crafts-123stitch-embroidery-drilldown",
    batch: "commerce-200",
    industry: "crafts-art-supplies",
    niche: "cross-stitch-embroidery",
    name: "123Stitch Cross Stitch Kits (sort + top 3 spec drill-down)",
    startUrl: "https://123stitch.com/",
    instruction:
      "On 123Stitch, search for 'cross stitch kit', sort the results by Price: Low to High, pick the first 3 matching kits in order, open each product page to read its title, brand, price, and kit specifications overview, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches 123Stitch for 'cross stitch kit', sorts Price: Low to High, and drills into the first 3 kit pages.",
      "Synthesizes stitch count and fabric specs into columns title, brand, price, specs, and url.",
      "Read-only: no account access, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
