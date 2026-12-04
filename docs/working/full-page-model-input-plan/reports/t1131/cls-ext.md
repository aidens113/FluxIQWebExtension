# cls-ext: downstream domain/src and apps/extension/src bounds

Register: `register-cls-ext.json` (356 entries, all with a class and a reason; 31 marked `unsure`).

## Counts per class
owned 251 (apparent class: safety 79, cuts 81, threshold 26, wire 36, timing 16, numeric 11, model-view 2), wire 31, safety 27, cuts 13, timing 12, ui 11, numeric 6, threshold 5.

The 251 `owned` entries (domain/src/runtime/llm-evidence, element-fingerprint, recording, apps/extension/src/content) got only a quick look; the apparent class was assigned by key and a skim, not per-caller reading. The 81 apparent `cuts` there are the ones t1134 must remove or move to the token allowance: fixed-count memories (RETAINED_*, REMEMBERED_* in llm-evidence), model-view counts (MOST_LINES, MOST_CHARACTERS, MOST_CHANGES, MAX_SAMPLE...), recorded-state caps (recording/web-state MAX_STATE_ELEMENTS, MAX_DIALOGS, MAX_FORMS...), extraction caps (MAX_PROPOSED_FIELDS, MAX_ITEM_ATTRIBUTES, MAX_ROWS), retry counts (MAX_PAGE_RETRIES = 2, MAX_RATE_LIMITS_PER_READ, MAX_DISMISSALS_PER_ATTEMPT).

## `cuts` entries outside owned paths (13)

| path:line | key | what it cuts | root fix | callers / owned paths | test idea |
| --- | --- | --- | --- | --- | --- |
| apps/extension/src/background/connection/activity-log.ts:8 | RECORDING_LOG_LIMIT | only newest 500 recorded steps are listed or removable | the active recording owns the log and ends it at recording stop; page from Core's recording, not a count | connection.ts; none owned | record 600 steps, remove step 1 |
| apps/extension/src/background/recorded-steps.ts:18 | RECORDED_STEP_INDEX_LIMIT | step to recording-event index drops oldest past 500 | same owner as the log; index cleared when the recording ends | background/connection.ts | as above |
| apps/extension/src/background/connection/navigation-recorder.ts:23 | MAX_EXPLANATORY_ACTIONS (unsure) | per-tab recorded actions kept to 16, so a navigation can be attributed wrongly | per-tab memory ends on tab removal or recording end | self-contained | 20 actions then late commit |
| apps/extension/src/background/panel/fluxnode-run/run-control.ts:14 | ACTIVE_RUN_LIMIT (unsure) | Stop reaches only the 25 newest running runs | page listRuns until none left | only caller stopRun | 30 running runs, Stop |
| apps/extension/src/background/trace-capture/traced-commands.ts:20 | TRACED_COMMAND_LIMIT (unsure) | pending traced ids dropped oldest first past 256 | delete on result and on connection close; no count | self-contained | 300 pending then result for oldest |
| apps/extension/src/shared/constants.ts:7 | MAX_EVENT_QUEUE_SIZE | Core's ClientGatewayOutbox (packages/client-gateway-websocket/src/outbox/outbox.ts) drops the oldest queued recording events past the count | drop the `limit` argument in background/connection.ts:182; the byte budget is the honest bound (the outbox's `limit` option is Core's, check the Core register) | connection.ts only | queue 1100 events offline, flush |
| domain/src/actions/extraction/request.ts:479 | WEB_AUTOMATION_EXTRACT_MAX_PAGES | clamps pages a read follows to 50 (read-request.ts clamps, schema maximum, scroll count) | remove the clamp; the read ends at the list's end or the task's own count | read-request.ts, schema.ts, extraction/types export; callers in content/actions/extract/list.ts, content/extraction/pagination.ts, detect-pagination.ts and llm-evidence/structure/packet.ts are all t1134-owned | list of 80 pages reads all |
| domain/src/actions/extraction/request.ts:482 | WEB_AUTOMATION_EXTRACT_MAX_ITEMS (unsure) | deprecated 1000 item allowance; unused in runtime, re-exported by actions/types.ts and restated in scenario-lab | delete the export and the scenario-lab restatement | apps/scenario-lab (outside my paths) | grep shows no user |
| domain/src/runtime/state-diff/places/diff.ts:90 | MAX_ITEMS (unsure) | step diff drops its items key over 2000 items (model view by fixed count) | move to the token allowance | host-runtime diff only | page of 3000 items |
| domain/src/runtime/state-diff/places/value-replacements.ts:26 | MAX_REPLACED (unsure) | reports no replaced values past 256 (model view by fixed count) | token allowance | same | 300 replaced values |
| domain/src/runtime/state-diff/places/memo.ts:16 | REMEMBERED_SNAPSHOTS | places of only last 16 snapshots kept; an older stateRef has no places and its diff names none | the memo belongs to the host runtime (domain/src/runtime/host-runtime.ts); drop entries when Core ends the build/run (buildEnded) or releases the stateRef, no count | host-runtime.ts, state-diff/places | 20 snapshots then diff the first |
| domain/src/runtime/target-reacquire/identity/places.ts:10 | limit = 64 | target places memo keeps newest 64 captures and attempts | same owner (host-runtime.ts:207 createWebTargetPlaces); ends with the run | reacquire-unbound-target.ts, host-runtime.ts | 70 attempts then reacquire the first |
| domain/src/runtime/target-reacquire/source-places.ts:17 | REMEMBERED_ATTEMPTS | where an attempt found the page kept for 64 attempts, so an older step's source step cannot be re-run | same owner and end as above | host-runtime.ts | 70 steps then re-find a stale target of step 1 |

None of the 13 has a caller I could not see; all non-owned callers are in the files named above, the extraction ones reach t1134-owned paths.

## unsure list (31)
Reasons are in the JSON. Notable: TRACE_REMEMBERED_SCOPES (pure memo: eviction only re-uploads digests, Core keeps one copy; class safety, but it is a fixed count on worker memory and should end with the trace's build); panel run-follow REMEMBERED (pure memo, ui); EXTRACTION_PREVIEW_MAX_ROWS (ui because the saved definition is built separately from the preview request, confirmed in extraction/definition.ts); page-world WAITING_FETCHES_MAX, RUNS_KEPT, OPEN_FETCHES_MAX, RECORDS_MAX, QUIET_SOURCES_MAX (safety bookkeeping caps on page-controlled input); MAX_RECORD_VALUES and MAX_RECORD_VALUE_LENGTH (row identity signal sent with a target, cut identically at both ends); the maxScrolls example in the scroll tool description; WEB_AUTOMATION_EXTRACT_CONDITION_KEPT_VALUES_MOST.

Outcome: Done
