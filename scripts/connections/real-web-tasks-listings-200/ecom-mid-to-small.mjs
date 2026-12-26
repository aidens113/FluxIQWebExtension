// Listings-200 Batch 2 (25 tasks): Mid-Size Specialist -> Small Independent Boutique E-Commerce Storefronts.
// Covers cycling, coffee/tea, woodworking, camping, board games, vinyl/audio, stationery, climbing, kitchen knives, and specialty apparel.
// Ordered largest-to-smallest by store scale (10 mid -> 15 small).
// Strictly read-only, plain-English human instructions only, ZERO pre-authored GoalSpecs.

export const LISTINGS_200_ECOM_MID_TO_SMALL = Object.freeze([
  Object.freeze({
    id: "l200-boutique-competitivecyclist-gravelbikes-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "cycling-retail",
    tier: "mid",
    name: "Competitive Cyclist Gravel Tires (popup + sort + 2 pages + range)",
    startUrl: "https://www.competitivecyclist.com/",
    instruction:
      "On Competitive Cyclist, dismiss any cookie or signup popup, search for 'gravel bike tire', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only tires priced between $35 and $110 while excluding 'Tube' and 'Sealant', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Competitive Cyclist for 'gravel bike tire', sorts Price: Low to High across 2 pages.",
      "Keeps tires priced $35-$110 excluding Tube and Sealant.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-performancebike-pedals-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "cycling-retail",
    tier: "mid",
    name: "Performance Bicycle Clipless Pedals (popup + sort + 2 pages + range)",
    startUrl: "https://www.performancebike.com/",
    instruction:
      "On Performance Bicycle, dismiss any cookie or email popup, search for 'clipless pedals', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only pedals priced between $40 and $220 while excluding 'Cleat Only', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Performance Bicycle for 'clipless pedals', sorts Price: Low to High across 2 pages.",
      "Keeps pedals priced $40-$220 excluding Cleat Only.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-peets-coffee-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "coffee-tea",
    tier: "mid",
    name: "Peet's Coffee Whole Bean Roasts (popup + sort + 2 pages + range)",
    startUrl: "https://www.peets.com/",
    instruction:
      "On Peet's Coffee, dismiss any discount or cookie popup, search for 'whole bean coffee', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only coffee bags priced between $14 and $35 while excluding 'K-Cup' and 'Pods', deduplicate in order, and return a table with columns title, roast, weight, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "roast", "weight", "price", "url"]),
    expect: Object.freeze([
      "Searches Peet's Coffee for 'whole bean coffee', sorts Price: Low to High across 2 pages.",
      "Keeps bags priced $14-$35 excluding K-Cup and Pods.",
      "Read-only: no account sign-in, subscriptions, or cart actions."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-harney-oolongtea-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "coffee-tea",
    tier: "mid",
    name: "Harney & Sons Loose Leaf Oolong Tea (popup + sort + 2 pages + range)",
    startUrl: "https://www.harney.com/",
    instruction:
      "On Harney & Sons, dismiss any newsletter or cookie popup, search for 'loose leaf oolong tea', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only teas priced between $10 and $50 while excluding 'Sample', deduplicate in order, and return a table with columns title, teaType, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "teaType", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Harney & Sons for 'loose leaf oolong tea', sorts Price: Low to High across 2 pages.",
      "Keeps teas priced $10-$50 excluding Sample.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-bigagnes-tents-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "camping-gear",
    tier: "mid",
    name: "Big Agnes Ultralight Tents (popup + sort + 2 pages + negation)",
    startUrl: "https://www.bigagnes.com/",
    instruction:
      "On Big Agnes, dismiss any cookie or email popup, search for 'ultralight tent', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only tents priced between $220 and $750 while excluding 'Footprint' and 'Stakes', deduplicate in order, and return a table with columns title, capacity, price, weight, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "capacity", "price", "weight", "url"]),
    expect: Object.freeze([
      "Searches Big Agnes for 'ultralight tent', sorts Price: Low to High across 2 pages.",
      "Keeps tents priced $220-$750 excluding Footprint and Stakes.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-lasportiva-climbingshoes-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "climbing-gear",
    tier: "mid",
    name: "La Sportiva Climbing Shoes (popup + sort + 2 pages + range)",
    startUrl: "https://www.lasportivausa.com/",
    instruction:
      "On La Sportiva, dismiss any cookie or signup modal, search for 'climbing shoe', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only climbing shoes priced between $90 and $240 while excluding 'Kids' and 'Chalk', deduplicate in order, and return a table with columns title, category, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "category", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches La Sportiva for 'climbing shoe', sorts Price: Low to High across 2 pages.",
      "Keeps climbing shoes priced $90-$240 excluding Kids and Chalk.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-coolstuffinc-strategy-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "board-games",
    tier: "mid",
    name: "CoolStuffInc Strategy Board Games (popup + sort + 2 pages + negation)",
    startUrl: "https://www.coolstuffinc.com/",
    instruction:
      "On CoolStuffInc, dismiss any cookie or promo banner, search for 'strategy board game', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only games priced between $20 and $95 while excluding 'Expansion' and 'Sleeves', deduplicate in order, and return a table with columns title, publisher, availability, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "publisher", "availability", "price", "url"]),
    expect: Object.freeze([
      "Searches CoolStuffInc for 'strategy board game', sorts Price: Low to High across 2 pages.",
      "Keeps games priced $20-$95 excluding Expansion and Sleeves.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-amoeba-jazzvinyl-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "vinyl-audio",
    tier: "mid",
    name: "Amoeba Music Jazz Vinyl LPs (popup + sort + 2 pages + range)",
    startUrl: "https://www.amoeba.com/",
    instruction:
      "On Amoeba Music, dismiss any cookie or newsletter modal, search for 'Miles Davis vinyl LP', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only records priced between $18 and $65 while excluding 'CD' and 'Cassette', deduplicate in order, and return a table with columns title, artist, format, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "artist", "format", "price", "url"]),
    expect: Object.freeze([
      "Searches Amoeba Music for 'Miles Davis vinyl LP', sorts Price: Low to High across 2 pages.",
      "Keeps records priced $18-$65 excluding CD and Cassette.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-jetpens-fountainpens-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "stationery-pens",
    tier: "mid",
    name: "JetPens Japanese Fountain Pens (popup + sort + 2 pages + range)",
    startUrl: "https://www.jetpens.com/",
    instruction:
      "On JetPens, dismiss any cookie or promo banner, search for 'Pilot fountain pen', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only pens priced between $15 and $160 while excluding 'Refill' and 'Cartridge', deduplicate in order, and return a table with columns title, brand, nibSize, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "nibSize", "price", "url"]),
    expect: Object.freeze([
      "Searches JetPens for 'Pilot fountain pen', sorts Price: Low to High across 2 pages.",
      "Keeps pens priced $15-$160 excluding Refill and Cartridge.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-taylorstitch-jackets-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "specialty-apparel",
    tier: "mid",
    name: "Taylor Stitch Chore Jackets (popup + sort + 2 pages + range)",
    startUrl: "https://www.taylorstitch.com/",
    instruction:
      "On Taylor Stitch, dismiss any discount or cookie popup, search for 'chore jacket', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only jackets priced between $140 and $380 while excluding 'Shirt', deduplicate in order, and return a table with columns title, fabric, color, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "fabric", "color", "price", "url"]),
    expect: Object.freeze([
      "Searches Taylor Stitch for 'chore jacket', sorts Price: Low to High across 2 pages.",
      "Keeps jackets priced $140-$380 excluding Shirt.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-worldwidecyclery-forks-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "cycling-retail",
    tier: "small",
    name: "Worldwide Cyclery Dropper Posts (popup + sort + 2 pages + range)",
    startUrl: "https://www.worldwidecyclery.com/",
    instruction:
      "On Worldwide Cyclery, dismiss any email or cookie popup, search for 'dropper seatpost', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only seatposts priced between $120 and $420 while excluding 'Lever Only' and 'Rebuild Kit', deduplicate in order, and return a table with columns title, brand, travel, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "travel", "price", "url"]),
    expect: Object.freeze([
      "Searches Worldwide Cyclery for 'dropper seatpost', sorts Price: Low to High across 2 pages.",
      "Keeps seatposts priced $120-$420 excluding Lever Only and Rebuild Kit.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-intelligentsia-singleorigin-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "coffee-tea",
    tier: "small",
    name: "Intelligentsia Coffee Single-Origin Beans (popup + sort + 2 pages)",
    startUrl: "https://www.intelligentsia.com/",
    instruction:
      "On Intelligentsia Coffee, dismiss any signup or cookie overlay, search for 'single origin coffee', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only coffees priced between $16 and $34 while excluding 'Subscription' and 'Gift Card', deduplicate in order, and return a table with columns title, origin, tastingNotes, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "origin", "tastingNotes", "price", "url"]),
    expect: Object.freeze([
      "Searches Intelligentsia Coffee for 'single origin coffee', sorts Price: Low to High across 2 pages.",
      "Keeps bags priced $16-$34 excluding Subscription and Gift Card.",
      "Read-only: no account sign-in, subscriptions, or cart actions."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-garagegrowngear-ultralight-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "camping-gear",
    tier: "small",
    name: "Garage Grown Gear Titanium Cookware (popup + sort + 2 pages + range)",
    startUrl: "https://www.garagegrowngear.com/",
    instruction:
      "On Garage Grown Gear, dismiss any email or cookie popup, search for 'titanium pot', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only pots priced between $20 and $90 while excluding 'Spoon' and 'Lid Only', deduplicate in order, and return a table with columns title, brand, weight, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "weight", "price", "url"]),
    expect: Object.freeze([
      "Searches Garage Grown Gear for 'titanium pot', sorts Price: Low to High across 2 pages.",
      "Keeps pots priced $20-$90 excluding Spoon and Lid Only.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-zpacks-backpacks-drilldown",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "camping-gear",
    tier: "small",
    name: "Zpacks Ultralight Backpacks (popup + sort + top 3 spec drill-down)",
    startUrl: "https://zpacks.com/",
    instruction:
      "On Zpacks, dismiss any cookie or email popup, search for 'ultralight backpack', sort the results by Price: Low to High, pick the first 3 matching backpacks in order, open each product page to read its title, volume, weight, and price specifications, and return a table with columns title, volume, weight, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "top_n_drilldown", "cross_page_synthesis"]),
    expectedColumns: Object.freeze(["title", "volume", "weight", "price", "url"]),
    expect: Object.freeze([
      "Searches Zpacks for 'ultralight backpack', sorts Price: Low to High, and opens top 3 pages.",
      "Synthesizes volume and weight specs into title, volume, weight, price, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-evolvsports-shoes-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "climbing-gear",
    tier: "small",
    name: "Evolv Bouldering Shoes (popup + sort + 2 pages + range)",
    startUrl: "https://www.evolvsports.com/",
    instruction:
      "On Evolv, dismiss any cookie or newsletter popup, search for 'climbing shoe', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only shoes priced between $80 and $220 while excluding 'Kids', deduplicate in order, and return a table with columns title, category, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "category", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Evolv for 'climbing shoe', sorts Price: Low to High across 2 pages.",
      "Keeps shoes priced $80-$220 excluding Kids.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-atomicempire-coopgames-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "board-games",
    tier: "small",
    name: "Atomic Empire Cooperative Board Games (popup + sort + 2 pages + range)",
    startUrl: "https://www.atomicempire.com/",
    instruction:
      "On Atomic Empire, dismiss any cookie or promo banner, search for 'cooperative board game', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only games priced between $20 and $85 while excluding 'Expansion' and 'Preorder', deduplicate in order, and return a table with columns title, publisher, stockStatus, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "publisher", "stockStatus", "price", "url"]),
    expect: Object.freeze([
      "Searches Atomic Empire for 'cooperative board game', sorts Price: Low to High across 2 pages.",
      "Keeps games priced $20-$85 excluding Expansion and Preorder.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-roughtrade-indievinyl-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "vinyl-audio",
    tier: "small",
    name: "Rough Trade Indie Rock Vinyl LPs (popup + sort + 2 pages + range)",
    startUrl: "https://www.roughtrade.com/en-us",
    instruction:
      "On Rough Trade, dismiss any region or cookie popup, search for 'Radiohead vinyl', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only vinyl records priced between $20 and $65 while excluding 'CD' and 'Book', deduplicate in order, and return a table with columns title, artist, format, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "artist", "format", "price", "url"]),
    expect: Object.freeze([
      "Searches Rough Trade for 'Radiohead vinyl', sorts Price: Low to High across 2 pages.",
      "Keeps vinyl priced $20-$65 excluding CD and Book.",
      "Read-only: no account sign-in, basket actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-newburycomics-coloredvinyl-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "vinyl-audio",
    tier: "small",
    name: "Newbury Comics Exclusive Vinyl LPs (popup + sort + 2 pages + range)",
    startUrl: "https://www.newburycomics.com/",
    instruction:
      "On Newbury Comics, dismiss any cookie or email popup, search for 'exclusive vinyl LP', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only records priced between $20 and $60 while excluding 'CD' and 'Poster', deduplicate in order, and return a table with columns title, artist, edition, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "artist", "edition", "price", "url"]),
    expect: Object.freeze([
      "Searches Newbury Comics for 'exclusive vinyl LP', sorts Price: Low to High across 2 pages.",
      "Keeps records priced $20-$60 excluding CD and Poster.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-goldspot-inkbottles-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "stationery-pens",
    tier: "small",
    name: "Goldspot Pens Bottled Fountain Pen Ink (popup + sort + 2 pages)",
    startUrl: "https://goldspot.com/",
    instruction:
      "On Goldspot Pens, dismiss any newsletter or cookie popup, search for 'fountain pen ink bottle', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only inks priced between $10 and $40 while excluding 'Sample' and 'Cartridge', deduplicate in order, and return a table with columns title, brand, volume, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "volume", "price", "url"]),
    expect: Object.freeze([
      "Searches Goldspot Pens for 'fountain pen ink bottle', sorts Price: Low to High across 2 pages.",
      "Keeps inks priced $10-$40 excluding Sample and Cartridge.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-vanness-notebooks-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "stationery-pens",
    tier: "small",
    name: "Vanness Pen Shop Fountain-Friendly Notebooks (popup + sort + 2 pages)",
    startUrl: "https://vanness1938.com/",
    instruction:
      "On Vanness Pen Shop, dismiss any cookie or signup modal, search for 'Tomoe River notebook', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only notebooks priced between $10 and $55 while excluding 'Loose Leaf', deduplicate in order, and return a table with columns title, brand, size, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "size", "price", "url"]),
    expect: Object.freeze([
      "Searches Vanness Pen Shop for 'Tomoe River notebook', sorts Price: Low to High across 2 pages.",
      "Keeps notebooks priced $10-$55 excluding Loose Leaf.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-lienielsen-handplanes-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "woodworking-tools",
    tier: "small",
    name: "Lie-Nielsen Toolworks Bench Planes (popup + sort + 2 pages + range)",
    startUrl: "https://www.lie-nielsen.com/",
    instruction:
      "On Lie-Nielsen Toolworks, dismiss any cookie or notice banner, search for 'bench plane', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only planes priced between $150 and $550 while excluding 'Blade Only' and 'Screw', deduplicate in order, and return a table with columns title, model, availability, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "model", "availability", "price", "url"]),
    expect: Object.freeze([
      "Searches Lie-Nielsen Toolworks for 'bench plane', sorts Price: Low to High across 2 pages.",
      "Keeps planes priced $150-$550 excluding Blade Only and Screw.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-toolsforworkingwood-chisels-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "woodworking-tools",
    tier: "small",
    name: "Tools for Working Wood Bench Chisels (popup + sort + 2 pages + range)",
    startUrl: "https://toolsforworkingwood.com/",
    instruction:
      "On Tools for Working Wood, dismiss any cookie or notice banner, search for 'bevel edge chisel', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only chisels priced between $20 and $220 while excluding 'Handle Only', deduplicate in order, and return a table with columns title, brand, width, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "width", "price", "url"]),
    expect: Object.freeze([
      "Searches Tools for Working Wood for 'bevel edge chisel', sorts Price: Low to High across 2 pages.",
      "Keeps chisels priced $20-$220 excluding Handle Only.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-knifewear-gyuto-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "kitchen-knives",
    tier: "small",
    name: "Knifewear Japanese Gyuto Chef Knives (popup + sort + 2 pages + range)",
    startUrl: "https://knifewear.com/",
    instruction:
      "On Knifewear, dismiss any currency or newsletter popup, search for 'gyuto 210mm', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only knives priced between $120 and $480 while excluding 'Saya' and 'Sold Out', deduplicate in order, and return a table with columns title, maker, steel, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "maker", "steel", "price", "url"]),
    expect: Object.freeze([
      "Searches Knifewear for 'gyuto 210mm', sorts Price: Low to High across 2 pages.",
      "Keeps knives priced $120-$480 excluding Saya and Sold Out.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-carbonknifeco-santoku-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "kitchen-knives",
    tier: "small",
    name: "Carbon Knife Co. Santoku Knives (popup + sort + 2 pages + range)",
    startUrl: "https://carbonknifeco.com/",
    instruction:
      "On Carbon Knife Co., dismiss any cookie or email popup, search for 'santoku knife', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only knives priced between $110 and $420 while excluding 'Sheath' and 'Gift Card', deduplicate in order, and return a table with columns title, maker, steel, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "maker", "steel", "price", "url"]),
    expect: Object.freeze([
      "Searches Carbon Knife Co. for 'santoku knife', sorts Price: Low to High across 2 pages.",
      "Keeps knives priced $110-$420 excluding Sheath and Gift Card.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-boutique-buckmason-flannels-2p",
    batch: 2,
    category: "ecom-mid-to-small",
    industry: "specialty-apparel",
    tier: "small",
    name: "Buck Mason Heavyweight T-Shirts & Henleys (popup + sort + 2 pages)",
    startUrl: "https://www.buckmason.com/",
    instruction:
      "On Buck Mason, dismiss any cookie or newsletter popup, search for 'heavyweight tee', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only shirts priced between $35 and $120 while excluding 'Gift Card', deduplicate in order, and return a table with columns title, fabric, color, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "fabric", "color", "price", "url"]),
    expect: Object.freeze([
      "Searches Buck Mason for 'heavyweight tee', sorts Price: Low to High across 2 pages.",
      "Keeps shirts priced $35-$120 excluding Gift Card.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
