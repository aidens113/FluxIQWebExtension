// Confirmed hard anti-bot walled domains observed during real-Chrome lab runs
// (iter16: lab100-b1-iter16.json, lab100-b2-iter16.json, lab100-b5-iter16.json, lab100-b6-iter16.json;
//  iter17: lab100-b5-iter17.json).
// Standing policy: never bypass CAPTCHAs or hard WAF/bot walls; blacklist confirmed
// bot-walled domains here and replace them in active batches with real, unblocked public websites.

export const ANTIBOT_BLACKLIST_ENTRIES = Object.freeze([
  // Batch 1 (1 confirmed hard bot-walled domain replaced 1-for-1 in dev-tech.mjs)
  Object.freeze({
    host: "npmjs.com",
    sourceBatch: 1,
    previousTaskId: "b1-npm-schema-validation-sort",
    blockType: "Cloudflare / captcha challenge",
    reason: "Served title='Just a moment...'; Extension detected captcha (person_only) on initial load in iter16 Batch 1.",
    replaced: true,
    replacementTaskId: "b1-nuget-validation-sort",
    replacementHost: "nuget.org"
  }),

  // Batch 2 (7 confirmed hard bot-walled domains replaced 1-for-1 in science-gov.mjs)
  Object.freeze({
    host: "europepmc.org",
    sourceBatch: 2,
    previousTaskId: "b2-europepmc-mrna",
    blockType: "Cloudflare challenge platform",
    reason: "Blocked with cf_challenge_platform(status=200) on initial load in iter16 Batch 2.",
    replaced: true,
    replacementTaskId: "b2-pmc-mrna-vaccine",
    replacementHost: "pmc.ncbi.nlm.nih.gov"
  }),
  Object.freeze({
    host: "doaj.org",
    sourceBatch: 2,
    previousTaskId: "b2-doaj-open-journals",
    blockType: "Cloudflare / captcha challenge",
    reason: "Served title='Just a moment...'; Extension detected captcha (person_only) on initial load in iter16 Batch 2.",
    replaced: true,
    replacementTaskId: "b2-medlineplus-healthtopics-drilldown",
    replacementHost: "medlineplus.gov"
  }),
  Object.freeze({
    host: "cds.cern.ch",
    sourceBatch: 2,
    previousTaskId: "b2-cern-cds-higgs",
    blockType: "Mid-run captcha challenge (person_only)",
    reason: "Mid-run anti-bot wall: Extension detected captcha (person_only) in iter16 Batch 2.",
    replaced: true,
    replacementTaskId: "b2-osti-fusion-energy",
    replacementHost: "osti.gov"
  }),
  Object.freeze({
    host: "britannica.com",
    sourceBatch: 2,
    previousTaskId: "b2-britannica-renaissance",
    blockType: "Cloudflare / captcha challenge",
    reason: "Served title='Just a moment...'; Extension detected captcha (person_only) on initial load in iter16 Batch 2.",
    replaced: true,
    replacementTaskId: "b2-newworldencyclopedia-renaissance",
    replacementHost: "newworldencyclopedia.org"
  }),
  Object.freeze({
    host: "congress.gov",
    sourceBatch: 2,
    previousTaskId: "b2-congress-ai-legislation",
    blockType: "Cloudflare / captcha challenge",
    reason: "Served title='Just a moment...'; Extension detected captcha (person_only) on initial load in iter16 Batch 2.",
    replaced: true,
    replacementTaskId: "b2-legislation-uk-climate",
    replacementHost: "legislation.gov.uk"
  }),
  Object.freeze({
    host: "federalregister.gov",
    sourceBatch: 2,
    previousTaskId: "b2-federalregister-energy",
    blockType: "Request Access bot wall",
    reason: "Redirected to unblock.federalregister.gov (title='Federal Register :: Request Access'); Extension detected captcha (person_only) in iter16 Batch 2.",
    replaced: true,
    replacementTaskId: "b2-courtlistener-patent-opinions",
    replacementHost: "courtlistener.com"
  }),
  Object.freeze({
    host: "data.worldbank.org",
    sourceBatch: 2,
    previousTaskId: "b2-worldbank-climate-drilldown",
    blockType: "Cloudflare / captcha challenge",
    reason: "Served title='Just a moment...'; Extension detected captcha (person_only) on initial load in iter16 Batch 2.",
    replaced: true,
    replacementTaskId: "b2-datagovuk-climate-datasets",
    replacementHost: "data.gov.uk"
  }),

  // Batch 5 (21 confirmed hard bot-walled domains replaced 1-for-1 in ecommerce-consumer.mjs)
  Object.freeze({
    host: "ebay.com",
    sourceBatch: 5,
    previousTaskId: "b5-ebay-keyboards-sort",
    blockType: "Bot-block Error Page",
    reason: "Served title='Error Page | eBay' with 6 nodes and 0 actionable controls.",
    replaced: true
  }),
  Object.freeze({
    host: "bhphotovideo.com",
    sourceBatch: 5,
    previousTaskId: "b5-bhphoto-camera-sort",
    blockType: "PerimeterX / captcha challenge",
    reason: "Extension detected captcha (person_only) on initial load.",
    replaced: true
  }),
  Object.freeze({
    host: "microcenter.com",
    sourceBatch: 5,
    previousTaskId: "b5-microcenter-gpu-search",
    blockType: "Cloudflare / captcha challenge",
    reason: "Extension detected captcha (person_only) on initial load.",
    replaced: true
  }),
  Object.freeze({
    host: "rei.com",
    sourceBatch: 5,
    previousTaskId: "b5-rei-tent-sort",
    blockType: "ERR_HTTP2_PROTOCOL_ERROR",
    reason: "Akamai HTTP/2 bot rejection: page.goto failed with net::ERR_HTTP2_PROTOCOL_ERROR.",
    replaced: true
  }),
  Object.freeze({
    host: "sweetwater.com",
    sourceBatch: 5,
    previousTaskId: "b5-sweetwater-interface-sort",
    blockType: "Captcha challenge (person_only)",
    reason: "Extension detected captcha (person_only) on initial load.",
    replaced: true
  }),
  Object.freeze({
    host: "digikey.com",
    sourceBatch: 5,
    previousTaskId: "b5-digikey-esp32-search",
    blockType: "Captcha challenge (person_only)",
    reason: "Extension detected captcha (person_only) on initial load.",
    replaced: true
  }),
  Object.freeze({
    host: "target.com",
    sourceBatch: 5,
    previousTaskId: "b5-target-coffee-sort",
    blockType: "Anti-bot client block",
    reason: "Served title='Application error: a client-side exception has occurred' (1 node, 0 controls).",
    replaced: true
  }),
  Object.freeze({
    host: "homedepot.com",
    sourceBatch: 5,
    previousTaskId: "b5-homedepot-drill-sort",
    blockType: "Akamai mid-search bot wall",
    reason: "Akamai WAF blocked catalog search results after query entry, leaving 8 non-product options.",
    replaced: true
  }),
  Object.freeze({
    host: "walmart.com",
    sourceBatch: 5,
    previousTaskId: "b5-walmart-airfryer-sort",
    blockType: "PerimeterX / Akamai bot wall",
    reason: "Blocked with 0 DOM nodes and pending-navigation bot challenge redirect.",
    replaced: true
  }),
  Object.freeze({
    host: "etsy.com",
    sourceBatch: 5,
    previousTaskId: "b5-etsy-wallet-sort",
    blockType: "DataDome / captcha challenge",
    reason: "Extension detected captcha (person_only) on initial load.",
    replaced: true
  }),
  Object.freeze({
    host: "sephora.com",
    sourceBatch: 5,
    previousTaskId: "b5-sephora-sunscreen-sort",
    blockType: "Access Denied",
    reason: "Akamai WAF returned title='Access Denied'.",
    replaced: true
  }),
  Object.freeze({
    host: "chewy.com",
    sourceBatch: 5,
    previousTaskId: "b5-chewy-dogbed-sort",
    blockType: "WAF 403 block",
    reason: "Served title='403 error - No treats beyond this point - Chewy' (13 nodes).",
    replaced: true
  }),
  Object.freeze({
    host: "autotrader.com",
    sourceBatch: 5,
    previousTaskId: "b5-autotrader-civic-sort",
    blockType: "Akamai / bot-block page",
    reason: "Served 'We're sorry for any inconvenience, but the site is currently unavailable.' (5 nodes).",
    replaced: true
  }),
  Object.freeze({
    host: "cars.com",
    sourceBatch: 5,
    previousTaskId: "b5-cars-camry-browse",
    blockType: "Cloudflare 403",
    reason: "title='Attention Required! | Cloudflare'; interstitial 'Sorry, you have been blocked'.",
    replaced: true
  }),
  Object.freeze({
    host: "redfin.com",
    sourceBatch: 5,
    previousTaskId: "b5-redfin-seattle-homes",
    blockType: "Anti-bot IP/UA block",
    reason: "Served 'terms of usage' / techsupport@redfin.com Client IP & User-Agent block page.",
    replaced: true
  }),
  Object.freeze({
    host: "goodreads.com",
    sourceBatch: 5,
    previousTaskId: "b5-goodreads-scifi-search",
    blockType: "AWS WAF / empty bot block",
    reason: "Returned empty document with 0 DOM nodes and 0 actionable controls.",
    replaced: true
  }),
  Object.freeze({
    host: "allrecipes.com",
    sourceBatch: 5,
    previousTaskId: "b5-allrecipes-curry-search",
    blockType: "Cloudflare 403",
    reason: "title='Just a moment...'; cf_challenge_platform(status=403).",
    replaced: true
  }),
  Object.freeze({
    host: "imdb.com",
    sourceBatch: 5,
    previousTaskId: "b5-imdb-top250-2000s",
    blockType: "AWS WAF 403 Forbidden",
    reason: "Served bare <h1>403 Forbidden</h1> page (1 node, 0 controls).",
    replaced: true
  }),
  Object.freeze({
    host: "trustpilot.com",
    sourceBatch: 5,
    previousTaskId: "b5-trustpilot-electronics",
    blockType: "Trustpilot bot-block JSON",
    reason: "Returned single-node bot-block response (nodeCount=1, 0 actionable controls).",
    replaced: true
  }),
  Object.freeze({
    host: "producthunt.com",
    sourceBatch: 5,
    previousTaskId: "b5-producthunt-today",
    blockType: "Cloudflare / captcha challenge",
    reason: "Extension detected captcha (person_only) on initial load.",
    replaced: true
  }),
  Object.freeze({
    host: "smittenkitchen.com",
    sourceBatch: 5,
    previousTaskId: "b5-smittenkitchen-pasta-search",
    blockType: "Browser check / captcha challenge",
    reason: "Served title='Checking your browser...'; Extension detected captcha (person_only) on initial load in iter17 Batch 5.",
    replaced: true,
    replacementTaskId: "b5-skinnytaste-pasta-search",
    replacementHost: "skinnytaste.com"
  }),

  // Batch 6 (11 confirmed hard bot-walled domains replaced 1-for-1 in stress-gauntlet.mjs)
  Object.freeze({
    host: "lowes.com",
    sourceBatch: 6,
    previousTaskId: "b6-lowes-drills-2p-compound",
    blockType: "Access Denied",
    reason: "Mid-run Akamai anti-bot wall: title='Access Denied'.",
    replaced: true
  }),
  Object.freeze({
    host: "wayfair.com",
    sourceBatch: 6,
    previousTaskId: "b6-wayfair-chairs-2p-compound",
    blockType: "PerimeterX / captcha challenge",
    reason: "Extension detected captcha (person_only) on initial load.",
    replaced: true
  }),
  Object.freeze({
    host: "zappos.com",
    sourceBatch: 6,
    previousTaskId: "b6-zappos-trail-shoes-2p-compound",
    blockType: "Anti-bot error wall",
    reason: "Served 'Oh No!' + 'Reload page' bot block page (5 nodes).",
    replaced: true
  }),
  Object.freeze({
    host: "nordstrom.com",
    sourceBatch: 6,
    previousTaskId: "b6-nordstrom-backpacks-2p-compound",
    blockType: "PerimeterX / Akamai bot wall",
    reason: "Served <h1>We've noticed some unusual activity</h1> block screen (7 nodes).",
    replaced: true
  }),
  Object.freeze({
    host: "reverb.com",
    sourceBatch: 6,
    previousTaskId: "b6-reverb-synths-drilldown",
    blockType: "Cloudflare / captcha challenge",
    reason: "Extension detected captcha (person_only) on initial load.",
    replaced: true
  }),
  Object.freeze({
    host: "patagonia.com",
    sourceBatch: 6,
    previousTaskId: "b6-patagonia-jackets-drilldown",
    blockType: "Akamai bot-block wall",
    reason: "Served 'We're working on it.' bot-block placeholder page (11 nodes).",
    replaced: true
  }),
  Object.freeze({
    host: "williams-sonoma.com",
    sourceBatch: 6,
    previousTaskId: "b6-williamssonoma-espresso-drilldown",
    blockType: "Access Denied",
    reason: "Served title='Williams-Sonoma: 403 - Restricted Access' (2 nodes).",
    replaced: true
  }),
  Object.freeze({
    host: "adidas.com",
    sourceBatch: 6,
    previousTaskId: "b6-adidas-sneakers-negation-2p",
    blockType: "Akamai Access Denied",
    reason: "Served 'Unfortunately we are unable to give you access to our site at this time.' (11 nodes).",
    replaced: true
  }),
  Object.freeze({
    host: "crateandbarrel.com",
    sourceBatch: 6,
    previousTaskId: "b6-crateandbarrel-dining-negation-2p",
    blockType: "Access Denied",
    reason: "Akamai WAF returned title='Access Denied'.",
    replaced: true
  }),
  Object.freeze({
    host: "pcpartpicker.com",
    sourceBatch: 6,
    previousTaskId: "b6-pcpartpicker-gpus-table-2p",
    blockType: "Cloudflare / captcha challenge",
    reason: "Extension detected captcha (person_only) on initial load.",
    replaced: true
  }),
  Object.freeze({
    host: "gsmarena.com",
    sourceBatch: 6,
    previousTaskId: "b6-gsmarena-galaxy-specs-drilldown",
    blockType: "Captcha challenge (person_only)",
    reason: "Mid-run anti-bot wall: Extension detected captcha (person_only).",
    replaced: true
  })
]);

export const ANTIBOT_BLACKLIST_HOSTS = Object.freeze(ANTIBOT_BLACKLIST_ENTRIES.map((entry) => entry.host));

export const ANTIBOT_BLACKLIST_BY_HOST = Object.freeze(
  Object.fromEntries(ANTIBOT_BLACKLIST_ENTRIES.map((entry) => [entry.host, entry]))
);

export function normalizeBlacklistHost(urlOrHost) {
  const raw = String(urlOrHost ?? "").trim();
  if (!raw) return "";
  try {
    const host = raw.includes("://") ? new URL(raw).hostname : raw;
    return host.toLowerCase().replace(/^www\./, "");
  } catch {
    return raw.toLowerCase().replace(/^www\./, "");
  }
}

export function isAntibotBlacklisted(urlOrHost) {
  const host = normalizeBlacklistHost(urlOrHost);
  if (!host) return false;
  if (Object.hasOwn(ANTIBOT_BLACKLIST_BY_HOST, host)) return true;
  return ANTIBOT_BLACKLIST_HOSTS.some((blocked) => host.endsWith(`.${blocked}`));
}
