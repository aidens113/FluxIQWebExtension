# Brief (worker-heavy): t1142 round 2, restart rows, secret inputs in the offline trial, a clean tree

**Goal.** Bring t1142 to mergeable, fixing each item at its root, in `C:/Users/osrs_/FluxStuff/fxwork/t1142`
(`!FluxIQ` and `!FluxIQWebExtension`, branch `task/t1142-client-reconnect`). The lead has committed
round 1 (Core f3bdd790f) and merged Core `dev`, which now carries t1140 (its harness and its two
fixes). Read your round 1 report (`docs/working/environment-definition-plan/reports/t1142-client-reconnect.md`
in the downstream tree) first; rewrite it to the present state at the end.

1. **Secret inputs in the offline trial.** A recorded trace now holds each secret input as a binding
   to its input (`runtime/recording/gateway-trace/secret-inputs/`), and the answer-first offline
   engine (`service/answer-first/offline-engine/check.ts`) puts the reading run's own values back in a
   memory-only copy. `offline-trial/state/run.ts` must do the same, reusing that code, with a test.
2. **A clean tree.** fluxiq `tsc` reports 14 errors and the real-sql group 5 failures on this branch
   that `dev` does not have. Find which commit of this branch brought each and fix it at the cause.
3. **`engine-restart-during-run`, orderly stop.** The draft Flow built from a carried-on attempt ends
   with an extra wait after the last act, and the whole-Flow check fails it (`argument_mismatch`).
   Trace why the draft takes it from a carried-on attempt and fix that.
4. **The same situation, after a kill.** Core answers `attempt.act_look_first` for an act that may
   have landed. Give the harness's simulated model the move a model is told to make there, and make
   Core's words there name no web concept ("page" and the like): an environment's own words come
   from its definition.
5. **An unanswered lasting act is not a step of the draft** (`lost-answer-not-twice`, the rows now
   labelled "t1134 round 3"): after the settling read the Flow has no step and Core turns the
   completion down. Fix it in the draft.
6. **A follower of a killed engine's run may never hear its ending.** A run's record is saved after
   each event is told, so a restored run can number its ending below what a follower already read
   (you measured event 30 read, ending 26 and 27). Make an ending always reach a follower that has
   read further (run, registry, `events/event-stream.ts`, the SDK's `follow-run.ts`), with a test.

**Must not touch** (other teams): the t1144 and t1145 briefs' files (both in
`fxwork/t114{4,5}/!FluxIQWebExtension/docs/working/environment-definition-plan/briefs/`) and
`docs/fluxnodes/` (t1145; report the stale line `guides/runs-and-people.md:99` instead).
Not yours: `.structure-baseline.json`, versions. Never commit or push; never run git merge.

**Rules.** Root cause, never a cap, wait, retry count or special case; no backward compatibility;
nothing web in Core's logical parts; FluxNodes stay the only way in; nothing the model is told
mirrors a task. One exported thing per file; tests in `tests/` beside their source; each fix has a
test that fails with it taken out. No live model, no browser, ports 4000/3000/4777 free. No Fable.

**Heavy steps**, one at a time, each through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs
run <label> --need-gb <n> -- <command>`; keep each run's whole output (the test-group runner keeps a
failing group's in `test-results/vitest-groups/`).

**Acceptance.** fluxiq `tsc` (`--max-old-space-size=8192`) with 0 errors; the changed directories'
vitest groups all passing; `engine-restart-during-run`, `lost-answer-not-twice` and `secret-input-on-resume`
with 0 failed; `node scripts/any-environment/run.mjs --all --model simulated` with 0 failed (rows
pending on another team's defect named); both structure audits last.

**Report** to the round 1 report's path, rewritten. End with the return contract.
