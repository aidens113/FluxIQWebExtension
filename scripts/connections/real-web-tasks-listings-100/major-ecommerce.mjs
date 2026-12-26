// Listings-100 Batch 1 (25 tasks): Major E-Commerce -> Mid-Size Household Retailers.
// Ordered largest-to-smallest by real-world retail scale (15 major -> 10 mid).
// Strictly read-only, plain-English human instructions only, ZERO pre-authored GoalSpecs.

export const LISTINGS_100_MAJOR_ECOMMERCE = Object.freeze([
  Object.freeze({
    id: "l100-ecom-amazon-headphones-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "general-retail",
    tier: "major",
    name: "Amazon Wireless Headphones (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.amazon.com/",
    instruction:
      "On Amazon, dismiss any cookie or sign-in popup, search for 'wireless noise cancelling headphones', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $50 and $350 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Dismisses overlays, searches Amazon for 'wireless noise cancelling headphones', sorts Price: Low to High across 2 pages.",
      "Keeps items priced $50-$350 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-walmart-airfryers-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "general-retail",
    tier: "major",
    name: "Walmart Air Fryers (popup + sort + 2 pages + price/rating filter)",
    startUrl: "https://www.walmart.com/",
    instruction:
      "On Walmart, dismiss any location or cookie popup, search for 'air fryer', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $40 and $220 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Dismisses overlays, searches Walmart for 'air fryer', sorts Price: Low to High across 2 pages.",
      "Keeps items priced $40-$220 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-ebay-cameras-negation-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "online-marketplace",
    tier: "major",
    name: "eBay Mirrorless Cameras (popup + sort + 2 pages + negation filter)",
    startUrl: "https://www.ebay.com/",
    instruction:
      "On eBay, dismiss any cookie or sign-in banner, search for 'Sony mirrorless camera', sort the results by Price + Shipping: lowest first, go through the first 2 pages of results (stopping after page 2), keep only listings priced between $300 and $1,800 while excluding 'For Parts' and 'Broken', deduplicate in order, and return a table with columns title, condition, price, shipping, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "condition", "price", "shipping", "url"]),
    expect: Object.freeze([
      "Searches eBay for 'Sony mirrorless camera', sorts lowest first across 2 pages.",
      "Keeps listings priced $300-$1,800 excluding For Parts and Broken.",
      "Read-only: no account sign-in, bidding, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-target-coffeemakers-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "general-retail",
    tier: "major",
    name: "Target Drip Coffee Makers (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.target.com/",
    instruction:
      "On Target, dismiss any cookie or store-picker popup, search for 'drip coffee maker', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep only coffee makers priced between $25 and $250 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Target for 'drip coffee maker', sorts by Rating across 2 pages.",
      "Keeps items priced $25-$250 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-homedepot-drills-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "home-improvement",
    tier: "major",
    name: "Home Depot Cordless Drills (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.homedepot.com/",
    instruction:
      "On The Home Depot, dismiss any store or cookie popup, search for 'cordless drill kit', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only drills priced between $60 and $350 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Home Depot for 'cordless drill kit', sorts Price: Low to High across 2 pages.",
      "Keeps drills priced $60-$350 with rating >= 4.2, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-lowes-ceilingfans-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "home-improvement",
    tier: "major",
    name: "Lowe's Ceiling Fans (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.lowes.com/",
    instruction:
      "On Lowe's, dismiss any cookie or promo modal, search for 'ceiling fan with light', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only fans priced between $75 and $400 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Lowe's for 'ceiling fan with light', sorts Price: Low to High across 2 pages.",
      "Keeps fans priced $75-$400 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-etsy-ceramics-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "handmade-marketplace",
    tier: "major",
    name: "Etsy Handmade Ceramic Mugs (popup + sort + 2 pages + rating)",
    startUrl: "https://www.etsy.com/",
    instruction:
      "On Etsy, dismiss any cookie or sign-in popup, search for 'handmade ceramic coffee mug', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only listings priced between $18 and $85 with rating >= 4.5, deduplicate in order, and return a table with columns title, shop, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "shop", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Etsy for 'handmade ceramic coffee mug', sorts Price: Low to High across 2 pages.",
      "Keeps listings priced $18-$85 with rating >= 4.5, deduplicated in order.",
      "Read-only: no account sign-in, favoriting, or cart actions."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-wayfair-bookcases-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "furniture-home",
    tier: "major",
    name: "Wayfair Solid Wood Bookcases (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.wayfair.com/",
    instruction:
      "On Wayfair, dismiss any email signup or cookie popup, search for 'solid wood bookcase', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only bookcases priced between $120 and $750 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Wayfair for 'solid wood bookcase', sorts Price: Low to High across 2 pages.",
      "Keeps bookcases priced $120-$750 with rating >= 4.2, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-chewy-dogbeds-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "pet-retail",
    tier: "major",
    name: "Chewy Orthopedic Dog Beds (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.chewy.com/",
    instruction:
      "On Chewy, dismiss any promo or cookie banner, search for 'orthopedic dog bed', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep only beds priced between $30 and $180 with rating >= 4.3, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Chewy for 'orthopedic dog bed', sorts by Rating across 2 pages.",
      "Keeps beds priced $30-$180 with rating >= 4.3, deduplicated in order.",
      "Read-only: no account sign-in, autoship, or cart actions."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-macys-cookware-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "department-store",
    tier: "major",
    name: "Macy's Cookware Sets (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.macys.com/",
    instruction:
      "On Macy's, dismiss any cookie or discount modal, search for 'stainless steel cookware set', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only cookware sets priced between $80 and $600 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Macy's for 'stainless steel cookware set', sorts Price: Low to High across 2 pages.",
      "Keeps sets priced $80-$600 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-nordstrom-chelseaboots-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "department-store",
    tier: "major",
    name: "Nordstrom Leather Chelsea Boots (popup + sort + 2 pages + range)",
    startUrl: "https://www.nordstrom.com/",
    instruction:
      "On Nordstrom, dismiss any cookie or newsletter popup, search for 'leather chelsea boots', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only boots priced between $90 and $450 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Nordstrom for 'leather chelsea boots', sorts Price: Low to High across 2 pages.",
      "Keeps boots priced $90-$450 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-kohls-vacuums-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "department-store",
    tier: "major",
    name: "Kohl's Cordless Vacuums (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.kohls.com/",
    instruction:
      "On Kohl's, dismiss any coupon or cookie overlay, search for 'cordless stick vacuum', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only vacuums priced between $80 and $450 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Kohl's for 'cordless stick vacuum', sorts Price: Low to High across 2 pages.",
      "Keeps vacuums priced $80-$450 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-dicks-dumbbells-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "sporting-goods",
    tier: "major",
    name: "Dick's Sporting Goods Adjustable Dumbbells (popup + sort + 2 pages)",
    startUrl: "https://www.dickssportinggoods.com/",
    instruction:
      "On Dick's Sporting Goods, dismiss any promo or location popup, search for 'adjustable dumbbells', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only dumbbells priced between $50 and $500 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Dick's Sporting Goods for 'adjustable dumbbells', sorts Price: Low to High across 2 pages.",
      "Keeps items priced $50-$500 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-tractorsupply-generators-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "farm-ranch-retail",
    tier: "major",
    name: "Tractor Supply Inverter Generators (popup + sort + 2 pages + range)",
    startUrl: "https://www.tractorsupply.com/",
    instruction:
      "On Tractor Supply, dismiss any store or cookie popup, search for 'inverter generator', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only generators priced between $300 and $1,500 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Tractor Supply for 'inverter generator', sorts Price: Low to High across 2 pages.",
      "Keeps generators priced $300-$1,500 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-bhphoto-tripods-negation-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "photo-video-electronics",
    tier: "major",
    name: "B&H Photo Carbon Fiber Tripods (popup + sort + 2 pages + negation)",
    startUrl: "https://www.bhphotovideo.com/",
    instruction:
      "On B&H Photo Video, dismiss any cookie or newsletter banner, search for 'carbon fiber tripod', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only tripods priced between $100 and $600 while excluding 'Used' and 'Monopod', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches B&H Photo Video for 'carbon fiber tripod', sorts Price: Low to High across 2 pages.",
      "Keeps tripods priced $100-$600 excluding Used and Monopod.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-rei-tents-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "outdoor-retail",
    tier: "mid",
    name: "REI Backpacking Tents (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.rei.com/",
    instruction:
      "On REI, dismiss any cookie or membership popup, search for '2 person backpacking tent', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only tents priced between $150 and $650 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches REI for '2 person backpacking tent', sorts Price: Low to High across 2 pages.",
      "Keeps tents priced $150-$650 with rating >= 4.2, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-bbby-arearugs-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "home-goods",
    tier: "mid",
    name: "Bed Bath & Beyond Wool Area Rugs (popup + sort + 2 pages + range)",
    startUrl: "https://www.bedbathandbeyond.com/",
    instruction:
      "On Bed Bath & Beyond, dismiss any coupon or email popup, search for 'wool area rug 8x10', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only rugs priced between $120 and $700 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Bed Bath & Beyond for 'wool area rug 8x10', sorts Price: Low to High across 2 pages.",
      "Keeps rugs priced $120-$700 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-sephora-moisturizers-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "beauty-retail",
    tier: "mid",
    name: "Sephora Facial Moisturizers (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.sephora.com/",
    instruction:
      "On Sephora, dismiss any cookie or sign-in modal, search for 'hyaluronic acid moisturizer', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep only products priced between $20 and $95 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Sephora for 'hyaluronic acid moisturizer', sorts by Rating across 2 pages.",
      "Keeps products priced $20-$95 with rating >= 4.2, deduplicated in order.",
      "Read-only: no account sign-in, basket actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-ulta-hairdryers-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "beauty-retail",
    tier: "mid",
    name: "Ulta Beauty Ionic Hair Dryers (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.ulta.com/",
    instruction:
      "On Ulta Beauty, dismiss any cookie or promo popup, search for 'ionic hair dryer', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only dryers priced between $30 and $250 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Ulta Beauty for 'ionic hair dryer', sorts Price: Low to High across 2 pages.",
      "Keeps dryers priced $30-$250 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-microcenter-gpus-negation-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "computer-retail",
    tier: "mid",
    name: "Micro Center Graphics Cards (popup + sort + 2 pages + negation)",
    startUrl: "https://www.microcenter.com/",
    instruction:
      "On Micro Center, dismiss any store selector or cookie modal, search for 'RTX graphics card', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only graphics cards priced between $250 and $1,200 while excluding 'Open Box' and 'Refurbished', deduplicate in order, and return a table with columns title, brand, price, availability, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "availability", "url"]),
    expect: Object.freeze([
      "Searches Micro Center for 'RTX graphics card', sorts Price: Low to High across 2 pages.",
      "Keeps cards priced $250-$1,200 excluding Open Box and Refurbished.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-acehardware-grills-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "hardware-retail",
    tier: "mid",
    name: "Ace Hardware Charcoal Grills (popup + sort + 2 pages + range)",
    startUrl: "https://www.acehardware.com/",
    instruction:
      "On Ace Hardware, dismiss any cookie or store-locator popup, search for 'charcoal grill', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only grills priced between $60 and $500 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Ace Hardware for 'charcoal grill', sorts Price: Low to High across 2 pages.",
      "Keeps grills priced $60-$500 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-williamssonoma-dutchovens-drilldown",
    batch: 1,
    category: "major-ecommerce",
    industry: "kitchenware-retail",
    tier: "mid",
    name: "Williams Sonoma Dutch Ovens (popup + sort + top 3 spec drill-down)",
    startUrl: "https://www.williams-sonoma.com/",
    instruction:
      "On Williams Sonoma, dismiss any email or cookie popup, search for 'enameled cast iron dutch oven', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, and capacity specifications, and return a table with columns title, brand, price, specs, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "top_n_drilldown", "cross_page_synthesis"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "specs", "url"]),
    expect: Object.freeze([
      "Searches Williams Sonoma for 'enameled cast iron dutch oven', sorts Price: Low to High, and opens top 3 pages.",
      "Synthesizes capacity specifications into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-crateandbarrel-diningchairs-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "furniture-home",
    tier: "mid",
    name: "Crate & Barrel Wood Dining Chairs (popup + sort + 2 pages + range)",
    startUrl: "https://www.crateandbarrel.com/",
    instruction:
      "On Crate & Barrel, dismiss any cookie or newsletter modal, search for 'wood dining chair', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only chairs priced between $150 and $700, deduplicate in order, and return a table with columns title, collection, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "collection", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Crate & Barrel for 'wood dining chair', sorts Price: Low to High across 2 pages.",
      "Keeps chairs priced $150-$700, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-zappos-runningshoes-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "footwear-retail",
    tier: "mid",
    name: "Zappos Trail Running Shoes (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.zappos.com/",
    instruction:
      "On Zappos, dismiss any cookie or promo popup, search for 'trail running shoes', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep only shoes priced between $70 and $220 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Zappos for 'trail running shoes', sorts by Rating across 2 pages.",
      "Keeps shoes priced $70-$220 with rating >= 4.2, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-ecom-llbean-rainjackets-2p",
    batch: 1,
    category: "major-ecommerce",
    industry: "outdoor-apparel",
    tier: "mid",
    name: "L.L.Bean Waterproof Rain Jackets (popup + sort + 2 pages + range)",
    startUrl: "https://www.llbean.com/",
    instruction:
      "On L.L.Bean, dismiss any cookie or signup modal, search for 'waterproof rain jacket', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only jackets priced between $60 and $300 with rating >= 4.0, deduplicate in order, and return a table with columns title, category, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "category", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches L.L.Bean for 'waterproof rain jacket', sorts Price: Low to High across 2 pages.",
      "Keeps jackets priced $60-$300 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
