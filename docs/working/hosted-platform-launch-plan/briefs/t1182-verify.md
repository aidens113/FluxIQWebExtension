# Brief: t1182-verify (worker, Sonnet)

Goal: verify Core task t1182 (the four Wave 10 Core fixes, `fluxiq@0.89.10`), fix whatever its checks show,
and leave it ready for the lead to merge. It was written and pushed but stopped before verification.

Tree: `C:/Users/osrs_/FluxStuff/fxwork/t1182/!FluxIQ`, branch `task/t1182-wave10-core-fixes` (`dfe1d0b79`).
Context: `docs/working/language-driven-flow-loop-plan/reports/handoff-2026-12-06-chrome-extension-waves-1-10.md`
in the main extension checkout, section 3's t1182 rows and section 4 only. Read
`docs/working/hosted-platform-launch-plan/briefs/common.md` (same checkout) for the shared rules; the
worktree and report paths there do not apply to you, the ones here do.

Owned paths: the 28 files `git diff --stat dev...HEAD` lists in that tree, and their tests. Nothing else.
Must not touch: any other Core or extension file; git; the Lab; package versions (it is already 0.89.10).

Steps:
1. `git -C <tree> diff --stat dev...HEAD` to list the files; read the diff.
2. `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <tree>`.
3. `node scripts/structure-audit.mjs` in the tree.
4. The no-web-words test and every changed test file plus `vitest related` on the changed sources, through
   the heavy gate (`heavy-slot.mjs run t1182-verify -- pnpm --filter fluxiq exec vitest run <files>`).
5. Fix any failure at its cause, inside the owned files. If a fix needs a file outside them, stop and report.

Acceptance: typecheck-changed clean, audit passed with no baseline growth, every selected test passing.
No live or paid run. Report: `C:/Users/osrs_/FluxStuff/fxwork/t1182/t1182-verify-report.md`, then the
return contract from common.md.
