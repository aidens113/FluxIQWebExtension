import type { ConceptLexiconEntry, Polarity } from "@fluxiq/contracts/connections";

const L2_SOURCE = "fluxiq.env-web.l2";

function searchLex(
  id: string,
  concept: string,
  surfaceForms: readonly string[],
  polarity: Polarity,
  partOfSpeech: ConceptLexiconEntry["partOfSpeech"] = "phrase",
  negatesConcepts?: readonly string[]
): ConceptLexiconEntry {
  return {
    id,
    concept,
    surfaceForms: [...surfaceForms],
    polarity,
    partOfSpeech,
    layer: "l2_environment",
    evidenceGrade: "validated",
    matchWeight: 1,
    ...(negatesConcepts !== undefined ? { negatesConcepts: [...negatesConcepts] } : {}),
    source: L2_SOURCE
  };
}

/**
 * Generalized, site-agnostic L2 web lexicon entries for search, filter, sort,
 * results landmarks, location-only search fields, and primary destination/query fields.
 */
export const WEB_L2_SEARCH_FIELD_LEXICON: readonly ConceptLexiconEntry[] = [
  // Search, filter, sort, and results landmarks
  searchLex(
    "web.lex.search-submit",
    "search_submit",
    [
      "search",
      "open search",
      "toggle search",
      "show search",
      "expand search",
      "search bar",
      "search box",
      "search toggle",
      "search button",
      "open search bar",
      "toggle search bar",
      "update search",
      "find",
      "find items",
      "quick search",
      "go",
      "run search",
      "search catalog",
      "search listings",
      "find listings",
      "search jobs",
      "find jobs",
      "search homes",
      "find homes",
      "search rentals",
      "search cars",
      "search properties",
      "apply search",
      "submit search",
      "search now"
    ],
    "neutral"
  ),
  searchLex(
    "web.lex.not-search-submit",
    "not_search_submit",
    [
      "clear search",
      "clear query",
      "clear input",
      "reset search",
      "close search",
      "cancel search",
      "erase search"
    ],
    "negative",
    "phrase",
    ["search_submit"]
  ),
  searchLex(
    "web.lex.location-field",
    "location_field",
    [
      "location",
      "google location",
      "enter location",
      "search location",
      "your location",
      "location search",
      "city, state",
      "city or state",
      "city/state",
      "city, state, or zip",
      "city, state or zip",
      "city, state, zip",
      "city, state, zip code",
      "enter city",
      "city name",
      "city or zip",
      "city, zip",
      "zip",
      "zip code",
      "zipcode",
      "postal",
      "postal code",
      "postcode",
      "near me",
      "nearby"
    ],
    "neutral"
  ),
  // Primary query/destination inputs (including combined query+location boxes that must not be treated as location-only).
  searchLex(
    "web.lex.destination-query-field",
    "destination_query_field",
    [
      "enter destination",
      "enter a destination",
      "search destination",
      "destination",
      "destination or property",
      "where are you going",
      "where are you headed",
      "where to",
      "going to",
      "search for properties",
      "search by location or property",
      "property name",
      "job title",
      "job title or keyword",
      "job title, keywords, or company",
      "title, skill, or company",
      "skills, job title",
      "search term",
      "search terms",
      "keyword",
      "keywords",
      "enter keyword",
      "enter keywords",
      "search keyword",
      "search keywords",
      "what are you looking for",
      "city, neighborhood, or zip",
      "city, neighborhood, zip",
      "city, address, or zip",
      "city, address, school, agent, zip",
      "address, neighborhood, city, or zip",
      "address, city, or zip",
      "neighborhood, city, or zip",
      "city, state or zip code",
      "city, state, or zip code",
      "search by city",
      "search by city, state",
      "search by city, state or zip",
      "search by city, state, or zip",
      "search by city or zip",
      "search by address",
      "search by neighborhood",
      "search by zip",
      "search by postal code",
      "search by location",
      "search for city",
      "search for address",
      "search for neighborhood",
      "search for location",
      "search city or zip",
      "search city, state"
    ],
    "neutral",
    "phrase",
    ["location_field"]
  ),
  searchLex(
    "web.lex.search-results",
    "search_results",
    [
      "search results",
      "showing results",
      "results found",
      "matching items",
      "filtered results"
    ],
    "neutral"
  ),
  searchLex(
    "web.lex.empty-search-results",
    "empty_search_results",
    [
      "no results", "produced no results", "no matching results", "no results found",
      "0 results", "zero results", "nothing found", "no matches found",
      "no items found", "no records found", "did not match any"
    ],
    "neutral"
  ),
  searchLex(
    "web.lex.widen-search-scope",
    "widen_search_scope",
    [
      "all archives", "search in all archives", "all fields", "search all fields",
      "all categories", "search all categories", "all sections", "all departments",
      "search everywhere", "all topics", "all collections", "entire catalog", "search all"
    ],
    "neutral"
  ),
  searchLex(
    "web.lex.filtered-results",
    "filtered_results",
    [
      "filtered results",
      "filters applied",
      "active filters",
      "showing filtered"
    ],
    "neutral"
  ),
  searchLex(
    "web.lex.apply-filter",
    "apply_filter",
    [
      "apply",
      "apply filters",
      "apply filter",
      "filter",
      "filter results",
      "refine",
      "show results"
    ],
    "positive"
  ),
  searchLex(
    "web.lex.clear-filters",
    "clear_filters",
    [
      "clear filters",
      "clear all filters",
      "reset filters",
      "remove filters",
      "clear all"
    ],
    "neutral"
  ),
  searchLex(
    "web.lex.sort-control",
    "sort_control",
    [
      "sort by", "sort order", "order by", "sort results", "sort options",
      "sorted by", "sort", "order", "order results", "ordering",
      "display", "display order", "arrange", "arrange by"
    ],
    "neutral"
  ),
  searchLex(
    "web.lex.not-sort-control",
    "not_sort_control",
    [
      "purchase order", "purchase orders", "order history", "my orders", "your orders",
      "past orders", "recent orders", "view orders", "track order", "track orders",
      "track my order", "order status", "order tracking", "place order", "confirm order",
      "review order", "complete order", "submit order", "cancel order", "return order",
      "bulk order", "quick order", "back order", "pre-order", "preorder",
      "work order", "money order", "court order", "executive order", "in order to"
    ],
    "negative",
    "phrase",
    ["sort_control"]
  ),
  searchLex(
    "web.lex.sort-option-label",
    "sort_option_label",
    [
      "relevance", "best match", "most relevant", "featured", "recommended",
      "popular", "newest", "top rated", "default ranking", "top matches", "best selling"
    ],
    "neutral"
  ),
  searchLex(
    "web.lex.flat-sort-tab-label",
    "flat_sort_tab_label",
    ["popular", "top rated", "featured", "best selling", "newest"],
    "neutral"
  ),
  searchLex(
    "web.lex.variant-selector",
    "variant_selector",
    ["size", "color", "colour", "variant", "edition", "capacity", "finish", "style"],
    "neutral"
  )
];
