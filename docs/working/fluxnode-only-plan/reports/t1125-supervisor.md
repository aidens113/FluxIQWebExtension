# t1125 FluxNode follow-ups: sub-supervisor report

Date: 2026-12-02. Trees: Core `fxwork/t1125/!FluxIQ`, downstream `fxwork/t1125/!FluxIQWebExtension`, branch
`task/t1125-fluxnode-followups` in both. Briefs: `briefs/t1125/` (shared rules in `_rules.md`). Worker reports:
`reports/t1125/`. Nothing committed.

## Outcome

Done for items 1 to 8 and 10 to 12 and the lead's extras A and B, with the open items below. Item 9 is Partial: every
deleted test is classified and 60 live files are restored, but 42 Core files whose behaviour still runs were not ported
(they drive the removed service door and need a one-door harness; ready to brief). Every acceptance check I ran passes
on the integrated tree (results below).

## What each item now does (verified by me on the integrated tree)

1. **Ending status.** `@fluxiq/contracts` `FLUXNODE_RUN_STATUSES` gains `failed`; new `FLUXNODE_RUN_ENDING_CODES`
   (`offline_engine_failed`, `pipeline_failed`, `run_failed`) and optional `endingCode`/`endingCause` on the result.
   Core sets them where a run ends in failure; the SDK, the HTTP state and ui-components follow, and the chat's closing
   line (`runtime/conversations/fluxnodes/ending-words.ts`, ui-components `fluxnode/outcome.ts`) says what happened and
   why. A Stop stays a stop. Lane a, Sonnet.
2. **Explore-mode drafts pay twice.** Cause: in the `build` route a known start's steps were seeded as the model's own
   and never dropped when the attempt did not run them. `draft-assembly/known-start.ts` drops unrun steps at assembly.
   Lane b, Sonnet.
3. **Toggle and the web engine.** Cause: the web trace-state rule counted `ensureState` as a real difference, so the
   drafted press matched no recorded act. New `stated_toggle` normalisation in
   `domain/src/runtime/offline-reads/state-domain/` drops it only where the control does not already show the stated
   state. Downstream only. Lane c, Opus.
4. **Judge and a web lasting act.** Production missed the states too, since 2026-11-28: the web runtime refuses Core's
   unmarked page look as a model look (`web.look.retired`), and nothing marked Core's own looks after `7e7466ed6`. The
   look's home (`service/end-view/look.ts`) now runs as Core's move, which covers the judge's witnesses and the look after
   a person's Continue (`person-needed-tool-calls.ts`). Lanes d (Opus) and j2 (Sonnet).
5. **Starting screen.** `metadata.environmentView` is off the wire. The trace records the view Core's view store already
   holds when it claims a session (new `ClientGatewayService.traceHolders`), with no message to the client; the engine
   reads it (`offline/start-view.ts`). An older recording with no starting screen is `not_covered` with a plain note and
   the run carries on. Lane h's first version asked the client for its screen before every act, with an unbounded wait;
   I sent it back (lane j1) to the lead's design. `@fluxiq/client-gateway-websocket`'s environment client is back to its
   pre-h API.
6. **Offers on replay.** A drafted step carries `tookOffer?: true` (Core `runtime/flow-authoring/draft/step.ts`), set by
   the domain from `webPressTookOffer`; `sometimes-present.ts` never makes such a step optional, the gate says so in
   plain words, and `interruption.ts` never treats it as an interruption (covers imported steps). The unused
   `controlIntents` output and its helpers are removed; `resolved-control-intent.md` describes today's code. Lanes e
   (Opus) and j2.
7. **Build lifecycle.** Core `runAutomationStudioDomainBuild` (`domain-build-state/build-lifetime.ts`) runs
   `startBuild`, the build, `endBuild`, then the bundle's `buildEnded` hook, once however the build ended; declared on
   the binding type. Every domain build memory drops a build on the hook and reloads from the store; the cleared-way-out
   cache drops its in-process copies. All `REMEMBERED_BUILDS` counts are gone. Lane f, Opus.
8. **Dead code.** No Core caller of `validateTargetOverrideEvidence` or `handleEvidence`: the shown-packet stores, both
   lookups, the override check and their tests are removed (lane f); the binding type's dead members and the
   `handleEvidence` pass-through are removed (j2).
9. **Deleted tests.** Core 847 deleted test files: 60 restored (18 part a, 42 part b; 493 cases, all passing), 745 dead
   with the removed code named, 42 not ported. Downstream 125: all dead (one moved subject already covered). Tables:
   `reports/t1125/i-test-audit-a.md`, `i-test-audit-a-tables.md`, `i-test-audit-b.md`.
