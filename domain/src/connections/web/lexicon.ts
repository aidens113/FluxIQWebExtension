import type { ConceptLexiconEntry, Polarity } from "@fluxiq/contracts/connections";

const L2_SOURCE = "fluxiq.env-web.l2";

function webLex(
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
 * Generalized, site-agnostic L2 web lexicon covering HTML/WAI-ARIA UI patterns:
 * cookie/consent banners, modals/overlays, search/filter/sort, pagination,
 * e-commerce catalog/cart/checkout, forms/validation, auth detours, tables, and safety cues.
 */
export const WEB_L2_LEXICON: readonly ConceptLexiconEntry[] = [
  // Cookie, privacy, and consent banners (absent from L1 global-model.fxkm)
  webLex(
    "web.lex.cookie-banner",
    "cookie_banner",
    [
      "cookie policy", "cookie preferences", "cookie settings", "cookie banner", "cookie notice",
      "we use cookies", "use cookies", "uses cookies", "uses cookies to",
      "this site uses cookies", "this website uses cookies",
      "cookies, pixels", "cookies and similar", "cookies and similar technologies",
      "manage cookies", "privacy choices", "your privacy choices", "your privacy",
      "we value your privacy", "value your privacy",
      "privacy preferences", "privacy banner", "consent preferences"
    ],
    "neutral"
  ),
  webLex(
    "web.lex.cookie-reject",
    "cookie_reject",
    [
      "reject all", "reject all cookies", "reject non-essential", "reject non-essential cookies",
      "reject optional", "reject optional cookies", "reject cookies",
      "decline all", "decline all cookies", "decline optional", "decline cookies",
      "deny all", "use necessary cookies only",
      "necessary only", "necessary cookies only", "essential only",
      "essential cookies only", "only necessary", "only essential", "only essential cookies",
      "continue without accepting", "do not accept", "refuse all"
    ],
    "negative",
    "phrase",
    ["cookie_accept", "cookie_overlay_accept"]
  ),
  webLex(
    "web.lex.cookie-accept",
    "cookie_accept",
    [
      "accept all", "accept all cookies", "accept cookies", "accept and continue",
      "allow all", "allow all cookies", "agree and continue", "i accept", "i agree",
      "got it", "confirm my choices", "save preferences", "save cookie preferences"
    ],
    "positive"
  ),
  webLex(
    "web.lex.cookie-overlay-reject",
    "cookie_overlay_reject",
    ["reject", "decline", "refuse", "deny"],
    "negative",
    "phrase",
    ["cookie_accept", "cookie_overlay_accept"]
  ),
  webLex(
    "web.lex.cookie-overlay-accept",
    "cookie_overlay_accept",
    ["ok", "accept", "agree", "allow"],
    "positive"
  ),
  webLex(
    "web.lex.dismiss-overlay",
    "dismiss_overlay",
    [
      "close", "close dialog", "close modal", "close popup", "close notification",
      "close toast", "close notice", "dismiss", "dismiss notification", "dismiss alert",
      "dismiss banner", "no thanks", "no, thanks", "no thank you", "not now",
      "maybe later", "skip for now", "continue shopping", "continue to site",
      "stay on site"
    ],
    "neutral"
  ),
  webLex(
    "web.lex.dismiss-control",
    "dismiss_control",
    [
      "close", "close dialog", "close modal", "close popup", "close notification",
      "close toast", "close notice", "close banner", "close overlay", "close window",
      "dismiss", "dismiss announcement", "dismiss notification", "dismiss alert",
      "dismiss banner", "dismiss notice", "no thanks", "no, thanks", "no thank you",
      "not now", "maybe later", "skip for now", "continue shopping", "continue to site",
      "stay on site"
    ],
    "neutral"
  ),
  // Kept separate from dismiss_control so bare "Continue" on checkout forms never triggers outside an overlay.
  webLex(
    "web.lex.overlay-continue",
    "overlay_continue",
    ["continue", "continue to website", "continue browsing"],
    "neutral"
  ),

  // Dynamic SPA / async loading indicators (intentionally avoids "load more" / "load content")
  webLex(
    "web.lex.loading-indicator",
    "loading_indicator",
    [
      "loading",
      "loading...",
      "please wait",
      "fetching results",
      "loading results",
      "loading data",
      "loading products",
      "loading items",
      "processing request",
      "still loading"
    ],
    "neutral"
  ),

  // Toast / snackbar notification markers
  webLex(
    "web.lex.toast-notice",
    "toast_notice",
    [
      "dismiss notification",
      "close toast",
      "notification banner",
      "status alert",
      "close notice"
    ],
    "neutral"
  ),

  // Search, filter, sort, and results landmarks
  webLex(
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
  webLex(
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
  webLex(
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
  webLex(
    "web.lex.empty-search-results",
    "empty_search_results",
    [
      "no results", "produced no results", "no matching results", "no results found",
      "0 results", "zero results", "nothing found", "no matches found",
      "no items found", "no records found", "did not match any"
    ],
    "neutral"
  ),
  webLex(
    "web.lex.widen-search-scope",
    "widen_search_scope",
    [
      "all archives", "search in all archives", "all fields", "search all fields",
      "all categories", "search all categories", "all sections", "all departments",
      "search everywhere", "all topics", "all collections", "entire catalog", "search all"
    ],
    "neutral"
  ),
  webLex(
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
  webLex(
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
  webLex(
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
  webLex(
    "web.lex.sort-control",
    "sort_control",
    [
      "sort by", "sort order", "order by", "sort results", "sort options",
      "sorted by", "sort", "order", "order results", "ordering",
      "display", "display order", "arrange", "arrange by"
    ],
    "neutral"
  ),
  webLex(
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
  webLex(
    "web.lex.sort-option-label",
    "sort_option_label",
    [
      "relevance", "best match", "most relevant", "featured", "recommended",
      "popular", "newest", "top rated", "default ranking", "top matches", "best selling"
    ],
    "neutral"
  ),
  webLex(
    "web.lex.flat-sort-tab-label",
    "flat_sort_tab_label",
    ["popular", "top rated", "featured", "best selling", "newest"],
    "neutral"
  ),
  webLex(
    "web.lex.variant-selector",
    "variant_selector",
    ["size", "color", "colour", "variant", "edition", "capacity", "finish", "style"],
    "neutral"
  ),

  // Pagination & incremental loading
  webLex(
    "web.lex.next-page",
    "next_page_control",
    [
      "next page",
      "next",
      "more",
      "page 2",
      "older",
      "older posts",
      "next results",
      "load more",
      "show more",
      "show more results",
      "more results",
      "see more results",
      "view more",
      "load older"
    ],
    "neutral"
  ),
  webLex(
    "web.lex.prev-page",
    "prev_page_control",
    ["previous page", "previous", "prev", "newer", "back to previous"],
    "neutral"
  ),
  webLex(
    "web.lex.not-next-page",
    "not_next_page",
    [
      "more filters", "more options", "more about", "more debate", "more news",
      "more stories", "more topics", "more categories", "more actions", "more settings",
      "more tools", "more links", "more ways",
      "+ 1 more", "+ 2 more", "+ 3 more", "+ 4 more", "+ 5 more",
      "+ 6 more", "+ 7 more", "+ 8 more", "+ 9 more",
      "1 more", "2 more", "3 more", "4 more", "5 more",
      "6 more", "7 more", "8 more", "9 more",
      "next video", "previous video", "next slide", "previous slide",
      "go to slide", "next photo", "next image", "next item"
    ],
    "negative",
    "phrase",
    ["next_batch", "next_page_control"]
  ),
  webLex(
    "web.lex.carousel-slide-control",
    "carousel_slide_control",
    [
      "go to slide", "next slide", "previous slide",
      "slide 1", "slide 2", "slide 3", "slide 4", "slide 5",
      "next video", "previous video", "next photo", "previous photo",
      "next image", "previous image", "carousel"
    ],
    "neutral",
    "phrase",
    ["next_batch", "next_page_control"]
  ),

  // Sorting options, navigation categories, and general card/table metadata concepts
  webLex(
    "web.lex.sort-option",
    "sort_option",
    [
      "newest",
      "newest first",
      "oldest",
      "oldest first",
      "latest",
      "most recent",
      "recent",
      "newly added",
      "newly updated",
      "recently created",
      "last updated",
      "top",
      "top rated",
      "best selling",
      "featured",
      "trending",
      "most stars",
      "stars",
      "most votes",
      "votes",
      "most points",
      "points",
      "most popular",
      "most cited",
      "best match",
      "relevance",
      "most downloads",
      "downloads",
      "submitted date",
      "submission date",
      "date submitted",
      "date posted",
      "date published",
      "date updated",
      "date added",
      "highest rated",
      "lowest price",
      "highest price",
      "price low to high",
      "price high to low",
      "alphabetical",
      "ascending",
      "descending"
    ],
    "neutral"
  ),
  webLex(
    "web.lex.nav-category",
    "nav_category",
    [
      "show",
      "new",
      "newest",
      "top",
      "best",
      "ask",
      "active",
      "popular",
      "trending",
      "list",
      "index",
      "docs",
      "documentation",
      "reference",
      "guides",
      "releases",
      "changelog",
      "browse",
      "all",
      "archive",
      "recent",
      "latest",
      "categories",
      "explore",
      "topics",
      "packages",
      "news",
      "community"
    ],
    "neutral"
  ),
  webLex(
    "web.lex.score-metric",
    "score_metric",
    ["points", "votes", "upvotes", "score", "stars", "karma"],
    "neutral"
  ),
  webLex(
    "web.lex.comment-count",
    "comment_count",
    ["comments", "replies", "answers"],
    "neutral"
  ),
  webLex(
    "web.lex.view-count",
    "view_count",
    ["views", "downloads", "installs"],
    "neutral"
  ),
  webLex(
    "web.lex.author-meta",
    "author_meta",
    ["by", "author", "posted by", "submitted by", "owner"],
    "neutral"
  ),
  webLex(
    "web.lex.date-meta",
    "date_meta",
    ["submitted", "published", "released", "updated", "created", "ago"],
    "neutral"
  ),
  webLex(
    "web.lex.version-meta",
    "version_meta",
    ["version", "release", "edition"],
    "neutral"
  ),
  webLex(
    "web.lex.tag-meta",
    "tag_meta",
    ["tags", "language", "category", "difficulty", "license", "status"],
    "neutral"
  ),
  webLex(
    "web.lex.duration-meta",
    "duration_meta",
    ["duration", "length", "runtime"],
    "neutral"
  ),

  // Navigation & tabs
  webLex(
    "web.lex.nav-home",
    "home_link",
    ["home", "homepage", "back to home", "main page"],
    "neutral"
  ),
  webLex(
    "web.lex.nav-details",
    "view_details",
    [
      "view details",
      "see details",
      "learn more",
      "find out more",
      "view item",
      "open details",
      "read more",
      "see more",
      "more info",
      "more information",
      "for more information",
      "more details",
      "what's next",
      "whats next",
      "next steps",
      "next section",
      "next chapter",
      "next topic"
    ],
    "neutral",
    "phrase",
    ["next_batch", "next_page_control"]
  ),

  // E-commerce catalog, availability, cart, and checkout
  webLex(
    "web.lex.add-to-cart",
    "add_to_cart",
    [
      "add to cart",
      "add to bag",
      "add to basket",
      "add item",
      "buy now",
      "add to trolley"
    ],
    "positive"
  ),
  webLex(
    "web.lex.view-cart",
    "cart_view",
    [
      "shopping cart",
      "your cart",
      "view cart",
      "my bag",
      "shopping bag",
      "view bag",
      "your basket",
      "cart summary",
      "basket summary"
    ],
    "neutral"
  ),
  webLex(
    "web.lex.proceed-checkout",
    "proceed_checkout",
    [
      "proceed to checkout",
      "go to checkout",
      "checkout",
      "continue to checkout",
      "review cart",
      "review bag",
      "review order",
      "review and pay",
      "begin checkout"
    ],
    "positive"
  ),
  webLex(
    "web.lex.confirm-order",
    "confirm_order",
    [
      "place order",
      "place your order",
      "confirm order",
      "confirm and pay",
      "confirm and charge",
      "confirm & charge",
      "charge card",
      "charge now",
      "pay and confirm",
      "authorize payment",
      "authorise payment",
      "complete purchase",
      "complete order",
      "finalize purchase",
      "submit order",
      "pay now"
    ],
    "positive"
  ),
  webLex(
    "web.lex.remove-from-cart",
    "remove_from_cart",
    ["remove", "remove item", "remove from cart", "empty cart", "delete item"],
    "negative"
  ),
  webLex(
    "web.lex.order-confirmed",
    "order_confirmed",
    [
      "order confirmed",
      "order placed",
      "thank you for your order",
      "purchase complete",
      "confirmation number",
      "receipt sent"
    ],
    "positive"
  ),
  webLex(
    "web.lex.in-stock",
    "available",
    ["in stock", "available", "available now", "ready to ship", "ships today"],
    "positive",
    "phrase",
    ["unavailable"]
  ),
  webLex(
    "web.lex.out-of-stock",
    "available",
    ["out of stock", "sold out", "currently unavailable", "unavailable", "backordered"],
    "negative",
    "phrase",
    ["available"]
  ),

  // Forms, validation & recovery
  webLex(
    "web.lex.submit-form",
    "submit_form",
    [
      "submit",
      "save",
      "save changes",
      "send form",
      "confirm",
      "create account",
      "sign up",
      "register",
      "send message",
      "continue"
    ],
    "positive"
  ),
  webLex(
    "web.lex.form-submitted",
    "form_submitted",
    [
      "form submitted",
      "successfully submitted",
      "submission received",
      "thank you for submitting",
      "changes saved",
      "saved successfully",
      "request received"
    ],
    "positive"
  ),
  webLex(
    "web.lex.validation-error",
    "validation_error",
    [
      "is required",
      "field is required",
      "please enter a valid",
      "invalid email",
      "invalid format",
      "must not be empty",
      "fix the errors",
      "validation error",
      "required field"
    ],
    "negative"
  ),
  webLex(
    "web.lex.cancel-action",
    "cancel_action",
    ["cancel", "discard changes", "go back", "never mind"],
    "neutral"
  ),

  // Auth / login detour detection (bare "sign in" / "log in" excluded so header nav links never trip auth gates)
  webLex(
    "web.lex.auth-gate",
    "auth_gate_prompt",
    [
      "login required",
      "sign in required",
      "sign in to continue",
      "sign in to your account",
      "please sign in",
      "please log in",
      "authentication required",
      "verify your identity",
      "enter verification code",
      "two-factor authentication"
    ],
    "neutral"
  ),
  webLex(
    "web.lex.login-submit",
    "login_submit",
    ["sign in", "log in", "login", "continue to account", "verify"],
    "neutral"
  ),
  webLex(
    "web.lex.signup-link",
    "signup_link",
    ["get started", "create account", "sign up", "register now"],
    "positive"
  ),
  webLex(
    "web.lex.signup-view",
    "signup_view",
    ["create your account", "create account", "create an account", "sign up", "register account"],
    "positive"
  ),

  // Tables, lists & downloads
  webLex(
    "web.lex.export-data",
    "export_data",
    ["export", "export csv", "download csv", "download report", "download"],
    "neutral"
  ),

  // Lasting / destructive safety cues
  webLex(
    "web.lex.delete-permanent",
    "delete_permanent",
    [
      "delete permanently",
      "delete account",
      "permanently remove",
      "permanently delete",
      "erase all",
      "erase all data",
      "terminate account",
      "close account permanently",
      "cancel subscription"
    ],
    "negative"
  ),
  webLex(
    "web.lex.publish-content",
    "publish_content",
    ["publish", "publish now", "post publicly", "broadcast"],
    "neutral"
  )
];
