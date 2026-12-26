// Batch 1 (25 real live public websites) for the 100-Website Real-Web Symbolic Chrome Lab.
// Niches: Developer Docs & Technical References (9), Open-Source Registries & Package Catalogs (8),
// and Tech News, Developer Communities & Engineering Blogs (8).
// All tasks are strictly read-only, use plain-English human instructions, and carry NO pre-authored GoalSpec.

export const REAL_WEB_TASKS_BATCH_1 = Object.freeze([
  // ============================================================================
  // Niche 1: Developer Docs & Technical References (9 sites)
  // ============================================================================
  Object.freeze({
    id: "b1-python-stdlib-text-drilldown",
    niche: "Developer Docs & Technical References",
    name: "Python Standard Library Text Processing Drill-down",
    startUrl: "https://docs.python.org/3/library/index.html",
    instruction:
      "On the Python 3 Standard Library index page, find the 'Text Processing Services' section, open the first 4 linked modules in page order to read each module's opening summary paragraph, and return a table with columns module, summary, and url.",
    capabilities: Object.freeze([
      "doc_hierarchy",
      "top_n_drilldown",
      "for_each",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["module", "summary", "url"]),
    expect: Object.freeze([
      "Locates the Text Processing Services section on the Python 3 library index and opens the first 4 module links.",
      "Extracts each module's opening summary and returns columns module, summary, and url.",
      "Read-only: no sign-in, form submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-rust-std-collections-filter",
    niche: "Developer Docs & Technical References",
    name: "Rust std::collections Structs Filter",
    startUrl: "https://doc.rust-lang.org/std/",
    instruction:
      "On the Rust standard library documentation page, open the 'collections' module from the Modules list, extract the structs listed under Structs, and return every struct whose name or description mentions 'map' or 'set' (case-insensitive) as a table with columns name, description, and url.",
    capabilities: Object.freeze([
      "nav_link",
      "doc_hierarchy",
      "text_predicate_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["name", "description", "url"]),
    expect: Object.freeze([
      "Navigates from the Rust std root to the collections module page.",
      "Filters structs whose name or description mentions 'map' or 'set' and returns columns name, description, and url.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-pkg-go-dev-yaml-2pages",
    niche: "Developer Docs & Technical References",
    name: "Go Packages Search (yaml, 2 pages + import filter)",
    startUrl: "https://pkg.go.dev/",
    instruction:
      "On pkg.go.dev, search for 'yaml', go through the first 2 pages of search results (stopping after page 2), and return every package imported by at least 100 packages, deduplicated in result order, as a table with columns packagePath, version, importedBy, and synopsis.",
    capabilities: Object.freeze([
      "search_input",
      "pagination_2pages",
      "numeric_filter",
      "card_extraction"
    ]),
    expectedColumns: Object.freeze(["packagePath", "version", "importedBy", "synopsis"]),
    expect: Object.freeze([
      "Searches pkg.go.dev for 'yaml' and collects results across pages 1 and 2 only.",
      "Filters to packages with importedBy >= 100, returning columns packagePath, version, importedBy, and synopsis.",
      "Read-only: no sign-in, publishing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-nodejs-api-core-drilldown",
    niche: "Developer Docs & Technical References",
    name: "Node.js API Core Modules Drill-down",
    startUrl: "https://nodejs.org/api/",
    instruction:
      "On the Node.js API documentation index page, find the main list of API modules, open the first 4 linked modules starting from 'Buffer' in page order to read each module's title and opening overview paragraph, and return a table with columns module, summary, and url.",
    capabilities: Object.freeze([
      "doc_hierarchy",
      "top_n_drilldown",
      "for_each",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["module", "summary", "url"]),
    expect: Object.freeze([
      "Finds the API modules list on the Node.js docs index and opens 4 consecutive module pages starting from Buffer.",
      "Synthesizes a table with columns module, summary, and url from the linked module pages.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-typescript-tsconfig-filter",
    niche: "Developer Docs & Technical References",
    name: "TypeScript TSConfig Type Checking Options Filter",
    startUrl: "https://www.typescriptlang.org/tsconfig/",
    instruction:
      "On the TypeScript TSConfig Reference page, find the 'Type Checking' section, extract the compiler options listed in that section whose name starts with 'no' or 'strict' (case-insensitive), and return a table with columns option, summary, and url.",
    capabilities: Object.freeze([
      "doc_hierarchy",
      "text_predicate_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["option", "summary", "url"]),
    expect: Object.freeze([
      "Extracts Type Checking compiler options from the live TSConfig Reference page.",
      "Filters to options starting with 'no' or 'strict', returning columns option, summary, and url.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-postgres-docs-functions-nav",
    niche: "Developer Docs & Technical References",
    name: "PostgreSQL Docs Functions and Operators TOC",
    startUrl: "https://www.postgresql.org/docs/current/",
    instruction:
      "On the PostgreSQL current documentation table of contents page, open 'Functions and Operators' (Chapter 9), extract the section entries listed in that chapter's table of contents, and return a table with columns sectionNumber, title, and url.",
    capabilities: Object.freeze([
      "nav_link",
      "doc_hierarchy",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["sectionNumber", "title", "url"]),
    expect: Object.freeze([
      "Navigates from the PostgreSQL current docs root into Chapter 9 (Functions and Operators).",
      "Extracts the chapter table of contents entries with columns sectionNumber, title, and url.",
      "Read-only: no sign-in, form submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-sqlite-core-functions-filter",
    niche: "Developer Docs & Technical References",
    name: "SQLite Core Scalar Functions String/Text Filter",
    startUrl: "https://www.sqlite.org/lang.html",
    instruction:
      "On the SQLite SQL language reference page, open the 'Core Functions' link, extract the scalar functions listed on that page whose name or description mentions 'string' or 'text' (case-insensitive), and return a table with columns functionName, description, and url.",
    capabilities: Object.freeze([
      "nav_link",
      "text_predicate_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["functionName", "description", "url"]),
    expect: Object.freeze([
      "Navigates from the SQLite SQL reference hub to the Core Functions page.",
      "Filters functions whose name or description mentions 'string' or 'text' and returns columns functionName, description, and url.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-k8s-workloads-drilldown",
    niche: "Developer Docs & Technical References",
    name: "Kubernetes Concepts Workloads Drill-down",
    startUrl: "https://kubernetes.io/docs/concepts/",
    instruction:
      "On the Kubernetes Concepts documentation page, navigate to the 'Workloads' section, then open the first 3 child concept pages listed under Workloads to read each page's title and opening overview paragraph, returning a table with columns topic, overview, and url.",
    capabilities: Object.freeze([
      "nav_link",
      "doc_hierarchy",
      "top_n_drilldown",
      "for_each",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["topic", "overview", "url"]),
    expect: Object.freeze([
      "Navigates to the Workloads section on kubernetes.io and opens the first 3 child concept pages.",
      "Returns a synthesized table with columns topic, overview, and url.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-rfc-editor-http-search",
    niche: "Developer Docs & Technical References",
    name: "RFC Editor Search (HTTP Standards Filter)",
    startUrl: "https://www.rfc-editor.org/",
    instruction:
      "On the RFC Editor homepage, search for 'HTTP' using the RFC search box, and from the search results table return every RFC whose status mentions 'PROPOSED STANDARD' or 'INTERNET STANDARD' (case-insensitive) as a table with columns rfcNumber, title, authors, date, and status.",
    capabilities: Object.freeze([
      "search_input",
      "multi_column_table",
      "text_predicate_filter"
    ]),
    expectedColumns: Object.freeze(["rfcNumber", "title", "authors", "date", "status"]),
    expect: Object.freeze([
      "Searches RFC Editor for 'HTTP' and extracts rows from the live search results table.",
      "Filters to entries whose status mentions PROPOSED STANDARD or INTERNET STANDARD with columns rfcNumber, title, authors, date, and status.",
      "Read-only: no sign-in, submission, or other lasting act."
    ]),
    readOnly: true
  }),

  // ============================================================================
  // Niche 2: Open-Source Registries & Package Catalogs (8 sites)
  // ============================================================================
  Object.freeze({
    id: "b1-github-trending-stars-filter",
    niche: "Open-Source Registries & Package Catalogs",
    name: "GitHub Trending Repositories (stars filter)",
    startUrl: "https://github.com/trending",
    instruction:
      "On GitHub Trending, extract the trending repositories listed on the page and return every repository with at least 500 total stars as a table with columns repo, description, language, stars, and starsToday.",
    capabilities: Object.freeze([
      "modern_web_app",
      "repeating_cards",
      "numeric_abbreviations",
      "numeric_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["repo", "description", "language", "stars", "starsToday"]),
    expect: Object.freeze([
      "Extracts trending repository cards from the live GitHub Trending page.",
      "Filters to repositories with stars >= 500 and returns columns repo, description, language, stars, and starsToday.",
      "Read-only: no sign-in, starring, forking, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-crates-io-serde-sort-2pages",
    niche: "Open-Source Registries & Package Catalogs",
    name: "crates.io Search (serde + Recent Downloads + 2 pages)",
    startUrl: "https://crates.io/",
    instruction:
      "On crates.io, search for 'serde', sort the results by Recent Downloads, go through the first 2 pages of search results (stopping after page 2), and return the crates deduplicated in result order as a table with columns name, version, downloads, and description.",
    capabilities: Object.freeze([
      "client_spa",
      "search_input",
      "sort_control",
      "pagination_2pages",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["name", "version", "downloads", "description"]),
    expect: Object.freeze([
      "Searches crates.io for 'serde', sorts by Recent Downloads, and collects pages 1 and 2 only.",
      "Returns deduplicated crate cards with columns name, version, downloads, and description.",
      "Read-only: no sign-in, publishing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-nuget-validation-sort",
    niche: "Open-Source Registries & Package Catalogs",
    name: "NuGet Gallery Search (validation + Downloads sort)",
    startUrl: "https://www.nuget.org/",
    instruction:
      "On NuGet Gallery, search for 'validation', sort the results by Downloads, and extract the package listings from the first page as a table with columns name, author, downloads, version, and description.",
    capabilities: Object.freeze([
      "search_input",
      "sort_dropdown",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["name", "author", "downloads", "version", "description"]),
    expect: Object.freeze([
      "Searches nuget.org for 'validation' and sorts the results by Downloads.",
      "Extracts package cards with columns name, author, downloads, version, and description.",
      "Read-only: no sign-in, publishing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-rubygems-http-2pages-filter",
    niche: "Open-Source Registries & Package Catalogs",
    name: "RubyGems Search (http client, 2 pages + downloads filter)",
    startUrl: "https://rubygems.org/",
    instruction:
      "On RubyGems, search for 'http client', go through the first 2 pages of search results (stopping after page 2), and return every gem with at least 100000 downloads, deduplicated in result order, as a table with columns name, version, downloads, and summary.",
    capabilities: Object.freeze([
      "search_input",
      "pagination_2pages",
      "numeric_filter",
      "card_extraction"
    ]),
    expectedColumns: Object.freeze(["name", "version", "downloads", "summary"]),
    expect: Object.freeze([
      "Searches RubyGems for 'http client' and collects results across pages 1 and 2 only.",
      "Filters to gems with downloads >= 100000 and returns columns name, version, downloads, and summary.",
      "Read-only: no sign-in, publishing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-packagist-popular-2pages-filter",
    niche: "Open-Source Registries & Package Catalogs",
    name: "Packagist Popular Packages (2 pages + keyword filter)",
    startUrl: "https://packagist.org/",
    instruction:
      "On Packagist, open the 'Popular' packages page from the navigation, go through the first 2 pages (stopping after page 2), and return every package whose name or description mentions 'symfony' or 'http' (case-insensitive), deduplicated in page order, as a table with columns packageName, description, downloads, and stars.",
    capabilities: Object.freeze([
      "nav_link",
      "pagination_2pages",
      "text_predicate_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["packageName", "description", "downloads", "stars"]),
    expect: Object.freeze([
      "Navigates to Popular packages on Packagist and collects pages 1 and 2 only.",
      "Filters to packages mentioning 'symfony' or 'http' and returns columns packageName, description, downloads, and stars.",
      "Read-only: no sign-in, submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-hex-pm-json-sort",
    niche: "Open-Source Registries & Package Catalogs",
    name: "Hex.pm Search (json + Total Downloads sort)",
    startUrl: "https://hex.pm/packages",
    instruction:
      "On Hex.pm packages, search for 'json', sort the results by Total Downloads, and extract the first page of matching packages as a table with columns name, version, downloads, and description.",
    capabilities: Object.freeze([
      "search_input",
      "sort_dropdown",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["name", "version", "downloads", "description"]),
    expect: Object.freeze([
      "Searches Hex.pm for 'json' and sorts results by Total Downloads.",
      "Extracts the first page of package listings with columns name, version, downloads, and description.",
      "Read-only: no sign-in, publishing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-pub-dev-state-sort-filter",
    niche: "Open-Source Registries & Package Catalogs",
    name: "pub.dev Search (state management + likes sort & filter)",
    startUrl: "https://pub.dev/",
    instruction:
      "On pub.dev, search for 'state management', sort the results by Most likes, and return every package on the first page that has at least 500 likes as a table with columns name, version, likes, and description.",
    capabilities: Object.freeze([
      "search_input",
      "sort_dropdown",
      "numeric_filter",
      "card_extraction"
    ]),
    expectedColumns: Object.freeze(["name", "version", "likes", "description"]),
    expect: Object.freeze([
      "Searches pub.dev for 'state management' and sorts results by Most likes.",
      "Filters to packages with likes >= 500 and returns columns name, version, likes, and description.",
      "Read-only: no sign-in, liking, publishing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-homebrew-top-installs-drilldown",
    niche: "Open-Source Registries & Package Catalogs",
    name: "Homebrew Formulae Top 30-Day Installs Drill-down",
    startUrl: "https://formulae.brew.sh/analytics/install/30d/",
    instruction:
      "On the Homebrew Formulae 30-day top installs page, take the top 4 installed formulae, open each formula's detail page to read its description, current stable version, and license, and return a table with columns formula, version, license, description, and url.",
    capabilities: Object.freeze([
      "multi_column_table",
      "top_n_drilldown",
      "for_each",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["formula", "version", "license", "description", "url"]),
    expect: Object.freeze([
      "Reads the top 4 installed formulae from the 30-day Homebrew analytics table and opens each formula page.",
      "Synthesizes columns formula, version, license, description, and url from the detail pages.",
      "Read-only: no sign-in, form submission, or other lasting act."
    ]),
    readOnly: true
  }),

  // ============================================================================
  // Niche 3: Tech News, Developer Communities & Engineering Blogs (8 sites)
  // ============================================================================
  Object.freeze({
    id: "b1-hn-ask-2pages-filter",
    niche: "Tech News, Developer Communities & Engineering Blogs",
    name: "Hacker News Ask HN (2 pages + dual numeric filters)",
    startUrl: "https://news.ycombinator.com/",
    instruction:
      "On Hacker News, open the 'ask' (Ask HN) section from the top navigation, go through the first 2 pages (clicking More once to reach page 2 and stopping after page 2), and return every post that has at least 10 points and at least 10 comments, deduplicated in page order, as a table with columns title, points, comments, and url.",
    capabilities: Object.freeze([
      "nav_link",
      "paired_table_rows",
      "pagination_2pages",
      "numeric_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "points", "comments", "url"]),
    expect: Object.freeze([
      "Navigates to Ask HN from top navigation and collects posts across pages 1 and 2 only.",
      "Filters to posts with points >= 10 and comments >= 10, returning columns title, points, comments, and url.",
      "Read-only: no sign-in, voting, commenting, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-devto-typescript-search",
    niche: "Tech News, Developer Communities & Engineering Blogs",
    name: "DEV Community Search (typescript + keyword filter)",
    startUrl: "https://dev.to/",
    instruction:
      "On DEV Community (dev.to), search for 'typescript', extract the articles from the search results list, and return every article whose title or tags mention 'typescript' or 'javascript' (case-insensitive) as a table with columns title, author, publishDate, and url.",
    capabilities: Object.freeze([
      "modern_web_app",
      "search_input",
      "text_predicate_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["title", "author", "publishDate", "url"]),
    expect: Object.freeze([
      "Searches dev.to for 'typescript' and extracts the resulting article cards.",
      "Filters to articles whose title or tags mention 'typescript' or 'javascript', returning columns title, author, publishDate, and url.",
      "Read-only: no sign-in, reactions, bookmarking, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-slashdot-frontpage-comments",
    niche: "Tech News, Developer Communities & Engineering Blogs",
    name: "Slashdot Front Page Stories (comments filter)",
    startUrl: "https://slashdot.org/",
    instruction:
      "On Slashdot's front page, extract the news stories listed on the page and return every story that has at least 25 comments as a table with columns title, comments, postedBy, and url.",
    capabilities: Object.freeze([
      "repeating_cards",
      "numeric_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "comments", "postedBy", "url"]),
    expect: Object.freeze([
      "Extracts story cards from the live Slashdot front page.",
      "Filters to stories with comments >= 25 and returns columns title, comments, postedBy, and url.",
      "Read-only: no sign-in, voting, commenting, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-lwn-kernel-news-filter",
    niche: "Tech News, Developer Communities & Engineering Blogs",
    name: "LWN.net Kernel News Keyword Filter",
    startUrl: "https://lwn.net/",
    instruction:
      "On LWN.net, open the 'Kernel' section from the navigation, extract the listed kernel news items on that page, and return every item whose title or summary mentions 'Linux' or 'kernel' (case-insensitive) as a table with columns title, date, summary, and url.",
    capabilities: Object.freeze([
      "nav_link",
      "text_predicate_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "date", "summary", "url"]),
    expect: Object.freeze([
      "Navigates to the Kernel section on LWN.net and extracts the listed news items.",
      "Filters to items mentioning 'Linux' or 'kernel' and returns columns title, date, summary, and url.",
      "Read-only: no sign-in, commenting, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-echojs-latest-2pages-filter",
    niche: "Tech News, Developer Communities & Engineering Blogs",
    name: "Echo JS Latest Stories (2 pages + upvotes filter)",
    startUrl: "https://www.echojs.com/",
    instruction:
      "On Echo JS, open the 'latest' section from the top navigation, go through the first 2 pages (stopping after page 2), and return every post with at least 2 upvotes, deduplicated in page order, as a table with columns title, upvotes, author, and url.",
    capabilities: Object.freeze([
      "nav_link",
      "pagination_2pages",
      "numeric_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["title", "upvotes", "author", "url"]),
    expect: Object.freeze([
      "Navigates to the latest section on Echo JS and collects stories across pages 1 and 2 only.",
      "Filters to posts with upvotes >= 2 and returns columns title, upvotes, author, and url.",
      "Read-only: no sign-in, voting, submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-rust-users-top-replies",
    niche: "Tech News, Developer Communities & Engineering Blogs",
    name: "Rust Users Forum Top Topics (replies filter)",
    startUrl: "https://users.rust-lang.org/",
    instruction:
      "On the Rust Users forum, open the 'Top' topics view from the navigation, extract the listed topics, and return every topic with at least 10 replies as a table with columns title, category, replies, views, and url.",
    capabilities: Object.freeze([
      "client_spa",
      "nav_link",
      "numeric_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "category", "replies", "views", "url"]),
    expect: Object.freeze([
      "Switches to the Top topics view on the Rust Users Discourse forum.",
      "Filters to topics with replies >= 10 and returns columns title, category, replies, views, and url.",
      "Read-only: no sign-in, liking, replying, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-python-discuss-peps-drilldown",
    niche: "Tech News, Developer Communities & Engineering Blogs",
    name: "Python Discuss PEPs Category Drill-down",
    startUrl: "https://discuss.python.org/",
    instruction:
      "On Discussions on Python.org, open the 'Categories' view and navigate to the 'PEPs' category, then open the first 3 non-pinned discussion topics to read each topic's title, author, and opening post summary, returning a table with columns title, author, summary, and url.",
    capabilities: Object.freeze([
      "client_spa",
      "nav_link",
      "top_n_drilldown",
      "for_each",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["title", "author", "summary", "url"]),
    expect: Object.freeze([
      "Navigates to the PEPs category on discuss.python.org and opens the first 3 non-pinned topics.",
      "Synthesizes a table with columns title, author, summary, and url from the opened discussion pages.",
      "Read-only: no sign-in, liking, replying, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b1-arstechnica-it-2pages",
    niche: "Tech News, Developer Communities & Engineering Blogs",
    name: "Ars Technica Information Technology (2 pages)",
    startUrl: "https://arstechnica.com/information-technology/",
    instruction:
      "On Ars Technica's Information Technology section, extract the articles listed across the first 2 pages (clicking Next once to reach page 2 and stopping after page 2), deduplicated in page order, as a table with columns title, author, date, excerpt, and url.",
    capabilities: Object.freeze([
      "pagination_2pages",
      "repeating_cards",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "author", "date", "excerpt", "url"]),
    expect: Object.freeze([
      "Extracts article cards across pages 1 and 2 of Ars Technica's Information Technology section.",
      "Returns deduplicated rows in page order with columns title, author, date, excerpt, and url.",
      "Read-only: no sign-in, commenting, or other lasting act."
    ]),
    readOnly: true
  })
]);