10. **Restart mid-attempt.** `close()` stops each running build where it stands and waits only for work sure to finish;
    a lasting act whose answer never came is recorded as may-have-landed before it is sent, act writes are refused once
    closed, and the row is left unended so the next Core carries it on without pressing blind. The caller is answered
    `waiting_for_person`/`interrupted`, never failed. Test with a held press (`answer-first/tests/close-mid-act.test.ts`).
    Lane g, Opus.
11. **Orphaned Lab code.** `recovery-matrix/`, `removed-commands.ts`, `modelResetOnly` and its comment removed (lane b).
12. **Small items.** `judgeMayBeAsked` uses the one owner; `options.md` lists `recordings` and `offlineEngine`; the dead
    `standing` principal kind is removed (lanes b, j2).
- **Lead's A.** `@fluxiq/sdk` gains `allowUnencryptedConnection`: plain `http:`/`ws:` to another machine is refused
  without it and always with an API key, in the environment client's words. Doc text for `sdk-connect.md` and
  `connecting-to-servers.md` is in `reports/t1125/k-lead-extras.md` (docs not edited: t1127). Lane k, Sonnet.
- **Lead's B.** `FluxIQAutomationStudioWebSocketClient` removed (no production user in either repository).
  `registerRecordingDomain` is live (`domain/src/host.ts:20`, `domain/src/web-panel-host.ts:99`, Core
  `register-environment.ts:57`) and stays. The `z` comment (`packages/contracts/src/environment-nodes/zod.ts`) now says
  the truth: `z` comes from `@fluxiq/contracts/environment-nodes`, not `fluxiq/automation`.

## Per-worker summary

| Lane | Tier | Items | Outcome | My verification |
|---|---|---|---|---|
| a ending-status | Sonnet | 1 | Done | contracts/sdk/ui-components tsc and vitest; Core run |
| b draft-and-small | Sonnet | 2, 11, 12 | Partial (standing left to j2) | Core run; test-runner build and its test; grep |
| c toggle-engine | Opus | 3 | Done | domain run; proof diagnostics |
| d judge-lasting-act | Opus | 4 | Done | domain run (`judged-lasting-act`); Core run |
| e offer-replay | Opus | 6 | Done | Core run; domain run; domain check |
| f build-lifecycle | Opus | 7, 8 | Done | Core run; domain run; grep |
| h starting-screen | Sonnet | 5 | Partial (design sent back) | superseded by j1 |
| g restart-attempt | Opus | 10 | Done | Core run |
| i-a, i-b test audit | Sonnet x2 | 9 | Partial (42 not ported) | restored files in the Core run; Core tsc |
| j1 start-screen-rework | Sonnet | 5 (round 2) | Partial (goal 3 replaced, below) | Core run; client package tsc and vitest |
| j2 follow-ons | Sonnet | 4, 6, 8, 12 | Done | Core run; apps/web connect tests |
| k lead-extras | Sonnet | A, B | Done | sdk and client package tsc and vitest |

Escalations: none by tier. h was re-briefed at the same tier (j1): the first brief did not rule out a new wire round trip.

## Integration notes

- Out-of-brief edits I accepted: lane a's `runtime/conversations/fluxnodes/ending-words.ts` (the closing line; no other
  owner); lane e's `runtime/llm/**` parse and record files and one line each in lane f's `capture.ts` and
  `node-run/written-step.ts` (forced by the new field; both compile and pass); lane g's one-line wrap of the build entry
  in `service.ts` (close waits on it); lane j1's optional field in `runtime/automation-runtimes/offline-acts/contracts.ts`.
- Kiosk test "repairs a second exploration's draft": after item 2 the second exploration's Flow passes both recordings
  first time, so it now proves the two-layout path without a repair (stages `EEEEEJ`, fewer calls); repair across
  recordings stays covered by the redesign-replace case in the same file. j1 found no premise that forces a repair
  without breaking the other recording.
- Lane a and g both touched `run-store/restore.ts`: a restarted run with withheld secret inputs ends `failed`/`run_failed`
  (nothing can carry it on), worded by g to say it may have done part of its work.
- **My fix:** Core `service/fluxnode/create-fluxnode-service.ts` `finish()`: a throw ends the run `failed`/`run_failed`
  only when no Stop was asked for (`run.stopRequested`); a stopped run stays `stopped`, as before. In
  `service/fluxnode/tests/managed-hosts.test.ts` the case whose attempt throws a `TypeError` with no Stop now expects
  `failed`, `run_failed` and a cause naming the error (it expected `stopped`, the old label item 1 replaces).
