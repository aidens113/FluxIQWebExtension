# Brief (worker-heavy): t1147, prompt caching that works on every decision

**Goal.** Within one task, every model call after the first reads the cache the call before it wrote; nothing in the
cached part changes between decisions; nothing is sent twice. Live evidence (read-only; never copy it into a repo):
`C:/Users/osrs_/AppData/Local/Temp/claude/s/563693504118/scratchpad/live-records-1/records.owing-list/run-1/steps/*-decide/`
and `.../live-hub-2/hub.set-two/run-1/steps/*-decide/` (`request.json` is the Anthropic body; `response.json` is the
stream, its `message_start` usage holds the cache figures). In both runs call 1 wrote about 16,000 tokens and call 2
read 0 and wrote about 17,000 again; from call 3 the cache was read. Each explored task pays the write twice.

**Found by the lead, to confirm and fix at the cause:**
1. The tool list changes between decisions: call 1 offers 10 tools, call 2 offers 11 (`core.show_more` added at index
   2, the rest shifted). Tools come first in the cached part, so this discards the whole cache. Trace why a tool's
   offer depends on the decision (see `framework/environments/evidence/show-more/`, `hooks/look/core-look.ts`, and
   where the loop assembles its tools) and make a run's tool list fixed from its first decision; a tool with nothing
   to act on yet answers so when called. Check every other part before the moving breakpoint the same way.
2. Every tool's full description is sent twice: once as the provider's `tools`, and again in
   `messages[0].content[0]` under `evidenceLoop.tools`. Send it once.
3. Proof. An offline test through the real request builder and the Anthropic body (`runtime/models/providers/anthropic/`)
   that builds consecutive decisions of one run (a tool offered late included) and shows everything up to each
   cache breakpoint of decision n is byte-identical at the start of decision n+1; and a fixture-free check of the
   recorded usage so a harness run reports cache read and written per call. `runtime/llm/evidence-loop/tests/request-prefix.test.ts`
   already claims a stable prefix and missed this: say why, and make the new test catch it (fails on today's code).

**Owned (Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1147/!FluxIQ`, branch `task/t1147-prompt-cache`):**
`runtime/models/providers/anthropic/**`, `framework/environments/evidence/show-more/**`, `framework/environments/evidence/hooks/**`,
`framework/environments/evidence/evidence-runtime.ts`, `runtime/environment-nodes/view/**`, `runtime/llm/harness/**`,
`scripts/any-environment/lib/model-calls.mjs` and `lib/table.mjs`, tests beside each, Core docs on caching. Any other file
the trace shows the fix needs, if no other team edits it.

**Must not touch** (other teams are editing them): any file shown modified by `git -C <tree> status` in
`fxwork/t1142/!FluxIQ`, `fxwork/t1144/!FluxIQ`, `fxwork/t1145/!FluxIQ` and `fxwork/t1146/!FluxIQ` (today that
includes `runtime/llm/evidence-loop/index.ts`, `decision.ts`, `answered-request.ts`, `completion-*.ts`, `resume.ts`,
`tests/request-prefix.test.ts`, everything under `runtime/llm/provider-task/**` and `evidence/run-node/**`); also
`runtime/llm/loop-budget.ts`, `build-purse/**`, `docs/fluxnodes/`. If the root fix needs one, stop and report the file
and the exact change; the lead routes it. Not yours: `.structure-baseline.json`, versions (say which bumps are needed).

**Rules.** Root cause, never a cap, wait, retry count or special case; no backward compatibility; nothing web in Core's
logical parts; one exported thing per file; tests in `tests/` beside their source; each fix has a test that fails with
it taken out. No live model, no paid call, no browser; ports 4000, 3000 and 4777 stay free. Never commit, push or merge.
No Fable.

**Heavy steps**, one at a time, each through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run
<label> --need-gb <n> -- <command>`; wait for the gate however long it queues, and keep each step's whole output.

**Acceptance.** The new tests pass and fail with the fix taken out; fluxiq `tsc` (`--max-old-space-size=8192`) 0 errors;
`node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <changed dirs>` in `packages/fluxiq` passing;
`node scripts/any-environment/run.mjs --all --model simulated` 0 failed; both structure audits last.

**Report:** `docs/working/fluxnode-only-plan/reports/t1147-prompt-cache.md` in the downstream tree, with each command and
its observed result, and how many tokens a decision now sends before and after. End with the return contract.
