# r2-g recorded-pages: the web definition and the measured proof on eight recorded pages

## Outcome

Partial. The definition and the proof are built, and on all eight pages **no text, no authored word and no
control is lost**, every id is unique and kept, and the view costs 76% to 93% of the recorded `all.txt`'s estimated
tokens. Three things keep it from Done:

1. **The domain tree does not build until `domain/package.json` gains one dependency** (I may not edit it):
   `"@fluxiq/contracts": "link:../../!FluxIQ/packages/contracts"`, then an install. zod and a browser-safe
   `defineEnvironment` come only from `@fluxiq/contracts/environment-nodes`; `fluxiq/automation` is Node-only and
   does not export `z`. The extension, test-contracts and test-runner already link Core packages the same way. The
   acceptance command as written fails on this import; it passes 10/10 with only that resolution supplied.
2. **Core's collapse fails on the one page past the allowance** (ikea): see finding F1.
3. **Today's web lean view could not be run faithfully**, so the comparison is with `all.txt` and `first5.txt` only.

## What changed and why

- `domain/src/environment/**`: `webEnvironment` by `defineEnvironment`, registering nothing. `attributes/shown.ts`
  (what the model reads, in line order), `attributes/matched.ts` (hidden identity), `identity.ts`, `actions.ts`
  (17 actions, zod, node ids), `scope/` (start, sites), `guidance.ts` (placeholder for unit 2),
  `tests/web-environment.test.ts`. The weights are the scorer's numbers written here, not imported, because
  importing the scorer pulls `fluxiq` into the client and unit 2 deletes it; a test holds them equal.
