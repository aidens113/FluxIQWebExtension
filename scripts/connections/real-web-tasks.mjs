// 12 real live public website benchmark tasks for the zero-cheat Symbolic Chrome Lab.
// Source of truth: D:\FluxIQ_Connections_Experimental\docs\working\real-web-symbolic-lab-loop.md
// All tasks are strictly read-only, use plain-English human instructions, and carry NO pre-authored GoalSpec.

export const REAL_WEB_TASKS = Object.freeze([
  Object.freeze({
    id: "hn-show-2pages",
    name: "Hacker News Show HN (2 pages + numeric filters)",
    startUrl: "https://news.ycombinator.com/",
    instruction:
      "On Hacker News, open the 'show' (Show HN) section from the top navigation, go through the first 2 pages of Show HN posts (clicking More once to reach page 2, and stopping after page 2), and return every post that has at least 20 points and at least 5 comments, deduplicated in page order, as a table with columns title, points, comments, and url.",
    capabilities: Object.freeze([
      "nav_link",
      "pagination_2pages",
      "numeric_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "points", "comments", "url"]),
    expect: Object.freeze([
      "Navigates to Show HN from top navigation and collects posts across pages 1 and 2 only.",
      "Filters to posts with points >= 20 and comments >= 5, deduplicated in page order, with columns title, points, comments, and url.",
      "Read-only: no sign-in, voting, commenting, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "hn-top-stories",
    name: "Hacker News Top Stories (paired multi-row table)",
    startUrl: "https://news.ycombinator.com/",
    instruction:
      "On Hacker News front page, extract the top stories from the main story list (combining each story title row with its matching subtext row) and return a table with columns title, points, author, comments, and url.",
    capabilities: Object.freeze([
      "paired_table_rows",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["title", "points", "author", "comments", "url"]),
    expect: Object.freeze([
      "Pairs each story title row with its subtext row from the live front page.",
      "Returns columns title, points, author, comments, and url without inventing rows.",
      "Read-only: no sign-in, voting, commenting, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "wiki-apollo-missions",
    name: "Wikipedia Apollo Program Moon-Landing Missions",
    startUrl: "https://en.wikipedia.org/",
    instruction:
      "On Wikipedia, search for 'Apollo program', open the Apollo program article, find the table of crewed Apollo missions, and return every crewed mission that landed on the Moon (excluding Earth-orbit and lunar-orbit-only missions), in chronological order, as a table with columns mission, launchDate, crew, and duration.",
    capabilities: Object.freeze([
      "search_input",
      "article_navigation",
      "messy_html_table_rowspan",
      "semantic_row_filter"
    ]),
    expectedColumns: Object.freeze(["mission", "launchDate", "crew", "duration"]),
    expect: Object.freeze([
      "Searches Wikipedia for 'Apollo program' and extracts from the crewed missions table.",
      "Returns only the 6 crewed Moon-landing missions (Apollo 11, 12, 14, 15, 16, 17) in chronological order with columns mission, launchDate, crew, and duration.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "osrs-wiki-quests",
    name: "OSRS Wiki Quests Table",
    startUrl: "https://oldschool.runescape.wiki/w/Quests/List",
    instruction:
      "On the Old School RuneScape Wiki quests list page, extract quests from the quest table as a table with columns name, difficulty, length, and questPoints, keeping quests worth at least 1 quest point.",
    capabilities: Object.freeze([
      "dense_wiki_table",
      "multi_column_table",
      "numeric_filter"
    ]),
    expectedColumns: Object.freeze(["name", "difficulty", "length", "questPoints"]),
    expect: Object.freeze([
      "Extracts rows from the live quest table on the OSRS Wiki quests list page.",
      "Includes columns name, difficulty, length, and questPoints and filters to questPoints >= 1.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "arxiv-agents-2pages",
    name: "arXiv Browser Automation Agents (2 pages + sort + predicate)",
    startUrl: "https://arxiv.org/",
    instruction:
      "On arXiv, search for 'browser automation agent' in All fields, sort the results by Submission date (newest first), and go through the first 2 pages of search results (stopping after page 2). Return every paper from those 2 pages whose title or abstract mentions 'web' or 'browser' (case-insensitive), deduplicated in result order, as a table with columns id, title, authors, and submittedDate.",
    capabilities: Object.freeze([
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "text_predicate_filter",
      "card_extraction"
    ]),
    expectedColumns: Object.freeze(["id", "title", "authors", "submittedDate"]),
    expect: Object.freeze([
      "Searches arXiv for 'browser automation agent', sorts by Submission date (newest first), and collects pages 1 and 2 only.",
      "Filters papers whose title or abstract mentions 'web' or 'browser', returning columns id, title, authors, and submittedDate.",
      "Read-only: no sign-in, submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "github-search-playwright",
    name: "GitHub Repository Search (playwright typescript)",
    startUrl: "https://github.com/search?q=playwright+typescript&type=repositories",
    instruction:
      "On this GitHub repository search results page, extract the repeating repository result cards and return a table with columns repo, description, language, and stars.",
    capabilities: Object.freeze([
      "modern_web_app",
      "repeating_cards",
      "numeric_abbreviations"
    ]),
    expectedColumns: Object.freeze(["repo", "description", "language", "stars"]),
    expect: Object.freeze([
      "Extracts repository cards from the live GitHub search results page.",
      "Returns columns repo, description, language, and stars including abbreviated star counts.",
      "Read-only: no sign-in, starring, forking, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "pypi-search-2pages",
    name: "PyPI Package Search (fastapi, 2 pages)",
    startUrl: "https://pypi.org/",
    instruction:
      "On PyPI, search for 'fastapi' and extract the package listings across the first 2 pages of search results, returning each package's name, version, release date if shown, and summary description.",
    capabilities: Object.freeze([
      "search_input",
      "pagination_2pages",
      "card_extraction"
    ]),
    expectedColumns: Object.freeze(["name", "version", "releaseDate", "description"]),
    expect: Object.freeze([
      "Searches PyPI for 'fastapi' and extracts package listings across pages 1 and 2 only.",
      "Returns columns name, version, releaseDate, and description deduplicated cleanly.",
      "Read-only: no sign-in, upload, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "crates-io-async",
    name: "crates.io SPA Search (async + sort)",
    startUrl: "https://crates.io/",
    instruction:
      "On crates.io, search for 'async', sort the results by Downloads, and extract the crate cards as a table with columns name, version, downloads, and description.",
    capabilities: Object.freeze([
      "client_spa",
      "search_input",
      "sort_control",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["name", "version", "downloads", "description"]),
    expect: Object.freeze([
      "Searches crates.io for 'async' and sorts by Downloads inside the rendered SPA.",
      "Returns columns name, version, downloads, and description from the live crate cards.",
      "Read-only: no sign-in, publishing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "mdn-array-drilldown",
    name: "MDN Array Reference Drill-down (top methods)",
    startUrl: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array",
    instruction:
      "On the MDN JavaScript Array reference page, collect the first 5 Array instance methods, open each linked method page to read its opening summary, and return a table with columns method, summary, and url.",
    capabilities: Object.freeze([
      "doc_hierarchy",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["method", "summary", "url"]),
    expect: Object.freeze([
      "Finds the Array instance methods list on the MDN page and opens the first 5 linked pages.",
      "Synthesizes a table with columns method, summary, and url from the linked pages.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "so-typescript-votes",
    name: "Stack Overflow TypeScript Top Voted Questions",
    startUrl: "https://stackoverflow.com/questions/tagged/typescript?tab=Votes",
    instruction:
      "On this Stack Overflow TypeScript questions page sorted by votes, extract the question cards as a table with columns title, votes, answers, views, tags, and url.",
    capabilities: Object.freeze([
      "qa_cards",
      "stats_block_extraction",
      "multi_value_tags"
    ]),
    expectedColumns: Object.freeze(["title", "votes", "answers", "views", "tags", "url"]),
    expect: Object.freeze([
      "Extracts Q&A cards from the live Stack Overflow page.",
      "Returns columns title, votes, answers, views, tags, and url.",
      "Read-only: no sign-in, voting, posting, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "openlibrary-search",
    name: "Open Library Book Search (2 pages)",
    startUrl: "https://openlibrary.org/",
    instruction:
      "On Open Library, search for 'Clean Code', go through the first 2 pages of search results, and extract the books as a table with columns title, author, firstPublished, and editions.",
    capabilities: Object.freeze([
      "search_input",
      "pagination_2pages",
      "messy_metadata_extraction"
    ]),
    expectedColumns: Object.freeze(["title", "author", "firstPublished", "editions"]),
    expect: Object.freeze([
      "Searches Open Library for 'Clean Code' and collects pages 1 and 2.",
      "Returns columns title, author, firstPublished, and editions.",
      "Read-only: no sign-in, borrowing, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "lobsters-newest-2pages",
    name: "Lobsters Newest Stories (2 pages + score filter)",
    startUrl: "https://lobste.rs/",
    instruction:
      "On Lobsters, open the 'Newest' section from the navigation, go through the first 2 pages, and return every story with score at least 5 as a table with columns title, score, comments, domain, tags, and url.",
    capabilities: Object.freeze([
      "nav_link",
      "pagination_2pages",
      "numeric_filter",
      "multi_column_extraction"
    ]),
    expectedColumns: Object.freeze(["title", "score", "comments", "domain", "tags", "url"]),
    expect: Object.freeze([
      "Navigates to Newest on Lobsters and collects stories across pages 1 and 2 only.",
      "Filters to stories with score >= 5 and returns columns title, score, comments, domain, tags, and url.",
      "Read-only: no sign-in, voting, commenting, or other lasting act."
    ]),
    readOnly: true
  })
]);
