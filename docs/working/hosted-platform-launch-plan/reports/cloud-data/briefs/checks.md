# Rules and checks every cloud-data worker follows

- Trees: Core `C:/Users/osrs_/FluxStuff/fxwork/t1193/!FluxIQ`, extension `C:/Users/osrs_/FluxStuff/fxwork/t1193/!FluxIQWebExtension`.
  Edit only there and only your owned paths. Never the main checkouts. No git that changes anything, no version bumps.
- Read `briefs/common.md` sections "Checks" and "Never" (extension tree, `docs/working/hosted-platform-launch-plan/`).
- Core rules: one exported thing per file, a barrel `index.ts` in every new directory, tests in a `tests/` folder
  beside their subject, Core's no-web-words check (no page, site, browser, DOM, selector, click, tab, address in
  `packages/fluxiq`; `apps/web` and HTTP may use them). No backward compatibility shims. No capping a symptom.
- Typecheck changed code only: `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <tree>`.
- Structure audit: `node scripts/structure-audit.mjs` run in the tree you changed.
- Every vitest run and build through the heavy gate, one at a time:
  `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run cloud-data-<label> -- pnpm --filter <pkg> exec vitest run <files>`.
  Run only your tests and the tests beside the files you changed (`vitest related <files> --run` where it fits).
  Never a whole package suite, `pnpm check`, `pnpm test`, `tsc --noEmit` on a package, or a full build.
- No paid model calls, no live runs. Docker only with label `com.fluxiq.cloud.project=cloud-data`; remove what you
  created; never a global prune; never port 4000. Leave no background process running.
- Never print or write a secret, password, key or token into a report or log.
- Report: `<extension tree>/docs/working/hosted-platform-launch-plan/reports/cloud-data/<label>.md`: what changed,
  exact commands and observed output, not verified, open questions. End your final message with the return contract.
