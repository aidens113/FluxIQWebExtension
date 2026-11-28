# Phase 1b: lean page input measurements

Measured 2026-11-28, provider-free, against the same eight public sites as phase 1. Product code and Core were not changed.

**Recommendation: show 10 records per repeated list initially, with explicit counts and a request for more.** Eldorado is about 6.3k estimated tokens at 10 records, versus 8.4k with every captured record. The largest page here is IKEA, about 22.4k at 10 records and 26.1k without list shortening. All eight unlimited lean views are below 30k estimated tokens. These are page inputs alone, without the model's instructions, history, tools or output.

**Token caveat:** no local `@anthropic-ai/tokenizer`, `tiktoken`, `js-tiktoken` or `gpt-tokenizer` was found in this worktree's dependency graph; no tokenizer-named package was present in its pnpm store directory. Every token figure below is **characters / 3.5, rounded up**, not an actual tokenizer count. At 3 characters per token the figures would be 17% higher. No price or model latency claim is made.

| Page | No list shortening: chars / estimated tokens | First 5: chars / estimated tokens | First 10: chars / estimated tokens |
| --- | ---: | ---: | ---: |
| Eldorado OSRS accounts | 29,438 / 8,411 | 19,424 / 5,550 | 22,087 / 6,311 |
| IKEA sofas | 91,375 / 26,108 | 58,721 / 16,778 | 78,440 / 22,412 |
| Nike men's shoes | 59,049 / 16,872 | 46,006 / 13,145 | 53,422 / 15,264 |
| BBC News | 21,767 / 6,220 | 20,965 / 5,990 | 21,767 / 6,220 |
| Remote OK | 52,533 / 15,010 | 20,361 / 5,818 | 24,713 / 7,061 |
| discuss.python.org latest | 38,880 / 11,109 | 8,310 / 2,375 | 14,192 / 4,055 |
| Hacker News | 24,477 / 6,994 | 5,403 / 1,544 | 9,261 / 2,646 |
| Lobsters | 29,125 / 8,322 | 6,287 / 1,797 | 12,399 / 3,543 |

The large reduction from phase 1 comes mainly from removing non-visible DOM, code, decorative data and layout wrappers. It is not mainly the list limit. Eldorado still has all captured records at 8.4k estimated tokens; phase 1's V3 was about 79k. This new view is a different projection, rather than an optimized serialization of every original attribute and hidden element.

**Estimated token categories at first 10**, in thousands. Categories are disjoint; small rounding differences are expected. Text includes text within controls. Controls counts control attributes and values; semantics counts attributes on other elements, including accessible names and image alt text. Structure counts tags, handles, indentation and line breaks. URLs count shortened targets. Notices include the initial instruction and per-list counts.

| Page | Text | Control attributes and values | URLs | Semantic attributes | Structure | List notices |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Eldorado | 2.36k | 0.85k | 0.70k | 0.78k | 1.56k | 0.05k |
| IKEA | 5.12k | 4.61k | 4.93k | 2.90k | 4.78k | 0.08k |
| Nike | 1.46k | 1.61k | 5.93k | 2.71k | 3.49k | 0.06k |
| BBC | 2.32k | 0.14k | 1.15k | 0.85k | 1.71k | 0.04k |
| Remote OK | 0.97k | 0.55k | 1.69k | 1.76k | 2.05k | 0.05k |
| Python forum | 0.25k | 0.57k | 0.92k | 0.97k | 1.29k | 0.05k |
| Hacker News | 0.34k | 0.01k | 0.76k | 0.12k | 1.36k | 0.05k |
| Lobsters | 0.41k | 0.42k | 1.31k | 0.19k | 1.16k | 0.05k |

**What was captured and retained.** The capture traverses the body DOM in document order after JavaScript ran. Offscreen content stays. `display:none` and zero-opacity subtrees are excluded. A `visibility:hidden` or `collapse` element's own text is excluded, but its descendants are traversed so an explicitly visible child survives. Script, style, template and noscript bodies, hidden inputs, image payloads, CSS classes, styles, data attributes and SVG geometry are absent from the model projection. SVG text and actionable descendants remain. Semantic containers keep nesting; data-free layout wrappers collapse. Links, buttons, inputs, explicit interactive roles, tab stops, inline interaction handlers and editable elements retain handles. Current input/select values and checked/selected states are read from DOM properties.

