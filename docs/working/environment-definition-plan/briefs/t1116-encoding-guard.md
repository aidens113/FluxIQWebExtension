# Brief: t1116 encoding guard

**Goal.** Add a structure-audit rule, `text-encoding`, that fails the audit when a tracked text file holds UTF-8 that was decoded as cp1252/Latin-1 and re-encoded (mojibake). On 2026-11-28 a commit turned `" · "` into a three-times-encoded middle dot in `WEB_AUTOMATION_EXTRACT_LINE_SEPARATOR`, and test strings compared corrupted text with itself, so tests could not catch it; an October commit did the same to a comment. t1115 restored every instance in both repositories; this rule stops the next one at the build.

**Worktrees.** Core: `C:/Users/osrs_/FluxStuff/fxwork/t1116/!FluxIQ`. Extension: `C:/Users/osrs_/FluxStuff/fxwork/t1116/!FluxIQWebExtension`. Branch `task/t1116-encoding-guard` in both.

**Owned paths.**
- Core: `scripts/structure-audit/rules/text-encoding.mjs`, `scripts/structure-audit/rules/tests/text-encoding.test.mjs`, any registration line the audit needs (find how `shared-temp-root` or `docs-links` is wired), `scripts/structure-audit/config.mjs` if the rule needs config, and the rule's entry in `docs/architecture/code-structure.md` where the other audit rules are described.
- Extension: the verbatim copies of the Core files under `scripts/structure-audit/` (the whole folder except `config.mjs` is a mirror, see `scripts/check/core-mirror/mirrors.mjs`), and this repository's own `scripts/structure-audit/config.mjs` if config is needed.

- Extension, existing findings in old reports (the only other edits allowed): six corrupted dashes, restored to the original em or en dash, in `docs/working/mvp-final-month-plan/reports/lane-a-round3.md:1`, `docs/working/mvp-live-continuation-2026-10-03/reports/{c-judge-paging-evidence.md:1,declared-arrival-proof.md:1,live-call-authority.md:41}` and `docs/working/mvp-week2-automation-loop-plan/reports/w2-playback-latency-live.md:33,80`; and two lines that quote corrupted text on purpose, `docs/working/automation-project-agents-plan/reports/a8-bigbox-run-mv8c7unr-debug.md:229` and `docs/working/language-driven-flow-loop-plan/reports/t174-live-lane.md:123`, where only the quoted sequence is rewritten as code points (for example "U+00C2 U+00B7") and the sentence otherwise kept. Run the reference scanner over all tracked files to confirm nothing else.

**Must not touch.** Anything else. In particular no product source, no `.structure-baseline.json` entries for this rule (both trees are clean now: the rule must pass with zero findings and zero baseline), no other rule.

**What the rule does.**
- Scans every tracked text file (source, tests, Markdown, JSON, CSS, HTML, YAML, `.mjs`), as the audit's other repository-wide rules enumerate files; skip binary.
- Flags a line when it contains U+00C3 or U+00C2 immediately followed by a character a cp1252 decode of a UTF-8 continuation byte produces (U+0080-U+00BF and the cp1252 specials U+201A, U+20AC, U+2122, U+2026, U+2014, U+2013, U+2018-U+201E, U+2020-U+2022, U+02C6, U+02DC, U+0160, U+0161, U+0152, U+0153, U+017D, U+017E, U+0178, U+0192, U+2030, U+2039, U+203A), or U+00E2 U+20AC, or U+00E2 U+201A U+00AC. Reference scanner (same pattern; it skips report folders, the rule must not): `C:/Users/osrs_/AppData/Local/Temp/claude/bc302d3e1bd85154/43a5d5e1-fd52-4040-88b3-9ccf6139a0ca/scratchpad/mojibake-scan-all.mjs` (takes a repository root).
- Is an error, not a warning. The message names the file and line and says how to fix it: restore the original character from the file's history (`git log -p`), and never write files through a shell redirect or `Set-Content` that changes encoding.
- A file that must show such a sequence on purpose writes it with `\u` escapes; do not add an allow list.
- The rule's file header follows the house style of `shared-temp-root.mjs`: why the rule exists, what is counted, what is allowed.

**Tests** (`node --test`): double- and triple-encoded `·`, `…`, `—`, `£`, `×` are each found; real `· … — £ × é ã Ã ü ñ`, CJK, emoji, `Ã` before an ASCII letter (Portuguese `ÃO`), and escaped `\u00C3\u201A` text are not. Build the corrupted test inputs from escape sequences, so the test file itself passes the rule.

**Acceptance (run, quote output in the report).**
- Core: `pnpm.cmd structure:test` passes; `node scripts/structure-audit.mjs` -> `passed`.
- Extension: `node scripts/structure-audit.mjs` -> `passed`; `node scripts/check/core-mirror.mjs` -> in sync; the extension's own structure-audit rule tests pass (find their command in `package.json`).
- Probe in each repository: put a corrupted line in a scratch tracked-but-uncommitted file (e.g. add one to a test file, do not commit), show the audit fails naming it, then remove it and show it passes again.

**Report** to `C:/Users/osrs_/FluxStuff/fxwork/t1116/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/t1116-encoding-guard.md`, ending with the return contract. Do not commit or push.
