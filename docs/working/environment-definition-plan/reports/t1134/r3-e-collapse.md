# r3-e-collapse: a collapsed run is found in real lists (F1)

## Outcome

See "Commands run" for what is proven. All eight first views stand within 20,000 (ikea 19,662, from 23,052) and only
ikea's product list is cut, where 23 runs (menus, filters, pairs) were cut before. Rendering ikea takes 0.15 to 0.22 s,
from 8 to 9 s on the same loaded machine.

## What changed and why

In `C/runtime/environment-nodes/view/`: changed `build-entries`, `entry`, `fit`, `layout`, `render`, `run`, `session`;
new `shape.ts`, `runs/` (`runs-of`, `record-width`), `plan/` (`entries`, `planned`, `size`, `run-line`, `line-bytes`),
`tests/collapse.test.ts`, `runs/tests/runs-of.test.ts`; one case of `tests/build-entries.test.ts` rewritten. Not touched:
`line-text.ts`, contracts, the proof.

- **Shape (the root cause).** A shape was the names a node shows plus its children's shapes, so one badge made two cards
  two kinds, and a `link` and a `button` showing the same names were one kind. Now it is the node's kind, the bare word its
  line begins with (its value of the table's first shown `value` attribute, whatever it is called), and its actions. A node
  with no kind is told by the names it shows. Words, flags, states, references and what is beneath are no part of it.
- **A record of several siblings** (`runs/`): siblings of different shapes repeating in one order (a term and its meaning),
  or siblings of one shape each more like the one n places on than any nearer one, by the parts directly beneath them (a
  hackernews story: title row, details row), 1 in 10 allowed to be odd. `total`, `shown` and `core.show_more`'s indexes count
  records, and a cut never falls inside one. A wrong guess only moves a cut; nothing is lost. `EnvironmentViewRun` gains
  `records`; `nodes` stays, flat.
- **Fit** (`fit.ts`): all runs are cut to one length, the greatest that fits (binary search). Length is the text of a run's
  own records without the runs inside them, not the count of members: by count (measured) ikea cut its filter buttons (8 of
  13) and footer links (7 of 15) beside its 15 cards, by text only the cards; and a list of lists keeps naming its lists.
  A run is cut only where its line is shorter than what it stands for. What is left goes back one record at a time, the
  shortest run first, until no cut run can show one more.
- **No repeated renders**: `plan/` writes each line once and sums bytes; `layout.ts` only picks lines. The full view is the
  same plan with the ordinary view's counts settled, and only its hidden runs cut.

## The eight pages

Whole views are byte for byte what they were (diffed, all eight). Missing counts: see "Commands run". First view, estimated
tokens (allowance 20,000):

| page | before | after | collapsed before | collapsed after |
|---|---|---|---|---|
| bbc | 6722 | 6722 | none | none |
| eldorado | 7481 | 7481 | none | none |
| hackernews | 6648 | 6648 | none | none |
| ikea | **23052** | 19662 | 23 runs at 1 | 2 runs |
| lobsters | 8952 | 8952 | none | none |
| nike | 15588 | 15588 | none | none |
| python | 11143 | 11143 | none | none |
| remoteok | 14331 | 14331 | none | none |

Every change in what a first view shows (ikea only):

- Product cards: 23 of 23 before, now 7 of 8 and 7 of 15 (an advert stands between the two stretches and stays).
- Shown whole again, each 1 before: the products menu (5), two product category lists (6, 8), both filter lists (13, 13), the
  gallery (9), five text pairs, an item pair, its 4 links, the category links (15), the link lists (6, 8, 13, 6, 5, 3, 3), the
  payment marks (13) and an `li` pair.

| page, allowance | before | after |
|---|---|---|
| hackernews 3000 | 6511, only its two link menus at 1 of 8 | 2966, stories 12 of 30 (two rows each) |
| hackernews 4000 | 6511, the same | 3939, stories 17 of 30 |
| hackernews 5000 | 6511, the same | 4993, stories 22 of 30 |
| eldorado 3000 | 2980: field 3/7, button 3/14, item 3/24, link 2/4, text 2/5 2/4 2/9 2/10, link 3/6 4/18 | 2999: item 1/24, text 2/3 3/4 6/9 6/10, heading with text 1/3, link 9/25 |
| eldorado 4000 | 3948: field 3/7, button 3/14, item 5/24, text 4/9 5/10, link 4/18 | 3986: item 2/24, text 3/4, link 16/25 |
| eldorado 5000 | 4902: button 7/14, item 7/24, link 9/18 | 4919: item 5/24 |
| remoteok 3000 | **4149**: 14 runs at 1 | 2973: job rows 3/8 and 4/44, tags 7/18 |
| remoteok 4000 | **4149**: 14 runs at 1 | 3984: job rows 5/8 and 5/44, tags 7/18 6/18 |
| remoteok 5000 | 5000: rows 2/11 2/4 1/3 2/21 1/3, 6 more at 1 | 5000: job rows 7/8 and 6/44, tags 10/18 8/18 |

Time to render, ms, old against new one after the other (machine near 100% busy): ikea 8325 to 9150 against 151 to 223;
remoteok at 5000 1001 to 1128 against 100 to 128; a made-up 5,000-row list 3299 to 3497 against 1548 to 1610.

At every page and allowance above, every id of the whole view was found exactly once: in the first view or in one collapsed
run's rest, as `core.show_more` answers it (scratch script).

## Commands run and observed results

Through the heavy slot (label `t1134-r3e`: the gate refuses a second job of one name):

- `node scripts/environment-proof/index.mjs --core source`: exit 0. "missing" appears nowhere: texts, words and controls
  missing 0 on all eight, ids shared 0, changed 0. ikea: texts 581 shown and 171 in a run (was 615 and 137), words 202 and
  105 (276 and 31), controls 345 and 114 (348 and 111); `item 7 of 8`, `item 7 of 15`; 19662. Every other line of the
  report but the timings is the same as before. The "before" table is the proof's own code with the old view files laid
  over Core's source (scratch), because the code was changed before the slot was free.
- `node ../../scripts/vitest-groups.mjs --groups=parallel` on the view directory, `evidence/tests/run-views{,-restart,-wiring}`
  and `never-shown`: `Test Files 15 passed (15)`, `Tests 115 passed (115)` (the view alone: 11 files, 88 tests).
- Seen failing first: the new `collapse` and `build-entries` tests with the old view files laid over the source: `11 failed |
  5 passed (16)`. The `runs-of` tests have no old code to fail against.
- `node scripts/structure-audit.mjs` (Core): `5 violation(s) across 3 rule(s)`, none in my files: `as-never` in
  `judge-evidence/tests/text-views.test.ts`; `imports` in `E/nodes/tests/saved-run.test.ts` and
  `E/register/register-environment.ts`; two `web-domain-wording` entries.
- `tsc --noEmit` in fluxiq: exit 2, 3 errors, none in my files: `client-gateway-websocket/src/outbox/outbox.ts`,
  `E/nodes/tests/saved-run.test.ts`, `E/register/tests/host-runtime.test.ts`.

## Not verified

- The time figures are from a scratch script outside the slot, on a busy machine; the proof prints no render time.
- The real-sql group (no real-sql file covers this). No live or browser run. Hidden nodes on real pages (the captures hold
  none; the full view is covered by the existing tests, unchanged and passing).
- Whether a model works better from 14 of 23 cards than from menus cut to one; only what it is shown was measured.

## Open questions or contradictions found

1. **Docs, not mine.** `docs/architecture/environments.md`, "Folding", first two sentences, should read: "Consecutive
   siblings of one kind (the first shown `value` attribute, else the same shown attribute names) offering the same actions
   form a run; siblings that repeat together (a term and its meaning, a title row and its details row) are one entry of
   it. A run is shown whole while the view fits the token allowance, 20,000 estimated tokens by default. Past it the runs
   with the most text of their own are cut to one length, and what is left of the allowance goes back." The definition
   guide should say the first shown `value` attribute is a node's kind: a definition that puts each node's own words
   there gets no runs.
2. An advert inside a list still parts its run in two (ikea 8 and 15, remoteok 8 and 44). Nothing is lost; joining across
   it would put a different thing inside the count.
3. The 1 in 10 odd siblings (`runs/record-width.ts`) is a calibrated default, proven against 200 made-up lists of 24 cards
   with random parts (none misread) and a story list with one odd record at the start, middle or absent.