URL credentials, fragments, tracking parameters and parameters named like secrets are removed. Long targets retain a short form, at most 100 characters after shortening. Full targets remain in the ignored capture. Passwords and input identities resembling credentials, tokens, card details or one-time codes have their values replaced by `[redacted]`. No login, typing, consent click, posting, purchasing or other site action was performed.

Every unlimited result was compared against the captured tree's text-fragment multiset and explicit control handles. **All eight retained 100% of those text fragments and controls.** Every shortened variant was also checked for missing controls outside detected record groups: **zero on every page at both limits.** Controls within omitted records are omitted with the record and covered by its expansion notice.

| Page | Captured text fragments / unlimited emitted | Controls: unlimited / first 10 | Groups shown / captured at first 10 | Missing controls outside groups |
| --- | ---: | ---: | --- | ---: |
| Eldorado | 253 / 253 | 103 / 89 | 10 / 24 | 0 |
| IKEA | 752 / 752 | 480 / 416 | 8 / 8; 10 / 15; 9 / 9 | 0 |
| Nike | 289 / 289 | 448 / 405 | 10 / 13; 10 / 10 | 0 |
| BBC | 212 / 212 | 125 / 125 | 10 / 10 | 0 |
| Remote OK | 420 / 420 | 315 / 150 | 10 / 44 | 0 |
| Python forum | 175 / 175 | 260 / 94 | 10 / 30 | 0 |
| Hacker News | 362 / 362 | 200 / 80 | 10 / 30 | 0 |
| Lobsters | 347 / 347 | 273 / 116 | 10 / 25 | 0 |

**Grouping is generic structural inference.** It finds contiguous sibling patterns of one to four elements repeated at least six times. Equal shallow structure or the same sibling-root CSS class set can establish a match; classes are used only for grouping and never sent. A candidate needs several text fragments and content outside button/input-only structures. Navigation, headers, footers, menu/tool/tab bars, standalone controls and button-only filter collections are excluded. A three-row story pattern can stay one record. An interrupting element splits a group: IKEA's main cards are conservatively split into groups of 8 and 15 around an intervening card. No site names, product selectors, task wording or per-site exceptions appear in the grouping code.

Each group reports captured and shown counts, and omitted records have a `request more listN` notice. The initial instruction tells the model to use the data already shown first. This is a measurement of that representation; a working product expansion request has not been implemented here. Structural similarity can still group unrelated content or miss irregular records. This sample demonstrates sizes and explicit omission accounting, not universal list classification or model task success.

**Browser and page conditions.** Playwright 1.51.1, bundled Chromium 134.0.6998.35 (build 1161), headless, 1534 by 945 viewport. Each page used a newly created anonymous persistent profile, deleted after closing. The final runner uses `mkdtemp` so repeating a run name cannot reuse a profile left by an interrupted run. Navigation waited for `domcontentloaded`, then `load` and `networkidle` for up to 12 seconds each, then four more seconds. IKEA and BBC did not reach `networkidle`; their settled DOM and screenshot were captured anyway. No scrolling was performed, so lazy or virtualized content absent from the DOM is not counted.

Exact public targets were:

- `https://www.eldorado.gg/osrs-accounts-for-sale/a/10-1-0`
- `https://www.ikea.com/us/en/cat/sofas-fu003/`
- `https://www.nike.com/w/mens-shoes-nik1zy7ok`
- `https://www.bbc.com/news`
- `https://remoteok.com/`
- `https://discuss.python.org/latest`
- `https://news.ycombinator.com/`
- `https://lobste.rs/`

The phase 1 report did not retain exact URLs or its script. These are matching public listings rather than proven byte-identical visits. Eldorado's 2,196 original elements match phase 1; news, offers, ads and site responses can change between visits. The run reproduced all eight sites without a bot challenge or access-denied page: all eight top-level responses were HTTP 200 and their screenshots were inspected. IKEA and Nike showed cookie UI; Remote OK showed a premium modal; BBC showed advertising and subscription UI. These stayed in the captured view. Underlying CSS-visible content is retained even when an overlay occludes it. No bypass was attempted. Blocked sites from phase 1 were not revisited.

