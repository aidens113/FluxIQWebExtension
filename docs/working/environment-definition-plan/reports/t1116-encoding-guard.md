# t1116 encoding guard: report

## Outcome
Done. The `text-encoding` audit rule exists in Core, is mirrored verbatim into the extension, and both audits pass with zero findings and no baseline entry for it.

## What changed and why
Core (`C:/Users/osrs_/FluxStuff/fxwork/t1116/!FluxIQ`):
- `scripts/structure-audit/rules/text-encoding/text-encoding.rule.mjs`: the rule (error, no ratchet, no allow list). It scans every file in `ctx.files` with a text extension (js/ts variants, json, css, html, md, yml, txt). It flags U+00C2/U+00C3 followed by a cp1252-continuation character (the brief's set), and U+00E2 U+20AC or U+00E2 U+201A U+00AC. The message names file:line, says to restore the character from `git log -p`, and says never to write through a redirect or `Set-Content`. The header follows the `shared-temp-root.mjs` style. The regex is written with escapes, so the file itself passes.
- `.../text-encoding/tests/text-encoding.test.mjs`: 17 tests. Double- and triple-encoded middle dot, ellipsis, em dash, pound and times are found (built at run time by re-encoding). Single re-encoding is found, as are both E2-start forms. Real text is not flagged: `· … — £ × é ã Ã ü ñ`, CJK, emoji, `ÃO`, a lone Â, `ÃA`. Escaped `\u00C3\u201A` text, `.png`/`.lock` files, and multi-line reporting are covered.
- `docs/architecture/code-structure.md`: one bullet for the rule.
- Placement deviation from the brief: the brief names `rules/text-encoding.mjs` and `rules/tests/text-encoding.test.mjs`. The first placement made `rules/` hold 26 files, and `directory-files` fails past 25. I used the feature-owned folder form `rules/text-encoding/text-encoding.rule.mjs` (the same layout as `domain-boundary/`), which the audit and the `structure:test` glob both pick up. No baseline was touched.

Extension (`C:/Users/osrs_/FluxStuff/fxwork/t1116/!FluxIQWebExtension`):
- Verbatim copies of the two new Core files under `scripts/structure-audit/rules/text-encoding/`. `config.mjs` is not changed because the rule needs no config.
- Eight corrupted lines in old reports restored: six dashes (em dash in `lane-a-round3.md:1`, `c-judge-paging-evidence.md:1`, `declared-arrival-proof.md:1`, `live-call-authority.md:41`; en dash in `w2-playback-latency-live.md:33,80`; the original is judged from the context, and a leading BOM on two files was preserved). Two quoting lines rewritten as code points: `a8-bigbox-run-mv8c7unr-debug.md:229` and `t174-live-lane.md:123`.
- `git diff --stat`: 7 files, 8 insertions, 8 deletions.

## Commands run and observed results
- Reference scanner on the extension before the fixes: `hits: 8` (exactly the eight listed lines). After the fixes: `hits: 0`.
- Core `pnpm.cmd structure:test` -> `# tests 359 / # pass 359 / # fail 0`.
- Core `node scripts/structure-audit.mjs` -> `structure-audit: passed (590 warning(s), 1747 baselined).` (the baseline is unchanged; it was already carrying other rules).
- Core probe: appended a corrupted middle dot to `rules/as-never.mjs` -> `FAIL [text-encoding] scripts/structure-audit/rules/as-never.mjs:74: ...` and `1 violation(s) across 1 rule(s)`. Restored the file (`git status` showed it clean), audit -> `passed` again.
- Extension `node scripts/structure-audit.mjs` -> `structure-audit: passed (267 warning(s), 579 baselined).`
- Extension `node scripts/check/core-mirror.mjs` -> `core-mirror: 1 mirror set(s) match FluxIQ Core at ...!FluxIQ: structure-audit (90 files).`
- Extension structure-audit tests (`structure:test` globs) -> `# tests 359 / # pass 359 / # fail 0`.
- Extension probe: same corrupted line appended to `rules/as-never.mjs` -> `FAIL [text-encoding] ... as-never.mjs:74` and `1 violation(s)`. Restored (`git status` clean for it), audit -> `passed`.

## Not verified
- Full `pnpm check` in either repository (not run, per the narrow-checks rule).
- The rule's behaviour on non-text extensions outside the list (`.lock`, `.svg`, `.tsv` and so on) is deliberately unread.
- The original character in the six restored dashes is inferred from the byte sequence (E2 80 94 is an em dash, E2 80 93 an en dash).

## Open questions or contradictions found
- Placement deviation described above (the 25-file directory limit); the lead may want the brief's paths updated if other briefs name the old ones.
- Two of my first heredoc-written files were reviewed: the Write tool decoded some `\u` escapes in the test file into literal characters (for example in the "message names the file" test, which now holds a typed em dash), which is harmless to the rule, since a typed em dash is real text. The test file passes the audit.
- Not committed or pushed; both worktrees hold uncommitted changes.

```text
Outcome: Done
Changed: Core: scripts/structure-audit/rules/text-encoding/text-encoding.rule.mjs, scripts/structure-audit/rules/text-encoding/tests/text-encoding.test.mjs, docs/architecture/code-structure.md. Extension: the same two rule files (mirror), and 7 old report files under docs/working/*/reports/ (8 lines).
Validation: `pnpm.cmd structure:test` (Core) -> 359 pass, 0 fail; `node scripts/structure-audit.mjs` (both) -> passed; `node scripts/check/core-mirror.mjs` -> in sync, 90 files; probes in both repos failed naming as-never.mjs:74 then passed after restore.
Not verified: full pnpm check in either repository; non-listed file extensions.
Report: C:/Users/osrs_/FluxStuff/fxwork/t1116/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/t1116-encoding-guard.md
Notes: Rule lives in rules/text-encoding/ (not rules/ flat) because directory-files caps rules/ at 25 files.
```
