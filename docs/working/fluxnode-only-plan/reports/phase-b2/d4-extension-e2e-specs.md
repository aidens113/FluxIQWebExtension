# d4: extension e2e specs (t1114 phase B2)

## Outcome
Done. Both specs compile; extension check exits 0.

## What changed and why
- `live-state-digest.spec.ts`: it proved the content script and domain produce state digests that follow a real page (change, undo returns to the earlier digest), but through Core's removed recovery exploration and reducer. Rewritten to drive the domain evidence runtime directly (`executeTool` with `WEB_LLM_RUN_NODE_TOOL_ID`, nodes `web.output.dom-capture_snapshot` and `web.output.dom-click`, the way a FluxNode run calls it) against the real content script on local-classifieds, and assert the `stateDigests` before/after: open changes it, the undo restores it, the next press starts from the restored state. Dropped the assertions about the reducer's dropped steps and single replayable press (Core machinery that no longer exists). Provider, policy and run-detail scaffolding removed.
- `social-read-discloses-kept.spec.ts`: steps 1-3 (content-script read and disclosure) kept unchanged. The closing scripted-judge check (`verifyAutomationStudioRunResult`) proved only Core's result verifier, which is gone from Core source (grep found no definition), and nothing of the content script; that case was deleted and the header says so.

## Commands run and observed results
- `cd apps/extension && pnpm check` -> exit 0 (extension:check built, 77 s).
- `node scripts/structure-audit.mjs` -> "structure-audit: passed (243 warning(s), 524 baselined)" (note: 11 baseline entries can now be lowered; baselines untouched per brief).

## Not verified
- No browser launched; the rewritten digest spec has not run live. Assumptions: the runtime result's `page` string carries the handle lines (as the old `collectPageViews` relied on), and `consequences: []` is accepted for a disclosure click.

## Open questions or contradictions found
- None. Baseline can be lowered by the lead with `pnpm structure:baseline`.