- I built `test-contracts`, `test-evidence` and `scenario-lab` so the test-runner tests could load.

## Commands I ran on the integrated tree, and what they printed

- Core root: `pnpm --filter @fluxiq/contracts --filter @fluxiq/sdk --filter fluxiq --filter @fluxiq/client-gateway-websocket --filter @fluxiq/ui-components build`
  -> all five `Done`, exit 0 (fluxiq and ui-components rebuilt again after my fix below, exit 0).
- `packages/fluxiq`: `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` -> exit 0, no output
  (run before and after my fix).
- Core root: `node --max-old-space-size=8192 scripts/structure-audit.mjs` -> `structure-audit: passed (455 warning(s), 1325 baselined).`
- `packages/fluxiq`: `npx vitest run src/framework/automation-service/service/answer-first src/framework/automation-service/service/fluxnode src/framework/automation-service/service/end-view src/framework/environments src/runtime/environment-nodes src/runtime/flow-authoring src/runtime/llm src/runtime/result-verification src/runtime/answer-first src/runtime/automation-parking src/runtime/conversations src/runtime/recording src/runtime/automation-runtimes src/client-gateway src/programs src/server/fluxnode-api`
  -> `Test Files 1 failed | 1342 passed | 1 skipped (1344)`. The one file was `service/fluxnode/tests/managed-hosts.test.ts`
  (2 cases), failing alone too: lane a's change labelled every throw `failed`, so a person's Stop of a run queued for a
  host read `failed`. Fixed (below); then `npx vitest run src/framework/automation-service/service/fluxnode` ->
  `Test Files 54 passed (54)`.
- `packages/contracts`, `packages/sdk`, `packages/ui-components`, `packages/client-gateway-websocket`: `npx tsc --noEmit -p .`
  -> exit 0 each; `npx vitest run` -> `155 passed (155)`, `24 passed (24)`, `137 passed (137)`, `46 passed (46)` files.
- `apps/web`: `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/server/connect src/app/api/fluxnode`
  -> parallel `Test Files 8 passed (8)`, real-sql `Test Files 1 passed (1)` (includes `panel-shows-person-flow`).
- Downstream: `pnpm --filter @fluxiq-web-extension/domain check` -> exit 0, `core-build: ... is current with its source.`
- Downstream: `node scripts/structure-audit.mjs` -> `structure-audit: passed (243 warning(s), 524 baselined).`
- `apps/extension`: `pnpm check` -> exit 0 (domain, browser-host and extension:check built).
- `DOMAIN_TEST_BUILD_LABEL=t1125-sup node domain/scripts/test-domain.mjs runtime/llm-evidence/ cleared-way-outs/ runtime/offline-reads/ src/tests/web-fluxnode io/tests/gateway-output-dispatcher`
  -> `# tests 1970`, `# pass 1970`, `# fail 0`.
- `pnpm --filter @fluxiq-web-extension/test-runner build` -> exit 0; after building `test-contracts`, `test-evidence` and
  `scenario-lab`, `node --test dist/tests/commands.test.js` -> `# tests 39`, `# pass 39`.
- `node --test scripts/lab/tests/provider-free-run.test.mjs` -> `# pass 4`, `# fail 0`.
- `grep -rn "recovery-matrix\|removed-commands\|modelResetOnly" packages/test-runner/src scripts` -> no hits.

**Provider-free FluxNode lanes t1114 measured, re-run:**

| Path | t1114 | Now | Test |
|---|---|---|---|
| Web, job-board | explore 4, engine 0, replay 0, imported replay 0 | same: `{"exploringRunModelCalls":4,"offlineEngineModelCalls":0,"replayModelCalls":0}`, `{"importedReplayModelCalls":0}` | `ten-scenario-offline-proof` (4/4 with the toggle proof and `judged-lasting-act`) |
| Web, toggle (new) | | explore 4, engine 0 (passed 1), replay 0 | `toggle-offline-proof` |
| Chat turn, library lane | 3, then judged replay 1, later 0 | unchanged; the test asserts `{ all: 3, decisions: 2, judge: 1 }` and `cost: { calls: 1 }` and passed | `phase-c/tests/chat-turn-runs.test.ts` |
| Kiosk environment | as t1114 | passed; the second-exploration case is lower (no repair turn after item 2: stages `EEEEEJ` instead of `EEEEEJRRRJ`) | `environments/offline/tests/engine-in-fluxnode-runs.test.ts` |
| Panel mount | 3, 1, 0 | passed | `apps/web .../panel-shows-person-flow.test.ts` |

## Not verified

