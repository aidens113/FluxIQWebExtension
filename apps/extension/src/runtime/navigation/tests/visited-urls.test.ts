import assert from "node:assert/strict";
import { test } from "node:test";
import type { EnvironmentView } from "../../../shared/protocol";
import {
  forgetTabVisitedUrls,
  recordTabVisitedUrl,
  visitedUrlsForTab,
  withTabVisitedContext
} from "../visited-urls";

test("recordTabVisitedUrl tracks safe http(s) URLs per tab, screens secrets, and strips current URL from view.context.visited", (t) => {
  const tabId = 901;
  t.after(() => forgetTabVisitedUrls(tabId));

  recordTabVisitedUrl(tabId, "https://arxiv.org/search/?query=agents&token=secret123#frag");
  recordTabVisitedUrl(tabId, "chrome://extensions");
  recordTabVisitedUrl(tabId, "https://arxiv.org/abs/2501.00001");

  const searchView: EnvironmentView = {
    settled: true,
    context: { url: "https://arxiv.org/abs/2501.00001" },
    nodes: [{ ref: "0:h1", attributes: { kind: "heading", text: "Paper" } }]
  };

  const enriched = withTabVisitedContext(tabId, searchView);
  assert.ok(enriched?.context?.visited);
  assert.equal(enriched?.context?.visited, "https://arxiv.org/search/?query=agents&token=%28withheld%29");

  // Single-page session keeps context untouched (no visited field added).
  const singleTab = 902;
  t.after(() => forgetTabVisitedUrls(singleTab));
  const firstView = withTabVisitedContext(singleTab, {
    settled: true,
    context: { url: "https://example.test/" },
    nodes: []
  });
  assert.equal(firstView?.context?.visited, undefined);
  assert.deepEqual(visitedUrlsForTab(singleTab, "https://example.test/"), []);
});
