# panel-product: interim report (2026-12-07, waiting on worktree)

Outcome so far: Partial. The panel-product worktree (expected t1191) did not exist yet. The creation log's last
line was `=== START cloud-ops 14:02:07`. I cannot wait idle without ending my run, so I am handing back now.
Resume me with SendMessage once the log shows `=== EXIT panel-product 0`. My context is intact and every
next step is staged.

## Done (read-only against main checkouts; nothing edited in Core or in any worktree)

- Kit designed, and its names and path were sent to the lead. The lead recorded them in common.md and passed
  them to the page-building workstreams. Design note:
  `docs/working/hosted-platform-launch-plan/reports/panel-product/kit-design.md`.
- Kit source is written and staged at
  `C:/Users/osrs_/AppData/Local/Temp/claude/s/151142623022/scratchpad/panel-product/kit/`, mirroring the Core tree:
  - `apps/web/src/features/panel-kit/` with the barrel, `page/` (PageLayout, PageHeader, PageSection),
    `state/` (ResourceView, ErrorState, SkeletonRows), `status/` (StatusChip, StatusTone) and `cloud/`
    (CloudBrowserBadge, CLOUD_BROWSER_STATUS_WORDS, cloudRunHref, cloudBrowserHref, RunInCloudLink,
    WatchLiveLink, useCloudBrowsersAvailable).
  - It also has `controls/LinkButton`, `panel-kit.css` (colours from tokens only) and `tests/panel-kit.test.tsx`.
  - `docs/architecture/panel-kit.md` is the usage note.
  - The barrel re-exports the generic controls that live in `features/programs/components` today, so kit
    importers will not change when those files move.
- Five worker briefs are staged at
  `C:/Users/osrs_/AppData/Local/Temp/claude/s/151142623022/scratchpad/panel-product/briefs/`:
  - In parallel: `nav-hosted.md` (navigation and hosted gating) and `brand-presets.md` (P5 settings and the
    Branding tool).
  - Then `programs-move.md` (P4 UI part: move programs/components into the kit, transport to
    `features/engine-requests`).
  - Then `adopt-kit.md` (parts A and B: existing screens adopt the kit).
  - Then `e2e-specs.md` (P6: specs and screenshots through run-isolated).
- Decisions taken with the lead:
  - P4 retires only the programs UI and its component naming. The `/api/programs` transport stays.
  - The nav entry "Cloud" goes to `/cloud`.
  - "Watch live" goes to `/cloud/browsers/<environmentId>`.
- Planned nav: Overview, Projects, Flows, Runs, Cloud (hosted), Data, Chats, API and access (`/security`),
  Usage and billing (`/billing`, hosted), Settings.
  - Cloud shows only when discovery's `cloudEnvironments` is true.
  - Usage and billing shows only on the service profile.
  - I kept Projects and Chats so they stay reachable.

## Next on resume

1. Copy the staged kit into the Core worktree and the usage doc into its `docs/architecture/`. Link the doc
   from `ui-theme.md`.
2. Run the changed-files typecheck, the structure audit and the kit vitest through the heavy gate.
3. Dispatch nav-hosted and brand-presets in parallel.
4. Make the item 2 edits myself:
   - `RunInCloudLink` on each row in `features/flows/list/FlowsListPage.tsx` and in the title of
     `features/flows/editor/FlowEditor.tsx`.
   - `environmentId` on `RunRow`, read in `features/runs/model/shape-run-row.ts`.
   - `WatchLiveLink` in `features/runs/detail/RunPage.tsx`.
5. Dispatch programs-move, then adopt-kit A and B, then e2e-specs. Review the screenshots, and handle chat
   defects (item 4) as the lead files them.
