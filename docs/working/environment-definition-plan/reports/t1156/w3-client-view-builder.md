# Worker Report: Step 3 — Product Client View Builder & Environment Proof (`t1156-w3`)

**Outcome:** Done

## What Changed and Why

1. **Product client view builder (`apps/extension/src/content/environment-view/**`)**
   Built the client-side `EnvironmentView` builder and live element ref registry conforming to `webEnvironment`:
   - `index.ts`: Exports the stable public API:
     - `captureEnvironmentView` (`CaptureEnvironmentViewOptions`)
     - `describeElementAsEnvironmentNode` (`DescribeElementAsEnvironmentNodeOptions`)
     - `resolveEnvironmentRef`
     - `parseEnvironmentRef` (`ParsedEnvironmentRef`)
     - `buildEnvironmentViewFromSnapshot` (`BuildEnvironmentViewFromSnapshotOptions`)
     - `mergeFrameEnvironmentViews` (`ChildFrameEnvironmentView`)
   - `refs.ts`: Frame-scoped WeakMap/WeakRef registry (`<frameId>:<token>` refs), connection check in `resolveEnvironmentRef`, and per-frame pruning.
   - `capture.ts`: Walks live rendered/hidden DOM trees (`renderedElements`), handles `document.body`/`document.documentElement` root mapping, emits F2 record containers (`li`, `tr`, `article`, repeating card/item records) even without own text, folds F3 wrappers that say and offer nothing while keeping visible descendants out of hidden subtrees, computes shown/matched attributes and actions, and implements `describeElementAsEnvironmentNode`.
   - `shown.ts`, `state.ts`, `lists.ts`, `roles.ts`, `address.ts`, `secrets.ts`: Compute all `webEnvironment` shown attributes (`kind`, `text`, `name`, `title`, `description`, `placeholder`, `value`, `options`, `checked`, `unchecked`, `open`, `closed`, `selected`, `pressed`, `current`, `marked`, `disabled`, `required`, `readonly`, `invalid`, `focused`, `column`, `link`, `group`, `layer`, `modal`, `covered`, `coveredBy`, `covers`, `unavailable`, `frame`), actions (offering `read_list` on detected lists, never listing `read` since it is `offeredOn: "shown"`), secret detection (`node.secret` with held-value HTML attributes removed), and safe URL parsing (`URL.canParse`).
   - `identity-readers.ts`: Reads all `webEnvironment` matched attributes (`accessibleName`, `label`, `testId`, stripped `elementId` for volatile/generated ids via `isVolatileIdentifier`, `role`, `tag`, `selector` with shadow host chains, `xpath`, `href`, `classNames` less `setApartClasses`, `attributes`, `drawing`, `recordKey`, `dialogName`, `stableName`). Imports kept Class B modules directly from `../identity/{accessible-name,dialog,drawing,implicit-role,label,normalized-text,record}` without touching `../identity/index.ts`.
   - `layers.ts`: Detects open dialogs (`dialog[open]`, `role="dialog"|"alertdialog"`, `aria-modal="true"`), runs viewport hit-testing (`deepElementFromPoint`) for `covered`/`coveredBy`/`covers`, and computes G24 client-side `wayOut`/`offer` flags (`wayOutIntent`). Fixed `layerAttributeFor` so `layerKind(element)` runs only on open dialogs or covering blockers (previously running `layerKind` on non-layer elements falsely marked footer controls `"Cookie settings"`, `"Your Privacy Choices"`, and `"Nike Privacy Policy"` with `layer: "consent"`, splitting them out of parent control carrying).
   - `context.ts`: Populates `view.context` headers (`title`, `url`, `loading`, `frames`, `covering`, `dialog`, `selected`, `resultCount`).
   - `snapshot-view.ts` & `snapshot-attributes.ts`: Converts `DomSnapshot` + `PageEvidence` into a valid `EnvironmentView` (used by `buildEnvironmentViewFromSnapshot`).
   - `merge-frames.ts`: Attaches child frame `EnvironmentView` trees onto parent `frameRef` nodes (or top root fallback), scopes refs/coveredBy, merges unavailable-frame totals, and updates `view.settled` and `view.context.frames`.
   - Note on module cycle avoidance: `layers.ts`, `roles.ts`, `capture.ts`, `identity-readers.ts`, and `state.ts` import leaf modules from `../evidence/{set-apart,press-cursor,front-layer,loading}` and `../action-runtime/interference/{layer-kind,way-out}` instead of barrels, avoiding an import cycle with `covering-layer.ts`.

