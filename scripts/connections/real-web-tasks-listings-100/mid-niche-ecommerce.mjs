// Listings-100 Batch 2 (25 tasks): Mid-Size -> Smaller Specialist E-Commerce Stores.
// Ordered largest-to-smallest across audio, outdoor, cycling, games, tools, coffee, kitchen, pets, crafts, watches, photo, vinyl (10 mid -> 15 small).
// Strictly read-only, plain-English human instructions only, ZERO pre-authored GoalSpecs.

export const LISTINGS_100_MID_NICHE_ECOMMERCE = Object.freeze([
  Object.freeze({
    id: "l100-niche-crutchfield-receivers-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "specialty-audio",
    tier: "mid",
    name: "Crutchfield Stereo Receivers (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.crutchfield.com/",
    instruction:
      "On Crutchfield, dismiss any cookie or email popup, search for 'stereo receiver', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only receivers priced between $200 and $1,200 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Crutchfield for 'stereo receiver', sorts Price: Low to High across 2 pages.",
      "Keeps receivers priced $200-$1,200 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-sweetwater-interfaces-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "pro-audio-music",
    tier: "mid",
    name: "Sweetwater USB Audio Interfaces (popup + sort + 2 pages + range)",
    startUrl: "https://www.sweetwater.com/",
    instruction:
      "On Sweetwater, dismiss any cookie or promo banner, search for 'USB audio interface', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only interfaces priced between $90 and $600 with rating >= 4.2, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Sweetwater for 'USB audio interface', sorts Price: Low to High across 2 pages.",
      "Keeps interfaces priced $90-$600 with rating >= 4.2, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-backcountry-sleepingbags-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "outdoor-camping",
    tier: "mid",
    name: "Backcountry Down Sleeping Bags (popup + sort + 2 pages + range)",
    startUrl: "https://www.backcountry.com/",
    instruction:
      "On Backcountry, dismiss any signup or cookie popup, search for 'down sleeping bag', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only sleeping bags priced between $120 and $500 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Backcountry for 'down sleeping bag', sorts Price: Low to High across 2 pages.",
      "Keeps bags priced $120-$500 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-adorama-lenses-negation-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "photography-retail",
    tier: "mid",
    name: "Adorama 50mm Prime Lenses (popup + sort + 2 pages + negation)",
    startUrl: "https://www.adorama.com/",
    instruction:
      "On Adorama, dismiss any cookie or discount modal, search for '50mm prime lens', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only lenses priced between $100 and $900 while excluding 'Used' and 'Filter', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Adorama for '50mm prime lens', sorts Price: Low to High across 2 pages.",
      "Keeps lenses priced $100-$900 excluding Used and Filter.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-jensonusa-biketires-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "cycling-retail",
    tier: "mid",
    name: "Jenson USA Mountain Bike Tires (popup + sort + 2 pages + range)",
    startUrl: "https://www.jensonusa.com/",
    instruction:
      "On Jenson USA, dismiss any email or cookie popup, search for 'tubeless mountain bike tire', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only tires priced between $30 and $120 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Jenson USA for 'tubeless mountain bike tire', sorts Price: Low to High across 2 pages.",
      "Keeps tires priced $30-$120 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-jomashop-seikowatches-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "watches-accessories",
    tier: "mid",
    name: "Jomashop Seiko Automatic Watches (popup + sort + 2 pages + range)",
    startUrl: "https://www.jomashop.com/",
    instruction:
      "On Jomashop, dismiss any coupon or cookie overlay, search for 'Seiko automatic watch', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only watches priced between $120 and $750 while excluding 'Pre-Owned', deduplicate in order, and return a table with columns title, brand, price, discount, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "discount", "url"]),
    expect: Object.freeze([
      "Searches Jomashop for 'Seiko automatic watch', sorts Price: Low to High across 2 pages.",
      "Keeps watches priced $120-$750 excluding Pre-Owned.",
      "Read-only: no account sign-in, bag actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-powells-scifibooks-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "independent-bookstore",
    tier: "mid",
    name: "Powell's Books Science Fiction Paperbacks (popup + sort + 2 pages)",
    startUrl: "https://www.powells.com/",
    instruction:
      "On Powell's Books, dismiss any cookie or newsletter notice, search for 'Dune science fiction', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only books priced between $8 and $45, deduplicate in order, and return a table with columns title, author, format, price, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "author", "format", "price", "url"]),
    expect: Object.freeze([
      "Searches Powell's Books for 'Dune science fiction', sorts Price: Low to High across 2 pages.",
      "Keeps books priced $8-$45, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-burpee-tomatoseeds-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "gardening-seeds",
    tier: "mid",
    name: "Burpee Heirloom Tomato Seeds (popup + sort + 2 pages + range)",
    startUrl: "https://www.burpee.com/",
    instruction:
      "On Burpee, dismiss any promo or cookie modal, search for 'heirloom tomato seeds', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only seed packets priced between $3 and $20 with rating >= 4.0, deduplicate in order, and return a table with columns title, category, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "category", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Burpee for 'heirloom tomato seeds', sorts Price: Low to High across 2 pages.",
      "Keeps seed packets priced $3-$20 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-northernbrewer-brewkits-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "homebrewing-specialty",
    tier: "mid",
    name: "Northern Brewer IPA Recipe Kits (popup + sort + 2 pages + range)",
    startUrl: "https://www.northernbrewer.com/",
    instruction:
      "On Northern Brewer, dismiss any age-check or email popup, search for 'IPA recipe kit', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only kits priced between $25 and $100 with rating >= 4.0, deduplicate in order, and return a table with columns title, style, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "style", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Northern Brewer for 'IPA recipe kit', sorts Price: Low to High across 2 pages.",
      "Keeps kits priced $25-$100 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-surlatable-skillets-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "kitchenware-retail",
    tier: "mid",
    name: "Sur La Table Carbon Steel Skillets (popup + sort + 2 pages + range)",
    startUrl: "https://www.surlatable.com/",
    instruction:
      "On Sur La Table, dismiss any cookie or signup popup, search for 'carbon steel skillet', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only skillets priced between $35 and $250 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Sur La Table for 'carbon steel skillet', sorts Price: Low to High across 2 pages.",
      "Keeps skillets priced $35-$250 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-schiit-headphoneamps-drilldown",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "boutique-hifi-audio",
    tier: "small",
    name: "Schiit Audio Headphone Amplifiers (category + top 3 spec drill-down)",
    startUrl: "https://www.schiit.com/",
    instruction:
      "On Schiit Audio, dismiss any cookie notice, open the Products section, pick the first 3 headphone amplifiers priced between $99 and $900, open each product page to read its title, model, price, and output power specifications, and return a table with columns title, model, price, specs, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "multi_hop_nav", "top_n_drilldown", "cross_page_synthesis"]),
    expectedColumns: Object.freeze(["title", "model", "price", "specs", "url"]),
    expect: Object.freeze([
      "Navigates Schiit Audio products and opens the first 3 headphone amplifiers priced $99-$900.",
      "Synthesizes output power specs into title, model, price, specs, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-audioadvice-turntables-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "specialty-hifi-audio",
    tier: "small",
    name: "Audio Advice Turntables (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.audioadvice.com/",
    instruction:
      "On Audio Advice, dismiss any newsletter or cookie popup, search for 'turntable', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only turntables priced between $200 and $1,500 while excluding 'Cartridge' and 'Stylus', deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Audio Advice for 'turntable', sorts Price: Low to High across 2 pages.",
      "Keeps turntables priced $200-$1,500 excluding Cartridge and Stylus.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-gamenerdz-boardgames-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "board-games-tabletop",
    tier: "small",
    name: "Game Nerdz Strategy Board Games (popup + sort + 2 pages + negation)",
    startUrl: "https://www.gamenerdz.com/",
    instruction:
      "On Game Nerdz, dismiss any cookie or promo banner, search for 'strategy board game', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only games priced between $20 and $100 while excluding 'Pre-Order' and 'Sleeves', deduplicate in order, and return a table with columns title, publisher, price, availability, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "publisher", "price", "availability", "url"]),
    expect: Object.freeze([
      "Searches Game Nerdz for 'strategy board game', sorts Price: Low to High across 2 pages.",
      "Keeps games priced $20-$100 excluding Pre-Order and Sleeves.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-cardhaus-coopgames-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "board-games-tabletop",
    tier: "small",
    name: "Cardhaus Games Cooperative Board Games (popup + sort + 2 pages)",
    startUrl: "https://www.cardhaus.com/",
    instruction:
      "On Cardhaus Games, dismiss any cookie notice, search for 'cooperative board game', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only games priced between $15 and $90 while excluding 'Out of Stock', deduplicate in order, and return a table with columns title, category, price, availability, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "category", "price", "availability", "url"]),
    expect: Object.freeze([
      "Searches Cardhaus Games for 'cooperative board game', sorts Price: Low to High across 2 pages.",
      "Keeps games priced $15-$90 excluding Out of Stock.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-leevalley-handplanes-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "woodworking-tools",
    tier: "small",
    name: "Lee Valley Woodworking Hand Planes (popup + sort + 2 pages + range)",
    startUrl: "https://www.leevalley.com/",
    instruction:
      "On Lee Valley Tools, dismiss any region or cookie popup, search for 'block plane', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only planes priced between $40 and $350 while excluding 'Blade Only', deduplicate in order, and return a table with columns title, sku, price, availability, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "sku", "price", "availability", "url"]),
    expect: Object.freeze([
      "Searches Lee Valley Tools for 'block plane', sorts Price: Low to High across 2 pages.",
      "Keeps planes priced $40-$350 excluding Blade Only.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-woodcraft-chisels-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "woodworking-tools",
    tier: "small",
    name: "Woodcraft Bench Chisel Sets (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.woodcraft.com/",
    instruction:
      "On Woodcraft, dismiss any promo or cookie overlay, search for 'bench chisel set', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only chisel sets priced between $30 and $300 with rating >= 4.0, deduplicate in order, and return a table with columns title, brand, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Woodcraft for 'bench chisel set', sorts Price: Low to High across 2 pages.",
      "Keeps chisel sets priced $30-$300 with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-rivbike-saddlebags-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "boutique-cycling",
    tier: "small",
    name: "Rivendell Bicycle Works Bike Bags (popup + sort + 2 pages + range)",
    startUrl: "https://www.rivbike.com/",
    instruction:
      "On Rivendell Bicycle Works, dismiss any cookie notice, search for 'saddle bag', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only bags priced between $30 and $280, deduplicate in order, and return a table with columns title, category, price, availability, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "category", "price", "availability", "url"]),
    expect: Object.freeze([
      "Searches Rivendell Bicycle Works for 'saddle bag', sorts Price: Low to High across 2 pages.",
      "Keeps bags priced $30-$280, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-onyxcoffee-singleorigin-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "specialty-coffee",
    tier: "small",
    name: "Onyx Coffee Lab Whole Bean Coffees (popup + sort + 2 pages + range)",
    startUrl: "https://www.onyxcoffeelab.com/",
    instruction:
      "On Onyx Coffee Lab, dismiss any newsletter or cookie modal, open the Coffee section, sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only coffees priced between $16 and $45 while excluding 'Subscription', deduplicate in order, and return a table with columns title, origin, price, notes, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "multi_hop_nav", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "origin", "price", "notes", "url"]),
    expect: Object.freeze([
      "Navigates Onyx Coffee Lab Coffee section, sorts Price: Low to High across 2 pages.",
      "Keeps coffees priced $16-$45 excluding Subscription.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-vervecoffee-espresso-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "specialty-coffee",
    tier: "small",
    name: "Verve Coffee Roasters Blends (popup + sort + 2 pages + range)",
    startUrl: "https://www.vervecoffee.com/",
    instruction:
      "On Verve Coffee Roasters, dismiss any discount or cookie popup, search for 'espresso blend', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only coffees priced between $15 and $55 while excluding 'Gift Card', deduplicate in order, and return a table with columns title, roast, price, availability, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "roast", "price", "availability", "url"]),
    expect: Object.freeze([
      "Searches Verve Coffee Roasters for 'espresso blend', sorts Price: Low to High across 2 pages.",
      "Keeps coffees priced $15-$55 excluding Gift Card.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-korin-gyutoknives-drilldown",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "specialty-knives-kitchen",
    tier: "small",
    name: "Korin Japanese Gyuto Knives (popup + sort + top 3 spec drill-down)",
    startUrl: "https://www.korin.com/",
    instruction:
      "On Korin, dismiss any cookie or signup overlay, search for 'gyuto chef knife', sort the results by Price: Low to High, pick the first 3 matching knives in order, open each product page to read its title, brand, price, and steel or blade length specifications, and return a table with columns title, brand, price, specs, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "top_n_drilldown", "cross_page_synthesis"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "specs", "url"]),
    expect: Object.freeze([
      "Searches Korin for 'gyuto chef knife', sorts Price: Low to High, and opens top 3 pages.",
      "Synthesizes steel and blade length specs into title, brand, price, specs, and url.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-ruffwear-dogharnesses-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "specialty-pet-gear",
    tier: "small",
    name: "Ruffwear Dog Harnesses (popup + sort + 2 pages + range/rating)",
    startUrl: "https://www.ruffwear.com/",
    instruction:
      "On Ruffwear, dismiss any cookie or email popup, search for 'dog harness', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only harnesses priced between $35 and $120 with rating >= 4.2, deduplicate in order, and return a table with columns title, category, price, rating, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "category", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Ruffwear for 'dog harness', sorts Price: Low to High across 2 pages.",
      "Keeps harnesses priced $35-$120 with rating >= 4.2, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-missouriquilt-precuts-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "quilting-sewing",
    tier: "small",
    name: "Missouri Star Quilt Co. Jelly Rolls (popup + sort + 2 pages + range)",
    startUrl: "https://www.missouriquiltco.com/",
    instruction:
      "On Missouri Star Quilt Co., dismiss any promo or cookie modal, search for 'jelly roll fabric', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only precut bundles priced between $20 and $65, deduplicate in order, and return a table with columns title, designer, price, availability, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "designer", "price", "availability", "url"]),
    expect: Object.freeze([
      "Searches Missouri Star Quilt Co. for 'jelly roll fabric', sorts Price: Low to High across 2 pages.",
      "Keeps precut bundles priced $20-$65, deduplicated in order.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-longislandwatch-divers-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "microbrand-watches",
    tier: "small",
    name: "Long Island Watch Automatic Divers (popup + sort + 2 pages + range)",
    startUrl: "https://www.longislandwatch.com/",
    instruction:
      "On Long Island Watch, dismiss any cookie or email popup, search for 'Islander dive watch', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only watches priced between $180 and $600 while excluding 'Strap' and 'Bezel', deduplicate in order, and return a table with columns title, brand, price, availability, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "brand", "price", "availability", "url"]),
    expect: Object.freeze([
      "Searches Long Island Watch for 'Islander dive watch', sorts Price: Low to High across 2 pages.",
      "Keeps watches priced $180-$600 excluding Strap and Bezel.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-keh-usedcameras-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "used-photography",
    tier: "small",
    name: "KEH Camera Used Fujifilm Bodies (popup + sort + 2 pages + negation)",
    startUrl: "https://www.keh.com/",
    instruction:
      "On KEH Camera, dismiss any cookie or newsletter popup, search for 'Fujifilm X-T camera', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only camera bodies priced between $300 and $1,400 while excluding 'As Is' and 'Ugly', deduplicate in order, and return a table with columns title, condition, price, availability, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "condition", "price", "availability", "url"]),
    expect: Object.freeze([
      "Searches KEH Camera for 'Fujifilm X-T camera', sorts Price: Low to High across 2 pages.",
      "Keeps bodies priced $300-$1,400 excluding As Is and Ugly.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-niche-turntablelab-vinyl-2p",
    batch: 2,
    category: "mid-niche-ecommerce",
    industry: "vinyl-records-audio",
    tier: "small",
    name: "Turntable Lab Jazz Vinyl LPs (popup + sort + 2 pages + range)",
    startUrl: "https://www.turntablelab.com/",
    instruction:
      "On Turntable Lab, dismiss any promo or cookie modal, search for 'Miles Davis vinyl', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep only vinyl records priced between $18 and $75 while excluding 'Sold Out', deduplicate in order, and return a table with columns title, artist, price, format, and url.",
    capabilities: Object.freeze(["ecommerce_catalog", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "artist", "price", "format", "url"]),
    expect: Object.freeze([
      "Searches Turntable Lab for 'Miles Davis vinyl', sorts Price: Low to High across 2 pages.",
      "Keeps vinyl records priced $18-$75 excluding Sold Out.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
