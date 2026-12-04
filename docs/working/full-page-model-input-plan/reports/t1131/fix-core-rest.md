# t1131 fix-core-rest

Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1131/!FluxIQ`; paths are under `packages/fluxiq/src/` unless said.

## Outcome
Done. The worker was cut off by a spend limit at validation; the supervisor ran it (../t1131-supervisor.md).

## A. Review of the two earlier lanes
Read critically: every F2 and F3 file's diff. What stands is in `register-fix-core-memory.json` and `fix-core-view.md`. What I found wrong and fixed:

| Found | Fixed | Test |
| --- | --- | --- |
| `client-gateway/service/sessions.ts`: dropping every unpaired and every superseded ended session at the next look broke 26 existing gateway tests, and a command answered after its client came back on a newer session rejected with "Unknown client gateway session" after the act had happened (`runtime/recording/client-gateway/bridge.ts` read the session after the wait). | Ownership rewritten (below). The bridge reads whose recording an action belongs to as it is dispatched. | `service/tests/sessions.test.ts`, `tests/service-hardening.test.ts`, `runtime/recording/client-gateway/tests/bridge.test.ts` |
| Trust that expired, or that `trust.issue` replaced, never released its ended sessions (only `revokeTrustedClient` did): an end hook that was only half there. | `setTrustHeld`: any trust no longer active. | same |
| A dropped channel-scoped session answered `isScopedSession` false, so what it settled later could be taken for a live observation. | `isScoped` answers for dropped ids too; lifecycle and change feed use it. | `sessions.test.ts` |
| `performance-metrics.ts`: "grows with distinct statements" was false: each `in (?, ?, ...)` length was its own statement. | A list of bound values is one shape in the fingerprint. | `performance-metrics.test.ts` (300 lengths, 2 totals) |
| `instruction-led/recording-steps.ts` said "a model sees them only through the token allowance", but nothing applied it: the packet carried every step whole. | New `runtime/llm/harness/supplementary-recordings.ts`, used by `context-packet.ts`. | `harness/tests/supplementary-recordings.test.ts` |
| `recordings/proposal-candidates.ts`: a recording mapper is deterministic domain code, not a model, yet its `following` was cut to the model-view allowance (one large entry left it nothing, less than the old 32). | Every later entry, listed as asked for; `followingLeftOut` removed. | `recordings/tests/mapper-following.test.ts` (400 x 6,000 characters) |
| `answer-first/act-record/row-ties.ts`: `Math.max(...row.reads)` over a now unbounded list. | Reads are noted in order: the last. | existing |

Security review of `sessions.ts` (what holds now): an ended session is owned by its client while that client's trust holds and it has not become ready on a newer session; no count drops an owned one. So a trusted client holds at most what ended since it was last ready, and trusted clients exist only by a person's approval or an enrolment ticket. Every other ended session (never paired, scoped, superseded, trust over) is unowned: at most 1,000 are kept (the number kept in all before), then 10,000 dropped ids. An unauthenticated peer costs O(1) a connect plus the owned list. Every refusal is the same as before t1131 ("disconnected" for a dropped id, "unknown" past the 10,000), and scoped is remembered, which it was not.

## B. The 18 cuts

| Bound | Done | Test |
| --- | --- | --- |
| candidate-trial/landed-acts MAX_ITEMS | items, collections and state counts read whole | `landed-acts.test.ts` (2,500) |
| command-ledger AUTOMATION_STUDIO_COMMAND_SCAN_LIMIT | `run_id` column and index (migration `0045_gateway_command_runs_v1`, `run-migration.ts`); a run reads its own claims. The whole-history checks are asked of SQL in sets (`project-history.ts`): misfiled claim (partial index), foreign project, orphan receipt/unknown/refusal, malformed/unsettled/orphan mutation. No count; `AUTOMATION_STUDIO_COMMAND_SCAN_PAGE` went with it. | `run-fence.test.ts` (4,200 other claims; corruption and loss cases; upgrade of an older ledger) |
| action-permission-requests/gate MAX_SHOWN_CHARACTERS | every shown text kept as long as the gate (the build's or run's own) | `gate.test.ts` (6M characters, first and last shown) |
| answerability/instruction-ask MAX_QUOTE | quote whole; `check.ts` fits it to the allowance and says so | `check.test.ts` |
| answerability/instruction-columns MAX_COLUMNS, MAX_COLUMN_LIST | read to the end of the sentence | `instruction-columns.test.ts` (30 names) |
| explored-interruptions MAX_JSON_CHARS | kept whole, in the build's record | `explored-interruptions.test.ts` |
| explored-toggles MAX_PARAMETERS_CHARS | kept whole | `explored-toggles.test.ts` |
| instructed-acts choice-evidence and object-binding MAX_VALUES (and both MAX_DEPTH) | new `step-strings.ts`: every string, any depth, visited set, stops at the first match | `step-strings.test.ts` |
| parameter-schema/fit MAX_MISFITS | every misfit; `plan/issue-feedback.ts` fits issues and names to the allowance | `fit.test.ts`, `issue-feedback-allowance.test.ts` |
| draft/control-words MAX_WORDS | whole; past the allowance the leading part and how much is left out | `control-words.test.ts` |
| decision-handlers/searching MAX_LISTED_INPUT | inputs whole within the allowance; past it `inputLeftOut` says the size | `searching.test.ts` |
| plan/parameter-resolution MAX_DETAIL_NAMES, MAX_PRECEDING_STEPS | every name kept (fitted in issue-feedback); every node sent every step before it | `plan-parameter-resolution.test.ts`, `plan-handle-reach.test.ts` |
| unusable-decision UNKNOWN_TOOL_MAX_IDS | every offered id within the allowance | `unknown-tool-offered.test.ts` |
| models/failures/reply-account MOST_MISSES | every well-formed miss kept; fitted where said (`unusable-decision.ts`, `unreadable-asks/reply-said.ts`) | `off-shape-reply.test.ts` |
| cited-yes/citation-refuted SAID_MAX | whole while it fits; handles never said in part | `shared-label-handles.test.ts` |
| router-runtime MAX_RECORDED_EVALUATIONS | every rule verdict and state path | `router-runtime.test.ts` |
| loop-limits STOPS_BYTES_MAX | a cut, not a format bound: it dropped the oldest rounds' stops and refused a longer record. Deleted with `stops-within.ts` (its only reader was the parse; nothing writes `tried.stops` through it any more). | `build-ending.test.ts` (1,000 stops) |

## Security-relevant bounds touched, and why each is at least as strong

- `client-gateway/service/sessions.ts` ended-session `limit` (1,000 in all): now 1,000 unowned (`MAX_UNOWNED_ENDED_SESSIONS`, class safety) plus the owned ones, which need a held trust each; 10,000 dropped ids as before. Refusals unchanged; scoped ids remembered (they were not).
- `programs/identity-access/runtime/sessions/credential-attempts.ts` (10,000 remembered sessions): the count could evict a locked-out session, so many sessions' guesses ended its lockout. Counts now live while a recheck runs, a lockout lasts or a window is open, and only a validated session reaches `guard` (`validateSession` first), so no unauthenticated key grows it.
- `command-ledger` scan limit: nothing weaker for a duplicate claim. A run's own claims are verified as before (claim, receipt, unknown, refusal, mutation joins, digests); the whole-project checks (misfiled, foreign, orphan, malformed, unsettled) run as SQL sets with no count. Not kept: re-digesting every OTHER run's claim on each claim. A claim moved to another run by corrupting only its record or only its column, or keyed by another command, is still found by any run (tested); only a consistent rewrite of record and column together, which also leaves a wrong command id hash, is now found when that run is read rather than by every run.
- `contracts/task-attempts` `listMaxEntries`, `triedMaxEntries`: record shape bounds, not a guard: no HTTP handler or gateway message parses these (no caller of the parsers in programs, server or apps/web); each entry's own shape, length and screen is unchanged.
- `cleared-layers` / `obstruction` counts and name lengths: the client's message size still bounds them, the token screen still applies, every id, reference and definition keeps its pattern and the 8 KB control reference bound.
- `runtime/agents/ledger` `recordLimit`: the dollar and token ceilings are untouched; a restored receipt of more than 250 calls is now read instead of refused.
- `action-permission-requests/gate` shown text: still only text this run returned to the model; names keep the 120-character and plain-text screens.
- `models/failures/reply-account` misses: path and rule patterns unchanged, so no reply text crosses.
- Restored by the supervisor and not changed here: `buffered-sink.ts`, `credential-unlocks.ts`, `_shared/runtime.ts`, `trace/recorder.ts`, `gateway-trace/{episodes,types}.ts` (identical to HEAD); `audit-log.ts` unchanged (safety). Note for the merge: `register-fix-core-memory.json` still lists buffered-sink, credential-unlocks and gateway-trace keys as removed; they are not.

## Interface the downstream state-diff mirrors must match

Core no longer bounds a step diff's lists: `stateDiff.items.before/after`, `collections.before/after` (and their subjects), `controls.before/after` and `values.replaced` are read whole, whatever their length. A value with one malformed entry is still refused whole (opaque tokens `^[A-Za-z0-9:_-]{1,128}$`, counts positive safe integers, every `states` key a subject). So `domain/src/runtime/state-diff/places/diff.ts` (`MAX_ITEMS` 2,000, `MAX_REPLACED` 256) and `places/value-replacements.ts` can drop their mirrors with no other change. `AutomationStudioRecordingMapperContext.following` is every later entry (no `followingLeftOut`); `precedingSteps` is sent to every node of a candidate.

## Related bounds met, not mine

- `plan/parameter-resolution.ts` `MAX_REFUSAL_CODES` 16 (classed wire) cuts a refusal's issues before the model sees them; the same kind as `MAX_DETAIL_NAMES`.
- `generation-failure/build-ending.ts` `MAX_NOT_DONE` 16 refuses an ending with more acts not done.
- `apps/web/src/features/automation-studio/conversation/activity/history.ts` still holds 10 units of 500 events; `packages/ui-components/src/chat/ports/activity-state.ts` still names `ACTIVITY_HISTORY_LIMITS` in a comment (must-not-touch).
- `fluxiq/ui` `UnitHistory` is now unbounded for the life of the extension's background worker, which republishes the whole history per push; its owner there should release it when a chat or project ends.
- `get-performance-metrics` returns totals (no `limit`); no consumer in apps/web or downstream.
