// Listings-200 Batch 4 (25 tasks): Big -> Mid -> Niche Listing & Marketplace Sites.
// Covers apartments/rentals, commercial real estate, boats/yachts, motorcycles/RVs, heavy equipment, classic cars, SaaS/software directories, coworking/spaces, event/ticket listings, B2B vendor directories, and used gear/cameras.
// Ordered largest-to-smallest by marketplace scale (8 major -> 9 mid -> 8 small).
// Strictly read-only, plain-English human instructions only, ZERO pre-authored GoalSpecs.

export const LISTINGS_200_LISTINGS_MARKETPLACES = Object.freeze([
  Object.freeze({
    id: "l200-list-rentcafe-miamiapartments-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "apartments-rentals",
    tier: "major",
    name: "RentCafe Miami FL Apartments (popup + rent sort + 2 pages + range)",
    startUrl: "https://www.rentcafe.com/",
    instruction:
      "On RentCafe, dismiss any cookie or signup popup, search for 'Miami FL', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every apartment listing priced between $1,400 and $3,200 while excluding 'Student Housing', deduplicate in order, and return a table with columns title, address, rent, beds, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "address", "rent", "beds", "url"]),
    expect: Object.freeze([
      "Searches RentCafe for 'Miami FL', sorts Price: Low to High across 2 pages.",
      "Keeps apartments priced $1,400-$3,200 excluding Student Housing.",
      "Read-only: no account sign-in, tour bookings, or contact forms."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-hotpads-bostonrentals-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "apartments-rentals",
    tier: "major",
    name: "HotPads Boston MA Rentals (popup + price sort + 2 pages + range)",
    startUrl: "https://hotpads.com/",
    instruction:
      "On HotPads, dismiss any cookie or sign-in modal, search for 'Boston MA', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every rental listing priced between $1,600 and $3,500 while excluding 'Room for Rent', deduplicate in order, and return a table with columns address, rent, beds, baths, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["address", "rent", "beds", "baths", "url"]),
    expect: Object.freeze([
      "Searches HotPads for 'Boston MA', sorts Price: Low to High across 2 pages.",
      "Keeps rentals priced $1,600-$3,500 excluding Room for Rent.",
      "Read-only: no account sign-in, inquiries, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-stubhub-concerts-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "event-tickets",
    tier: "major",
    name: "StubHub Live Concert Listings (popup + date sort + 2 pages + range)",
    startUrl: "https://www.stubhub.com/",
    instruction:
      "On StubHub, dismiss any cookie or location popup, search for 'rock concert New York', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every listing priced between $25 and $250 while excluding 'Parking Pass', deduplicate in order, and return a table with columns title, venue, date, price, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "venue", "date", "price", "url"]),
    expect: Object.freeze([
      "Searches StubHub for 'rock concert New York', sorts by Date across 2 pages.",
      "Keeps events priced $25-$250 excluding Parking Pass.",
      "Read-only: no account sign-in, checkout, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-seatgeek-nbatickets-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "event-tickets",
    tier: "major",
    name: "SeatGeek Live Music & Sports Events (popup + date sort + 2 pages)",
    startUrl: "https://seatgeek.com/",
    instruction:
      "On SeatGeek, dismiss any cookie or location overlay, search for 'comedy show Chicago', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every event listing priced between $20 and $180 while excluding 'Parking', deduplicate in order, and return a table with columns title, venue, date, price, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "venue", "date", "price", "url"]),
    expect: Object.freeze([
      "Searches SeatGeek for 'comedy show Chicago', sorts by Date across 2 pages.",
      "Keeps events priced $20-$180 excluding Parking.",
      "Read-only: no account sign-in, ticket holds, or checkout."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-eventbrite-techmeetups-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "event-tickets",
    tier: "major",
    name: "Eventbrite Tech Conferences & Workshops (popup + date sort + 2 pages)",
    startUrl: "https://www.eventbrite.com/",
    instruction:
      "On Eventbrite, dismiss any cookie or sign-in banner, search for 'AI engineering meetup San Francisco', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every listing excluding 'Cancelled' and 'Sold Out', deduplicate in order, and return a table with columns title, date, location, price, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "date", "location", "price", "url"]),
    expect: Object.freeze([
      "Searches Eventbrite for 'AI engineering meetup San Francisco', sorts by Date across 2 pages.",
      "Keeps listings excluding Cancelled and Sold Out.",
      "Read-only: no account sign-in, registration, or checkout."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-rvtrader-campervans-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "motorcycles-rvs",
    tier: "major",
    name: "RV Trader Class B Camper Vans (popup + price sort + 2 pages + range)",
    startUrl: "https://www.rvtrader.com/",
    instruction:
      "On RV Trader, dismiss any cookie or alert modal, search for 'Class B camper van', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every RV listing priced between $40,000 and $140,000 while excluding 'Salvage', deduplicate in order, and return a table with columns title, year, price, location, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "year", "price", "location", "url"]),
    expect: Object.freeze([
      "Searches RV Trader for 'Class B camper van', sorts Price: Low to High across 2 pages.",
      "Keeps listings priced $40,000-$140,000 excluding Salvage.",
      "Read-only: no account sign-in, dealer inquiries, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-machinerytrader-excavators-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "heavy-equipment",
    tier: "major",
    name: "MachineryTrader Mini Excavators (popup + price sort + 2 pages + range)",
    startUrl: "https://www.machinerytrader.com/",
    instruction:
      "On MachineryTrader, dismiss any cookie or signup banner, search for 'Kubota mini excavator', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every equipment listing priced between $15,000 and $75,000 while excluding 'Bucket Only' and 'Attachment', deduplicate in order, and return a table with columns title, year, hours, price, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "year", "hours", "price", "url"]),
    expect: Object.freeze([
      "Searches MachineryTrader for 'Kubota mini excavator', sorts Price: Low to High across 2 pages.",
      "Keeps listings priced $15,000-$75,000 excluding Bucket Only and Attachment.",
      "Read-only: no account sign-in, seller contact, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-crexi-warehouses-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "commercial-real-estate",
    tier: "major",
    name: "Crexi Industrial Warehouses for Lease (popup + sort + 2 pages)",
    startUrl: "https://www.crexi.com/",
    instruction:
      "On Crexi, dismiss any cookie or signup popup, search for 'Dallas TX industrial warehouse', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every commercial listing excluding 'Sold' and 'Land Only', deduplicate in order, and return a table with columns title, address, sqft, price, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "address", "sqft", "price", "url"]),
    expect: Object.freeze([
      "Searches Crexi for 'Dallas TX industrial warehouse', sorts Price: Low to High across 2 pages.",
      "Keeps listings excluding Sold and Land Only.",
      "Read-only: no account sign-in, broker inquiries, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-apartmentlist-atlanta-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "apartments-rentals",
    tier: "mid",
    name: "Apartment List Atlanta GA Apartments (popup + price sort + 2 pages)",
    startUrl: "https://www.apartmentlist.com/",
    instruction:
      "On Apartment List, dismiss any quiz or cookie popup, search for 'Atlanta GA', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every apartment listing priced between $1,100 and $2,600 while excluding 'Senior', deduplicate in order, and return a table with columns title, address, rent, beds, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "address", "rent", "beds", "url"]),
    expect: Object.freeze([
      "Searches Apartment List for 'Atlanta GA', sorts Price: Low to High across 2 pages.",
      "Keeps apartments priced $1,100-$2,600 excluding Senior.",
      "Read-only: no account sign-in, tour scheduling, or contact forms."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-commercialsearch-offices-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "commercial-real-estate",
    tier: "mid",
    name: "CommercialSearch Phoenix AZ Office Space (popup + sort + 2 pages)",
    startUrl: "https://www.commercialsearch.com/",
    instruction:
      "On CommercialSearch, dismiss any cookie or lead popup, search for 'Phoenix AZ office space', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every listing excluding 'Sublease' and 'Coworking', deduplicate in order, and return a table with columns title, address, sqft, rate, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "address", "sqft", "rate", "url"]),
    expect: Object.freeze([
      "Searches CommercialSearch for 'Phoenix AZ office space', sorts Price: Low to High across 2 pages.",
      "Keeps listings excluding Sublease and Coworking.",
      "Read-only: no account sign-in, inquiries, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-yachtworld-sailboats-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "boats-yachts",
    tier: "mid",
    name: "YachtWorld Cruising Sailboats (popup + price sort + 2 pages + range)",
    startUrl: "https://www.yachtworld.com/",
    instruction:
      "On YachtWorld, dismiss any cookie or newsletter popup, search for 'Beneteau sailboat', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every yacht listing priced between $40,000 and $250,000 while excluding 'Charter', deduplicate in order, and return a table with columns title, year, length, price, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "year", "length", "price", "url"]),
    expect: Object.freeze([
      "Searches YachtWorld for 'Beneteau sailboat', sorts Price: Low to High across 2 pages.",
      "Keeps yachts priced $40,000-$250,000 excluding Charter.",
      "Read-only: no account sign-in, broker contact, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-hemmings-mustangs-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "classic-cars",
    tier: "mid",
    name: "Hemmings Classic Ford Mustangs (popup + price sort + 2 pages + range)",
    startUrl: "https://www.hemmings.com/classifieds",
    instruction:
      "On Hemmings, dismiss any cookie or newsletter modal, search for '1967 Ford Mustang', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every classic car listing priced between $18,000 and $85,000 while excluding 'Project Car' and 'Parts', deduplicate in order, and return a table with columns title, year, price, location, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "year", "price", "location", "url"]),
    expect: Object.freeze([
      "Searches Hemmings for '1967 Ford Mustang', sorts Price: Low to High across 2 pages.",
      "Keeps cars priced $18,000-$85,000 excluding Project Car and Parts.",
      "Read-only: no account sign-in, bidding, or seller inquiries."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-classiccars-corvettes-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "classic-cars",
    tier: "mid",
    name: "ClassicCars.com Vintage Corvettes (popup + price sort + 2 pages)",
    startUrl: "https://classiccars.com/",
    instruction:
      "On ClassicCars.com, dismiss any cookie or email popup, search for 'Chevrolet Corvette', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every listing priced between $20,000 and $95,000 while excluding 'Sold' and 'Replica', deduplicate in order, and return a table with columns title, year, price, location, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "year", "price", "location", "url"]),
    expect: Object.freeze([
      "Searches ClassicCars.com for 'Chevrolet Corvette', sorts Price: Low to High across 2 pages.",
      "Keeps cars priced $20,000-$95,000 excluding Sold and Replica.",
      "Read-only: no account sign-in, seller contact, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-equipmenttrader-skidsteers-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "heavy-equipment",
    tier: "mid",
    name: "Equipment Trader Bobcat Skid Steers (popup + price sort + 2 pages)",
    startUrl: "https://www.equipmenttrader.com/",
    instruction:
      "On Equipment Trader, dismiss any cookie or alert popup, search for 'Bobcat skid steer', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every machine priced between $18,000 and $70,000 while excluding 'Attachment' and 'Trailer', deduplicate in order, and return a table with columns title, year, price, location, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "year", "price", "location", "url"]),
    expect: Object.freeze([
      "Searches Equipment Trader for 'Bobcat skid steer', sorts Price: Low to High across 2 pages.",
      "Keeps machines priced $18,000-$70,000 excluding Attachment and Trailer.",
      "Read-only: no account sign-in, dealer contact, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-trustradius-crmtools-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "saas-directory",
    tier: "mid",
    name: "TrustRadius CRM Software Directory (popup + rating sort + 2 pages)",
    startUrl: "https://www.trustradius.com/",
    instruction:
      "On TrustRadius, dismiss any cookie or signup modal, search for 'CRM software', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep every software listing with score >= 8.0 while excluding 'Discontinued', deduplicate in order, and return a table with columns name, category, score, reviewCount, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["name", "category", "score", "reviewCount", "url"]),
    expect: Object.freeze([
      "Searches TrustRadius for 'CRM software', sorts by Rating across 2 pages.",
      "Keeps software with score >= 8.0 excluding Discontinued.",
      "Read-only: no account sign-in, review writing, or demo requests."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-clutch-webagencies-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "b2b-vendor-directory",
    tier: "mid",
    name: "Clutch Software Development Agencies (popup + rating sort + 2 pages)",
    startUrl: "https://clutch.co/",
    instruction:
      "On Clutch, dismiss any cookie or consultation banner, search for 'custom software development', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep every agency with rating >= 4.5 while excluding 'Sponsored', deduplicate in order, and return a table with columns name, location, hourlyRate, rating, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["name", "location", "hourlyRate", "rating", "url"]),
    expect: Object.freeze([
      "Searches Clutch for 'custom software development', sorts by Rating across 2 pages.",
      "Keeps agencies with rating >= 4.5 excluding Sponsored.",
      "Read-only: no account sign-in, quote requests, or messaging."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-mpb-fuji-lenses-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "used-cameras-gear",
    tier: "mid",
    name: "MPB Used Fujifilm X-Mount Lenses (popup + price sort + 2 pages)",
    startUrl: "https://www.mpb.com/en-us",
    instruction:
      "On MPB, dismiss any cookie or region popup, search for 'Fujifilm XF lens', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every used lens priced between $180 and $950 while excluding 'For Parts' and 'Teleconverter', deduplicate in order, and return a table with columns title, condition, price, mount, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "condition", "price", "mount", "url"]),
    expect: Object.freeze([
      "Searches MPB for 'Fujifilm XF lens', sorts Price: Low to High across 2 pages.",
      "Keeps lenses priced $180-$950 excluding For Parts and Teleconverter.",
      "Read-only: no account sign-in, trade-in forms, or cart actions."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-boatscom-centerconsole-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "boats-yachts",
    tier: "small",
    name: "Boats.com Center Console Fishing Boats (popup + price sort + 2 pages)",
    startUrl: "https://www.boats.com/",
    instruction:
      "On Boats.com, dismiss any cookie or signup banner, search for 'Boston Whaler center console', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every boat listing priced between $20,000 and $150,000 while excluding 'Tender', deduplicate in order, and return a table with columns title, year, length, price, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "year", "length", "price", "url"]),
    expect: Object.freeze([
      "Searches Boats.com for 'Boston Whaler center console', sorts Price: Low to High across 2 pages.",
      "Keeps boats priced $20,000-$150,000 excluding Tender.",
      "Read-only: no account sign-in, dealer inquiries, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-motohunt-adventurebikes-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "motorcycles-rvs",
    tier: "small",
    name: "MotoHunt Adventure Motorcycles (popup + price sort + 2 pages + range)",
    startUrl: "https://www.motohunt.com/",
    instruction:
      "On MotoHunt, dismiss any cookie or alert popup, search for 'Yamaha Tenere 700', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every motorcycle priced between $6,000 and $14,000 while excluding 'Salvage', deduplicate in order, and return a table with columns title, year, mileage, price, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "year", "mileage", "price", "url"]),
    expect: Object.freeze([
      "Searches MotoHunt for 'Yamaha Tenere 700', sorts Price: Low to High across 2 pages.",
      "Keeps bikes priced $6,000-$14,000 excluding Salvage.",
      "Read-only: no account sign-in, dealer inquiries, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-carsandbids-porsches-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "classic-cars",
    tier: "small",
    name: "Cars & Bids Enthusiast Porsche Auctions (popup + sort + 2 pages)",
    startUrl: "https://carsandbids.com/",
    instruction:
      "On Cars & Bids, dismiss any cookie or signup banner, search for 'Porsche 911', sort the results by Ending Soon, go through the first 2 pages of results (stopping after page 2), keep every listing excluding 'Parts' and 'Salvage', deduplicate in order, and return a table with columns title, year, currentBid, location, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "year", "currentBid", "location", "url"]),
    expect: Object.freeze([
      "Searches Cars & Bids for 'Porsche 911', sorts Ending Soon across 2 pages.",
      "Keeps auctions excluding Parts and Salvage.",
      "Read-only: no account sign-in, bidding, or comments."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-alternativeto-notetaking-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "saas-directory",
    tier: "small",
    name: "AlternativeTo Open-Source Note Apps (popup + sort + 2 pages)",
    startUrl: "https://alternativeto.net/",
    instruction:
      "On AlternativeTo, dismiss any cookie banner, search for 'Notion', sort the results by Most Liked, go through the first 2 pages of results (stopping after page 2), keep every listing excluding 'Discontinued' and 'Proprietary Only', deduplicate in order, and return a table with columns name, license, platforms, likes, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["name", "license", "platforms", "likes", "url"]),
    expect: Object.freeze([
      "Searches AlternativeTo for 'Notion', sorts Most Liked across 2 pages.",
      "Keeps alternatives excluding Discontinued and Proprietary Only.",
      "Read-only: no account sign-in, voting, or comments."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-coworker-nycdesks-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "coworking-spaces",
    tier: "small",
    name: "Coworker New York City Coworking Spaces (popup + sort + 2 pages)",
    startUrl: "https://www.coworker.com/",
    instruction:
      "On Coworker, dismiss any cookie or signup modal, search for 'New York', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every coworking space priced between $150 and $750 while excluding 'Virtual Office Only', deduplicate in order, and return a table with columns name, neighborhood, monthlyPrice, rating, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["name", "neighborhood", "monthlyPrice", "rating", "url"]),
    expect: Object.freeze([
      "Searches Coworker for 'New York', sorts Price: Low to High across 2 pages.",
      "Keeps spaces priced $150-$750 excluding Virtual Office Only.",
      "Read-only: no account sign-in, day-pass bookings, or inquiries."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-peerspace-photostudios-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "coworking-spaces",
    tier: "small",
    name: "Peerspace Los Angeles Photo Studios (popup + price sort + 2 pages)",
    startUrl: "https://www.peerspace.com/",
    instruction:
      "On Peerspace, dismiss any cookie or login popup, search for 'photo studio Los Angeles', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every listing priced between $40 and $200 with rating >= 4.5, deduplicate in order, and return a table with columns title, neighborhood, hourlyPrice, rating, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter"]),
    expectedColumns: Object.freeze(["title", "neighborhood", "hourlyPrice", "rating", "url"]),
    expect: Object.freeze([
      "Searches Peerspace for 'photo studio Los Angeles', sorts Price: Low to High across 2 pages.",
      "Keeps spaces priced $40-$200 per hour with rating >= 4.5.",
      "Read-only: no account sign-in, bookings, or host messaging."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-goodfirms-devshops-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "b2b-vendor-directory",
    tier: "small",
    name: "GoodFirms Mobile App Development Vendors (popup + sort + 2 pages)",
    startUrl: "https://www.goodfirms.co/",
    instruction:
      "On GoodFirms, dismiss any cookie or newsletter popup, search for 'mobile app development', sort the results by Rating, go through the first 2 pages of results (stopping after page 2), keep every vendor listing with rating >= 4.5 while excluding 'Sponsored', deduplicate in order, and return a table with columns name, location, hourlyRate, rating, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["name", "location", "hourlyRate", "rating", "url"]),
    expect: Object.freeze([
      "Searches GoodFirms for 'mobile app development', sorts by Rating across 2 pages.",
      "Keeps vendors with rating >= 4.5 excluding Sponsored.",
      "Read-only: no account sign-in, quote requests, or messaging."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-list-usedphotopro-nikonlenses-2p",
    batch: 4,
    category: "listings-marketplaces-big-to-small",
    industry: "used-cameras-gear",
    tier: "small",
    name: "UsedPhotoPro Nikon Z-Mount Lenses (popup + price sort + 2 pages)",
    startUrl: "https://usedphotopro.com/",
    instruction:
      "On UsedPhotoPro, dismiss any cookie or promo modal, search for 'Nikon Z lens', sort the results by Price: Low to High, go through the first 2 pages of results (stopping after page 2), keep every used lens priced between $150 and $1,100 while excluding 'As-Is' and 'Lens Hood', deduplicate in order, and return a table with columns title, condition, price, sku, and url.",
    capabilities: Object.freeze(["listing_directory", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "condition", "price", "sku", "url"]),
    expect: Object.freeze([
      "Searches UsedPhotoPro for 'Nikon Z lens', sorts Price: Low to High across 2 pages.",
      "Keeps lenses priced $150-$1,100 excluding As-Is and Lens Hood.",
      "Read-only: no account sign-in, cart actions, or lasting acts."
    ]),
    readOnly: true
  })
]);
