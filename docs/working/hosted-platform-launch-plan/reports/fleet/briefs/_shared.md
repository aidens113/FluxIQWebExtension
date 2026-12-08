# Shared lines for every fleet worker brief (read with your brief)

- Trees: Core `C:/Users/osrs_/FluxStuff/fxwork/t1194/!FluxIQ` (call it CORE), extension
  `C:/Users/osrs_/FluxStuff/fxwork/t1194/!FluxIQWebExtension` (EXT). If the sub-supervisor gives another task
  id, use that one. Edit only there, and never the main checkouts.
- Read first: this file, your brief, `EXT/docs/working/hosted-platform-launch-plan/reports/fleet/design.md`
  (the sections your brief names; section 14 overrides earlier text), and the fixed interfaces the
  sub-supervisor wrote in `CORE/packages/fluxiq/src/platform/compute/model/` and `.../compute/protocol/`
  (change them only by asking the sub-supervisor). Also read `CORE/docs/architecture/code-structure.md`: one
  exported thing per file, a barrel in every folder, tests in `tests/` beside their subject.
- Core's compute code speaks of hosts and environments only: no page, site, browser, DOM, selector, click, tab
  or address. The panel (`apps/web`) may use "cloud browser".
- Never: mutating git, version bumps, paid model calls, real cloud accounts, deployment, port 4000, printing or
  committing a token, key, credential or cookie, a global Docker prune. Every Docker resource you create
  carries `com.fluxiq.cloud.project=fleet`; remove only those. Leave no background process running.
- Fix causes. Never lower a timeout, cap retries or hide an error to make a test pass.
- Checks, and only these:
  - `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd CORE`
  - `node scripts/structure-audit.mjs` (in CORE)
  - vitest through the gate:
    `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run fleet-<you> -- pnpm --filter <pkg> exec vitest run <your paths>`

  Never a package typecheck, `pnpm check`, `pnpm test` or a whole vitest run.
- Report: `EXT/docs/working/hosted-platform-launch-plan/reports/fleet/<you>.md`. Keep it short: what was built,
  the exact commands with their observed output, and what was not verified. A weakness you find in existing
  code goes to `C:/Users/osrs_/FluxStuff/fxwork/.held/fleet/`, never under docs/. End with the return
  contract: Outcome / Changed / Validation / Not verified / Report / Notes.
