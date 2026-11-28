# t1099 e2e, part A (downstream test-runner)

## Outcome
Partial. Code, unit tests and structure check are done. `pnpm ui:e2e` was NOT run: the heavy-slot ticket
`t1099-e2e` sat at "waiting for an earlier ticket" for over 2 hours (other lanes' tickets ahead). No journey verdicts, no screenshots.

## What changed and why
All under `packages/test-runner/src/ui-e2e/`:
- `realistic-selection.ts`: F1/F3 -> `everything-store` (via RECORDED_TASKS), F2 -> `everything-store` (cart task), F4 -> both. Refusal kept.
- `journeys/everything-store-page.ts` (new): decline the notifications prompt; `setStoreMode` arms/restores the store's `redesigned-header` variant. The store has NO drift button on its page, so this reads the Scenario Lab run token from the page's own module script (`const runToken = "..."`) and POSTs `/api/everything-store/set-mode` from inside the page, then reloads. Token is never returned or logged. (Whether the guarded browser permits that fetch is unverified.)
- `journeys/recorded-task.ts`: `missing-target` is now on everything-store: dismiss the prompt, type "tidewell kettle", press `nav-search-submit` (the one test-id'd control; the variant removes the id and renames it, per the manifest "fails with target_not_found"). Added `oracle` (path == /scenarios/everything-store/s, i.e. search submitted; start page is not) and `extraActions` (recording may hold 4 extra actions, since the prompt click is recorded). `redesigned-field` untouched (synthetic, never selected).
- `journeys/extraction-task.ts` (new) + `extraction.ts`: F2 now picks the store's cart page (`/scenarios/everything-store/cart`): 2 lines, phone case $19.99 and batteries $17.49 (read from the served page, seed 101), quantity "1". Prompt is declined BEFORE recording so the Subflow stays a single extract. Example item chosen by CSS selector `[aria-label="Active Items"] [data-line]` (realistic sites have no test ids). Records are hard-coded from the page; the manifest's extraction oracles are workflow-end states that a picker on a fresh page never reads.
- `saved-flow.ts`, `panel-rerun.ts`, `first-run.ts`, `failure-presentation.ts`: use the task's own oracle (`SavedJourneyFlow.oracle`) instead of the manifest's; first-run polls the oracle up to 10 s.
- `journeys/status-shots.ts` (new): polls `.chat-work-now` every 150 ms; per distinct leading sentence (max 20) writes `<workspace>/ui-e2e-screenshots/statuses/NN-<slug>.png` (element) and `NN-<slug>-panel.png` (whole extension panel), plus `index.json` with the text. Wired into F1 around the run; result field `statusShots`.
- F1 humanness: before the run, best-effort `update-flow-settings` with `metadata.humanness = 40` on the Flow (same call the extension's humanness relay makes); a diagnostic records whether it was set. Unverified that Core accepts it for this Flow.
- Tests: `tests/realistic-selection.test.ts` (F1-F4 now pass; a synthetic id is still refused), `journeys/tests/recorded-task.test.ts`, new `journeys/tests/status-shots.test.ts`, `tests/suite.test.ts` fixture gained `statusShots`.

## Commands run and observed results
- `npx tsc -p tsconfig.json` in packages/test-runner (after building domain, browser-host, test-evidence via build-cache): 0 errors.
- `node --test` on dist realistic-selection, recorded-task, status-shots, suite, extraction, saved-flow, journey-selection tests: 24 pass, 0 fail (later re-run of 4 of them: 15 pass).
- `pnpm structure:check`: only remaining FAIL is `[working-docs] docs/working/README.md is out of date` (not from my files; other work's docs; `pnpm structure:baseline` regenerates it). My own files had 4 findings, all fixed.
- `pnpm --filter test-runner build` initially refused: "Core's build is not current" (Core contracts/dist changed by the other workers). Core libs need rebuilding before `pnpm ui:e2e`'s own build step will pass; I did not touch Core.
- `heavy-slot.mjs run t1099-e2e -- pnpm ui:e2e`: queued 2+ hours, never started.

## Not verified
Everything live: that the recorded Flow on the store replays, that the variant really makes the click fail (the redesign keeps the button's CSS class, so a deterministic scorer could still find it, as with the old redesigned-field task), that the in-page set-mode fetch is allowed, that the picker proposes exactly the 2 cart lines and a quantity column, that F4 reruns pass on a fresh session, that `.chat-work-now` appears for a panel-started run, and humanness. No screenshots exist to look at.

## Open questions
- Rerun `pnpm ui:e2e` once the heavy slot frees and Core's libs are rebuilt; a first failure on F2's quantity column or F3's "not reproduced" is plausible and would be a task-definition fix.
- The README out-of-date failure is shared state.

## Part B (status gallery), update
- Added `journeys/status-gallery.ts`: after F1's run, a second extension page sends the runtime message `fluxiq.activity.changed` with `{ state }` (display with `status { kind, text, sinceMs, seconds? }`, step "2 of 5") so the REAL panel renders each kind. One shot pair per kind (thinking, thinking-result-check, humanness, page_loading, site_pace, retrying, model_service, person, acting, starting) as `statuses/gallery-NN-<kind>.png` plus `-panel.png`, using the exact texts from the brief. `statuses/index.json` is now `{ run: [...], gallery: [...] }`, so run shots and gallery shots are told apart. Tests: `journeys/tests/status-gallery.test.ts` (new) pass; tsc 0 errors; `pnpm structure:check` only the shared `working-docs` README failure.
- `node scripts/check/core-build.mjs`: "Core's build ... is current".
- `pnpm ui:e2e` via heavy slot (second attempt, after Core rebuilt): still queued, last lines "insufficient physical headroom for the system reserve" / "insufficient system commit headroom for the reserved peak". Never started, so: NO F1-F4 verdicts, NO screenshots, nothing to LOOK at. I did not bypass the slot.
- Still unverified: that the panel actually renders a display fed this way (the work header may need `current`/`recent` too), that the gallery timer text matches, every legibility/truncation judgement.

## Part B, run result (final)
The slot was granted ("holds a slot, 16.83 GiB reserved") and `pnpm ui:e2e` was REFUSED by the Lab guard `behind-dev` before building or starting anything (cost 0): this tree is at d92d33a and lacks 6 commits of local dev (c9ffd4b); Core's tree is at 81e0b44 and lacks 6 of its dev (586a84b). Required: `git merge dev` in both trees, rebuild Core libraries and the extension, rerun. I cannot run mutating git, and the override file is the user's alone. So still no F1-F4 verdicts and no screenshots.
