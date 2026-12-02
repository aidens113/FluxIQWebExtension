# t1125 shared rules and commands (every brief points here)

**Trees.** Core `C:/Users/osrs_/FluxStuff/fxwork/t1125/!FluxIQ` (Core paths below are under `packages/fluxiq/src/` unless they start with `packages/` or `apps/` or `docs/`). Downstream `C:/Users/osrs_/FluxStuff/fxwork/t1125/!FluxIQWebExtension`. Branch `task/t1125-fluxnode-followups` in both; never switch it.

**Others work beside you** in both trees on disjoint files. A type or test error in a file you do not own is not yours: list it in your report, do not fix it. If your fix needs a file you do not own, stop and report the exact change.

**Rules.**
- Write files with the file tools only: no shell redirects, no `sed -i`, no `node -e`. Never touch file mtimes.
- Never run mutating git (commit, stash, checkout, reset, add). Read-only git (diff, log, show) is fine.
- Fix the root cause. Never raise a timeout, add a count or size cap, weaken an assertion, or skip a test.
- Tests first: write the failing test, show it fail, then fix. Tests live in a `tests/` folder beside their subject.
- Both repositories are public: write no exploit steps or descriptions of weaknesses.
- Text a person sees is written for the person, plainly, with no em dashes.
- One exported thing per file, a barrel in every directory, never extract-and-drop (Core `docs/architecture/code-structure.md`).
- The user's rules are in downstream `AGENTS.md` ("Automated Testing Facility Boundary"); read only the ones your brief names.

**Commands.**
- Core tests: in `packages/fluxiq`, `npx vitest run <dirs>`.
- Core typecheck: in `packages/fluxiq`, `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .`; other packages `npx tsc --noEmit -p .`.
- Core structure audit: `node scripts/structure-audit.mjs` at the Core root.
- Rebuild Core libraries (needed before domain tests see a Core change), Core root:
  `pnpm --filter @fluxiq/contracts --filter @fluxiq/sdk --filter fluxiq --filter @fluxiq/client-gateway-websocket --filter @fluxiq/ui-components build`.
  If it fails on a file you do not own, say so and wait a few minutes before one retry.
- Domain tests, downstream root: `DOMAIN_TEST_BUILD_LABEL=t1125-<your label> node domain/scripts/test-domain.mjs <paths>`.
- Domain check: `pnpm --filter @fluxiq-web-extension/domain check`. Extension check: in `apps/extension`, `pnpm check`.
- Downstream structure audit: `node scripts/structure-audit.mjs` at the downstream root.
- Full suites (`pnpm check`/`pnpm test` at a root, Core's whole vitest) are not yours to run.

**Report** to `docs/working/fluxnode-only-plan/reports/t1125/<label>.md` (downstream tree): the cause as you confirmed it, what changed and why, every command with its observed output, what you did not verify. End your final message with the return contract.
