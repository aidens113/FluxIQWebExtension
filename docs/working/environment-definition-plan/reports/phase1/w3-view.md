# W3 view report

Outcome: Done, with one deviation (the zod schema is hand-written, see below).

## Exports (`FLUX/src/runtime/environment-nodes/view/index.ts`)
- `type EnvironmentNodeShown = { id; ref; role?; text?; value? }` (no `value` when secret).
- `renderEnvironmentView(view: EnvironmentView, ids: ReadonlyMap<EnvironmentNode, string>, options?: { tokenAllowance?: number }): EnvironmentViewRendering`.
- `type EnvironmentViewRendering = { text; shown: ReadonlyMap<string, EnvironmentNodeShown>; runs: readonly EnvironmentViewRun[]; estimatedTokens; allowanceEstimatedTokens; settled }`.
- `type EnvironmentViewRun = { id; parentId?; total; shown: { startIndex; endIndexExclusive }; nodes: readonly EnvironmentNode[] }` (only collapsed runs listed; `nodes` is every captured member).
- `ENVIRONMENT_VIEW_DEFAULT_TOKEN_ALLOWANCE = 20_000`, `ENVIRONMENT_VIEW_MIN_RUN_LENGTH = 2`.
- `CORE_SHOW_MORE_TOOL_ID = "core.show_more"`, `coreShowMoreParamsSchema` (zod-shaped `safeParse`), `type CoreShowMoreParams`.
- `class EnvironmentViewSession(options?: { tokenAllowance? })`: `update(view, ids)`; `showMore(params: unknown, ids)` -> `{ ok: true; text; range; total } | { ok: false; code; message }`; `resolve(id, lookup)` -> `{ ok: true; node } | { ok: false; code; message }`. Note `showMore` takes the current id map as a second argument (needed to id the range's nodes).
- Failure codes: `core.show_more.invalid | unknown_run | out_of_range`; `environment.node.gone | unknown | not_shown`. Run ids are `run-<first member id>`.

## File map (all under `view/`)
shown, run, rendering, entry, has-content, build-entries (folding), line-text, layout (runs, collapse lines, shown map), estimate-text, render (allowance fit), session, show-more-tool-id, show-more-params, default-token-allowance, min-run-length, index; `tests/` support.ts, render, session, build-entries tests (17 tests).

## Carried constants
- Allowance 20_000: web `domain/src/runtime/llm-evidence/tools.ts` line 131.
- Minimum run length 2: web `lean/lists.ts` line 40 (`largest.length > 1`). Collapse halves the longest run then binary-searches the largest count that fits, as the web's `token-projection.ts` does.

## Lead decisions
1. Estimates use only `estimateAutomationStudioLlmTokensFromUtf8Bytes` (via `estimate-text.ts`); fields and comments name them estimates.
2. Range is `{ startIndex, endIndexExclusive }` with `total` beside it; no cursor ledger. Authority is the current rendering's ids, ranges shown since, and the caller's retired lookup.

## Deviation
`fluxiq` has no zod dependency (not resolvable; verified `node_modules`, package.json). The brief asked for a zod schema, so `coreShowMoreParamsSchema` is a hand-written zod-shaped object (`safeParse` with `success/data/error.issues`), strict keys. A real zod schema would belong in contracts (not owned by me). Say if W4 wants it moved there.

## Checks
1. `pnpm.cmd exec vitest run src/runtime/environment-nodes/view` -> 3 files, 17 tests passed.
2. `pnpm.cmd --filter fluxiq check` -> no errors printed (build-cache step ran the tsc, 113 s); I read only the tail, no diagnostics appeared.
3. `node scripts/structure-audit.mjs` -> `structure-audit: passed (591 warning(s), 1747 baselined)`; no warning in my paths.
4. Grep for web terms over `view/` -> one hit in a comment path, reworded afterwards (not re-grepped after the last edit beyond the edit itself).

## Not verified
Collapse tuning against real-size views; the final grep after rewording the comment.
