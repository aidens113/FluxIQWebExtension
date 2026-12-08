# adopt-kit part A (pp-adopt-A)

## Outcome
Done. Runs list, Flows list (with project picker), Flow editor frame and Home are on the page kit. `RunPage.tsx` untouched.
All paths are under Core `apps/web/src/features/` in `C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQ`.

## What changed, per screen
- **Runs list** (`runs/list/RunsListPage.tsx`, `RunsListRow.tsx`, `index.ts`, `runs/runs.css`): `PageLayout` (title "Runs", description), `ResourceView` (loading/error/empty), `InlineNotice` for the incomplete-names note, `EmptyState` for no filter match, `StatusChip` for the result. `RunsSkeleton.tsx` deleted (kit skeleton replaces it). `runs.css` lost `h1`, `-crumb`, `-note`, `-error`, `-state`, `-empty`, `-skeleton*`. Filters (native selects, group "Filter runs") kept as they were.
- **Flows list** (`flows/list/FlowsListPage.tsx`, `FlowsProjectPicker.tsx`): `PageLayout`, `ResourceView` over the listing (mapped to a `Resource`, retry = reload), `EmptyState`, `InlineNotice`, `StatusChip` for the last run, `LinkButton` for Open, kit `Button`, `Field`, `ErrorState`, `SkeletonRows` in the picker. Row "Run in cloud" link kept. Region "Flows in this project" keeps `aria-busy`.
- **Flow editor frame** (`flows/editor/FlowEditorPage.tsx`, `FlowEditor.tsx` header only): `PageLayout` with `back` "All Flows"; the Flow's "what it does" text is now the page description; RunControl, then `flows-title-links` (Run in cloud, then Data, same order) are the header actions. Facts load error uses `ErrorState`. Loading, error and not-found states of `FlowEditorPage` use `SkeletonRows`/`ErrorState`/`EmptyState`. Steps, history, banners and the rest of the editor are untouched (not owned), so `flows.css` keeps `-note`, `-error`, `-button`, `-tool`, which those files still use.
- **Home** (`home/HomePage.tsx`, `sections/*`, `home.css`): `PageLayout` (title "Home", description). `HomeSection` now renders its states through `ResourceView` (props renamed: `errorText` to `errorTitle`, `emptyText` to `empty={{title, description}}`, `isEmpty` optional). `StatusChip` replaces `home-state` (Recent runs, Browsers and apps) and the engine dot (Engine). `InlineNotice` for the "numbers may be low" note. New `home/model/chip-tone.ts` (`chipTone`, exported from the model barrel) maps `HomeTone` to the kit tone. Deleted CSS: `.home`, `h1`, `-note`, `-error`, `-dot`, `-state*`, `-retry`, `-fact[data-tone]`.

## Visible text or test ids changed (for the e2e worker)
- Flow editor: breadcrumb nav "Breadcrumb" with link "Flows" is gone; replaced by the kit back link "← All Flows" (href `/flows`). `panel-flows.spec.ts` 55 and `panel-flows-list.spec.ts` 62 must look for link "All Flows" instead of the nav.
- Flow editor: "What it does:" prefix removed; the text is the page description. Not read by any spec.
- Runs list: error text now "Could not read your runs" + "Check that the engine is running, then try again." + a Try again button (was "reload"). Empty "No runs yet". No-match title is now "No runs match these filters." (the spec already expected the period).
- Flows list: "Loading the Flows…" now a hidden skeleton label "Loading the Flows"; error title "The Flows could not be loaded" (engine message beneath); empty "This project has no Flows yet" / "Ask FluxIQ to make one."; no-match title "No Flow matches that search." (spec text still matches).
- Flow editor page: "Finding this Flow…" is a skeleton label; not found: h1 still "Flow not found", text "No project you can open holds this Flow" / "It may have been deleted." link "See your Flows".
- Picker: "Loading the projects…" label now without the dots; "The projects could not be loaded" (message beneath); "There are no projects yet" / "Create the first one below."; the intro sentence "Choose a project to see its Flows, or start a new one." removed.
- Home: section loading text "Loading…" is now a hidden skeleton label; error and empty wording per section: "Could not read your runs", "Could not read today's runs", "Could not check what needs you", "Could not read what is connected", "Could not reach the engine" (all without trailing periods, plus the generic "Check that the engine is running, then try again."); empty titles "No runs yet", "No runs yet today", "Nothing needs you right now", "Nothing is connected yet" each with a short description. Engine chip text "Could not tell whether the engine is running" lost its period.
- All test ids, region names, aria labels, `aria-busy` on regions, and `.runs-detail` kept. No `data-testid` was used in these folders.

## Commands and results
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQ` (second run, after fixing a missing `</PageLayout>` the first run caught) -> "164 file(s) in 3 project(s), 6 error(s)". All 6 are outside my files: `src/app/api/panel/settings/build-response.ts`, `src/app/product/preset/current-panel-preset.ts`, `.../tests/panel-presets.test.ts`, `src/app/product/server/current-panel-settings.ts`, all "`fluxiq/settings` has no exported member ..." (another workstream's settings changes). No error in runs, flows or home.
- `node scripts/structure-audit.mjs` in the Core tree -> "structure-audit: passed (478 warning(s), 1134 baselined)"; no FAIL lines. One new advisory: `home/model/` now 16 files (threshold 15).

## Tests to run (not run by me)
- Changed: `apps/web/src/features/home/model/tests/home-model.test.ts` (added a `chipTone` case).
- Unchanged but affected, please run: `apps/web/src/features/flows/list/tests/FlowsProjectPicker.test.tsx` (now renders kit `Button`/`Field`/`ErrorState`; it mocks `panel-shell` with only two exports, so check the kit barrel still imports under that mock), `apps/web/src/features/home/sections/tests/HomeConnected.test.tsx`, `apps/web/src/features/runs/model/tests/runs-model.test.ts`.

## Not verified
Nothing rendered in a browser; e2e specs not run. Mixed line endings: files I rewrote are LF, untouched ones CRLF.

## Asks for the supervisor
- `PageSection` has no busy flag, and Home's e2e reads `aria-busy` on each named region, so `HomeSection` (and `HomeAiKey`) keep their own `<section class="home-section">` frame (CSS duplicates a kit section). If the kit gains `busy?` on `PageSection`, Home can drop that frame.
- Filters on the Runs page and the Flows search are still native label/select/input; a kit `Field` wrapper would change accessible names the specs read, so I left them.