- Departures from the map's sketch, each deliberate:
  - **No `lastingAct`.** The sketch says "the web's permission.ts classifier, by the target's words". There is no
    such classifier: that file states the user's rule that what lasts is the model's declaration, never FluxIQ's
    reading of a control. See F4.
  - **No `recording`** (needs the recorder to send nodes; unit 2). **No `coveredBy`**: r2-a's `node` format is in
    Core source but not in the built `dist` the domain compiles against. The line to add once it is built:
    `coveredBy: { showToModel: true, modelFormat: "node" }`, beside `covered`.
  - **`read_list` takes the list alone** (no nested column ids): the 2026-11-28 rule is to take every item's whole
    content as data. r2-b's nested ids are not needed by this definition as it stands.
  - Added shown attributes the pages needed: `name`, `title`, `description` (authored words that differ from the
    text), `unchecked` and `closed` (flags, as today's view prints them), `required`, `readonly`, `invalid`,
    `unavailable`; and the `check` action (today's set-checked).
- `scripts/environment-proof/**`: `node scripts/environment-proof/index.mjs [--core dist|source] [--pages <dir>]
  [--out <dir>]`. It bundles the definition and Core in memory, builds each page's view (`node-tree/`), renders it
  with Core, and accounts for everything the capture holds (`check/`). It exits 1 on anything missing or any id
  shared or changed. Accounting reads the rendered text by id. Each text node consumes one saying on its own
  element's line; an authored word must equal a whole value there; collapsed members are looked for in what
  `showMore` really answers.

## The eight pages

Measured with Core's `dist` of 11:30 (r1-a: `flag`, context, hidden, per-value screen). With Core's **source** at
14:25 (r2-a to r2-f part way, `node` format and `view/fit.ts` present) every line but the timings was the same, ikea's
23052 included. Tokens are
estimates (Core's UTF-8 bytes / 3), never a provider's count.

| page | texts (missing 0 on every page) | authored words (missing 0) | controls (missing 0) |
|---|---|---|---|
| bbc | 212 shown | 43 shown | 123 shown, 2 focus targets |
| eldorado | 253 shown | 124 shown | 103 shown |
| hackernews | 362 shown | 60 shown | 200 shown |
| ikea | 615 shown, 137 in a collapsed run | 276 shown, 31 in a collapsed run | 348 shown, 111 in a collapsed run, 21 focus targets |
| lobsters | 347 shown | 134 shown | 273 shown |
| nike | 289 shown | 340 shown | 447 shown, 1 focus target |
| python | 175 shown | 350 shown | 260 shown |
| remoteok | 420 shown | 293 shown | 308 shown, 7 as their select's options |

| page | whole view: characters / tokens | first view (20,000 allowance) | `all.txt` | `first5.txt` | whole against `all.txt` |
|---|---|---|---|---|---|
| bbc | 20039 / 6722 | same | 21767 / 7258 | 20965 / 6990 | 93% |
| eldorado | 22309 / 7481 | same | 29438 / 9823 | 19424 / 6485 | 76% |
| hackernews | 19739 / 6648 | same | 24477 / 8160 | 5403 / 1801 | 81% |
| ikea | 79445 / 26712 | 68628 / **23052** | 91375 / 30525 | 58721 / 19614 | 88% |
| lobsters | 26563 / 8952 | same | 29125 / 9725 | 6287 / 2100 | 92% |
| nike | 46281 / 15588 | same | 59049 / 19694 | 46006 / 15346 | 79% |
| python | 33153 / 11143 | same | 38880 / 12965 | 8310 / 2774 | 86% |
| remoteok | 42166 / 14331 | same | 52533 / 17683 | 20361 / 6882 | 81% |

- **Accounted line by line** (the command lists each): the focus targets are `tabindex="-1"` elements, which a
  script can focus and a person does not press. No value was withheld on any page (the withholding path is proven
  by tests only). Nothing in these captures is hidden: the capture leaves out what is not drawn (bbc 22, eldorado
  713, ikea 1204, lobsters 50, nike 1647, python 904, remoteok 2132 elements; one bbc frame unread), so **hidden
  nodes are not proven here**.
- **Identity**: 309 to 1110 nodes per page, 0 shared ids, 0 changed when the page is reported again with other
  refs, 0 changed in another run under the same key.
- **Actions (risk R5)**: the per-node actions cost 5% to 10% of a page's tokens (ikea 1659 of 26712, nike 1395 of
  15588, hackernews 609 of 6648).

## Findings for other owners

- **F1 (Core view, r2-a): a run's shape is too strict, and collapse misses the page's real list.** `build-entries`
  compares whole subtrees, so ikea's 24 product cards (parts differ card to card) never form a run. Core cut 23
  navigation, filter and two-member runs to 1 each, left the product grid whole, and still stood at 23052 against
  20000, taking 6.2 s (about 100 ms a render, re-rendered at each step, on a loaded machine). Measured what-if, the
  shape without its children's shapes but with the node's bare `value`-format words (`kind`):

  | page, allowance | shape as it is | shape without children |
  |---|---|---|
  | ikea, 20000 | 23052, 6.2 s, 23 runs at 1 | 19914, 0.5 s, 7 runs at about half |
  | hackernews, 3000 | 6511 (no list run found) | 2966 (rows 24 of 60) |
  | remoteok, 5000 | 5000, 1.2 s | 4956, 0.2 s |
  | eldorado, 4000 | 3948 | 3990 |

  Also: a record of several siblings (a hackernews story is three rows) is never a run of records.
- **F2 (client builder, unit 2): a list record must be a node.** Core folds a node with nothing to show, so without
  a line per record (`item`, `li`, `tr`) a card's parts stand beside the next card's, and neither the model nor
  collapse can see where one ends. The proof's builder gives records a `kind`; the cost is in the table above.
- **F3 (Core identity cost).** With every DOM element as a node, naming the same page again took 2.3 s (bbc,
  eldorado), 3.6 s (ikea) and 5.8 s (nike); with only the nodes that get a line, 0.1 to 0.6 s. A client should
  leave out elements that say and offer nothing (the proof's builder does). The cost beneath it stands: many nodes
  sharing one `idFrom` key are scored pairwise. (Machine near 100% busy; these are relative.)
- **F4 (Core, permission): an environment cannot say an action must declare its consequences.** The web requires a
  declaration on every press, key press and dialog answer, and on typing that submits
  (`domain/src/actions/consequence-declaration.ts`). `EnvironmentAction` has no such field, and
  `run-node/call-input.ts` reads a missing declaration as none, so an undeclared press is not gated. It needs a
  neutral field such as `consequences: "declared"` (or required when a named boolean parameter is true) before the
  web moves, or permission fails open.
- **F5 (Core, offering): every node parameter must list the action** (`views.resolve(..., call.actionName)`, also
  in `resolve-targets.ts`). So `read` on any text needs `read` on every node (+8% to +16% tokens, measured: nike
  +9%, hackernews +16%), a pager control must list `next_page`, and r2-b's column nodes would each have to list
  `read_list`. An action that only observes should be offerable on any shown node by its definition. The proof
  offers `read` and `next_page` on nothing.
- **F6 (wording, same as today's view):** an element whose own text stands around child elements prints it joined
  before them (`"by |"`, then the points, the name, the links): 62 such elements on hackernews, 15 on ikea, 0 to 4
  elsewhere. No word is lost; the reading order is. Keeping it needs a node, and so an id, per fragment.

## Commands run and observed results

- `DOMAIN_TEST_BUILD_LABEL=t1134g node domain/scripts/test-domain.mjs src/environment/` as written: `Could not
  resolve "@fluxiq/contracts/environment-nodes"` (3 files) and `"@fluxiq/contracts/fluxnode"` (1). With a scratch
  import hook that only aliases those two specifiers to Core's `contracts/dist`: `# pass 10`, `# fail 0`. (Filter
  is `src/environment/`; the brief's bare `environment/` was not run.)
- Seen failing first, by mutation, then restored: text weight 23 fails test 1; a weighted `value` fails 3; `frame`
  out of identity fails 5; `drawing` compared as text, `href` shown and `allows` opened fail 2, 4, 6 and 10. The
  proof's own tests hold a removed line, a removed node and a removed control to `missing`.
- Domain `tsc` of `domain/src/environment/**` (scratch tsconfig extending the domain's, plus that one path): exit 0.
- `node --test "scripts/environment-proof/tests/*.test.mjs"`: `# pass 10`, `# fail 0`.
- `node scripts/environment-proof/index.mjs` (dist): exit 0. `--core source`: exit 0 at 13:29 and
  at 14:25 (at 11:55 it did not bundle: r2-b was mid-edit, `environmentNodeIdTree` missing).
- `node scripts/structure-audit.mjs` (downstream): `structure-audit: passed (244 warning(s), 524 baselined)`; one
  warning is mine (`roles.mjs` exports 9 values, advisory 8).
- Core's `node scripts/structure-audit.mjs`: `2 violation(s) across 2 rule(s)`, both in
  `environments/data/result/tests/result.test.ts` (`as-never`, `imports`), another worker's. I changed no Core file.

## Not verified

- **Today's lean view.** The extension's test DOM (`content/tests/stub-dom.ts`) has no layout, no stylesheet, one
  box for every element, empty classes for inputs and selects (no value, checked state or options), and a selector
  engine that throws on what capture asks; the captures hold no boxes, cursors, listeners, hidden elements or
  original spacing. A lean view made from that would be a third thing, not today's.
- What the extension reads beyond the markup: accessible names, covers, layers, pointer-only controls, drawings,
  hidden nodes, shadow roots and frames (one same-origin frame on bbc only). The builder is the proof's, not the
  product's; unit 2 needs recaptured `DomSnapshot`s for a proof of its own builder.
- Link addresses: shown relative, and past 120 characters without their parameters (as today); not compared
  address by address.
- Ids across a page that changed: only the same page reported again. Raw author ids are used; a generated id
  (exact, weight 26) would make its control a new one each visit, so unit 2 must leave those out.
- Core's audit passing, the whole domain `tsc`, and any live or browser run.

## Open questions or contradictions found

1. The dependency in Outcome 1 must land in the same commit as `domain/src/environment/`, or `pnpm check` fails.
2. F4 and F5 are decisions the lead has to make before the web moves; F1 belongs to r2-a now.
3. `scripts/environment-proof/tests` is not in `pnpm check`'s test list (`package.json`, not mine). Its default
   pages sit outside the repository, so the tests use made-up pages and the eight-page run stays a command.
