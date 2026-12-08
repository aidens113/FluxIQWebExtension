# Brief: adopt-kit-<part> (worker, Sonnet) - panel-product team

Goal: the panel's existing screens adopt the shared page kit, so every page looks and behaves alike. The kit is
`apps/web/src/features/panel-kit` (usage: `docs/architecture/panel-kit.md`; read it first, and its components).
For each screen you own: one `PageLayout` (title, a one-line description in plain words, actions, `back` on detail
pages) replacing the bare `<h1>` and crumb; `ResourceView` (or `SkeletonRows`/`ErrorState`/`EmptyState`) replacing
hand-made loading, error and empty paragraphs; `StatusChip` replacing coloured status text; `Button`/`LinkButton`
replacing feature-styled buttons (`flows-button` and the like); `PageSection` for titled blocks. Then delete the
feature CSS rules that only styled what the kit now does (`*-empty`, `*-note`, `*-error`, `*-title`, `*-state`,
`*-skeleton*`, page `h1` rules). Keep each page's own content layout. Keep every existing data-testid, aria label
and visible text the e2e specs read (`apps/web/e2e/panel-*.spec.ts`; grep them) unless the kit's wording is the
point, and then list each changed text in the report so the e2e worker can follow. Words: "cloud browser",
"Run in cloud", "Data", "Export", "API access"; sentence case; no em dashes; written for the person.
No behaviour change beyond presentation. Update the unit tests beside each changed file.
Tree: Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQ`. Never run mutating git.
Owns (part A): `apps/web/src/features/runs/**` (`runs/detail/RunPage.tsx` is already on the kit: leave it), `features/flows/**` (list and the editor page frame only:
`list/**`, `editor/FlowEditorPage.tsx`, `editor/FlowEditor.tsx` header area, `flows.css`), `features/home/**`
(not `home/data/**`).
Owns (part B): `features/projects/**`, `features/chats/**`, `features/security/**` except `security/sign-in/**`
and anything SSO, `features/settings-page/**` page frame and lists (not `settings-page/tools/**`, not
`settings-page/branding/**`).
Must not touch: the other part's folders, `features/panel-kit/**` (ask the supervisor in your report for any
missing piece), `features/panel-shell/**`, `features/automation-studio/**`, `apps/web/e2e/**`, anything outside
`apps/web/src`.
Checks (read the output):
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQ`
- `node scripts/structure-audit.mjs > <scratch file> 2>&1`, then read its FAIL lines (it takes minutes)
- Do NOT run vitest or builds yourself: the supervisor batches the team's tests through the heavy gate. List in your report
  the exact test files you changed or added, so the supervisor can run them; it sends failures back to you.
Never `pnpm check`, `tsc --noEmit`, full builds or whole suites.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/panel-product/adopt-kit-<part>.md`
(per screen: what changed; every visible text or test id changed; commands and observed output). Return contract.
