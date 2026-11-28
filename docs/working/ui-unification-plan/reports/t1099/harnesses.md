# t1099 harnesses: provider-free Lab run report

## Outcome

Partial. Both named Lab commands were launched through the heavy slot, both were refused by the Lab's `behind-dev` live-run guard before anything was built or started. No run id, no evidence directory, no model calls, no watcher alerts, no spend ($0). Nothing was bypassed.

## What changed and why

- No repository files were edited.
- Only scratch output was written: `C:/Users/osrs_/FluxStuff/fxwork/t1099/run-bigbox.out`, `C:/Users/osrs_/FluxStuff/fxwork/t1099/run-kestrel.out` (outside the repository tree), and this report.
- The `docs/working/ui-unification-plan/reports/t1099/` directory was created to hold this report.

## Commands run and observed results

1. `node scripts/check/core-build.mjs` (in `C:/Users/osrs_/FluxStuff/fxwork/t1099/!FluxIQWebExtension`) printed:
   `core-build: FluxIQ Core's build at C:\Users\osrs_\FluxStuff\fxwork\t1099\!FluxIQ is current with its source.`

2. `heavy-slot.mjs run t1099-bigbox -- pnpm lab attempt bigbox-retail --task bigbox-retail-new-store-cheapest-towels --authoring-mode answer-first --scripted-model --attempts 4`
   - The slot queued behind an earlier ticket, then acquired a slot (16.83 GiB reserved).
   - Lab refusal text, verbatim:
     `[lab] run refused by rule "behind-dev": this repository, C:\Users\osrs_\FluxStuff\fxwork\t1099\!FluxIQWebExtension, is at d92d33a, which lacks 6 commit(s) of its local dev (c9ffd4b); the FluxIQ Core it builds against, C:\Users\osrs_\FluxStuff\fxwork\t1099\!FluxIQ, is at 81e0b44, which lacks 6 commit(s) of its local dev (586a84b).`
     `[lab]   To satisfy it: In C:\Users\osrs_\FluxStuff\fxwork\t1099\!FluxIQWebExtension and C:\Users\osrs_\FluxStuff\fxwork\t1099\!FluxIQ, run git merge dev (creating or fetching a local dev branch first if there is none); then rebuild Core's libraries (pnpm --filter fluxiq build in C:\Users\osrs_\FluxStuff\fxwork\t1099\!FluxIQ) and the extension (pnpm --filter @fluxiq-web-extension/extension build), and run again. Or ask the user to create C:\Users\osrs_\FluxStuff\lab-slots\OVERRIDE-behind-dev.`
     `[lab] Nothing was built or started; this refusal cost nothing. Overrides are files only the user creates; there is no flag.`
   - Final JSON line: `{"status":"failed","category":"lab.live-guard","rules":["behind-dev"],"message":"run refused (behind-dev): ...","spentUsd":0}`
   - Exit code 1.
   - Per-attempt model calls: none (no attempt started). Watcher alerts: none (no run). Run id and evidence directory: none issued.

3. `heavy-slot.mjs run t1099-kestrel -- pnpm lab attempt auction-marketplace --task auction-marketplace-kestrel-auctions --authoring-mode answer-first --scripted-model --attempts 4`
   - The slot waited on `insufficient system commit headroom for the reserved peak` for a while, then acquired a slot (16.83 GiB reserved).
   - The Lab refused with the identical `behind-dev` rule text (same two repositories, same commit counts, `spentUsd: 0`), and printed the same "Nothing was built or started" line.
   - Final JSON line: `{"status":"failed","category":"lab.live-guard","rules":["behind-dev"],...,"spentUsd":0}`, exit code 1.
   - Per-attempt model calls, watcher alerts, run id and evidence directory: none.

## Not verified

- No provider-free run executed, so no attempt, model-call count, watcher result or evidence was produced. The two tasks are unverified for this commit.
- Did not inspect the Lab's own code or run `git merge dev`, rebuild, or create the override file: the brief forbids working around the refusal, and the repair steps are for the supervisor.

## Open questions or contradictions found

- The tree is at `d92d33a`, six commits behind its local `dev` (`c9ffd4b`). Core is at `81e0b44`, six behind its local `dev` (`586a84b`). The supervisor needs to merge `dev` into both trees and rebuild Core libraries and the extension before these runs can start.
- The `core-build` check passed while the trees lag `dev`, so currency of Core's build is not the same as the `behind-dev` guard passing.

Outcome: Partial
Changed: C:/Users/osrs_/FluxStuff/fxwork/t1099/!FluxIQWebExtension/docs/working/ui-unification-plan/reports/t1099/harnesses.md (report only; scratch outputs at C:/Users/osrs_/FluxStuff/fxwork/t1099/run-bigbox.out and C:/Users/osrs_/FluxStuff/fxwork/t1099/run-kestrel.out)
Validation: `node scripts/check/core-build.mjs` -> "core-build: FluxIQ Core's build ... is current with its source."; `heavy-slot run t1099-bigbox -- pnpm lab attempt bigbox-retail ... --scripted-model --attempts 4` -> refused, behind-dev, spentUsd 0, exit 1; `heavy-slot run t1099-kestrel -- pnpm lab attempt auction-marketplace ... --scripted-model --attempts 4` -> refused, behind-dev, spentUsd 0, exit 1
Not verified: no provider-free attempt ran, so no model calls, alerts, run ids or evidence exist; the two tasks remain unproven for this commit
Report: C:/Users/osrs_/FluxStuff/fxwork/t1099/!FluxIQWebExtension/docs/working/ui-unification-plan/reports/t1099/harnesses.md
Notes: Both runs refused by the behind-dev guard (tree d92d33a and Core 81e0b44 lack six commits of local dev); nothing was bypassed. Supervisor must merge dev into both trees and rebuild before a rerun.