- No live, Lab, browser or provider run.
- Full suites (`pnpm check`/`pnpm test` at the roots, Core's whole vitest) were not run (twice-a-day rule).
- A whole service build firing `buildEnded` from `service.ts` is proven through the helper and a downstream test with
  Core's real helper and store, not a full service build.
- Item 10: a saved Flow's run under a dead client relies on the domain honouring the closing signal; build phases before
  the attempt opens only hear the build's own cancellation.
- Item 6: the web domain answers `remembered` when a target is gone, so the made-optional path is proven by Core's gate
  tests, not a web run; FluxNode runs do not run that replay today (`round.ts` `dryRun: false`).
- Item 5: a real socket; two environments on one session.

## Open items for the lead

- **Docs (t1127 overlaps; apply after taking dev):** pages that still say a run never fails or lists four endings:
  `docs/fluxnodes/README.md`, `guides/chat-runs.md` (needs a `failed` row), `examples/pipeline.md:90`,
  `examples/scraping-with-check.md:68` (`guides/runs-and-people.md` was updated by lane g; check its line ~80). The
  removed facade is still named in `packages/client-gateway-websocket/README.md:21` and
  `docs/integrations/client-gateway-websocket.md` (~528-530, ~664). SDK connection text is in k's report.
- **Ready-to-brief lane, item 9 rest:** port the 42 not-ported Core tests through a one-door harness built on
  `service/fluxnode/tests/library-lane.ts` (list in `i-test-audit-a-tables.md`, "behavior lives"). Two guards now have
  no test because the build path they drove is gone: provider byte-prefix (`request-prefix.test.ts`) and authoring-loop
  wiring (`service-wiring.test.ts`) (`i-test-audit-b.md`).
- **Ready-to-brief lane, replay of a Flow already in its end state** (lane c): on a job already saved, the replay skips
  the press correctly, then asks the model and ends `stopped` with 1 call (diagnostic `alreadySavedReplay` above). That
  is not a result; it belongs to Core's replay ending path (`answer-first/attempt`). Related: a skipped
  `already_in_state` press reads as `succeeded` offline (`webTraceStateReadAnswer`), and a stronger act guard would
  filter `walker.ts` `act()` by `recordedAnswerFits` as `read()` does.
- **Needs a decision:** restored `answer-first/tests/interrupted.test.ts` changes one assertion: Carry on while
  `waiting_for_person` is now accepted (`carry-on.ts` since `7e7466ed6`). Confirm that is intended.
- **Counts left in the domain** that are not per build (outside item 7's wording): `RETAINED_FLOWS`, `REMEMBERED_PAGES`
  and others (lane f's report). They may fall under "No arbitrary limit". Memories for calls outside any build are never
  ended.
- **Dead downstream:** `captureSanitizedFailureEvidence` (Core never calls it). The domain still sends the
  `controlIntent` companion, which Core now validates and discards.
- **Judge texts:** in lane d's test the judge saw the pressed-on page from the trail and the page after, but no separate
  before page text; not explained.
- **Item 5:** the starting screen is whatever view Core's store holds when the trace claims the session; a client that
  has sent no view yet gives a recording with no starting screen, which the engine reports as not covered.
- **Rule slips by workers (content correct, reported honestly):** lane c used a python here-doc once (file later
  rewritten), lane f appended with `cat >>` once, lane i-b used `sed -i` once on its own new file and overwrote then
  restored `result-verification/tests/deadline.test.ts` byte for byte (its mtime changed). Empty directories from i-a's
  trial restores remain (git ignores them; `find packages apps -type d -empty -not -path "*/node_modules/*"` in Core).
- **t1109's lane** holds uncommitted edits to `packages/test-runner/src/commands.ts`; this task deleted nothing from
  that file (lane b changed only the import line it needed), so expect at most a one-line merge there.

## Public API changes (for versions)

- `@fluxiq/contracts`: `failed` run status, run ending codes, `endingCode`/`endingCause` (additive; an exhaustive switch
  on status must add `failed`).
- `@fluxiq/sdk`: the `failed` ending; `allowUnencryptedConnection` on the connect options (additive).
- `@fluxiq/ui-components`: `ChatFailedRunAttempt`, `ChatTaskOutcome.failure`, `AnswerKind` `"failed"` (additive).
- `@fluxiq/client-gateway-websocket`: `FluxIQAutomationStudioWebSocketClient` and its options type removed (breaking).
- `fluxiq`: `controlIntents` no longer returned by the plan completion check; `ENVIRONMENT_COMMAND_VIEW_KEY` gone from
  the internal barrel; new domain build-ended port and `tookOffer` on drafted steps; environment commands no longer carry
  `metadata.environmentView`.