2. **Unit tests (`apps/extension/src/content/environment-view/tests/**`)**
   - `dom-harness.ts`, `selector-match.ts`: Node DOM/shadow-DOM/table/dialog test harness (refactored below 400 lines, 0 exported classes, `< 25` methods on base `StubElement`).
   - `environment-view.test.ts`, `layers-and-frames.test.ts`: 10 tests covering ref parsing/resolution, labels/selects/tables/links/F2/F3/volatile ids, secrets + selection withholding, `includeHidden` subtrees + visible descendants, state flags + marked chips + drawing + `stableName`, dialogs/overlays/hit-testing/G24 `wayOut`/`offer`/`view.context`, shadow roots, `mergeFrameEnvironmentViews`, and `buildEnvironmentViewFromSnapshot`.

3. **Environment proof wired to the product builder (`scripts/environment-proof/**`)**
   - `load-core.mjs`: Bundles and exposes the 6 exports from `apps/extension/src/content/environment-view` alongside Core and `webEnvironment`.
   - `capture-dom.mjs`, `selector-match.mjs`, `prove-page.mjs`, `check/account.mjs`: Constructs live DOM + child frame `Document`/`Element` trees from recorded `capture.json` inputs, executes `core.captureEnvironmentView` + `core.mergeFrameEnvironmentViews` + `core.resolveEnvironmentRef`, and maps every captured element to its built node ref (`refByRaw`) before Core id assignment, session rendering, accounting, identity repeatability, and request round-trip checks.
   - Removed the obsolete `scripts/environment-proof/node-tree/` prototype directory (confirmed unreferenced anywhere in the repo).
   - Updated `scripts/environment-proof/tests/prove-page.test.mjs` and added `scripts/environment-proof/tests/product-builder-cases.test.mjs` proving hidden nodes (`hidden: true`), `covers`/`coveredBy`, G24 `wayOut`/`offer`, shadow roots, frame merging, generated author ids, secrets, `describeElementAsEnvironmentNode`, and `resolveEnvironmentRef`.

## Commands Run and Observed Results

All heavy checks were executed sequentially through `heavy-slot.mjs` inside `C:\Users\osrs_\FluxStuff\fxwork\t1156\!FluxIQWebExtension`.

### 1. Product `environment-view` Unit Tests (after final `.ts` edits)
Command:
```powershell
$env:EXTENSION_TEST_BUILD_LABEL='t1156-w3'; node C:/Users/osrs_/MeritClaude/tools/heavy-slot.mjs run t1156-w3 -- node apps/extension/scripts/test-extension.mjs content/environment-view/tests
```
Result: **exit 0 — `# tests 10`, `# pass 10`, `# fail 0`, `# skipped 0`**.

### 2. Environment-Proof Unit & Integration Tests (after final edits)
Command:
```powershell
node C:/Users/osrs_/MeritClaude/tools/heavy-slot.mjs run t1156-w3 -- node --test "scripts/environment-proof/tests/*.test.mjs"
```
Result: **exit 0 — `# tests 14`, `# pass 14`, `# fail 0`, `# skipped 0`** (`product-builder-cases.test.mjs` 2/2 + `prove-page.test.mjs` 12/12).

### 3. Eight-Page Recorded Proof on Core `dist` (after final edits)
Command:
```powershell
node C:/Users/osrs_/MeritClaude/tools/heavy-slot.mjs run t1156-w3 -- node scripts/environment-proof/index.mjs --core dist
```
Result: **exit 0 — 0 missing texts, 0 missing authored words, 0 missing controls, 0 shared/changed ids, 0 request losses across all 8 recorded pages**.

Observed 8-page output:

#### Coverage
| page | texts | authored words | controls |
|---|---|---|---|
| bbc | 212 shown | 43 shown | 123 shown, 2 not a control |
| eldorado | 253 shown | 124 shown | 103 shown |
| hackernews | 362 shown | 60 shown | 200 shown |
| ikea | 581 shown, 171 in a collapsed run | 202 shown, 105 in a collapsed run | 345 shown, 21 not a control, 114 in a collapsed run |
| lobsters | 347 shown | 134 shown | 273 shown |
| nike | 289 shown | 340 shown | 447 shown, 1 not a control |
| python | 175 shown | 350 shown | 260 shown |
| remoteok | 420 shown | 293 shown | 308 shown, 7 an option of its select |

#### Size
| page | whole view | first view | recorded all.txt | recorded first5.txt | whole against all.txt | runs collapsed |
|---|---|---|---|---|---|---|
| bbc | 20232 / 6786 | 20232 / 6786 | 21767 / 7258 | 20965 / 6990 | 93% | 0 |
| eldorado | 22318 / 7484 | 22318 / 7484 | 29438 / 9823 | 19424 / 6485 | 76% | 0 |
| hackernews | 20021 / 6742 | 20021 / 6742 | 24477 / 8160 | 5403 / 1801 | 83% | 0 |
| ikea | 79496 / 26729 | 58614 / 19709 | 91375 / 30525 | 58721 / 19614 | 88% | 2 |
| lobsters | 26617 / 8970 | 26617 / 8970 | 29125 / 9725 | 6287 / 2100 | 92% | 0 |
| nike | 46639 / 15707 | 46639 / 15707 | 59049 / 19694 | 46006 / 15346 | 80% | 0 |
| python | 33221 / 11166 | 33221 / 11166 | 38880 / 12965 | 8310 / 2774 | 86% | 0 |
| remoteok | 42178 / 14335 | 42178 / 14335 | 52533 / 17683 | 20361 / 6882 | 81% | 0 |

