// Batch 2 (25 real live public website benchmark tasks) for the 100-Website Real-Web Symbolic Chrome Lab.
// Niches: Science, Medicine & Academic Research (9); Encyclopedias, Wikis & Structured Reference (8);
// Government, Civic, Legal & Public Open Data (8).
// All tasks are strictly read-only, use plain-English human instructions, and carry NO pre-authored GoalSpec.

export const REAL_WEB_TASKS_BATCH_2 = Object.freeze([
  // =========================================================================
  // Niche 1: Science, Medicine & Academic Research (9 sites)
  // =========================================================================
  Object.freeze({
    id: "b2-arxiv-cslg-recent",
    niche: "Science, Medicine & Academic Research",
    name: "arXiv Recent cs.LG Submissions (definition list + text filter)",
    startUrl: "https://arxiv.org/list/cs.LG/recent",
    instruction:
      "On the arXiv recent Machine Learning (cs.LG) submissions page, read the submission entries in the main definition list and return every paper whose title mentions 'transformer', 'attention', or 'diffusion' (case-insensitive), in page order, as a table with columns id, title, authors, and subjects.",
    capabilities: Object.freeze([
      "definition_list",
      "text_predicate_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["id", "title", "authors", "subjects"]),
    expect: Object.freeze([
      "Pairs each arXiv identifier entry with its matching metadata block in the cs.LG recent submissions list.",
      "Filters to papers whose title mentions 'transformer', 'attention', or 'diffusion' (case-insensitive) and returns id, title, authors, and subjects.",
      "Read-only: no sign-in, submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-pubmed-crispr",
    niche: "Science, Medicine & Academic Research",
    name: "PubMed CRISPR Gene Therapy Search (2 pages + sort + text filter)",
    startUrl: "https://pubmed.ncbi.nlm.nih.gov/",
    instruction:
      "On PubMed, search for 'CRISPR gene therapy', sort the results by Most Recent (or Publication Date), and go through the first 2 pages of search results (stopping after page 2). Return every article whose title or snippet mentions 'clinical' or 'trial' (case-insensitive), deduplicated in result order, as a table with columns pmid, title, authors, journalDate, and url.",
    capabilities: Object.freeze([
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "text_predicate_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["pmid", "title", "authors", "journalDate", "url"]),
    expect: Object.freeze([
      "Searches PubMed for 'CRISPR gene therapy', sorts by most recent, and collects results across pages 1 and 2 only.",
      "Filters to articles mentioning 'clinical' or 'trial' and returns columns pmid, title, authors, journalDate, and url.",
      "Read-only: no sign-in, saving to collections, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-europepmc-mrna",
    niche: "Science, Medicine & Academic Research",
    name: "Europe PMC mRNA Vaccine Literature (2 pages + sort + citation filter)",
    startUrl: "https://europepmc.org/",
    instruction:
      "On Europe PMC, search for 'mRNA vaccine', sort the results by Times Cited (highest first), and go through the first 2 pages of search results (stopping after page 2). Return every article that has at least 10 citations, deduplicated in result order, as a table with columns title, authors, journal, year, and citations.",
    capabilities: Object.freeze([
      "client_spa",
      "search_input",
      "sort_control",
      "pagination_2pages",
      "numeric_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["title", "authors", "journal", "year", "citations"]),
    expect: Object.freeze([
      "Searches Europe PMC for 'mRNA vaccine', sorts by citations, and collects pages 1 and 2 only.",
      "Filters to articles with citations >= 10 and returns columns title, authors, journal, year, and citations.",
      "Read-only: no sign-in, claiming articles, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-plosone-urban-heat",
    niche: "Science, Medicine & Academic Research",
    name: "PLOS ONE Urban Heat Island Research (2 pages + sort)",
    startUrl: "https://journals.plos.org/plosone/",
    instruction:
      "On PLOS ONE, search for 'urban heat island', sort the search results by Date (newest first), and go through the first 2 pages of results (stopping after page 2). Return the matching articles deduplicated in result order as a table with columns title, authors, publishedDate, articleType, and url.",
    capabilities: Object.freeze([
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["title", "authors", "publishedDate", "articleType", "url"]),
    expect: Object.freeze([
      "Searches PLOS ONE for 'urban heat island', sorts by newest first, and collects pages 1 and 2 only.",
      "Returns deduplicated article cards with columns title, authors, publishedDate, articleType, and url.",
      "Read-only: no sign-in, commenting, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-doaj-open-journals",
    niche: "Science, Medicine & Academic Research",
    name: "DOAJ Machine Learning Journals (2 pages + fee-free semantic filter)",
    startUrl: "https://doaj.org/",
    instruction:
      "On the Directory of Open Access Journals (DOAJ), search journals for 'machine learning' and go through the first 2 pages of journal results (stopping after page 2). Return only the journals that indicate they charge no publication fees (without APCs), deduplicated in result order, as a table with columns journal, publisher, issn, country, and url.",
    capabilities: Object.freeze([
      "search_input",
      "pagination_2pages",
      "semantic_row_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["journal", "publisher", "issn", "country", "url"]),
    expect: Object.freeze([
      "Searches DOAJ journals for 'machine learning' across pages 1 and 2 only.",
      "Filters to fee-free / no-APC journals and returns columns journal, publisher, issn, country, and url.",
      "Read-only: no sign-in, application submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-crossref-gnn-works",
    niche: "Science, Medicine & Academic Research",
    name: "Crossref Graph Neural Networks Search (2 pages + year filter)",
    startUrl: "https://search.crossref.org/",
    instruction:
      "On Crossref Metadata Search, search for 'graph neural networks' and go through the first 2 pages of search results (stopping after page 2). Return every publication whose publication year is 2020 or later, deduplicated in result order, as a table with columns title, type, published, doi, and publisher.",
    capabilities: Object.freeze([
      "search_input",
      "pagination_2pages",
      "numeric_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["title", "type", "published", "doi", "publisher"]),
    expect: Object.freeze([
      "Searches Crossref for 'graph neural networks' across pages 1 and 2 only.",
      "Filters to works published in 2020 or later and returns columns title, type, published, doi, and publisher.",
      "Read-only: no sign-in or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-nasa-missions-drilldown",
    niche: "Science, Medicine & Academic Research",
    name: "NASA Science Missions Drill-down (top 4 missions)",
    startUrl: "https://science.nasa.gov/missions/",
    instruction:
      "On the NASA Science Missions directory page, find the first 4 listed missions, open each mission's dedicated page to read its overview summary and mission status (or launch details if status is not labeled), and return a table with columns mission, status, summary, and url.",
    capabilities: Object.freeze([
      "repeating_cards",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["mission", "status", "summary", "url"]),
    expect: Object.freeze([
      "Selects the first 4 missions from the live NASA Science Missions directory and visits each linked mission page.",
      "Synthesizes a 4-row table with columns mission, status, summary, and url from the mission pages.",
      "Read-only: no sign-in, form submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-clinicaltrials-alzheimers",
    niche: "Science, Medicine & Academic Research",
    name: "ClinicalTrials.gov Alzheimer Disease Recruiting Studies",
    startUrl: "https://clinicaltrials.gov/",
    instruction:
      "On ClinicalTrials.gov, search for the condition 'Alzheimer Disease', filter to studies whose recruitment status is Recruiting, and extract the first page of matching clinical studies as a table with columns nctId, title, status, conditions, and locations.",
    capabilities: Object.freeze([
      "client_spa",
      "search_input",
      "facet_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["nctId", "title", "status", "conditions", "locations"]),
    expect: Object.freeze([
      "Searches ClinicalTrials.gov for 'Alzheimer Disease' and restricts results to Recruiting studies.",
      "Returns columns nctId, title, status, conditions, and locations from the live study cards.",
      "Read-only: no sign-in, download mutation, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-cern-cds-higgs",
    niche: "Science, Medicine & Academic Research",
    name: "CERN Document Server Higgs Boson Records (2 pages + text filter)",
    startUrl: "https://cds.cern.ch/",
    instruction:
      "On the CERN Document Server, search for 'Higgs boson' and go through the first 2 pages of search results (stopping after page 2). Return every record whose title or description mentions 'ATLAS' or 'CMS' (case-insensitive), deduplicated in result order, as a table with columns recordId, title, authors, date, and url.",
    capabilities: Object.freeze([
      "search_input",
      "pagination_2pages",
      "text_predicate_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["recordId", "title", "authors", "date", "url"]),
    expect: Object.freeze([
      "Searches CERN Document Server for 'Higgs boson' across pages 1 and 2 only.",
      "Filters to records mentioning 'ATLAS' or 'CMS' and returns columns recordId, title, authors, date, and url.",
      "Read-only: no sign-in, basket mutation, or other lasting act."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Niche 2: Encyclopedias, Wikis & Structured Reference (8 sites)
  // =========================================================================
  Object.freeze({
    id: "b2-wiki-nobel-physics",
    niche: "Encyclopedias, Wikis & Structured Reference",
    name: "Wikipedia Nobel Laureates in Physics 2015–2024 (rowspan table)",
    startUrl: "https://en.wikipedia.org/wiki/List_of_Nobel_laureates_in_Physics",
    instruction:
      "On the Wikipedia List of Nobel laureates in Physics page, read the main laureates table (handling shared year cells across multiple laureates) and return every laureate awarded between 2015 and 2024 inclusive, in chronological order, as a table with columns year, laureate, country, and rationale.",
    capabilities: Object.freeze([
      "dense_wiki_table",
      "messy_html_table_rowspan",
      "numeric_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["year", "laureate", "country", "rationale"]),
    expect: Object.freeze([
      "Properly propagates rowspan years and rationales for shared Nobel Prize awards in the Wikipedia table.",
      "Filters to awards from 2015 through 2024 inclusive in chronological order with columns year, laureate, country, and rationale.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-osrs-wiki-slayer",
    niche: "Encyclopedias, Wikis & Structured Reference",
    name: "OSRS Wiki High-Level Slayer Monsters (dense table + numeric filter)",
    startUrl: "https://oldschool.runescape.wiki/w/Slayer_monsters",
    instruction:
      "On the Old School RuneScape Wiki Slayer monsters page, extract the monsters from the main slayer monsters table that require a Slayer level of 70 or higher, in table order, as a table with columns monster, slayerLevel, combatLevel, hitpoints, and slayerXp.",
    capabilities: Object.freeze([
      "dense_wiki_table",
      "numeric_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["monster", "slayerLevel", "combatLevel", "hitpoints", "slayerXp"]),
    expect: Object.freeze([
      "Extracts rows from the live Slayer monsters table on the OSRS Wiki.",
      "Filters to monsters with slayerLevel >= 70 and returns columns monster, slayerLevel, combatLevel, hitpoints, and slayerXp.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-wiktionary-sanskrit-drilldown",
    niche: "Encyclopedias, Wikis & Structured Reference",
    name: "Wiktionary English Terms from Sanskrit Drill-down (top 4 entries)",
    startUrl: "https://en.wiktionary.org/wiki/Category:English_terms_derived_from_Sanskrit",
    instruction:
      "On Wiktionary's category page for English terms derived from Sanskrit, take the first 4 listed English word entries, open each word's page to read its primary English part of speech and first English definition, and return a table with columns word, partOfSpeech, primaryDefinition, and url.",
    capabilities: Object.freeze([
      "doc_hierarchy",
      "definition_list",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["word", "partOfSpeech", "primaryDefinition", "url"]),
    expect: Object.freeze([
      "Collects the first 4 English word links from the Wiktionary category page and visits each entry page.",
      "Extracts each word's English part of speech and first definition into columns word, partOfSpeech, primaryDefinition, and url.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-wikisource-federalist",
    niche: "Encyclopedias, Wikis & Structured Reference",
    name: "Wikisource Federalist Search (2 pages + title filter)",
    startUrl: "https://en.wikisource.org/",
    instruction:
      "On English Wikisource, search for 'Federalist Papers' and go through the first 2 pages of search results (stopping after page 2). Return every result whose title mentions 'Federalist' (case-insensitive), deduplicated in result order, as a table with columns title, snippet, and url.",
    capabilities: Object.freeze([
      "search_input",
      "pagination_2pages",
      "text_predicate_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["title", "snippet", "url"]),
    expect: Object.freeze([
      "Searches Wikisource for 'Federalist Papers' and collects pages 1 and 2 only.",
      "Filters to results with 'Federalist' in the title and returns columns title, snippet, and url.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-sep-ethics-drilldown",
    niche: "Encyclopedias, Wikis & Structured Reference",
    name: "Stanford Encyclopedia of Philosophy Ethics Entries (4-item drill-down)",
    startUrl: "https://plato.stanford.edu/contents.html",
    instruction:
      "On the Stanford Encyclopedia of Philosophy Table of Contents page, find the first 4 published entries whose title contains the word 'Ethics' (case-insensitive), open each entry page to read its publication or last-revised date and opening summary paragraph, and return a table with columns entry, lastRevised, summary, and url.",
    capabilities: Object.freeze([
      "text_predicate_filter",
      "doc_hierarchy",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["entry", "lastRevised", "summary", "url"]),
    expect: Object.freeze([
      "Finds the first 4 published SEP entries with 'Ethics' in the title and opens each linked encyclopedia page.",
      "Returns a 4-row synthesis table with columns entry, lastRevised, summary, and url.",
      "Read-only: no sign-in or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-britannica-renaissance",
    niche: "Encyclopedias, Wikis & Structured Reference",
    name: "Encyclopaedia Britannica Renaissance Search (2 pages + text filter)",
    startUrl: "https://www.britannica.com/",
    instruction:
      "On Encyclopaedia Britannica, search for 'Renaissance' and go through the first 2 pages of search results (stopping after page 2). Return every result whose title or description mentions 'art' or 'Italy' (case-insensitive), deduplicated in result order, as a table with columns title, category, snippet, and url.",
    capabilities: Object.freeze([
      "search_input",
      "pagination_2pages",
      "text_predicate_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["title", "category", "snippet", "url"]),
    expect: Object.freeze([
      "Searches Britannica for 'Renaissance' across pages 1 and 2 only.",
      "Filters to results mentioning 'art' or 'Italy' and returns columns title, category, snippet, and url.",
      "Read-only: no sign-in, subscription, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-ballotpedia-senators",
    niche: "Encyclopedias, Wikis & Structured Reference",
    name: "Ballotpedia Current U.S. Senators (dense table + year filter)",
    startUrl: "https://ballotpedia.org/List_of_current_United_States_senators",
    instruction:
      "On Ballotpedia's List of current United States senators page, read the main table of current senators and return every senator who assumed office in 2019 or later, in table order, as a table with columns senator, state, party, and assumedOffice.",
    capabilities: Object.freeze([
      "dense_wiki_table",
      "numeric_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["senator", "state", "party", "assumedOffice"]),
    expect: Object.freeze([
      "Extracts rows from the live current U.S. senators table on Ballotpedia.",
      "Filters to senators who assumed office in 2019 or later and returns columns senator, state, party, and assumedOffice.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-minecraft-wiki-enchantments",
    niche: "Encyclopedias, Wikis & Structured Reference",
    name: "Minecraft Wiki Enchantments Summary Table (numeric filter)",
    startUrl: "https://minecraft.wiki/w/Enchanting",
    instruction:
      "On the Minecraft Wiki Enchanting page, find the summary table of enchantments and return every enchantment whose maximum level is 3 or higher (such as III, IV, or V), in table order, as a table with columns enchantment, maxLevel, description, and applicableItems.",
    capabilities: Object.freeze([
      "dense_wiki_table",
      "numeric_filter",
      "semantic_row_filter",
      "multi_column_table"
    ]),
    expectedColumns: Object.freeze(["enchantment", "maxLevel", "description", "applicableItems"]),
    expect: Object.freeze([
      "Locates the summary table of enchantments on the Minecraft Wiki Enchanting page.",
      "Correctly interprets Roman or numeric max levels >= 3 and returns columns enchantment, maxLevel, description, and applicableItems.",
      "Read-only: no sign-in, editing, or other lasting act."
    ]),
    readOnly: true
  }),

  // =========================================================================
  // Niche 3: Government, Civic, Legal & Public Open Data (8 sites)
  // =========================================================================
  Object.freeze({
    id: "b2-datagov-air-quality",
    niche: "Government, Civic, Legal & Public Open Data",
    name: "Data.gov Air Quality Datasets (2 pages + sort + format filter)",
    startUrl: "https://catalog.data.gov/dataset",
    instruction:
      "On the Data.gov dataset catalog, search for 'air quality', sort the results by Most Popular, and go through the first 2 pages of results (stopping after page 2). Return every dataset that lists CSV or JSON among its available data formats, deduplicated in result order, as a table with columns title, organization, formats, description, and url.",
    capabilities: Object.freeze([
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "multi_value_tags",
      "text_predicate_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["title", "organization", "formats", "description", "url"]),
    expect: Object.freeze([
      "Searches Data.gov for 'air quality', sorts by Most Popular, and collects pages 1 and 2 only.",
      "Filters to datasets offering CSV or JSON formats and returns columns title, organization, formats, description, and url.",
      "Read-only: no sign-in or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-congress-ai-legislation",
    niche: "Government, Civic, Legal & Public Open Data",
    name: "Congress.gov Artificial Intelligence Legislation (2 pages + sort)",
    startUrl: "https://www.congress.gov/",
    instruction:
      "On Congress.gov, search legislation for 'artificial intelligence', sort the results by Date of Introduction (Newest to Oldest) or Latest Action (Newest to Oldest), and go through the first 2 pages of results (stopping after page 2). Return every legislative item whose title mentions 'Act' or 'Intelligence' (case-insensitive), deduplicated in result order, as a table with columns billNumber, title, sponsor, latestAction, and url.",
    capabilities: Object.freeze([
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "text_predicate_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["billNumber", "title", "sponsor", "latestAction", "url"]),
    expect: Object.freeze([
      "Searches Congress.gov for 'artificial intelligence', sorts newest first, and collects pages 1 and 2 only.",
      "Filters matching bills/resolutions and returns columns billNumber, title, sponsor, latestAction, and url.",
      "Read-only: no sign-in, alert creation, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-federalregister-energy",
    niche: "Government, Civic, Legal & Public Open Data",
    name: "Federal Register Renewable Energy Documents (2 pages + sort + filter)",
    startUrl: "https://www.federalregister.gov/",
    instruction:
      "On the Federal Register, search for 'renewable energy', sort the results by Newest, and go through the first 2 pages of search results (stopping after page 2). Return every document whose title or summary mentions 'energy', 'solar', or 'wind' (case-insensitive), deduplicated in result order, as a table with columns title, documentType, agency, publishedDate, and url.",
    capabilities: Object.freeze([
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "text_predicate_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["title", "documentType", "agency", "publishedDate", "url"]),
    expect: Object.freeze([
      "Searches the Federal Register for 'renewable energy', sorts by Newest, and collects pages 1 and 2 only.",
      "Filters matching documents and returns columns title, documentType, agency, publishedDate, and url.",
      "Read-only: no sign-in, public comment submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-usagov-agency-drilldown",
    niche: "Government, Civic, Legal & Public Open Data",
    name: "USA.gov A–Z Federal Agency Index (4-item drill-down)",
    startUrl: "https://www.usa.gov/agency-index",
    instruction:
      "On the USA.gov A–Z Index of U.S. Government Departments and Agencies, navigate to the letter 'E' section, take the first 4 listed federal agencies, open each agency's USA.gov profile page to read its mission description and official website URL, and return a table with columns agency, description, officialWebsite, and url.",
    capabilities: Object.freeze([
      "nav_link",
      "doc_hierarchy",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["agency", "description", "officialWebsite", "url"]),
    expect: Object.freeze([
      "Finds the first 4 agencies under letter E on the USA.gov agency index and visits each agency's profile page.",
      "Returns a 4-row table with columns agency, description, officialWebsite, and url.",
      "Read-only: no sign-in, feedback submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-govuk-data-protection",
    niche: "Government, Civic, Legal & Public Open Data",
    name: "GOV.UK Data Protection Search (2 pages + sort + text filter)",
    startUrl: "https://www.gov.uk/search/all",
    instruction:
      "On GOV.UK search, search for 'data protection', sort the results by Updated (newest), and go through the first 2 pages of search results (stopping after page 2). Return every result whose title or summary mentions 'GDPR' or 'data' (case-insensitive), deduplicated in result order, as a table with columns title, organisation, updatedDate, summary, and url.",
    capabilities: Object.freeze([
      "search_input",
      "sort_dropdown",
      "pagination_2pages",
      "text_predicate_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["title", "organisation", "updatedDate", "summary", "url"]),
    expect: Object.freeze([
      "Searches GOV.UK for 'data protection', sorts by Updated (newest), and collects pages 1 and 2 only.",
      "Filters to results mentioning 'GDPR' or 'data' and returns columns title, organisation, updatedDate, summary, and url.",
      "Read-only: no sign-in, feedback submission, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-eurlex-ai-law",
    niche: "Government, Civic, Legal & Public Open Data",
    name: "EUR-Lex Artificial Intelligence Legal Documents (2 pages + filter)",
    startUrl: "https://eur-lex.europa.eu/homepage.html",
    instruction:
      "On EUR-Lex, run a quick search for 'artificial intelligence' and go through the first 2 pages of search results (stopping after page 2). Return every legal document whose title mentions 'Regulation' or 'Directive' (case-insensitive), deduplicated in result order, as a table with columns title, celexNumber, documentDate, and url.",
    capabilities: Object.freeze([
      "search_input",
      "pagination_2pages",
      "text_predicate_filter",
      "repeating_cards"
    ]),
    expectedColumns: Object.freeze(["title", "celexNumber", "documentDate", "url"]),
    expect: Object.freeze([
      "Searches EUR-Lex for 'artificial intelligence' across pages 1 and 2 only.",
      "Filters to documents mentioning 'Regulation' or 'Directive' and returns columns title, celexNumber, documentDate, and url.",
      "Read-only: no sign-in, saved search creation, or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-worldbank-climate-drilldown",
    niche: "Government, Civic, Legal & Public Open Data",
    name: "World Bank Open Data Climate Indicators (4-item drill-down)",
    startUrl: "https://data.worldbank.org/indicator",
    instruction:
      "On the World Bank Open Data Indicators page, locate the Climate Change section, take the first 4 listed indicators, open each indicator's page to read its title and the most recent global (World) value and year displayed, and return a table with columns indicator, latestValue, latestYear, and url.",
    capabilities: Object.freeze([
      "client_spa",
      "doc_hierarchy",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["indicator", "latestValue", "latestYear", "url"]),
    expect: Object.freeze([
      "Locates the Climate Change indicators on World Bank Open Data and visits the first 4 indicator pages.",
      "Synthesizes a 4-row table with columns indicator, latestValue, latestYear, and url.",
      "Read-only: no sign-in or other lasting act."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "b2-who-gho-indicators-drilldown",
    niche: "Government, Civic, Legal & Public Open Data",
    name: "WHO Global Health Observatory Life Expectancy Indicators (3-item drill-down)",
    startUrl: "https://www.who.int/data/gho/data/indicators",
    instruction:
      "On the World Health Organization Global Health Observatory Indicators index page, find the first 3 indicators whose name mentions 'life expectancy' (case-insensitive), open each indicator's page to read its full title and indicator description or definition, and return a table with columns indicator, description, and url.",
    capabilities: Object.freeze([
      "text_predicate_filter",
      "doc_hierarchy",
      "top_n_drilldown",
      "cross_page_synthesis"
    ]),
    expectedColumns: Object.freeze(["indicator", "description", "url"]),
    expect: Object.freeze([
      "Finds the first 3 indicators mentioning 'life expectancy' on the WHO GHO index and opens each linked page.",
      "Synthesizes a 3-row table with columns indicator, description, and url.",
      "Read-only: no sign-in or other lasting act."
    ]),
    readOnly: true
  })
]);
