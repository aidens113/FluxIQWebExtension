# Brief i-test-audit-<part> (t1125 item 9): part `a` or `b` is in your prompt

Tier: worker (Sonnet). Read `briefs/t1125/_rules.md` (this folder) first; it holds the trees, rules and commands.

**Goal.** t1114 deleted about 880 Core and 125 downstream test files as dead. At least one guarded code that still ran (the extraction-vocabulary budget, restored at merge). For every deleted test file in your part, decide: does what it tested still exist and run in production? Restore each live one, adapted to today's API, as a new file in the `tests/` folder beside its subject today. List every dead one with the removed code that made it dead.

**Inputs** (in the scratchpad `C:/Users/osrs_/AppData/Local/Temp/claude/bc302d3e1bd85154/43a5d5e1-fd52-4040-88b3-9ccf6139a0ca/scratchpad/`): `core-deleted-tests.txt` (847 Core test files), `core-subject-exists.txt` (53 whose same-named subject file still exists), `ext-deleted-tests.txt`, `ext-subject-exists.txt`. Merges: Core `293a2cb4b`, downstream `7c422a184`. Read a deleted file with `git show <merge>^1:<path>`.

**Your part.**
- Part `a`: Core files under `packages/fluxiq/src/framework/**`, `programs/**`, `api-contracts/**`, `runtime/conversations/**`, `runtime/automation-activity/**`, `tests/**`, `apps/**`, `packages/contracts/**`, plus every downstream file.
- Part `b`: Core files under `packages/fluxiq/src/runtime/**` except `conversations` and `automation-activity`.

**Method.**
1. Mechanical first pass (a script file in the scratchpad, run with `node <file>`; no `node -e`): for each deleted test, read its relative imports at `<merge>^1` and check whether each imported module still exists at HEAD, and whether it was deleted in the same merge. A test whose every subject was deleted in the merge is dead: record the subject paths. A test whose subject was renamed or moved, or still exists, needs step 2.
2. For each remaining test: is its subject reached from production (grep for importers outside tests)? If yes, restore its still-meaningful cases against today's API. Never weaken an assertion to make it pass. A restored test that fails because the product is wrong: keep it failing, do not fix source, report it with the cause.
3. Skip what was already restored (check the tree for a test of the same subject).

**Owned:** new test files only, in `tests/` folders of your part's directories. You change no source file and no existing test.

**Must not touch:** any existing file. Other lanes edit `service.ts`, `service/answer-first/**`, `service/fluxnode/**`, `framework/environments/**`, `runtime/llm/**`, `packages/sdk`, `packages/client-gateway-websocket`: new test files there are fine, but run them only against the tree as it stands.

**Acceptance (quote command and output):**
- `npx vitest run <each restored file>` (Core) or the domain/test-runner runner (downstream) -> pass, or a listed product failure;
- Core typecheck -> no errors in your files; the structure audit of each tree -> no new violation in your files (a `tests/` folder needs more than one file; follow the audit's grouping rules).

**Report:** `docs/working/fluxnode-only-plan/reports/t1125/i-test-audit-<part>.md`: a table restored (deleted path -> new path, cases kept) and a table dead (deleted path -> removed code), with counts that add up to your part's total.