Open shadow roots and assigned slot content are traversed; same-origin iframe bodies are traversed. This sample had **zero open shadow roots**, **one accessible BBC iframe**, and **one BBC iframe whose contents were inaccessible or unloaded**. The latter remains as an explicit unavailable-frame line. Closed shadow roots, cross-origin frame contents, canvas/image text, CSS generated content and content not yet present in DOM are not measured. Unannotated JavaScript event listeners are not introspected; the control inventory covers native controls and explicit DOM interaction semantics. The 100% retention check proves projection fidelity to the captured DOM representation, not full visual or accessibility-tree coverage.

**Artifacts and validation.** Source is in `scripts/page-input-measure/`; raw captures, screenshots, all three projections and numeric metrics are only in git-ignored `test-runs/page-input-measure/phase1b-reviewed-2026-11-28/`. The report contains aggregate measurements and public target URLs only. No provider calls were made, and no panel or Lab task was launched.

- `node scripts/page-input-measure/run.mjs --run phase1b-reviewed-2026-11-28` -> eight real pages captured, all HTTP 200, zero model calls. The serializer was then refined and replayed on the same immutable captures so the three limits share identical source data.
- `node scripts/page-input-measure/replay.mjs phase1b-reviewed-2026-11-28` -> eight pages remeasured with final serializer; unlimited text/control coverage exact on all eight; no controls outside detected records omitted.
- `node --test scripts/page-input-measure/tests/*.test.mjs` -> 17 tests passed, zero failures. Tests cover nesting, current values, counts, outside-list controls, multi-element records, variable card structures, dynamic classes, control-only filter exclusions, URL shortening and redaction, SVG text/actions, visible descendants of hidden parents, slots, accessible/inaccessible frames and failed-coverage detection. DOM stand-ins keep these unit tests browser-free.
- `node --test scripts/page-input-measure/tests/*.test.mjs scripts/structure-audit/rules/tests/statement-packing.test.mjs` -> final frozen source: 31 tests passed, zero failures (17 measurement tests plus 14 structure-rule tests).
- `node scripts/page-input-measure/run.mjs --run phase1b-runner-smoke-2026-11-28 --pages hackernews` -> final runner with `mkdtemp` and shared measurement function completed on a real page, HTTP 200, zero model calls, profile removed. The report tables use the earlier immutable eight-page capture rather than mixing visits.
- `node scripts/structure-audit.mjs` -> `structure-audit: passed (265 warning(s), 580 baselined).` Existing advisory warnings remain; no new violation.
- `git check-ignore -- test-runs/page-input-measure/phase1b-reviewed-2026-11-28/eldorado/capture.json test-runs/page-input-measure/phase1b-reviewed-2026-11-28/eldorado/page.png` -> both paths ignored.

During the first exploratory run, Chromium's briefly retained Windows log handle caused profile deletion to raise `EBUSY` after Python was captured. The runner now saves results before cleanup, retries that transient filesystem condition and reports a retained ignored profile if deletion still fails; the reviewed eight-page run completed. The one leftover exploratory profile was subsequently removed after checking its resolved path stayed under the ignored measurement directory. An initial structure check also found packed statements in the new scripts; those lines were expanded and the final audit passed.

**Not verified:** real tokenizer counts, model decision quality, model/API latency, four-attempt Flow continuation, real extension handles/replay, list-expansion execution and cross-origin/closed-shadow content. These were outside a read-only size probe. Repository full suites and extension/domain compilation were not run for independent Node measurement tooling; the lead owns integration checks.

Lead verification: 17 measurement tests passed; replaying the eight saved captures reproduced every table count and passed coverage assertions. Lead inspected the Eldorado screenshot. The final runner also returns a nonzero exit code if any page capture fails, while retaining partial results. Durable evidence was copied to `C:/Users/osrs_/FluxStuff/fxwork/recorded-evidence/t1102-phase1b/phase1b-reviewed-2026-11-28/` before task cleanup (eight capture files).
