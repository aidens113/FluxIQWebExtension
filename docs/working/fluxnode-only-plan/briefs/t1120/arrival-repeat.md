# t1120 lane arrival-repeat (worker-heavy, Opus)

Read `docs/working/fluxnode-only-plan/briefs/t1120/common.md` first; its rules bind this lane. Label: `arrival-repeat`.

**Failing tests (owned files, under `domain/src/runtime/llm-evidence/`):**
- `node-run/tests/arrival.test.ts` (7): build arrival, the arrival mark refused as an unexpected key, dry run after arrival, resumed build, host restart (t728), Core frame set by another copy of Core.
- `tests/repeat-across-explorations.test.ts` (4): first refusal of a new exploration, "a call Core did not mark as its opening is not one", re-author opens a new conversation, brief run beside others (t728).
- `node-run/press-effect/tests/acted-on-card.test.ts` (2): "a lone card's words never reach the page view ...", "naming a press by its dialog shows the model nothing new: the look is byte-identical ...".

**Cause unknown.** These tests revolve around Core's opening look, the arrival mark and per-brief counts. Candidates: `4eab11a3a` (t1103, look retired: `web.look.retired`), the 2026-11-28 "no look action" and "whole page to the model" rules, and the t1113 environment-definition merge (`4968d5f29`) or Core changes it depended on (Core is read-only; the Core worktree beside this one is Core dev). Read the actual failure output first, then trace. Decide by the user's rules whether the product regressed or the test encodes removed behaviour (for instance a "look" that no longer exists should become whatever call now opens a build and delivers the page). If the cause is in Core, report it with the Core file and commit and leave the test failing.

**Fragments:** `node-run/tests/arrival tests/repeat-across-explorations node-run/press-effect/tests/acted-on-card`
