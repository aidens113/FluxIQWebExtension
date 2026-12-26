// Batch 4 (25 tasks) of the 100-Website Real-Web Symbolic Chrome Lab benchmark.
// Niches: Jobs, Careers & Education (9); Food, Recipes, Travel, Parks & Geography (8);
// Sports, Games, Security/CVEs, Standards & Public Portals (8).
// All tasks are strictly read-only, use plain-English human instructions, and carry NO pre-authored GoalSpec.

export const REAL_WEB_TASKS_BATCH_4 = Object.freeze([
  // --- Niche 1: Jobs, Careers & Education / Courses (9 sites) ---
  Object.freeze({
    id: "b4-mit-ocw-algorithms",
    niche: "jobs-careers-education",
    name: "MIT OpenCourseWare Algorithms Courses",
    startUrl: "https://ocw.mit.edu/",
    instruction:
      "On MIT OpenCourseWare, search for 'algorithms', narrow the results to Courses if multiple resource types appear, and return the first 15 courses as a table with columns courseNumber, title, level, and department.",
    capabilities: Object.freeze([
      "search_input",
      "facet_filter",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["courseNumber", "title", "level", "department"]),
    expect: Object.freeze([
      "Searches MIT OpenCourseWare for 'algorithms' and filters to course entries.",
      "Returns up to 15 course rows with columns courseNumber, title, level, and department.",
      "Read-only: no sign-in, enrollment, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-openstax-math-books",
    niche: "jobs-careers-education",
    name: "OpenStax Math Textbooks Drill-down (top 4)",
    startUrl: "https://openstax.org/subjects",
    instruction:
      "On OpenStax Subjects, open the Math subject section, pick the first 4 Math textbooks, open each textbook page to read its title, publication date, senior contributing authors, and opening description, and return a table with columns title, publishDate, authors, summary, and url.",
    capabilities: Object.freeze([
      "nav_link",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["title", "publishDate", "authors", "summary", "url"]),
    expect: Object.freeze([
      "Navigates to the Math textbooks catalog and opens the first 4 textbook detail pages.",
      "Synthesizes columns title, publishDate, authors, summary, and url across the opened pages.",
      "Read-only: no sign-in, account creation, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-classcentral-machine-learning",
    niche: "jobs-careers-education",
    name: "Class Central Free Machine Learning Courses (sorted)",
    startUrl: "https://www.classcentral.com/",
    instruction:
      "On Class Central, search for 'machine learning', filter to Free courses, sort the results by Highest rated if a sort control is available, and extract the course cards from the first page as a table with columns title, institution, provider, rating, and url.",
    capabilities: Object.freeze([
      "search_input",
      "facet_filter",
      "sort_control",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["title", "institution", "provider", "rating", "url"]),
    expect: Object.freeze([
      "Searches Class Central for 'machine learning' and applies the Free course filter.",
      "Extracts course cards with columns title, institution, provider, rating, and url.",
      "Read-only: no sign-in, bookmarking, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-remotive-software-jobs",
    niche: "jobs-careers-education",
    name: "Remotive Remote Software Development Jobs (title filter)",
    startUrl: "https://remotive.com/remote-jobs/software-development",
    instruction:
      "On Remotive's Remote Software Development jobs page, return every visible job posting whose title mentions 'Senior' or 'Engineer' (case-insensitive) as a table with columns title, company, location, and url.",
    capabilities: Object.freeze([
      "repeating_cards",
      "text_predicate_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "company", "location", "url"]),
    expect: Object.freeze([
      "Reads the Remote Software Development job listings on Remotive.",
      "Filters postings to titles mentioning 'Senior' or 'Engineer' and returns columns title, company, location, and url.",
      "Read-only: no sign-in, job application, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-remoteok-engineer-jobs",
    niche: "jobs-careers-education",
    name: "RemoteOK Engineer Jobs With Listed Salary",
    startUrl: "https://remoteok.com/",
    instruction:
      "On RemoteOK, search or filter for 'engineer' jobs, keep only the visible job rows that display a salary range, and return them as a table with columns title, company, location, salary, and tags.",
    capabilities: Object.freeze([
      "search_input",
      "repeating_table_rows",
      "text_predicate_filter",
      "multi_value_tags"
    ]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "tags"]),
    expect: Object.freeze([
      "Filters RemoteOK listings for engineer roles and retains only postings with a visible salary range.",
      "Returns columns title, company, location, salary, and tags.",
      "Read-only: no sign-in, job application, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-usajobs-data-scientist",
    niche: "jobs-careers-education",
    name: "USAJOBS Data Scientist Search (2 pages + sort)",
    startUrl: "https://www.usajobs.gov/",
    instruction:
      "On USAJOBS, search for 'Data Scientist', sort the results by Open date (newest first) or Salary (highest to lowest), go through the first 2 pages of search results (stopping after page 2), and return the postings as a table with columns title, agency, location, salaryRange, and closingDate.",
    capabilities: Object.freeze([
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "card_extraction"
    ]),
    expectedColumns: Object.freeze(["title", "agency", "location", "salaryRange", "closingDate"]),
    expect: Object.freeze([
      "Searches USAJOBS for 'Data Scientist', applies sorting, and collects pages 1 and 2 only.",
      "Returns deduplicated job cards with columns title, agency, location, salaryRange, and closingDate.",
      "Read-only: no sign-in, saving searches, or job applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-python-jobs-board",
    niche: "jobs-careers-education",
    name: "Python.org Official Job Board (2 pages + keyword filter)",
    startUrl: "https://www.python.org/jobs/",
    instruction:
      "On the Python.org Job Board, go through the first 2 pages of job postings (stopping after page 2), keep every posting whose title or description mentions 'Remote', 'AI', or 'Engineer' (case-insensitive), and return a table with columns title, company, location, postedDate, and url.",
    capabilities: Object.freeze([
      "pagination_2pages",
      "text_predicate_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["title", "company", "location", "postedDate", "url"]),
    expect: Object.freeze([
      "Extracts job postings across pages 1 and 2 of Python.org Jobs.",
      "Filters to postings mentioning 'Remote', 'AI', or 'Engineer' and returns columns title, company, location, postedDate, and url.",
      "Read-only: no sign-in, job submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-khan-computing-courses",
    niche: "jobs-careers-education",
    name: "Khan Academy Computing Courses Drill-down (top 3)",
    startUrl: "https://www.khanacademy.org/computing",
    instruction:
      "On the Khan Academy Computing hub page, find the main computing courses, open the first 3 linked course pages to inspect their unit list, and return a table with columns course, unitCount, firstUnit, and url.",
    capabilities: Object.freeze([
      "client_spa",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["course", "unitCount", "firstUnit", "url"]),
    expect: Object.freeze([
      "Identifies computing courses on the rendered Khan Academy hub and opens the first 3 course pages.",
      "Returns columns course, unitCount, firstUnit, and url synthesized from each course page.",
      "Read-only: no sign-in, exercise submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-freecodecamp-python-articles",
    niche: "jobs-careers-education",
    name: "freeCodeCamp News Python Tutorials",
    startUrl: "https://www.freecodecamp.org/news/",
    instruction:
      "On freeCodeCamp News, search for 'python' and extract the tutorial article cards from the results, returning a table with columns title, author, published, tag, and url.",
    capabilities: Object.freeze([
      "search_input",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "author", "published", "tag", "url"]),
    expect: Object.freeze([
      "Searches freeCodeCamp News for 'python' and extracts the rendered article cards.",
      "Returns columns title, author, published, tag, and url.",
      "Read-only: no sign-in, commenting, or other lasting act."
    ]),
    readOnly: true
  }),

  // --- Niche 2: Food, Recipes, Travel, Parks & Geography (8 sites) ---
  Object.freeze({
    id: "b4-wikivoyage-kyoto-see",
    niche: "food-travel-geography",
    name: "Wikivoyage Kyoto Attractions Guide",
    startUrl: "https://en.wikivoyage.org/wiki/Main_Page",
    instruction:
      "On English Wikivoyage, search for 'Kyoto', open the Kyoto travel guide article, go to the 'See' section, and extract the listed attractions as a table with columns name, addressOrArea, hoursOrPrice, and description.",
    capabilities: Object.freeze([
      "search_input",
      "article_navigation",
      "structured_listings",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["name", "addressOrArea", "hoursOrPrice", "description"]),
    expect: Object.freeze([
      "Searches Wikivoyage for 'Kyoto', opens the article, and extracts attractions from the See section.",
      "Returns columns name, addressOrArea, hoursOrPrice, and description without inventing entries.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-nps-california-parks",
    niche: "food-travel-geography",
    name: "National Park Service California Parks (2 pages + filter)",
    startUrl: "https://www.nps.gov/findapark/index.htm",
    instruction:
      "On the National Park Service Find a Park page, select California to view its parks, go through the first 2 pages of results if paginated (stopping after page 2), keep only parks designated as 'National Park' or 'National Monument', and return a table with columns name, designation, location, and url.",
    capabilities: Object.freeze([
      "facet_filter",
      "pagination_2pages",
      "text_predicate_filter",
      "card_extraction"
    ]),
    expectedColumns: Object.freeze(["name", "designation", "location", "url"]),
    expect: Object.freeze([
      "Filters National Park Service listings to California and collects across up to 2 pages.",
      "Keeps only National Park and National Monument entries with columns name, designation, location, and url.",
      "Read-only: no sign-in, reservations, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-geonames-countries-population",
    niche: "food-travel-geography",
    name: "GeoNames Country Directory Table (population filter)",
    startUrl: "https://www.geonames.org/countries/",
    instruction:
      "On the GeoNames Country Codes directory page, read the main countries table and return every country whose population is at least 50,000,000, preserving table order, as a table with columns isoCode, country, capital, areaKm2, population, and continent.",
    capabilities: Object.freeze([
      "html_data_table",
      "numeric_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["isoCode", "country", "capital", "areaKm2", "population", "continent"]),
    expect: Object.freeze([
      "Extracts country rows from the live GeoNames Country Codes table.",
      "Filters to countries with population >= 50,000,000 and returns columns isoCode, country, capital, areaKm2, population, and continent.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-bbcfood-pasta-recipes",
    niche: "food-travel-geography",
    name: "BBC Food Pasta Recipes Drill-down (top 3)",
    startUrl: "https://www.bbc.co.uk/food",
    instruction:
      "On BBC Food, search for 'pasta', open the first 3 recipe results, read each recipe's preparation time, cooking time, and serves/yield, and return a table with columns title, prepTime, cookTime, serves, and url.",
    capabilities: Object.freeze([
      "search_input",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["title", "prepTime", "cookTime", "serves", "url"]),
    expect: Object.freeze([
      "Searches BBC Food for 'pasta' and opens the first 3 linked recipe pages.",
      "Synthesizes columns title, prepTime, cookTime, serves, and url from the opened recipe pages.",
      "Read-only: no sign-in, rating, saving, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-bbc-goodfood-curry",
    niche: "food-travel-geography",
    name: "BBC Good Food Chickpea Curry Search",
    startUrl: "https://www.bbcgoodfood.com/recipes",
    instruction:
      "On BBC Good Food, search for 'chickpea curry' and extract the recipe cards from the first page of search results as a table with columns title, time, difficulty, rating, and url.",
    capabilities: Object.freeze([
      "search_input",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "time", "difficulty", "rating", "url"]),
    expect: Object.freeze([
      "Searches BBC Good Food for 'chickpea curry' and extracts the first page of recipe cards.",
      "Returns columns title, time, difficulty, rating, and url.",
      "Read-only: no sign-in, saving recipes, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-pinchofyum-dinner-2pages",
    niche: "food-travel-geography",
    name: "Pinch of Yum Dinner Recipes (2 pages + reviews filter)",
    startUrl: "https://pinchofyum.com/recipes/dinner",
    instruction:
      "On Pinch of Yum's Dinner Recipes archive, go through the first 2 pages of recipe listings (stopping after page 2), and return every recipe that shows at least 20 reviews as a table with columns title, reviews, rating, and url.",
    capabilities: Object.freeze([
      "pagination_2pages",
      "numeric_filter",
      "card_extraction"
    ]),
    expectedColumns: Object.freeze(["title", "reviews", "rating", "url"]),
    expect: Object.freeze([
      "Collects Dinner Recipes across pages 1 and 2 on Pinch of Yum only.",
      "Filters to recipes with at least 20 reviews and returns columns title, reviews, rating, and url.",
      "Read-only: no sign-in, commenting, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-japanguide-destinations-drilldown",
    niche: "food-travel-geography",
    name: "Japan Guide Top Destinations Drill-down (top 3)",
    startUrl: "https://www.japan-guide.com/e/e623a.html",
    instruction:
      "On Japan Guide's Top Destinations in Japan page, take the first 3 linked destination guides, open each destination page to read its title and overview summary, and return a table with columns destination, region, summary, and url.",
    capabilities: Object.freeze([
      "section_navigation",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["destination", "region", "summary", "url"]),
    expect: Object.freeze([
      "Selects the first 3 Japanese destinations from Japan Guide and opens each linked guide page.",
      "Returns columns destination, region, summary, and url from the detail pages.",
      "Read-only: no sign-in, hotel booking, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-osm-wiki-highway-tags",
    niche: "food-travel-geography",
    name: "OpenStreetMap Wiki Highway Map Features Table",
    startUrl: "https://wiki.openstreetmap.org/wiki/Map_features",
    instruction:
      "On the OpenStreetMap Wiki Map features page, locate the Highway section's Roads table and extract each highway tag row as a table with columns key, value, elementTypes, and comment.",
    capabilities: Object.freeze([
      "dense_wiki_table",
      "section_navigation",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["key", "value", "elementTypes", "comment"]),
    expect: Object.freeze([
      "Finds the Highway Roads table on the OpenStreetMap Wiki Map features page.",
      "Extracts columns key, value, elementTypes, and comment cleanly without inventing rows.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),

  // --- Niche 3: Sports, Games, Security/CVEs, Standards & Public Portals (8 sites) ---
  Object.freeze({
    id: "b4-nist-nvd-openssl-cves",
    niche: "sports-security-standards",
    name: "NIST NVD High/Critical OpenSSL CVEs (2 pages + CVSS filter)",
    startUrl: "https://nvd.nist.gov/vuln/search",
    instruction:
      "On the NIST NVD vulnerability search page, search for keyword 'OpenSSL', go through the first 2 pages of search results (stopping after page 2), and return every CVE that has a CVSS v3 base score of 7.0 or higher as a table with columns cveId, publishedDate, cvssScore, severity, and summary.",
    capabilities: Object.freeze([
      "search_input",
      "pagination_2pages",
      "numeric_filter",
      "dense_table_rows"
    ]),
    expectedColumns: Object.freeze(["cveId", "publishedDate", "cvssScore", "severity", "summary"]),
    expect: Object.freeze([
      "Searches NIST NVD for 'OpenSSL' and collects vulnerabilities across pages 1 and 2 only.",
      "Filters to CVSS v3 base score >= 7.0 and returns columns cveId, publishedDate, cvssScore, severity, and summary.",
      "Read-only: no sign-in, form submissions beyond search, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-w3c-tr-recommendations",
    niche: "sports-security-standards",
    name: "W3C Accessibility Recommendations Catalog",
    startUrl: "https://www.w3.org/TR/",
    instruction:
      "On the W3C Standards and Drafts catalog, filter to Recommendation status and search or filter for 'Accessibility', then return the matching specifications as a table with columns title, status, date, group, and url.",
    capabilities: Object.freeze([
      "search_input",
      "facet_filter",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "status", "date", "group", "url"]),
    expect: Object.freeze([
      "Filters the W3C Technical Reports catalog to Accessibility Recommendations.",
      "Returns columns title, status, date, group, and url from the matching entries.",
      "Read-only: no sign-in, comments, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-ietf-datatracker-quic-rfcs",
    niche: "sports-security-standards",
    name: "IETF Datatracker QUIC RFCs Search",
    startUrl: "https://datatracker.ietf.org/doc/search",
    instruction:
      "On the IETF Datatracker document search page, search for 'QUIC' filtered to RFCs only, and extract the resulting RFC list as a table with columns rfcNumber, title, date, status, and url.",
    capabilities: Object.freeze([
      "search_input",
      "facet_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["rfcNumber", "title", "date", "status", "url"]),
    expect: Object.freeze([
      "Searches IETF Datatracker for 'QUIC' with the RFC document filter enabled.",
      "Extracts RFC table rows with columns rfcNumber, title, date, status, and url.",
      "Read-only: no sign-in, mailing list actions, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-espn-nba-standings",
    niche: "sports-security-standards",
    name: "ESPN NBA Standings (.500+ Teams)",
    startUrl: "https://www.espn.com/nba/standings",
    instruction:
      "On the ESPN NBA Standings page, extract both the Eastern and Western Conference standings tables, keep every team with a winning percentage of at least .500, and return a table with columns conference, team, wins, losses, winPct, and gamesBehind.",
    capabilities: Object.freeze([
      "paired_table_rows",
      "numeric_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["conference", "team", "wins", "losses", "winPct", "gamesBehind"]),
    expect: Object.freeze([
      "Aligns team name rows with their corresponding statistics rows across both NBA conferences.",
      "Filters to teams with winPct >= .500 and returns columns conference, team, wins, losses, winPct, and gamesBehind.",
      "Read-only: no sign-in, fantasy picks, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-fide-top-chess-leaderboard",
    niche: "sports-security-standards",
    name: "FIDE World Top 10 Chess Players Leaderboard",
    startUrl: "https://ratings.fide.com/top_lists.phtml",
    instruction:
      "On the FIDE World Top Chess Players leaderboard page, extract the top 10 ranked players from the leaderboard table and return them as a table with columns rank, name, federation, rating, and birthYear.",
    capabilities: Object.freeze([
      "multi_column_table",
      "numeric_extraction",
      "top_n_rows"
    ]),
    expectedColumns: Object.freeze(["rank", "name", "federation", "rating", "birthYear"]),
    expect: Object.freeze([
      "Reads the FIDE World Top Chess Players leaderboard and extracts the top 10 players.",
      "Returns columns rank, name, federation, rating, and birthYear.",
      "Read-only: no sign-in, form submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-olympedia-medals-table",
    niche: "sports-security-standards",
    name: "Olympedia All-Time Olympic Medals by Country (100+ Gold filter)",
    startUrl: "https://www.olympedia.org/statistics/medal/country",
    instruction:
      "On Olympedia's Medals by Country page, read the main all-time Olympic medals table and return every country whose gold count is at least 100, preserving table order, as a table with columns country, noc, gold, silver, bronze, and total.",
    capabilities: Object.freeze([
      "html_data_table",
      "numeric_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["country", "noc", "gold", "silver", "bronze", "total"]),
    expect: Object.freeze([
      "Extracts rows from the live Olympedia all-time Medals by Country table.",
      "Filters to countries with gold >= 100 and returns columns country, noc, gold, silver, bronze, and total.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-spaceflight-launch-schedule",
    niche: "sports-security-standards",
    name: "Spaceflight Now Upcoming Launch Schedule",
    startUrl: "https://spaceflightnow.com/launch-schedule/",
    instruction:
      "On the Spaceflight Now Launch Schedule page, extract the first 15 upcoming orbital launches listed on the schedule and return them as a table with columns launchDate, mission, launchWindow, launchSite, and description.",
    capabilities: Object.freeze([
      "structured_listings",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["launchDate", "mission", "launchWindow", "launchSite", "description"]),
    expect: Object.freeze([
      "Extracts the first 15 upcoming launch entries from the Spaceflight Now schedule.",
      "Returns columns launchDate, mission, launchWindow, launchSite, and description.",
      "Read-only: no sign-in, commenting, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b4-npr-text-top-stories",
    niche: "sports-security-standards",
    name: "NPR Text Top Stories Drill-down (top 5)",
    startUrl: "https://text.npr.org/",
    instruction:
      "On the NPR Text homepage, collect the first 5 news story links, open each linked article page to read its headline, author, publication date, and opening paragraph summary, and return a table with columns title, author, publishedDate, summary, and url.",
    capabilities: Object.freeze([
      "top_n_drilldown",
      "cross_page_synthesis",
      "clean_html_links"
    ]),
    expectedColumns: Object.freeze(["title", "author", "publishedDate", "summary", "url"]),
    expect: Object.freeze([
      "Follows the first 5 story links from the NPR Text homepage.",
      "Synthesizes columns title, author, publishedDate, summary, and url from each article page.",
      "Read-only: no sign-in, donations, or other lasting act."
    ]),
    readOnly: true
  })
]);
