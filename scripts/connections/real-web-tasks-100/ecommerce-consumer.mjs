// Batch 5 (25 tasks) for the 125-Website Real-Web Symbolic Chrome Lab.
// Niches: E-Commerce Electronics & Gear (9), Everyday Consumer Retail & Specialty Stores (8),
//         Messy Consumer Portals: Autos, Real Estate, Reviews, Media & Recipes (8).
// All tasks are strictly read-only, use plain-English human instructions, and carry NO pre-authored GoalSpec.

export const REAL_WEB_TASKS_BATCH_5 = Object.freeze([
  // =========================================================================
  // Niche 1: E-Commerce Electronics & Gear (9 sites)
  // =========================================================================
  Object.freeze({
    id: "b5-ebay-keyboards-sort",
    niche: "ecommerce-electronics-gear",
    name: "eBay Mechanical Keyboard Search (lowest price + shipping sort)",
    startUrl: "https://www.ebay.com/",
    instruction:
      "On eBay, search for 'mechanical keyboard', sort the results by Price: lowest first, and extract the listings on the first page as a table with columns title, price, shipping, condition, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "shipping", "condition", "url"]),
    expect: Object.freeze([
      "Searches eBay for 'mechanical keyboard' and sorts results by Price + Shipping: lowest first.",
      "Extracts page 1 listings with columns title, price, shipping, condition, and url.",
      "Read-only: no account access, bidding, watchlist, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-newegg-ssd-sort",
    niche: "ecommerce-electronics-gear",
    name: "Newegg NVMe SSD 2TB Search (lowest price sort)",
    startUrl: "https://www.newegg.com/",
    instruction:
      "On Newegg, search for 'NVMe SSD 2TB', sort the results by Price: lowest first, and extract the product listings on the first page as a table with columns title, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Newegg for 'NVMe SSD 2TB' and sorts results by Lowest Price.",
      "Extracts page 1 products with columns title, price, rating, and url.",
      "Read-only: no account access, saving items, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-bhphoto-camera-sort",
    niche: "ecommerce-electronics-gear",
    name: "B&H Photo Mirrorless Camera Search (price low to high)",
    startUrl: "https://www.bhphotovideo.com/",
    instruction:
      "On B&H Photo Video, search for 'mirrorless camera', sort the results by Price: Low to High, and extract the product listings on the first page as a table with columns title, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches B&H Photo Video for 'mirrorless camera' and sorts by Price: Low to High.",
      "Extracts page 1 products with columns title, price, rating, and url.",
      "Read-only: no account access, saving items, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-microcenter-gpu-search",
    niche: "ecommerce-electronics-gear",
    name: "Micro Center RTX 4070 Search (price low to high)",
    startUrl: "https://www.microcenter.com/",
    instruction:
      "On Micro Center, search for 'RTX 4070', sort the results by Price Low to High, and extract the product listings on the first page as a table with columns title, price, sku, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "sku", "url"]),
    expect: Object.freeze([
      "Searches Micro Center for 'RTX 4070' and sorts by Price Low to High.",
      "Extracts page 1 products with columns title, price, sku, and url.",
      "Read-only: no account access, reserving items, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-ikea-desk-sort",
    niche: "ecommerce-electronics-gear",
    name: "IKEA US Standing Desk Search (price low to high)",
    startUrl: "https://www.ikea.com/us/en/",
    instruction:
      "On IKEA US, search for 'standing desk', sort the results by Price: low to high, and extract the product listings on the first page as a table with columns name, description, price, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "ecommerce_catalog",
      "search_input",
      "sort_control",
      "repeating_product_cards"
    ]),
    expectedColumns: Object.freeze(["name", "description", "price", "url"]),
    expect: Object.freeze([
      "Searches IKEA US for 'standing desk' and sorts by Price: low to high.",
      "Extracts page 1 products with columns name, description, price, and url.",
      "Read-only: no account access, list saving, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-rei-tent-sort",
    niche: "ecommerce-electronics-gear",
    name: "REI Ultralight Tent Search (price low to high)",
    startUrl: "https://www.rei.com/",
    instruction:
      "On REI, search for 'ultralight tent', sort the results by Price: Low to High, and extract the product listings on the first page as a table with columns brand, title, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["brand", "title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches REI for 'ultralight tent' and sorts by Price: Low to High.",
      "Extracts page 1 products with columns brand, title, price, rating, and url.",
      "Read-only: no account access, wishlisting, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-sweetwater-interface-sort",
    niche: "ecommerce-electronics-gear",
    name: "Sweetwater Audio Interface Search (price low to high)",
    startUrl: "https://www.sweetwater.com/",
    instruction:
      "On Sweetwater, search for 'audio interface', sort the results by Price: Low to High, and extract the product listings on the first page as a table with columns title, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Sweetwater for 'audio interface' and sorts by Price: Low to High.",
      "Extracts page 1 products with columns title, price, rating, and url.",
      "Read-only: no account access, wishlisting, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-sparkfun-sensors-search",
    niche: "ecommerce-electronics-gear",
    name: "SparkFun Temperature Sensor Search (price low to high)",
    startUrl: "https://www.sparkfun.com/",
    instruction:
      "On SparkFun, search for 'temperature sensor', sort the results by Price: Low to High, and extract the product listings on the first page as a table with columns title, price, sku, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "sku", "url"]),
    expect: Object.freeze([
      "Searches SparkFun for 'temperature sensor' and sorts by Price: Low to High.",
      "Extracts page 1 products with columns title, price, sku, and url.",
      "Read-only: no account access, wishlisting, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-digikey-esp32-search",
    niche: "ecommerce-electronics-gear",
    name: "DigiKey ESP32 Component Search",
    startUrl: "https://www.digikey.com/",
    instruction:
      "On DigiKey, search for 'ESP32' and extract the matching electronic component listings on the first page as a table with columns partNumber, manufacturer, description, price, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "search_input",
      "dense_table",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["partNumber", "manufacturer", "description", "price", "url"]),
    expect: Object.freeze([
      "Searches DigiKey for 'ESP32' and reads the component results table.",
      "Extracts page 1 components with columns partNumber, manufacturer, description, price, and url.",
      "Read-only: no account access, BOM saving, or lasting act."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Niche 2: Everyday Consumer Retail & Specialty Stores (8 sites)
  // =========================================================================
  Object.freeze({
    id: "b5-target-coffee-sort",
    niche: "consumer-retail-specialty",
    name: "Target Coffee Maker Search (price low to high)",
    startUrl: "https://www.target.com/",
    instruction:
      "On Target, search for 'coffee maker', sort the results by Price: low to high, and extract the product listings on the first page as a table with columns title, price, rating, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "ecommerce_catalog",
      "search_input",
      "sort_control",
      "repeating_product_cards"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Target for 'coffee maker' and sorts by Price: low to high.",
      "Extracts page 1 products with columns title, price, rating, and url.",
      "Read-only: no account access, saving items, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-homedepot-drill-sort",
    niche: "consumer-retail-specialty",
    name: "Home Depot Cordless Drill Search (price low to high)",
    startUrl: "https://www.homedepot.com/",
    instruction:
      "On The Home Depot, search for 'cordless drill', sort the results by Price Low to High, and extract the product listings on the first page as a table with columns brand, title, price, rating, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "ecommerce_catalog",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards"
    ]),
    expectedColumns: Object.freeze(["brand", "title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Home Depot for 'cordless drill' and sorts by Price Low to High.",
      "Extracts page 1 products with columns brand, title, price, rating, and url.",
      "Read-only: no account access, list saving, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-walmart-airfryer-sort",
    niche: "consumer-retail-specialty",
    name: "Walmart Air Fryer Search (price low sort)",
    startUrl: "https://www.walmart.com/",
    instruction:
      "On Walmart, search for 'air fryer', sort the results by Price: low to high, and extract the product listings on the first page as a table with columns title, price, rating, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "ecommerce_catalog",
      "search_input",
      "sort_control",
      "repeating_product_cards"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Walmart for 'air fryer' and sorts by Price low.",
      "Extracts page 1 products with columns title, price, rating, and url.",
      "Read-only: no account access, list saving, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-etsy-wallet-sort",
    niche: "consumer-retail-specialty",
    name: "Etsy Leather Wallet Search (lowest price sort)",
    startUrl: "https://www.etsy.com/",
    instruction:
      "On Etsy, search for 'leather wallet', sort the results by Price: lowest first, and extract the item listings on the first page as a table with columns title, shop, price, rating, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "ecommerce_catalog",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards"
    ]),
    expectedColumns: Object.freeze(["title", "shop", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Etsy for 'leather wallet' and sorts by Lowest Price.",
      "Extracts page 1 listings with columns title, shop, price, rating, and url.",
      "Read-only: no account access, favoriting, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-barnesnoble-dune-sort",
    niche: "consumer-retail-specialty",
    name: "Barnes & Noble Dune Book Search (price low to high)",
    startUrl: "https://www.barnesandnoble.com/",
    instruction:
      "On Barnes & Noble, search for 'Dune', sort the results by Price: low to high, and extract the book listings on the first page as a table with columns title, author, price, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "author", "price", "url"]),
    expect: Object.freeze([
      "Searches Barnes & Noble for 'Dune' and sorts by Price, low to high.",
      "Extracts page 1 books with columns title, author, price, and url.",
      "Read-only: no account access, wishlisting, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-sephora-sunscreen-sort",
    niche: "consumer-retail-specialty",
    name: "Sephora Sunscreen Search (price low to high)",
    startUrl: "https://www.sephora.com/",
    instruction:
      "On Sephora, search for 'sunscreen', sort the results by Price Low to High, and extract the product listings on the first page as a table with columns brand, title, price, rating, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "ecommerce_catalog",
      "search_input",
      "sort_control",
      "repeating_product_cards"
    ]),
    expectedColumns: Object.freeze(["brand", "title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Sephora for 'sunscreen' and sorts by Price Low to High.",
      "Extracts page 1 products with columns brand, title, price, rating, and url.",
      "Read-only: no account access, loving items, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-allbirds-mens-shoes",
    niche: "consumer-retail-specialty",
    name: "Allbirds Men's Shoes Catalog Browse",
    startUrl: "https://www.allbirds.com/",
    instruction:
      "On Allbirds, open the Men's Shoes section from the navigation and extract the shoe listings shown on the page as a table with columns name, price, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "ecommerce_catalog",
      "nav_link",
      "repeating_product_cards"
    ]),
    expectedColumns: Object.freeze(["name", "price", "url"]),
    expect: Object.freeze([
      "Navigates to Men's Shoes (or Men) on Allbirds.",
      "Extracts shoe listings with columns name, price, and url.",
      "Read-only: no account access, newsletter signup, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-chewy-dogbed-sort",
    niche: "consumer-retail-specialty",
    name: "Chewy Dog Bed Search (price low to high)",
    startUrl: "https://www.chewy.com/",
    instruction:
      "On Chewy, search for 'dog bed', sort the results by Price: Low to High, and extract the product listings on the first page as a table with columns title, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Chewy for 'dog bed' and sorts by Price: Low to High.",
      "Extracts page 1 products with columns title, price, rating, and url.",
      "Read-only: no account access, autoship setup, or lasting act."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Niche 3: Messy Consumer Portals (Autos, Real Estate, Reviews, Media, Recipes) (8 sites)
  // =========================================================================
  Object.freeze({
    id: "b5-autotrader-civic-sort",
    niche: "consumer-portals-media",
    name: "Autotrader Honda Civic Listings Browse",
    startUrl: "https://www.autotrader.com/",
    instruction:
      "On Autotrader, search for 'Honda Civic' and extract the vehicle listings on the first page as a table with columns title, price, mileage, dealer, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "search_input",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "mileage", "dealer", "url"]),
    expect: Object.freeze([
      "Searches or browses Honda Civic listings on Autotrader.",
      "Extracts page 1 vehicle cards with columns title, price, mileage, dealer, and url.",
      "Read-only: no account access, dealer inquiries, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-cars-camry-browse",
    niche: "consumer-portals-media",
    name: "Cars.com Toyota Camry Listings Browse",
    startUrl: "https://www.cars.com/",
    instruction:
      "On Cars.com, search for 'Toyota Camry' and extract the vehicle listings on the first page as a table with columns title, price, mileage, dealer, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "search_input",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "mileage", "dealer", "url"]),
    expect: Object.freeze([
      "Browses or searches Toyota Camry listings on Cars.com.",
      "Extracts page 1 vehicle cards with columns title, price, mileage, dealer, and url.",
      "Read-only: no account access, dealer messages, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-redfin-seattle-homes",
    niche: "consumer-portals-media",
    name: "Redfin Seattle Listed Homes (page 1)",
    startUrl: "https://www.redfin.com/city/16163/WA/Seattle",
    instruction:
      "On Redfin's Seattle real estate listings page, extract the listed homes shown on page 1 as a table with columns address, price, beds, baths, sqft, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["address", "price", "beds", "baths", "sqft", "url"]),
    expect: Object.freeze([
      "Extracts Seattle home listing cards shown on page 1 of Redfin.",
      "Returns columns address, price, beds, baths, sqft, and url.",
      "Read-only: no account access, tour requests, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-goodreads-scifi-search",
    niche: "consumer-portals-media",
    name: "Goodreads Book Search (Project Hail Mary)",
    startUrl: "https://www.goodreads.com/",
    instruction:
      "On Goodreads, search for 'Project Hail Mary' and extract the matching book results on the first page as a table with columns title, author, rating, and url.",
    capabilities: Object.freeze([
      "search_input",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "author", "rating", "url"]),
    expect: Object.freeze([
      "Searches Goodreads for 'Project Hail Mary' and reads page 1 book results.",
      "Returns columns title, author, rating, and url.",
      "Read-only: no account access, shelving, rating, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-allrecipes-curry-search",
    niche: "consumer-portals-media",
    name: "Allrecipes Chicken Curry Recipe Search",
    startUrl: "https://www.allrecipes.com/",
    instruction:
      "On Allrecipes, search for 'chicken curry' and extract the recipe listings on the first page as a table with columns title, rating, ratingsCount, and url.",
    capabilities: Object.freeze([
      "search_input",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "rating", "ratingsCount", "url"]),
    expect: Object.freeze([
      "Searches Allrecipes for 'chicken curry' and reads page 1 recipe cards.",
      "Returns columns title, rating, ratingsCount, and url.",
      "Read-only: no account access, saving recipes, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-imdb-top250-2000s",
    niche: "consumer-portals-media",
    name: "IMDb Top 250 Movies (2000 or later filter)",
    startUrl: "https://www.imdb.com/chart/top/",
    instruction:
      "On the IMDb Top 250 Movies page, extract every movie released in 2000 or later, preserving rank order, as a table with columns rank, title, year, rating, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "ordered_list_extraction",
      "date_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["rank", "title", "year", "rating", "url"]),
    expect: Object.freeze([
      "Reads the IMDb Top 250 Movies list and filters to movies with release year >= 2000.",
      "Returns columns rank, title, year, rating, and url in rank order.",
      "Read-only: no account access, rating, watchlist, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-trustpilot-electronics",
    niche: "consumer-portals-media",
    name: "Trustpilot Electronics & Technology Companies Directory",
    startUrl: "https://www.trustpilot.com/categories/electronics_technology",
    instruction:
      "On Trustpilot's Electronics & Technology category page, extract the listed companies on page 1 as a table with columns company, rating, reviews, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["company", "rating", "reviews", "url"]),
    expect: Object.freeze([
      "Extracts company directory cards from page 1 of Trustpilot's Electronics & Technology category.",
      "Returns columns company, rating, reviews, and url.",
      "Read-only: no account access, review posting, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-producthunt-today",
    niche: "consumer-portals-media",
    name: "Product Hunt Today's Featured Products",
    startUrl: "https://www.producthunt.com/",
    instruction:
      "On Product Hunt, extract today's featured product listings on page 1 as a table with columns name, tagline, upvotes, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["name", "tagline", "upvotes", "url"]),
    expect: Object.freeze([
      "Extracts today's featured product cards from the Product Hunt homepage.",
      "Returns columns name, tagline, upvotes, and url.",
      "Read-only: no account access, upvoting, commenting, or lasting act."
    ]),
    readOnly: true
  })
]);
