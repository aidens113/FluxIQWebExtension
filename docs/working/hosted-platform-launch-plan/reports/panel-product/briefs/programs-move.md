# Brief: programs-move (worker, Sonnet) - panel-product team

Goal (P4, UI part): no programs UI or component naming remains in the panel. The generic UI components live in
`apps/web/src/features/programs/components/**` (controls, data, feedback, layout, overlays) together with what they
need (`overlay-environment.ts`, `use-operation-lock.ts`, `format/`, `selection/`, `technical-details/`,
`ui-performance*.ts` if only they use it). Move them into the panel kit `apps/web/src/features/panel-kit/` as its own
subfolders (merge with the kit's existing `controls/`, `state/`, ... where the name fits; keep one export per file
and a barrel in every directory), then point every importer at the kit barrel (`.../features/panel-kit`), and make
`features/panel-kit/index.ts` export them from its own folders instead of `../programs/components`.
Keep the API transport exactly as it is: `/api/programs/[programId]/[endpoint]`, `api/programs/**` routes,
`features/programs/program-api.ts`, `program-request-coordinator.ts`, `program-auth-recovery.ts` and their callers
(the lead decided: that transport retires later). Move those transport files to a folder named for what they do,
`apps/web/src/features/engine-requests/` (with barrel and their tests), so `features/programs` no longer exists.
Also remove what is left of the retired `/programs/<id>` UI: any redirect from `/programs/...` to `/settings/<id>` (middleware, next.config,
route files) and its tests, with no alias (no backward compatibility). Delete `features/programs/shared-ui.tsx` (catch-all name) after moving each thing it holds to where it belongs.
Do the move with plain file moves and a script that rewrites import specifiers; never git commands. Tests move with
their subjects into the matching `tests/` folders.
Tree: Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQ`. Never run mutating git.
Owns: `apps/web/src/features/programs/**` (to delete), `apps/web/src/features/panel-kit/**`, new
`apps/web/src/features/engine-requests/**`, and import lines only in any other file under `apps/web/src/**`.
Must not touch: anything outside `apps/web/src`; logic in importer files (import lines only); `apps/web/e2e/**`.
Read: `docs/architecture/code-structure.md` (placement, barrels, "Barrel-skipping imports"), `docs/architecture/panel-kit.md`.
Checks (read the output):
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQ`
- `node scripts/structure-audit.mjs > <scratch file> 2>&1`, read its FAIL lines (takes minutes; if the baseline names a moved file, update it with `pnpm structure:baseline` only
  to remove/rename entries, never to add new violations)
- `grep -rn "features/programs\|programs/components\|shared-ui" apps/web/src` returns nothing.
- Do NOT run vitest or builds: the supervisor batches the team's tests through the heavy gate. List in your report the
  moved test folders and 30 or so rewritten importer files spread across features, for the supervisor to run.
Never `pnpm check`, `tsc --noEmit`, full builds or whole suites.
Acceptance: the grep is empty, typecheck and audit clean, moved tests pass.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/panel-product/programs-move.md`.
End with the return contract.
