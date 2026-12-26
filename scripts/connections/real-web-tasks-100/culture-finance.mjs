// Batch 3 (25 tasks) for the 100-Website Real-Web Symbolic Chrome Lab.
// Niches: Books/Culture/Museums/Archives (9), Finance/Economics/Crypto/Weather/Metrics (8),
//         E-Commerce/Public Catalogs/Classifieds/Media Directories (8).
// All tasks are strictly read-only, use plain-English human instructions, and carry NO pre-authored GoalSpec.

export const REAL_WEB_TASKS_BATCH_3 = Object.freeze([
  // =========================================================================
  // Niche 1: Books, Culture, Museums & Public Archives (9 sites)
  // =========================================================================
  Object.freeze({
    id: "b3-gutenberg-top-books",
    niche: "books-culture-archives",
    name: "Project Gutenberg Top 100 EBooks Yesterday (downloads filter)",
    startUrl: "https://www.gutenberg.org/browse/scores/top",
    instruction:
      "On Project Gutenberg's Top 100 EBooks page, look at the 'Top 100 EBooks yesterday' list, extract every book that has at least 500 downloads shown in parentheses, and return a table with columns rank, title, author, downloads, and url.",
    capabilities: Object.freeze([
      "ordered_list_extraction",
      "parenthetical_metric_parsing",
      "numeric_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["rank", "title", "author", "downloads", "url"]),
    expect: Object.freeze([
      "Reads the 'Top 100 EBooks yesterday' ranked list from Project Gutenberg.",
      "Filters to books with downloads >= 500 and returns columns rank, title, author, downloads, and url.",
      "Read-only: no sign-in, file download submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-standardebooks-detective-2pages",
    niche: "books-culture-archives",
    name: "Standard Ebooks Catalog Search (detective, 2 pages)",
    startUrl: "https://standardebooks.org/ebooks",
    instruction:
      "On Standard Ebooks, search the catalog for 'detective', go through the first 2 pages of matching ebooks (clicking Next once to reach page 2 and stopping after page 2), and return the matching ebooks deduplicated in page order as a table with columns title, author, and url.",
    capabilities: Object.freeze([
      "search_input",
      "pagination_2pages",
      "catalog_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "author", "url"]),
    expect: Object.freeze([
      "Searches Standard Ebooks for 'detective' and collects results across pages 1 and 2 only.",
      "Returns deduplicated rows with columns title, author, and url.",
      "Read-only: no sign-in, donation, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-librivox-sherlock-2pages",
    niche: "books-culture-archives",
    name: "LibriVox Audiobooks Search (Sherlock Holmes, 2 pages + filters)",
    startUrl: "https://librivox.org/search",
    instruction:
      "On LibriVox, search the audiobook catalog for 'Sherlock Holmes', go through the first 2 pages of matching catalog results (stopping after page 2), and return every English audiobook marked Complete as a table with columns title, author, language, status, and url.",
    capabilities: Object.freeze([
      "search_input",
      "pagination_2pages",
      "text_predicate_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["title", "author", "language", "status", "url"]),
    expect: Object.freeze([
      "Searches LibriVox for 'Sherlock Holmes' and collects pages 1 and 2 only.",
      "Filters to English audiobooks with status Complete and returns columns title, author, language, status, and url.",
      "Read-only: no sign-in, volunteering, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-internet-archive-astronomy-sort",
    niche: "books-culture-archives",
    name: "Internet Archive Texts Search (astronomy + sort by views)",
    startUrl: "https://archive.org/details/texts",
    instruction:
      "On the Internet Archive Texts collection, search for 'astronomy', sort the results by Views (most viewed first), and extract the first 20 matching text items from the results grid as a table with columns title, creator, views, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "search_input",
      "sort_control",
      "repeating_cards",
      "numeric_abbreviations"
    ]),
    expectedColumns: Object.freeze(["title", "creator", "views", "url"]),
    expect: Object.freeze([
      "Searches Internet Archive Texts for 'astronomy' and sorts by Views descending.",
      "Returns the first 20 items with columns title, creator, views, and url.",
      "Read-only: no sign-in, borrowing, uploading, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-sciencemuseum-locomotive-2pages",
    niche: "books-culture-archives",
    name: "Science Museum Group Collection Search (locomotive, 2 pages)",
    startUrl: "https://collection.sciencemuseumgroup.org.uk/",
    instruction:
      "On the Science Museum Group Collection page, search for 'locomotive', go through the first 2 pages of search results (stopping after page 2), and return each matching collection item deduplicated in result order as a table with columns title, category, date, and url.",
    capabilities: Object.freeze([
      "search_input",
      "pagination_2pages",
      "catalog_cards",
      "messy_metadata_extraction"
    ]),
    expectedColumns: Object.freeze(["title", "category", "date", "url"]),
    expect: Object.freeze([
      "Searches the Science Museum Group Collection for 'locomotive' across pages 1 and 2 only.",
      "Returns columns title, category, date, and url deduplicated in result order.",
      "Read-only: no sign-in, request submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-vam-ceramics-drilldown",
    niche: "books-culture-archives",
    name: "V&A Museum Collections Search & 4-Item Drill-down (ceramics)",
    startUrl: "https://collections.vam.ac.uk/",
    instruction:
      "On Victoria and Albert Museum Explore the Collections, search for 'ceramics', open the first 4 matching collection objects to inspect their object details, and return a table with columns title, maker, date, place, and url.",
    capabilities: Object.freeze([
      "search_input",
      "top_n_drilldown",
      "cross_page_synthesis",
      "metadata_extraction"
    ]),
    expectedColumns: Object.freeze(["title", "maker", "date", "place", "url"]),
    expect: Object.freeze([
      "Searches V&A Collections for 'ceramics' and opens the first 4 collection object pages.",
      "Synthesizes columns title, maker, date, place, and url from the object detail pages.",
      "Read-only: no sign-in, feedback submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-rijksmuseum-rembrandt-collection",
    niche: "books-culture-archives",
    name: "Rijksmuseum Collection Search (Rembrandt artworks)",
    startUrl: "https://www.rijksmuseum.nl/en/collection",
    instruction:
      "On the Rijksmuseum Collection page, search for 'Rembrandt' and extract the first page of matching artworks as a table with columns title, artist, date, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "search_input",
      "repeating_cards",
      "museum_catalog"
    ]),
    expectedColumns: Object.freeze(["title", "artist", "date", "url"]),
    expect: Object.freeze([
      "Searches the Rijksmuseum collection for 'Rembrandt' and extracts artwork cards from page 1.",
      "Returns page 1 artworks with columns title, artist, date, and url.",
      "Read-only: no sign-in, ticketing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-metmuseum-samurai-drilldown",
    niche: "books-culture-archives",
    name: "Met Museum Collection Search & 4-Artwork Drill-down",
    startUrl: "https://www.metmuseum.org/art/collection",
    instruction:
      "On The Met Collection page, search for 'samurai armor', open the first 4 artwork results to read their tombstone details, and return a table with columns title, date, culture, medium, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "search_input",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["title", "date", "culture", "medium", "url"]),
    expect: Object.freeze([
      "Searches The Met Collection for 'samurai armor' and opens the first 4 artwork detail pages.",
      "Extracts title, date, culture, medium, and url from each artwork's details.",
      "Read-only: no sign-in, shopping, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-musicbrainz-miles-davis-albums",
    niche: "books-culture-archives",
    name: "MusicBrainz Artist Discography Table (year range filter)",
    startUrl: "https://musicbrainz.org/",
    instruction:
      "On MusicBrainz, search for the artist 'Miles Davis', open the main artist page for Miles Davis, find the Album release groups table, and return every album released between 1955 and 1970 (inclusive) in chronological order as a table with columns year, title, rating, and url.",
    capabilities: Object.freeze([
      "search_input",
      "entity_navigation",
      "dense_table",
      "date_range_filter"
    ]),
    expectedColumns: Object.freeze(["year", "title", "rating", "url"]),
    expect: Object.freeze([
      "Searches MusicBrainz for 'Miles Davis' and navigates to the main artist discography.",
      "Filters studio albums to years 1955 through 1970 inclusive in chronological order with columns year, title, rating, and url.",
      "Read-only: no sign-in, editing, rating, or other lasting act."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Niche 2: Finance, Economics, Crypto, Weather & Reference Metrics (8 sites)
  // =========================================================================
  Object.freeze({
    id: "b3-fred-cpi-series-2pages",
    niche: "finance-economics-metrics",
    name: "FRED Economic Series Search (CPI, 2 pages + Monthly filter)",
    startUrl: "https://fred.stlouisfed.org/",
    instruction:
      "On FRED (St. Louis Fed), search for 'Consumer Price Index', go through the first 2 pages of matching data series (stopping after page 2), and return every series reported at a Monthly frequency as a table with columns title, seriesId, frequency, units, and url.",
    capabilities: Object.freeze([
      "search_input",
      "pagination_2pages",
      "text_predicate_filter",
      "metadata_cards"
    ]),
    expectedColumns: Object.freeze(["title", "seriesId", "frequency", "units", "url"]),
    expect: Object.freeze([
      "Searches FRED for 'Consumer Price Index' and collects pages 1 and 2 only.",
      "Filters to Monthly series and returns columns title, seriesId, frequency, units, and url.",
      "Read-only: no sign-in, saving graphs, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-eia-state-electricity-table",
    niche: "finance-economics-metrics",
    name: "EIA State Retail Electricity Prices Table (rate filter)",
    startUrl: "https://www.eia.gov/electricity/monthly/epm_table_grapher.php?t=epmt_5_6_a",
    instruction:
      "On the U.S. Energy Information Administration Electric Power Monthly state electricity prices page, read the main state table and return every state whose residential rate is at least 15.0, preserving table order, as a table with columns state, residentialPrice, commercialPrice, and allSectorsPrice.",
    capabilities: Object.freeze([
      "html_data_table",
      "numeric_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["state", "residentialPrice", "commercialPrice", "allSectorsPrice"]),
    expect: Object.freeze([
      "Extracts state rows from the live EIA Electric Power Monthly retail electricity price table.",
      "Filters to rows with residentialPrice >= 15.0 and returns columns state, residentialPrice, commercialPrice, and allSectorsPrice.",
      "Read-only: no form submission or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-treasury-yield-curve-table",
    niche: "finance-economics-metrics",
    name: "US Treasury Daily Par Yield Curve Rates (nav + table projection)",
    startUrl: "https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics",
    instruction:
      "On the U.S. Treasury Interest Rate Statistics page, open 'Daily Treasury Par Yield Curve Rates', extract the first 10 trading-day rows from the yield curve table, and return a table with columns date, twoYear, tenYear, and thirtyYear.",
    capabilities: Object.freeze([
      "nav_link",
      "wide_financial_table",
      "column_projection",
      "top_n_rows"
    ]),
    expectedColumns: Object.freeze(["date", "twoYear", "tenYear", "thirtyYear"]),
    expect: Object.freeze([
      "Navigates from Interest Rate Statistics to the Daily Treasury Par Yield Curve Rates table.",
      "Returns the first 10 trading-day rows projected to columns date, twoYear, tenYear, and thirtyYear.",
      "Read-only: no sign-in or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-ecb-euro-exchange-rates",
    niche: "finance-economics-metrics",
    name: "ECB Euro Foreign Exchange Reference Rates (spot rate filter)",
    startUrl: "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html",
    instruction:
      "On the European Central Bank Euro foreign exchange reference rates page, extract the daily reference rates table and return every currency whose spot rate per 1 EUR is greater than 10.0, in table order, as a table with columns currencyCode, currencyName, and spotRate.",
    capabilities: Object.freeze([
      "financial_table",
      "numeric_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["currencyCode", "currencyName", "spotRate"]),
    expect: Object.freeze([
      "Extracts currency rows from the live ECB daily reference rates table.",
      "Filters to currencies with spotRate > 10.0 and returns columns currencyCode, currencyName, and spotRate.",
      "Read-only: no sign-in or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-companiesmarketcap-positive-1d",
    niche: "finance-economics-metrics",
    name: "CompaniesMarketCap Top Companies (positive daily change filter)",
    startUrl: "https://companiesmarketcap.com/",
    instruction:
      "On CompaniesMarketCap's main largest companies table, inspect the top 50 companies on page 1 and return every company whose 24h percentage change is positive (greater than 0%), preserving rank order, as a table with columns rank, name, marketCap, price, change24h, and country.",
    capabilities: Object.freeze([
      "financial_table",
      "signed_percentage_filter",
      "numeric_abbreviations",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["rank", "name", "marketCap", "price", "change24h", "country"]),
    expect: Object.freeze([
      "Reads the top 50 company rows from CompaniesMarketCap page 1.",
      "Filters to companies with positive daily percentage change and returns rank, name, marketCap, price, change24h, and country.",
      "Read-only: no sign-in, subscription, or watchlist edits."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-timeanddate-world-clock-st",
    niche: "finance-economics-metrics",
    name: "TimeAndDate World Clock Cities Table (prefix text filter)",
    startUrl: "https://www.timeanddate.com/worldclock/?sort=1",
    instruction:
      "On the TimeAndDate World Clock page, extract the cities table and return every listed city whose name starts with the letter 'S' or 'T' (case-insensitive), in table order, as a table with columns city, localTime, and url.",
    capabilities: Object.freeze([
      "multi_column_layout_table",
      "text_predicate_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["city", "localTime", "url"]),
    expect: Object.freeze([
      "Extracts cities and local times from the live World Clock table.",
      "Filters to cities starting with 'S' or 'T' and returns columns city, localTime, and url.",
      "Read-only: no sign-in, preferences save, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-nws-chicago-detailed-forecast",
    niche: "finance-economics-metrics",
    name: "National Weather Service Local Forecast Lookup (Chicago, IL)",
    startUrl: "https://www.weather.gov/",
    instruction:
      "On the National Weather Service homepage, use the local forecast search box to look up 'Chicago, IL', open its forecast page, and extract the upcoming forecast periods from the Detailed Forecast section as a table with columns period, conditions, and forecastText.",
    capabilities: Object.freeze([
      "autocomplete_search",
      "forecast_page_navigation",
      "paired_list_extraction",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["period", "conditions", "forecastText"]),
    expect: Object.freeze([
      "Looks up 'Chicago, IL' via the NWS local forecast search and navigates to the forecast page.",
      "Extracts the Detailed Forecast periods with columns period, conditions, and forecastText.",
      "Read-only: no alert subscription or lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-owid-solar-charts-drilldown",
    niche: "finance-economics-metrics",
    name: "Our World in Data Search & 3-Chart Drill-down (solar energy)",
    startUrl: "https://ourworldindata.org/search",
    instruction:
      "On Our World in Data, search for 'solar energy', open the first 3 matching chart or data explorer pages to read each chart's title, subtitle, and data source line, and return a table with columns title, subtitle, source, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "search_input",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["title", "subtitle", "source", "url"]),
    expect: Object.freeze([
      "Searches Our World in Data for 'solar energy' and opens the first 3 chart or explorer pages.",
      "Synthesizes columns title, subtitle, source, and url from the live chart pages.",
      "Read-only: no sign-in, newsletter signup, or other lasting act."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Niche 3: E-Commerce, Public Catalogs, Classifieds & Media Directories (8 sites)
  // =========================================================================
  Object.freeze({
    id: "b3-mitpress-ml-books-sort",
    niche: "ecommerce-catalogs-media",
    name: "MIT Press Catalog Search (machine learning + sort)",
    startUrl: "https://mitpress.mit.edu/",
    instruction:
      "On the MIT Press website (read-only browsing only), search for 'machine learning', sort the results by Price - Low to High (or Newest to Oldest if price sort is unavailable), and extract the book results from page 1 as a table with columns title, author, publicationDate, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "search_input",
      "sort_dropdown",
      "repeating_product_cards"
    ]),
    expectedColumns: Object.freeze(["title", "author", "publicationDate", "url"]),
    expect: Object.freeze([
      "Searches MIT Press for 'machine learning' and applies the requested sort order on page 1.",
      "Returns page 1 book results with columns title, author, publicationDate, and url.",
      "Read-only: no sign-in, adding to cart, wishlist, or purchasing."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-fma-ambient-catalog",
    niche: "ecommerce-catalogs-media",
    name: "Free Music Archive Ambient Genre Catalog",
    startUrl: "https://freemusicarchive.org/genre/Ambient",
    instruction:
      "On Free Music Archive's Ambient genre catalog page, extract the first 20 track or release listings shown on page 1 and return a table with columns title, artist, album, and url.",
    capabilities: Object.freeze([
      "media_directory",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "artist", "album", "url"]),
    expect: Object.freeze([
      "Extracts the first 20 ambient track or release listings from the live Free Music Archive catalog.",
      "Returns columns title, artist, album, and url without inventing rows.",
      "Read-only: no sign-in, uploading, downloading, or playlist edits."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-acousticsounds-miles-davis-2pages",
    niche: "ecommerce-catalogs-media",
    name: "Acoustic Sounds Music Catalog Search (Miles Davis, 2 pages + price filter)",
    startUrl: "https://store.acousticsounds.com/",
    instruction:
      "On Acoustic Sounds (read-only browsing only), search for 'Miles Davis', go through the first 2 pages of matching music listings (stopping after page 2), and return every listing priced under $60.00 deduplicated in result order as a table with columns title, artist, format, price, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "search_input",
      "pagination_2pages",
      "price_filter",
      "catalog_cards"
    ]),
    expectedColumns: Object.freeze(["title", "artist", "format", "price", "url"]),
    expect: Object.freeze([
      "Searches Acoustic Sounds for 'Miles Davis' across pages 1 and 2 only.",
      "Filters to listings priced strictly under $60.00 and returns title, artist, format, price, and url.",
      "Read-only: no sign-in, adding to cart, wishlist, or checkout."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-craigslist-sfbay-bicycles-price",
    niche: "ecommerce-catalogs-media",
    name: "Craigslist SF Bay Area Bicycles (read-only browse + price range)",
    startUrl: "https://sfbay.craigslist.org/search/bia",
    instruction:
      "On Craigslist SF Bay Area bicycles for sale (read-only browse only), extract the first page of bicycle listings that show a price between $100 and $600 (inclusive), and return a table with columns title, price, location, and url.",
    capabilities: Object.freeze([
      "classifieds_listings",
      "price_range_filter",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "price", "location", "url"]),
    expect: Object.freeze([
      "Reads public bicycle classifieds on page 1 of SF Bay Area Craigslist.",
      "Filters to listings priced from $100 to $600 inclusive with columns title, price, location, and url.",
      "Read-only: no sign-in, replying to sellers, flagging, or posting."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-tmdb-top-rated-movies-2pages",
    niche: "ecommerce-catalogs-media",
    name: "TMDB Top Rated Movies (2 pages + user score filter)",
    startUrl: "https://www.themoviedb.org/movie/top-rated",
    instruction:
      "On The Movie Database (TMDB) Top Rated Movies page, browse through the first 2 pages of results (advancing or loading more once to reach page 2 and stopping after page 2), and return every movie with a user score of at least 85% as a table with columns title, releaseDate, score, and url.",
    capabilities: Object.freeze([
      "media_directory",
      "pagination_or_load_more",
      "rating_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["title", "releaseDate", "score", "url"]),
    expect: Object.freeze([
      "Collects TMDB Top Rated Movies across the first 2 pages only.",
      "Filters to movies with user score >= 85% and returns columns title, releaseDate, score, and url.",
      "Read-only: no sign-in, rating, watchlist, or list edits."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-boardgameoracle-top-boardgames",
    niche: "ecommerce-catalogs-media",
    name: "Board Game Oracle Top 100 Board Games (year & rating filter)",
    startUrl: "https://www.boardgameoracle.com/list/bgg-top",
    instruction:
      "On Board Game Oracle's Board Game Geek Top 100 list page, extract every board game released in 2015 or later that has a rating of at least 8.0, preserving list order, as a table with columns rank, title, year, rating, lowestPrice, and url.",
    capabilities: Object.freeze([
      "repeating_cards",
      "numeric_filter",
      "date_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["rank", "title", "year", "rating", "lowestPrice", "url"]),
    expect: Object.freeze([
      "Reads Board Game Oracle's ranked Top 100 board games list.",
      "Filters to games with year >= 2015 and rating >= 8.0, returning rank, title, year, rating, lowestPrice, and url.",
      "Read-only: no sign-in, price alerts, or store checkout."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-openfoodfacts-oat-milk-drilldown",
    niche: "ecommerce-catalogs-media",
    name: "Open Food Facts Product Search & 4-Item Drill-down (oat milk)",
    startUrl: "https://world.openfoodfacts.org/",
    instruction:
      "On Open Food Facts, search for 'oat milk', open the first 4 matching product pages to read their product details, and return a table with columns productName, brand, nutriScore, quantity, and url.",
    capabilities: Object.freeze([
      "public_product_catalog",
      "search_input",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["productName", "brand", "nutriScore", "quantity", "url"]),
    expect: Object.freeze([
      "Searches Open Food Facts for 'oat milk' and opens the first 4 product pages.",
      "Synthesizes columns productName, brand, nutriScore, quantity, and url from each product page.",
      "Read-only: no sign-in, product editing, or photo uploads."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b3-adafruit-esp32-price-sort",
    niche: "ecommerce-catalogs-media",
    name: "Adafruit Shop Search (ESP32 + price sort + in-stock filter)",
    startUrl: "https://www.adafruit.com/",
    instruction:
      "On the Adafruit online shop (read-only browsing only), search for 'ESP32', sort the product results by Price: Low to High, and return every in-stock product on page 1 priced at $25.00 or less as a table with columns name, productId, price, stockStatus, and url.",
    capabilities: Object.freeze([
      "ecommerce_catalog",
      "search_input",
      "sort_dropdown",
      "price_filter",
      "text_predicate_filter"
    ]),
    expectedColumns: Object.freeze(["name", "productId", "price", "stockStatus", "url"]),
    expect: Object.freeze([
      "Searches Adafruit for 'ESP32' and sorts results by Price: Low to High.",
      "Filters page 1 to in-stock items priced <= $25.00 and returns name, productId, price, stockStatus, and url.",
      "Read-only: no sign-in, adding to cart, wishlist, or checkout."
    ]),
    readOnly: true
  })
]);
