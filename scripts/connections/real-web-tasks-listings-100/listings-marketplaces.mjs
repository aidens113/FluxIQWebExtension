// Listings-100 Batch 4 (25 tasks): Biggest Listing, Marketplace & Directory Sites -> Smaller Specialist Listing Sites.
// Covers real estate, rentals, auto, travel, local business, B2B software, and enthusiast marketplaces (10 major -> 8 mid -> 7 small).
// Strictly read-only, plain-English human instructions only, ZERO pre-authored GoalSpecs.

export const LISTINGS_100_LISTINGS_MARKETPLACES = Object.freeze([
  Object.freeze({
    id: "l100-list-zillow-austinhomes-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "real-estate-listings",
    tier: "major",
    name: "Zillow Austin TX Homes for Sale (popup + price sort + 2 pages + range)",
    startUrl: "https://www.zillow.com/",
    instruction:
      "On Zillow, dismiss any cookie or sign-in modal, search for 'Austin TX', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every home listing priced between $250,000 and $650,000 while excluding 'Lot' and 'Land', deduplicate in order, and return a table with columns address, price, beds, baths, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["address", "price", "beds", "baths", "url"]),
    expect: Object.freeze([
      "Searches Zillow for 'Austin TX', sorts Price: Low to High across 2 pages.",
      "Keeps home listings priced $250,000-$650,000 excluding Lot and Land.",
      "Read-only: no account sign-in, agent inquiries, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-realtor-denverhomes-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "real-estate-listings",
    tier: "major",
    name: "Realtor.com Denver CO Homes (popup + price sort + 2 pages + range)",
    startUrl: "https://www.realtor.com/",
    instruction:
      "On Realtor.com, dismiss any cookie or signup popup, search for 'Denver CO', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every home listing priced between $300,000 and $750,000 while excluding 'Pending', deduplicate in order, and return a table with columns address, price, beds, sqft, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["address", "price", "beds", "sqft", "url"]),
    expect: Object.freeze([
      "Searches Realtor.com for 'Denver CO', sorts Price: Low to High across 2 pages.",
      "Keeps listings priced $300,000-$750,000 excluding Pending.",
      "Read-only: no account sign-in, tour requests, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-redfin-seattlecondos-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "real-estate-listings",
    tier: "major",
    name: "Redfin Seattle WA Condos (popup + price sort + 2 pages + range)",
    startUrl: "https://www.redfin.com/",
    instruction:
      "On Redfin, dismiss any cookie or account popup, search for 'Seattle WA condo', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every listing priced between $250,000 and $700,000 while excluding 'Auction', deduplicate in order, and return a table with columns address, price, beds, sqft, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["address", "price", "beds", "sqft", "url"]),
    expect: Object.freeze([
      "Searches Redfin for 'Seattle WA condo', sorts Price: Low to High across 2 pages.",
      "Keeps listings priced $250,000-$700,000 excluding Auction.",
      "Read-only: no account sign-in, tour requests, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-apartments-chicago-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "rental-listings",
    tier: "major",
    name: "Apartments.com Chicago IL Rentals (popup + rent sort + 2 pages)",
    startUrl: "https://www.apartments.com/",
    instruction:
      "On Apartments.com, dismiss any cookie or signup modal, search for 'Chicago IL', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every rental listing with rent between $1,200 and $2,800 while excluding 'Senior Housing', deduplicate in order, and return a table with columns title, address, rent, beds, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "address", "rent", "beds", "url"]),
    expect: Object.freeze([
      "Searches Apartments.com for 'Chicago IL', sorts Price: Low to High across 2 pages.",
      "Keeps rentals priced $1,200-$2,800 excluding Senior Housing.",
      "Read-only: no account sign-in, contact forms, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-booking-bostonhotels-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "travel-accommodations",
    tier: "major",
    name: "Booking.com Boston Hotels (popup + price sort + 2 pages + rating)",
    startUrl: "https://www.booking.com/",
    instruction:
      "On Booking.com, dismiss any sign-in or cookie overlay, search for 'Boston MA', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every hotel listing with rating >= 8.0 and price between $100 and $400, deduplicate in order, and return a table with columns title, location, price, rating, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "location", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Booking.com for 'Boston MA', sorts Price: Low to High across 2 pages.",
      "Keeps hotels with rating >= 8.0 and price $100-$400.",
      "Read-only: no account sign-in, reservations, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-tripadvisor-kyoto-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "travel-reviews-directory",
    tier: "major",
    name: "TripAdvisor Kyoto Hotels (popup + rating sort + 2 pages + rating)",
    startUrl: "https://www.tripadvisor.com/",
    instruction:
      "On TripAdvisor, dismiss any cookie or sign-in modal, search for 'Kyoto hotels', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep every hotel listing with rating >= 4.0 while excluding 'Hostel', deduplicate in order, and return a table with columns title, location, price, rating, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "location", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches TripAdvisor for 'Kyoto hotels', sorts by Rating across 2 pages.",
      "Keeps hotels with rating >= 4.0 excluding Hostel.",
      "Read-only: no account sign-in, booking, or reviews."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-yelp-portlandcoffee-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "local-business-directory",
    tier: "major",
    name: "Yelp Portland OR Coffee Roasters (popup + rating sort + 2 pages)",
    startUrl: "https://www.yelp.com/",
    instruction:
      "On Yelp, dismiss any cookie or app-download popup, search for 'coffee roasters Portland OR', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep every business with rating >= 4.0 while excluding 'Sponsored', deduplicate in order, and return a table with columns name, category, location, rating, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["name", "category", "location", "rating", "url"]),
    expect: Object.freeze([
      "Searches Yelp for 'coffee roasters Portland OR', sorts by Rating across 2 pages.",
      "Keeps businesses with rating >= 4.0 excluding Sponsored.",
      "Read-only: no account sign-in, reviews, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-cars-hondacivic-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "automotive-listings",
    tier: "major",
    name: "Cars.com Used Honda Civic Listings (popup + price sort + 2 pages)",
    startUrl: "https://www.cars.com/",
    instruction:
      "On Cars.com, dismiss any cookie or promo modal, search for 'Honda Civic', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every vehicle priced between $12,000 and $28,000 while excluding 'Salvage', deduplicate in order, and return a table with columns title, dealer, price, mileage, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "dealer", "price", "mileage", "url"]),
    expect: Object.freeze([
      "Searches Cars.com for 'Honda Civic', sorts Price: Low to High across 2 pages.",
      "Keeps vehicles priced $12,000-$28,000 excluding Salvage.",
      "Read-only: no account sign-in, dealer inquiries, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-autotrader-subaru-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "automotive-listings",
    tier: "major",
    name: "Autotrader Subaru Outback Listings (popup + price sort + 2 pages)",
    startUrl: "https://www.autotrader.com/",
    instruction:
      "On Autotrader, dismiss any location or cookie popup, search for 'Subaru Outback', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every vehicle priced between $15,000 and $35,000 while excluding 'Salvage', deduplicate in order, and return a table with columns title, location, price, mileage, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "location", "price", "mileage", "url"]),
    expect: Object.freeze([
      "Searches Autotrader for 'Subaru Outback', sorts Price: Low to High across 2 pages.",
      "Keeps vehicles priced $15,000-$35,000 excluding Salvage.",
      "Read-only: no account sign-in, dealer messages, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-cargurus-toyotarav4-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "automotive-listings",
    tier: "major",
    name: "CarGurus Toyota RAV4 Listings (popup + price sort + 2 pages + range)",
    startUrl: "https://www.cargurus.com/",
    instruction:
      "On CarGurus, dismiss any cookie or zip-code modal, search for 'Toyota RAV4', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every vehicle priced between $16,000 and $36,000 while excluding 'Fleet' and 'Salvage', deduplicate in order, and return a table with columns title, dealRating, price, mileage, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "dealRating", "price", "mileage", "url"]),
    expect: Object.freeze([
      "Searches CarGurus for 'Toyota RAV4', sorts Price: Low to High across 2 pages.",
      "Keeps vehicles priced $16,000-$36,000 excluding Fleet and Salvage.",
      "Read-only: no account sign-in, dealer leads, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-trulia-raleighhomes-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "real-estate-listings",
    tier: "mid",
    name: "Trulia Raleigh NC Homes (popup + price sort + 2 pages + range)",
    startUrl: "https://www.trulia.com/",
    instruction:
      "On Trulia, dismiss any cookie or sign-in popup, search for 'Raleigh NC', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every home listing priced between $220,000 and $580,000 while excluding 'Land', deduplicate in order, and return a table with columns address, price, beds, baths, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["address", "price", "beds", "baths", "url"]),
    expect: Object.freeze([
      "Searches Trulia for 'Raleigh NC', sorts Price: Low to High across 2 pages.",
      "Keeps listings priced $220,000-$580,000 excluding Land.",
      "Read-only: no account sign-in, inquiries, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-zumper-sanfrancisco-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "rental-listings",
    tier: "mid",
    name: "Zumper San Francisco Apartments (popup + price sort + 2 pages + range)",
    startUrl: "https://www.zumper.com/",
    instruction:
      "On Zumper, dismiss any cookie or alert modal, search for 'San Francisco CA 1 bedroom', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every apartment listing with rent between $1,800 and $3,800 while excluding 'Room for Rent', deduplicate in order, and return a table with columns title, neighborhood, rent, beds, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "neighborhood", "rent", "beds", "url"]),
    expect: Object.freeze([
      "Searches Zumper for 'San Francisco CA 1 bedroom', sorts Price: Low to High across 2 pages.",
      "Keeps apartments priced $1,800-$3,800 excluding Room for Rent.",
      "Read-only: no account sign-in, rental applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-loopnet-commercial-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "commercial-real-estate",
    tier: "mid",
    name: "LoopNet Atlanta Commercial Office Listings (popup + price sort + 2 pages)",
    startUrl: "https://www.loopnet.com/",
    instruction:
      "On LoopNet, dismiss any cookie or account modal, search for 'Atlanta GA office space', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every commercial listing excluding 'Auction', deduplicate in order, and return a table with columns title, address, price, size, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "address", "price", "size", "url"]),
    expect: Object.freeze([
      "Searches LoopNet for 'Atlanta GA office space', sorts Price: Low to High across 2 pages.",
      "Keeps listings excluding Auction, deduplicated in order.",
      "Read-only: no account sign-in, broker inquiries, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-carmax-mazdacx5-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "automotive-retail-listings",
    tier: "mid",
    name: "CarMax Used Mazda CX-5 Inventory (popup + price sort + 2 pages)",
    startUrl: "https://www.carmax.com/",
    instruction:
      "On CarMax, dismiss any store or cookie popup, search for 'Mazda CX-5', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every vehicle priced between $16,000 and $34,000, deduplicate in order, and return a table with columns title, location, price, mileage, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "location", "price", "mileage", "url"]),
    expect: Object.freeze([
      "Searches CarMax for 'Mazda CX-5', sorts Price: Low to High across 2 pages.",
      "Keeps vehicles priced $16,000-$34,000, deduplicated in order.",
      "Read-only: no account sign-in, vehicle holds, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-g2-crmsoftware-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "b2b-software-directory",
    tier: "mid",
    name: "G2 CRM Software Directory (popup + rating sort + 2 pages + rating)",
    startUrl: "https://www.g2.com/",
    instruction:
      "On G2, dismiss any cookie or promo modal, search for 'CRM software', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep every software listing with rating >= 4.2, deduplicate in order, and return a table with columns name, category, rating, reviews, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["name", "category", "rating", "reviews", "url"]),
    expect: Object.freeze([
      "Searches G2 for 'CRM software', sorts by Rating across 2 pages.",
      "Keeps software listings with rating >= 4.2, deduplicated in order.",
      "Read-only: no account sign-in, demo requests, or reviews."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-capterra-projectmgmt-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "b2b-software-directory",
    tier: "mid",
    name: "Capterra Project Management Software (popup + rating sort + 2 pages)",
    startUrl: "https://www.capterra.com/",
    instruction:
      "On Capterra, dismiss any cookie or newsletter popup, search for 'project management software', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep every software listing with rating >= 4.0, deduplicate in order, and return a table with columns name, vendor, rating, pricing, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["name", "vendor", "rating", "pricing", "url"]),
    expect: Object.freeze([
      "Searches Capterra for 'project management software', sorts by Rating across 2 pages.",
      "Keeps software listings with rating >= 4.0, deduplicated in order.",
      "Read-only: no account sign-in, vendor leads, or reviews."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-hostelworld-lisbon-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "budget-travel-listings",
    tier: "mid",
    name: "Hostelworld Lisbon Hostels (popup + price sort + 2 pages + rating)",
    startUrl: "https://www.hostelworld.com/",
    instruction:
      "On Hostelworld, dismiss any cookie or promo modal, search for 'Lisbon Portugal', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every hostel with rating >= 8.0 and price between $15 and $90, deduplicate in order, and return a table with columns name, location, price, rating, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["name", "location", "price", "rating", "url"]),
    expect: Object.freeze([
      "Searches Hostelworld for 'Lisbon Portugal', sorts Price: Low to High across 2 pages.",
      "Keeps hostels with rating >= 8.0 and price $15-$90.",
      "Read-only: no account sign-in, booking, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-reverb-fendertele-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "music-gear-marketplace",
    tier: "mid",
    name: "Reverb Fender Telecaster Marketplace (popup + price sort + 2 pages)",
    startUrl: "https://reverb.com/",
    instruction:
      "On Reverb, dismiss any cookie or signup popup, search for 'Fender Telecaster', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every guitar listing priced between $400 and $1,600 while excluding 'Body Only' and 'Neck Only', deduplicate in order, and return a table with columns title, condition, price, location, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "condition", "price", "location", "url"]),
    expect: Object.freeze([
      "Searches Reverb for 'Fender Telecaster', sorts Price: Low to High across 2 pages.",
      "Keeps guitars priced $400-$1,600 excluding Body Only and Neck Only.",
      "Read-only: no account sign-in, offers, or cart actions."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-chrono24-omega-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "luxury-watch-marketplace",
    tier: "small",
    name: "Chrono24 Omega Speedmaster Listings (popup + price sort + 2 pages)",
    startUrl: "https://www.chrono24.com/",
    instruction:
      "On Chrono24, dismiss any cookie or currency modal, search for 'Omega Speedmaster', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every watch listing priced between $2,500 and $8,000 while excluding 'Strap' and 'Box Only', deduplicate in order, and return a table with columns title, condition, price, location, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "condition", "price", "location", "url"]),
    expect: Object.freeze([
      "Searches Chrono24 for 'Omega Speedmaster', sorts Price: Low to High across 2 pages.",
      "Keeps watches priced $2,500-$8,000 excluding Strap and Box Only.",
      "Read-only: no account sign-in, inquiries, or purchases."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-discogs-vinyl-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "music-collector-marketplace",
    tier: "small",
    name: "Discogs Vinyl Marketplace Listings (popup + price sort + 2 pages)",
    startUrl: "https://www.discogs.com/",
    instruction:
      "On Discogs, dismiss any cookie or sign-in banner, search for 'Kind of Blue vinyl', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every vinyl listing priced between $15 and $120 while excluding 'Cassette' and 'CD', deduplicate in order, and return a table with columns title, format, price, condition, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "format", "price", "condition", "url"]),
    expect: Object.freeze([
      "Searches Discogs for 'Kind of Blue vinyl', sorts Price: Low to High across 2 pages.",
      "Keeps vinyl listings priced $15-$120 excluding Cassette and CD.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-bringatrailer-porsche-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "collector-auto-auctions",
    tier: "small",
    name: "Bring a Trailer Porsche 911 Auctions (popup + search + 2 pages)",
    startUrl: "https://bringatrailer.com/",
    instruction:
      "On Bring a Trailer, dismiss any cookie or newsletter modal, search for 'Porsche 911', go through the first 2 pages of live or recent listings (stopping after page 2), keep every listing excluding 'Parts' and 'Wheels', deduplicate in order, and return a table with columns title, currentBid, location, status, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "currentBid", "location", "status", "url"]),
    expect: Object.freeze([
      "Searches Bring a Trailer for 'Porsche 911' across 2 pages.",
      "Keeps vehicle listings excluding Parts and Wheels.",
      "Read-only: no account sign-in, bidding, or commenting."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-cycletrader-yamaha-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "motorcycle-listings",
    tier: "small",
    name: "CycleTrader Yamaha MT-07 Listings (popup + price sort + 2 pages)",
    startUrl: "https://www.cycletrader.com/",
    instruction:
      "On CycleTrader, dismiss any cookie or location overlay, search for 'Yamaha MT-07', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every motorcycle priced between $4,000 and $11,000 while excluding 'Salvage', deduplicate in order, and return a table with columns title, dealer, price, location, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "dealer", "price", "location", "url"]),
    expect: Object.freeze([
      "Searches CycleTrader for 'Yamaha MT-07', sorts Price: Low to High across 2 pages.",
      "Keeps motorcycles priced $4,000-$11,000 excluding Salvage.",
      "Read-only: no account sign-in, dealer inquiries, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-boattrader-centerconsole-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "marine-boat-listings",
    tier: "small",
    name: "BoatTrader Center Console Boats (popup + price sort + 2 pages)",
    startUrl: "https://www.boattrader.com/",
    instruction:
      "On BoatTrader, dismiss any cookie or promo modal, search for 'Boston Whaler center console', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every boat priced between $15,000 and $120,000 while excluding 'Trailer Only', deduplicate in order, and return a table with columns title, year, price, location, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "year", "price", "location", "url"]),
    expect: Object.freeze([
      "Searches BoatTrader for 'Boston Whaler center console', sorts Price: Low to High across 2 pages.",
      "Keeps boats priced $15,000-$120,000 excluding Trailer Only.",
      "Read-only: no account sign-in, broker inquiries, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-flippa-saasbusinesses-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "online-business-marketplace",
    tier: "small",
    name: "Flippa SaaS Businesses for Sale (popup + price sort + 2 pages)",
    startUrl: "https://flippa.com/",
    instruction:
      "On Flippa, dismiss any cookie or signup modal, search for 'SaaS', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every business listing priced between $5,000 and $150,000 while excluding 'Starter Site', deduplicate in order, and return a table with columns title, category, price, monthlyProfit, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "category", "price", "monthlyProfit", "url"]),
    expect: Object.freeze([
      "Searches Flippa for 'SaaS', sorts Price: Low to High across 2 pages.",
      "Keeps listings priced $5,000-$150,000 excluding Starter Site.",
      "Read-only: no account sign-in, bidding, or seller messages."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-list-producthunt-devtools-2p",
    batch: 4,
    category: "listings-marketplaces",
    industry: "tech-product-directory",
    tier: "small",
    name: "Product Hunt Developer Tools Directory (popup + search + 2 pages)",
    startUrl: "https://www.producthunt.com/",
    instruction:
      "On Product Hunt, dismiss any cookie or sign-in modal, search for 'developer tools', sort the results by Most Upvoted, go through the first 2 pages of results (stopping after page 2), keep every product with upvotes >= 50, deduplicate in order, and return a table with columns name, tagline, upvotes, category, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["name", "tagline", "upvotes", "category", "url"]),
    expect: Object.freeze([
      "Searches Product Hunt for 'developer tools', sorts by Most Upvoted across 2 pages.",
      "Keeps products with upvotes >= 50, deduplicated in order.",
      "Read-only: no account sign-in, upvoting, or commenting."
    ]),
    readOnly: true
  })
]);
