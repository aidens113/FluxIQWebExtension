// The published page's version. `.v3` followed the structured packet's `.v2`
// (`../sanitize.ts`): what left the domain for a model became one string of
// lines, `page`. `.v4` (t1036) carries the same lines keyed, as `pageView`, so
// Core can deliver the lines that changed. `.v5` (t1103) is the lean current
// view Core delivers whole at each decision (`./lean/`): a retained capture's
// `SOURCE` line, a long repeated list shortened to a token-sized range with a
// `LIST` line saying how many captured records it holds, and the view's own
// estimated-token `preview`. A reader of any can tell which it holds.

/** The schema of a page as a model is shown it (t223, keyed since t1036, the lean current view since t1103). */
export const WEB_LLM_PAGE_SCHEMA_VERSION = "web-llm-page.v5" as const;
