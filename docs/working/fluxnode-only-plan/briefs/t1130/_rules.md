# t1130 shared rules and commands (every brief points here)

**Trees.** Core `C:/Users/osrs_/FluxStuff/fxwork/t1130/!FluxIQ` (Core paths below are under `packages/fluxiq/src/` unless they start with `packages/`, `apps/`, `scripts/` or `docs/`). Downstream `C:/Users/osrs_/FluxStuff/fxwork/t1130/!FluxIQWebExtension`. Branch `task/t1130-followups-round2` in both; never switch it.

**Others work beside you** in both trees on disjoint files (five other workers of t1130, and teams t1131-t1134 in their own trees). A type or test error in a file you do not own is not yours: list it in your report, do not fix it. If your fix needs a file you do not own, stop and report the exact change.

**Never touch** (other lanes own them): downstream `domain/src/runtime/llm-evidence/**`, `domain/src/element-fingerprint/**`, `domain/src/recording/**`, `domain/src/runtime/offline-reads/**`, `apps/extension/src/content/**`; Core `framework/environments/**`, `server/cli/**`, `packages/ui-components/**`, `apps/web/src/features/settings-page/**`, `packages/contracts/src/settings/**`, `packages/contracts/src/fluxnode/run/{context,result,settings,setting-sources,index}.ts`, `framework/automation-service/service/fluxnode/spec/options.ts`, `.../fluxnode/overrides/**`; any working document except your own report. If a root cause sits in one of them, stop and say so in your report.

**Rules.**
- Write files with the file tools only: no shell redirects, no `sed -i`, no `node -e`, no python. Never touch file mtimes.
- Never run mutating git (commit, stash, checkout, reset, add, restore). Read-only git (diff, log, show) is fine; deleted tests are readable with `git show 7e7466ed6^:<path>`.
- Fix the root cause (downstream `AGENTS.md`: "Fix the root cause, never cap the symptom"; "A task ends only with its final result or with its budget gone"; "No arbitrary limit ends or resets a run"). Never raise a timeout, add a count or size cap, weaken an assertion, or skip a test.
- No backward compatibility (user, 2026-12-02): no converter, alias or reader kept only for old data; change callers and data in the same unit.
- Tests first: write the failing test, show it fail, then fix. Tests live in a `tests/` folder beside their subject.
- Both repositories are public: write no exploit steps or descriptions of weaknesses.
- Text a person sees is written for the person, plainly, with no em dashes.
- One exported thing per file, a barrel in every directory, never extract-and-drop (Core `docs/architecture/code-structure.md`).

**Commands.**
- Core tests, in `packages/fluxiq`: `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <dirs>`. Never a bare `npx vitest run` (it leaves out the real-SQL group).
- Core typecheck: in `packages/fluxiq`, `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .`; other packages `npx tsc --noEmit -p .`.
- Core structure audit: `node scripts/structure-audit.mjs` at the Core root.
- Rebuild Core libraries (only when a downstream test must see a Core change), Core root:
  `pnpm --filter @fluxiq/contracts --filter @fluxiq/sdk --filter fluxiq --filter @fluxiq/client-gateway-websocket --filter @fluxiq/ui-components build`.
  Another worker may rebuild at the same moment; if it fails or a domain run says dist is incomplete, wait a few minutes and retry once.
- Domain tests, downstream root: `DOMAIN_TEST_BUILD_LABEL=t1130-<your label> node domain/scripts/test-domain.mjs <paths>`.
- Downstream structure audit: `node scripts/structure-audit.mjs` at the downstream root.
- Full suites (`pnpm check`/`pnpm test` at a root, Core's whole vitest) are not yours to run.

**Report** to `docs/working/fluxnode-only-plan/reports/t1130/<label>.md` (downstream tree): the cause as you confirmed it, what changed and why, every command with its observed output, what you did not verify. Keep it short. End your final message with the return contract.