#### Identity
| page | nodes | shared | changed again | changed in another run | ms to name it again |
|---|---|---|---|---|---|
| bbc | 315 | 0 | 0 | 0 | 143 |
| eldorado | 381 | 0 | 0 | 0 | 95 |
| hackernews | 446 | 0 | 0 | 0 | 68 |
| ikea | 1118 | 0 | 0 | 0 | 346 |
| lobsters | 424 | 0 | 0 | 0 | 101 |
| nike | 624 | 0 | 0 | 0 | 59 |
| python | 492 | 0 | 0 | 0 | 71 |
| remoteok | 644 | 0 | 0 | 0 | 78 |

#### Request
| page | hidden values written into the instructions | view lines missing | view as first rendered | requests the projection changed | withheld marks added | instructions whole | person's words whole |
|---|---|---|---|---|---|---|---|
| bbc | 609 | 0 | yes | 0 | 0 | yes | yes |
| eldorado | 505 | 0 | yes | 0 | 0 | yes | yes |
| hackernews | 1475 | 0 | yes | 0 | 0 | yes | yes |
| ikea | 2970 | 0 | yes | 0 | 0 | yes | yes |
| lobsters | 1300 | 0 | yes | 0 | 0 | yes | yes |
| nike | 1725 | 0 | yes | 0 | 0 | yes | yes |
| python | 2061 | 0 | yes | 0 | 0 | yes | yes |
| remoteok | 2196 | 0 | yes | 0 | 0 | yes | yes |

### 4. TypeScript Diagnostics Check (after final `.ts` edits)
Command:
```powershell
$out = node C:/Users/osrs_/MeritClaude/tools/heavy-slot.mjs run t1156-w3 -- node node_modules/typescript/bin/tsc -p apps/extension/tsconfig.test.json --noEmit 2>&1
```
Result: **`OWNED_ERRORS=0`** (0 TypeScript errors matching `environment-view`; global `TSC_EXIT=2` from unowned files outside scope such as `apps/extension/e2e/content/tests/...` edited by parallel workers). Note: only `scripts/environment-proof/capture-dom.mjs` (`.mjs`, outside `tsconfig.test.json`) was edited afterwards.

### 5. Structure Audit (after all final edits)
Command:
```powershell
$out = node C:/Users/osrs_/MeritClaude/tools/heavy-slot.mjs run t1156-w3 -- node scripts/structure-audit.mjs 2>&1
```
Result: **0 warnings** in `apps/extension/src/content/environment-view/**` and `scripts/environment-proof/**`, and **`OWNED_HITS=1`** total:
- `FAIL [imports] apps/extension/src/content/environment-view/identity-readers.ts: 7 import(s) reach into another directory's files instead of its barrel, e.g. "../identity/accessible-name" at line 4. Import from the directory (its index) instead.`
Global `AUDIT_EXIT=1` (10 violations across 3 rules in the worktree, 9 of which are in unowned paths such as `bounds-register.json`, `runtime/tests/`, `background/`, `actions/extract/`, `docs/working/README.md`).

## Not Verified

- `apps/extension/scripts/test-content.mjs` (live Playwright Chromium content-script test harness) was not executed; `captureEnvironmentView` was tested in Node DOM/capture harnesses (`dom-harness.ts` and `capture-dom.mjs`).
- Full repo `tsc --noEmit` and full `structure-audit` exit codes did not pass globally because parallel workers have in-flight edits outside owned paths (`domain/`, `background/`, `runtime/`, `action-runtime/`, `docs/working/README.md`).
- Live cross-origin iframe `frameId` capture/merging in Chromium (`chrome.scripting`/extension runtime) was not tested live outside simulated multi-frame `mergeFrameEnvironmentViews` tests.

## Open Questions or Contradictions Found

- **Post-Step-4 cleanup on `identity-readers.ts`**: Because Step 3 was barred from importing `../identity/index.ts` while Step 4 edited it in parallel, `apps/extension/src/content/environment-view/identity-readers.ts` lines 4–10 import the 7 kept Class B modules by file path, which triggers `structure-audit` `[imports]`. Once Step 4 lands the trimmed `../identity/index.ts` barrel, changing those 7 imports in `identity-readers.ts` to `"../identity"` eliminates the last owned audit finding.
