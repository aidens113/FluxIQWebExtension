// Batch 5 (25 tasks) for the 145-Website Real-Web Symbolic Chrome Lab.
// Niches: E-Commerce Electronics & Gear (9), Everyday Consumer Retail & Specialty Stores (8),
//         Messy Consumer Portals: Books, Tabletop, Hobby, Media & Recipes (8).
// All 20 confirmed hard bot-walled domains from iter16 were blacklisted in antibot-blacklist.mjs
// and replaced 1-for-1 with real, messy, popup/cookie/filter/sort-heavy public e-commerce & consumer sites.
// All tasks are strictly read-only, use plain-English human instructions, and carry NO pre-authored GoalSpec.

export const REAL_WEB_TASKS_BATCH_5 = Object.freeze([
  // =========================================================================
  // Niche 1: E-Commerce Electronics & Gear (9 sites)
  // =========================================================================
  Object.freeze({
    id: "b5-mechanicalkeyboards-keycaps-sort",
    niche: "ecommerce-electronics-gear",
    name: "MechanicalKeyboards.com Keycaps Search (price low to high)",
    startUrl: "https://mechanicalkeyboards.com/",
    instruction:
      "On MechanicalKeyboards.com, search for 'mechanical keyboard', sort the results by Price: low to high, and extract the product listings on the first page as a table with columns title, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches MechanicalKeyboards.com for 'mechanical keyboard' and sorts results by Price: low to high.",
      "Extracts page 1 listings with columns title, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting act."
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
    id: "b5-partsexpress-speakers-sort",
    niche: "ecommerce-electronics-gear",
    name: "Parts Express Bookshelf Speaker Search (price low to high)",
    startUrl: "https://www.parts-express.com/",
    instruction:
      "On Parts Express, search for 'bookshelf speaker', sort the results by Price: Low to High, and extract the product listings on the first page as a table with columns title, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Parts Express for 'bookshelf speaker' and sorts by Price: Low to High.",
      "Extracts page 1 products with columns title, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-matterhackers-filament-sort",
    niche: "ecommerce-electronics-gear",
    name: "MatterHackers PLA Filament Search (price low to high)",
    startUrl: "https://www.matterhackers.com/",
    instruction:
      "On MatterHackers, search for 'PLA filament', sort the results by Price: Low to High, and extract the product listings on the first page as a table with columns title, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches MatterHackers for 'PLA filament' and sorts by Price: Low to High.",
      "Extracts page 1 products with columns title, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting act."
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
    id: "b5-pimoroni-pico-sort",
    niche: "ecommerce-electronics-gear",
    name: "Pimoroni Raspberry Pi Pico Search (price low to high)",
    startUrl: "https://shop.pimoroni.com/",
    instruction:
      "On Pimoroni, search for 'Raspberry Pi Pico', sort the results by Price: Low to High, and extract the product listings on the first page as a table with columns title, price, availability, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "availability", "url"]),
    expect: Object.freeze([
      "Searches Pimoroni for 'Raspberry Pi Pico' and sorts by Price: Low to High.",
      "Extracts page 1 products with columns title, price, availability, and url.",
      "Read-only: no account access, cart actions, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-ifixit-screwdriver-sort",
    niche: "ecommerce-electronics-gear",
    name: "iFixit Store Screwdriver Kit Search (price low to high)",
    startUrl: "https://www.ifixit.com/Store",
    instruction:
      "On the iFixit Store, search for 'screwdriver kit', sort the results by Price: Low to High, and extract the product listings on the first page as a table with columns title, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches the iFixit Store for 'screwdriver kit' and sorts by Price: Low to High.",
      "Extracts page 1 products with columns title, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting act."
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
    id: "b5-pololu-stepper-search",
    niche: "ecommerce-electronics-gear",
    name: "Pololu Stepper Motor Component Search",
    startUrl: "https://www.pololu.com/",
    instruction:
      "On Pololu, search for 'stepper motor' and extract the matching product listings on the first page as a table with columns sku, title, price, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "search_input",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["sku", "title", "price", "url"]),
    expect: Object.freeze([
      "Searches Pololu for 'stepper motor' and reads page 1 component listings.",
      "Extracts page 1 products with columns sku, title, price, and url.",
      "Read-only: no account access, cart actions, or lasting act."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Niche 2: Everyday Consumer Retail & Specialty Stores (8 sites)
  // =========================================================================
  Object.freeze({
    id: "b5-rockler-clamps-sort",
    niche: "consumer-retail-specialty",
    name: "Rockler Bar Clamp Search (price low to high)",
    startUrl: "https://www.rockler.com/",
    instruction:
      "On Rockler, search for 'bar clamp', sort the results by Price: Low to High, and extract the product listings on the first page as a table with columns title, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Rockler for 'bar clamp' and sorts by Price: Low to High.",
      "Extracts page 1 products with columns title, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-lodge-skillet-sort",
    niche: "consumer-retail-specialty",
    name: "Lodge Cast Iron Skillet Search (price low to high)",
    startUrl: "https://www.lodgecastiron.com/",
    instruction:
      "On Lodge Cast Iron, search for 'cast iron skillet', sort the results by Price: Low to High, and extract the product listings on the first page as a table with columns title, price, rating, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Lodge Cast Iron for 'cast iron skillet' and sorts by Price: Low to High.",
      "Extracts page 1 products with columns title, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-bellroy-wallet-search",
    niche: "consumer-retail-specialty",
    name: "Bellroy Leather Wallet Search",
    startUrl: "https://bellroy.com/",
    instruction:
      "On Bellroy, search for 'leather wallet' and extract the product listings on the first page as a table with columns title, price, description, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "repeating_product_cards"
    ]),
    expectedColumns: Object.freeze(["title", "price", "description", "url"]),
    expect: Object.freeze([
      "Searches Bellroy for 'leather wallet' and reads page 1 product cards.",
      "Extracts page 1 products with columns title, price, description, and url.",
      "Read-only: no account access, cart actions, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-gouletpens-fountain-sort",
    niche: "consumer-retail-specialty",
    name: "Goulet Pens Fountain Pen Search (price low to high)",
    startUrl: "https://www.gouletpens.com/",
    instruction:
      "On The Goulet Pen Company, search for 'fountain pen', sort the results by Price: Low to High, and extract the product listings on the first page as a table with columns title, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches The Goulet Pen Company for 'fountain pen' and sorts by Price: Low to High.",
      "Extracts page 1 products with columns title, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting act."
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
    id: "b5-spicehouse-pepper-sort",
    niche: "consumer-retail-specialty",
    name: "The Spice House Peppercorn Search (price low to high)",
    startUrl: "https://www.thespicehouse.com/",
    instruction:
      "On The Spice House, search for 'peppercorn', sort the results by Price: Low to High, and extract the product listings on the first page as a table with columns title, price, rating, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_control",
      "repeating_product_cards"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches The Spice House for 'peppercorn' and sorts by Price: Low to High.",
      "Extracts page 1 products with columns title, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting act."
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
    id: "b5-timbuk2-backpack-sort",
    niche: "consumer-retail-specialty",
    name: "Timbuk2 Laptop Backpack Search (price low to high)",
    startUrl: "https://www.timbuk2.com/",
    instruction:
      "On Timbuk2, search for 'laptop backpack', sort the results by Price: Low to High, and extract the product listings on the first page as a table with columns title, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Timbuk2 for 'laptop backpack' and sorts by Price: Low to High.",
      "Extracts page 1 products with columns title, price, rating, and url.",
      "Read-only: no account access, cart actions, or lasting act."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Niche 3: Messy Consumer Portals (Books, Tabletop, Hobby, Recipes, Media) (8 sites)
  // =========================================================================
  Object.freeze({
    id: "b5-abebooks-scifi-sort",
    niche: "consumer-portals-media",
    name: "AbeBooks Project Hail Mary Search (lowest price sort)",
    startUrl: "https://www.abebooks.com/",
    instruction:
      "On AbeBooks, search for 'Project Hail Mary', sort the results by Price: lowest first, and extract the book listings on the first page as a table with columns title, author, price, seller, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "author", "price", "seller", "url"]),
    expect: Object.freeze([
      "Searches AbeBooks for 'Project Hail Mary' and sorts by lowest price.",
      "Extracts page 1 book listings with columns title, author, price, seller, and url.",
      "Read-only: no account access, cart actions, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-miniaturemarket-catan-sort",
    niche: "consumer-portals-media",
    name: "Miniature Market Catan Board Game Search (price low to high)",
    startUrl: "https://www.miniaturemarket.com/",
    instruction:
      "On Miniature Market, search for 'Catan', sort the results by Price: Low to High, and extract the product listings on the first page as a table with columns title, price, availability, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "availability", "url"]),
    expect: Object.freeze([
      "Searches Miniature Market for 'Catan' and sorts by Price: Low to High.",
      "Extracts page 1 board game listings with columns title, price, availability, and url.",
      "Read-only: no account access, cart actions, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-novelkeys-keycaps-sort",
    niche: "consumer-portals-media",
    name: "NovelKeys Keycaps Search (price low to high)",
    startUrl: "https://novelkeys.com/",
    instruction:
      "On NovelKeys, search for 'keycaps', sort the results by Price: Low to High, and extract the product listings on the first page as a table with columns title, price, availability, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards"
    ]),
    expectedColumns: Object.freeze(["title", "price", "availability", "url"]),
    expect: Object.freeze([
      "Searches NovelKeys for 'keycaps' and sorts by Price: Low to High.",
      "Extracts page 1 product listings with columns title, price, availability, and url.",
      "Read-only: no account access, cart actions, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-recipetineats-curry-search",
    niche: "consumer-portals-media",
    name: "RecipeTin Eats Chicken Curry Recipe Search",
    startUrl: "https://www.recipetineats.com/",
    instruction:
      "On RecipeTin Eats, search for 'chicken curry' and extract the recipe listings on the first page as a table with columns title, rating, description, and url.",
    capabilities: Object.freeze([
      "popup_dismissal",
      "search_input",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "rating", "description", "url"]),
    expect: Object.freeze([
      "Searches RecipeTin Eats for 'chicken curry' and reads page 1 recipe cards.",
      "Returns columns title, rating, description, and url.",
      "Read-only: no account access, comments, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-smittenkitchen-pasta-search",
    niche: "consumer-portals-media",
    name: "Smitten Kitchen Pasta Recipe Search",
    startUrl: "https://smittenkitchen.com/",
    instruction:
      "On Smitten Kitchen, search for 'pasta' and extract the recipe listings on the first page as a table with columns title, date, summary, and url.",
    capabilities: Object.freeze([
      "popup_dismissal",
      "search_input",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "date", "summary", "url"]),
    expect: Object.freeze([
      "Searches Smitten Kitchen for 'pasta' and reads page 1 recipe entries.",
      "Returns columns title, date, summary, and url.",
      "Read-only: no account access, comments, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-minimalistbaker-soup-search",
    niche: "consumer-portals-media",
    name: "Minimalist Baker Lentil Soup Recipe Search",
    startUrl: "https://minimalistbaker.com/",
    instruction:
      "On Minimalist Baker, search for 'lentil soup' and extract the recipe listings on the first page as a table with columns title, rating, summary, and url.",
    capabilities: Object.freeze([
      "popup_dismissal",
      "search_input",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "rating", "summary", "url"]),
    expect: Object.freeze([
      "Searches Minimalist Baker for 'lentil soup' and reads page 1 recipe cards.",
      "Returns columns title, rating, summary, and url.",
      "Read-only: no account access, newsletter signup, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-myanimelist-top-anime",
    niche: "consumer-portals-media",
    name: "MyAnimeList Top Anime Chart (score >= 9.0 filter)",
    startUrl: "https://myanimelist.net/topanime.php",
    instruction:
      "On the MyAnimeList Top Anime page, extract every anime with score >= 9.0, preserving rank order, as a table with columns rank, title, score, episodes, and url.",
    capabilities: Object.freeze([
      "popup_dismissal",
      "ordered_list_extraction",
      "numeric_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["rank", "title", "score", "episodes", "url"]),
    expect: Object.freeze([
      "Reads the MyAnimeList Top Anime table and filters to entries with score >= 9.0.",
      "Returns columns rank, title, score, episodes, and url in rank order.",
      "Read-only: no account access, list edits, or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b5-modrinth-optimization-search",
    niche: "consumer-portals-media",
    name: "Modrinth Mods Catalog Search (optimization)",
    startUrl: "https://modrinth.com/mods",
    instruction:
      "On Modrinth Mods, search for 'optimization' and extract the mod listings on the first page as a table with columns name, author, downloads, followers, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "search_input",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["name", "author", "downloads", "followers", "url"]),
    expect: Object.freeze([
      "Searches Modrinth Mods for 'optimization' and reads page 1 mod cards.",
      "Returns columns name, author, downloads, followers, and url.",
      "Read-only: no account access, downloads, or lasting act."
    ]),
    readOnly: true
  })
]);
