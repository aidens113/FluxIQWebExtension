// Commerce-200 Industry 1 (10 tasks): Consumer Electronics, Computing & Audio.
// Strictly read-only, live HTTP-200 verified, zero anti-bot walls, plain-English instructions only.

export const COMMERCE_200_ELECTRONICS_COMPUTING = Object.freeze([
  Object.freeze({
    id: "c200-electronics-lenovo-thinkpad-2p",
    niche: "electronics-computing",
    batch: 1,
    industry: "electronics-computing",
    name: "Lenovo ThinkPad Laptops (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.lenovo.com/us/en/",
    instruction:
      "On Lenovo, search for 'ThinkPad laptop', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only laptops priced between $700 and $2,000 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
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
      "Searches Lenovo for 'ThinkPad laptop', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $700-$2,000 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-electronics-sony-headphones-2p",
    niche: "electronics-computing",
    batch: 1,
    industry: "electronics-computing",
    name: "Sony Wireless Headphones (sort + 2 pages + price/rating filter)",
    startUrl: "https://electronics.sony.com/",
    instruction:
      "On Sony Electronics, search for 'wireless headphones', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only items priced between $80 and $450 with rating >= 4.2, deduplicate in order, and return a table with columns title, model, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "model", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Sony Electronics for 'wireless headphones', sorts Price: Low to High, and collects pages 1 and 2.",
      "Filters to $80-$450 and rating >= 4.2, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-electronics-canon-printers-2p",
    niche: "electronics-computing",
    batch: 1,
    industry: "electronics-computing",
    name: "Canon USA Printers (sort + 2 pages + price/rating filter)",
    startUrl: "https://www.usa.canon.com/",
    instruction:
      "On Canon USA, search for 'wireless printer', sort the results by Price: High to Low, go through the first 2 pages of results (stopping after page 2), keep only printers priced between $100 and $800 with rating >= 4.0, deduplicate in order, and return a table with columns title, sku, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "sku", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Canon USA for 'wireless printer', sorts Price: High to Low, and collects pages 1 and 2.",
      "Filters to $100-$800 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-electronics-logitech-webcams-2p",
    niche: "electronics-computing",
    batch: 1,
    industry: "electronics-computing",
    name: "Logitech Wireless Keyboards & Mice (rating sort + 2 pages + range)",
    startUrl: "https://www.logitech.com/en-us",
    instruction:
      "On Logitech, search for 'wireless mouse', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep only mice priced between $30 and $160 with rating >= 4.0, deduplicate in order, and return a table with columns title, category, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "compound_numeric_filter"
    ]),
    expectedColumns: Object.freeze(["title", "category", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Logitech for 'wireless mouse', sorts by Rating, and collects pages 1 and 2.",
      "Filters to $30-$160 and rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-electronics-benq-monitors-negation-2p",
    niche: "electronics-computing",
    batch: 1,
    industry: "electronics-computing",
    name: "BenQ 4K Monitors (category + search + compound numeric/negation)",
    startUrl: "https://www.benq.com/en-us/index.html",
    instruction:
      "On BenQ, open the Monitors category, search for '4K monitor', go through the first 2 pages of results (stopping after page 2), keep every monitor priced between $250 and $1,200 with rating >= 4.0 while excluding 'Refurbished' and 'Out of Stock', deduplicate in order, and return a table with columns title, model, price, rating, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "popup_dismissal",
      "multi_hop_nav",
      "search_input",
      "pagination_2pages",
      "compound_numeric_filter",
      "compound_text_negation_filter"
    ]),
    expectedColumns: Object.freeze(["title", "model", "price", "rating", "url"]),
    expect: Object.freeze([
      "Navigates to Monitors and searches '4K monitor' across pages 1 and 2.",
      "Keeps $250-$1,200 items with rating >= 4.0 while excluding Refurbished and Out of Stock.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-electronics-razer-keyboards-negation-2p",
    niche: "electronics-computing",
    batch: 1,
    industry: "electronics-computing",
    name: "Razer Gaming Keyboards (category + sort + compound numeric/negation)",
    startUrl: "https://www.razer.com/",
    instruction:
      "On Razer, open the PC category, search for 'mechanical keyboard', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep every keyboard priced between $80 and $300 while excluding 'Refurbished' and 'Keycap', deduplicate in order, and return a table with columns title, series, price, availability, and url.",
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
    expectedColumns: Object.freeze(["title", "series", "price", "availability", "url"]),
    expect: Object.freeze([
      "Navigates PC category, searches 'mechanical keyboard', sorts by Newest across 2 pages.",
      "Keeps $80-$300 keyboards excluding Refurbished and Keycap.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-electronics-macsales-ssd-negation-2p",
    niche: "electronics-computing",
    batch: 1,
    industry: "electronics-computing",
    name: "OWC MacSales External SSDs (category + search + range/negation)",
    startUrl: "https://eshop.macsales.com/",
    instruction:
      "On OWC MacSales, open the Storage category, search for 'Thunderbolt SSD', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every drive priced between $100 and $600 while excluding 'Refurbished' and 'Enclosure Only', deduplicate in order, and return a table with columns title, capacity, price, availability, and url.",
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
    expectedColumns: Object.freeze(["title", "capacity", "price", "availability", "url"]),
    expect: Object.freeze([
      "Navigates Storage, searches 'Thunderbolt SSD', sorts Price: Low to High across 2 pages.",
      "Keeps $100-$600 drives excluding Refurbished and Enclosure Only.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-electronics-klipsch-speakers-drilldown",
    niche: "electronics-computing",
    batch: 1,
    industry: "electronics-computing",
    name: "Klipsch Bookshelf Speakers (sort + top 3 product spec drill-down)",
    startUrl: "https://www.klipsch.com/",
    instruction:
      "On Klipsch, search for 'bookshelf speaker', sort the results by Price: Low to High, pick the first 3 matching products in order, open each product page to read its title, brand, price, and frequency response or power specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Klipsch for 'bookshelf speaker', sorts Price: Low to High, and opens top 3 pages.",
      "Synthesizes detail-page specs into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-electronics-wd-nas-drives-drilldown",
    niche: "electronics-computing",
    batch: 1,
    industry: "electronics-computing",
    name: "Western Digital NAS Hard Drives (sort + top 4 spec drill-down)",
    startUrl: "https://www.westerndigital.com/",
    instruction:
      "On Western Digital, search for 'WD Red NAS drive', sort the results by Price: Low to High, pick the first 4 matching drives in order, open each product page to read its title, brand, price, and interface or RPM specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Western Digital for 'WD Red NAS drive', sorts Price: Low to High, and opens top 4 pages.",
      "Synthesizes detail-page specs into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "c200-electronics-marshall-speakers-drilldown",
    niche: "electronics-computing",
    batch: 1,
    industry: "electronics-computing",
    name: "Marshall Bluetooth Speakers (sort + top 3 product spec drill-down)",
    startUrl: "https://www.marshall.com/us/en",
    instruction:
      "On Marshall, search for 'Bluetooth speaker', sort the results by Price: Low to High, pick the first 3 matching speakers in order, open each product page to read its title, brand, price, and battery life or driver specifications, and return a table with columns title, brand, price, specs, and url.",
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
      "Searches Marshall for 'Bluetooth speaker', sorts Price: Low to High, and opens top 3 pages.",
      "Synthesizes detail-page specs into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
