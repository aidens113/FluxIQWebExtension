# t1131 rule: bounds-register

## Outcome
Done. Rule built in Core, mirrored downstream, both registers empty.

## What changed and why
Core (`C:/Users/osrs_/FluxStuff/fxwork/t1131/!FluxIQ/scripts/structure-audit/`), copied byte-identical downstream:
- `rules/bounds-register/bounds-register.rule.mjs` (policy, header, findings), `rules/bounds-register/scan.mjs` (syntax walk, forms a-d, word split), `rules/tests/bounds-register.test.mjs`, `bounds-register.json` (`{ "entries": {} }`, per repository).
- `config.mjs`: one `boundsRegister` key (Core: packages/fluxiq|contracts|sdk src; downstream: domain/src/, apps/extension/src/, packages/*/src/).
- Downstream `scripts/check/core-mirror/mirrors.mjs`: register file added to the structure-audit mirror's exclude.
Deviation from the brief: the rule is not at `rules/bounds-register.mjs`. `rules/` was at the 25-file `directory-files` limit, so the rule lives in a `rules/bounds-register/` subdirectory as `bounds-register.rule.mjs` (the loader's convention, like `domain-boundary/`). The test stays at the requested path.

## Commands run and observed results
- Core `node --test scripts/structure-audit/rules/tests/bounds-register.test.mjs` -> `# tests 14 / # pass 14 / # fail 0`; downstream copy the same.
- `cmp` of the 3 rule/test/scan files between trees -> identical. Downstream `node scripts/check/core-mirror.mjs` -> `core-mirror: 1 mirror set(s) match FluxIQ Core ...: structure-audit (93 files).`
- `node scripts/structure-audit.mjs` Core -> `structure-audit: 760 violation(s) across 1 rule(s).` Downstream -> `structure-audit: 614 violation(s) across 1 rule(s).` Zero FAIL lines from any other rule in either tree (the rule is the only rule failing; an earlier directory-files failure was fixed by the move above).
- Counts by form (one per key per file), also the full findings (array of {path,line,key,form}) in `bounds-core.json` and `bounds-downstream.json` beside this report:
  - Core 760: a 461, b 4, c 286, d 9.
  - Downstream 614: a 452, b 0, c 151, d 11.
- `--rule bounds-register --json` ran in both trees and lists every bound (760 / 614 findings).

## Not verified
- No manual review of the 1374 findings for false positives beyond a spot check of keys; classes are for the next lane.
- The dump script was a scratch file outside the repos; the JSON lists come from `scanBounds` directly, not from `--json` output.
- Line endings: Core's existing files are CRLF in this worktree, so a raw `diff -r` of the old rules differs; `core-mirror.mjs` passes. New files are LF in both trees.

## Open questions or contradictions
- Class property anchor key is `Class.name` (e.g. `Cls.HASH_MAX_DEPTH`), as form b; form c under a class property uses `Class.name.path`.
