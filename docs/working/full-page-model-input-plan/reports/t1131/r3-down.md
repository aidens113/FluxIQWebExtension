# t1131 r3-down: downstream register classes

## Outcome
Partial: every one of the 595 listed entries was read at its line and reclassified in a fragment (`register-r3-down.json`, 599 entries with the 3 non-t1134 `owned` ones and 2 new keys, 1 key removed). Scenario-lab and test-runner reasons share a sentence per kind of bound (allowed), not one hand-written sentence per entry. One real cut fixed (below). Several harness waits that decide a check's verdict are left as `timing` and listed under Needs.

## Counts (595 listed entries)
Before: timing 257, ui 169, numeric 84, safety 72, wire 6, threshold 7.
After (599 entries incl. extras): timing 255, ui 176, numeric 79, safety 52, wire 16, threshold 15, rule 5, model-view 1.
Moves: 16 ui to numeric (the list had page sizes and display slices that were really formats); 24 numeric to ui; 8 ui to threshold (minItems of scripted reads); 5 numeric to rule (first attempt plus 3 retries, the series of 4); 10 to wire (Core request deadlines, page-size mirrors); 14 safety to ui/numeric (display slices, fixture trims).

## Owned entries
All 326 `owned` downstream entries sit under t1134's paths (apps/extension/src/content, domain llm-evidence, element-fingerprint, recording) except 3 in domain/src/actions/extraction, which now have real classes: `WEB_AUTOMATION_EXTRACT_CONDITION_KEPT_VALUES_MOST` model-view, `WEB_AUTOMATION_EXTRACT_MAX_ITEMS` numeric (dead constant), `WEB_AUTOMATION_EXTRACT_MAX_PAGES` safety (it is a real count that cuts a page follow at 50, reported truncated; its readers are t1134's, see Needs).

## Cut found and fixed
- `domain/src/output-nodes/recorded-element-key.ts`: a recorded control's key was the identity folded and cut at 120 characters. Two long selectors sharing their first 120 characters got one key, so a withheld secret or chosen file could be bound to the wrong control. Now a longer identity keeps its start and ends in a 14-hex digest of the whole (still at most 120). Test: "t1131 finding 16: two long selectors that share a start are still two keys, each within the key length" in `domain/src/output-nodes/tests/recorded-element-key.test.ts`. Register: `sanitizeRecordedElementKey:slice:120` removed; `RECORDED_KEY_LENGTH` (wire) and `DIGEST_LENGTH` (numeric) added.

## Needs (not fixed here)
1. t1134 (content): `WEB_AUTOMATION_EXTRACT_MAX_PAGES` still cuts a page follow at 50 in `content/extraction/pagination.ts:67` and `content/actions/extract/list.ts:315`; `WEB_AUTOMATION_EXTRACT_CONDITION_KEPT_VALUES_MOST` still stops the collector at 3 values in `content/extraction/item-filter.ts:167`; `WEB_AUTOMATION_EXTRACT_MAX_ITEMS` can go when `content/extraction/tests/list-reader/tests/reader.test.ts` stops importing it.
2. Test-runner waits that decide a check's verdict by a clock (the check fails while the product may still be working): `extension-chat-check/thread-reader.ts` waitFor (60 s), `extension-chat-check/send-chat-message.ts` (60 s), `demo-workspace/panel-run.ts` PANEL_RUN_RESPONSE_TIMEOUT_MS (180 s), `trace-parity/check-project-trace-parity.ts` (3 min), `flow-lane/finalized-recording.ts` (90 s), `existing-flow-run.ts` confirmStopped (5 s), `run-scenario/decision-trace/read-decision-trace.ts` (10 s). Left as `timing`; turning them into progress-based waits (end when Core's thread or run stops changing) is a harness-wide change for the lead to decide.
3. `attempt-lane/scripted/chat.ts:16`: the stand-in chat turn marks `truncated: false` even past its 50 preview rows; harmless in a double, not changed.

## Commands run and observed results
- Scanner (the rule's own `scanBounds`, script `r3-down-scan.mjs` in scratchpad) over all 427 files named by the fragment: no UNREGISTERED key, no stale fragment key; only STALE-REG for the removed key (listed in `removed`).
- Domain test: `DOMAIN_TEST_BUILD_LABEL=t1131-r3 node domain/scripts/test-domain.mjs domain/src/output-nodes/tests` (filter `output-nodes/tests/recorded-element-key`) via the heavy gate -> `# tests 3, # pass 3, # fail 0` (includes the new finding 16 test).

## Not verified
- Extension and test-runner source were not changed, so no tests were run there.
- Scenario-lab maxPages, minItems and size reasons were checked against the code line and sampled against the fixture (infinite-feed 60 posts vs maxPages 10 and maxScrolls 20; filtered lists in property-listings and company-directory), not recomputed for each scenario.
- Whether Core's recordings list is newest first (finished-line and recording-controls read only page 1 of it) was not checked.

## 10 classifications I am least sure of
1. `finished-line.ts` pageSize and `recording-controls.ts` pageSize: ui, assumes newest-first.
2. `browser-download.ts` DEFAULT_DOWNLOAD_TIMEOUT_MS: timing, though its end fails a download step (retried and repaired).
3. `core-api.ts` CORE_CHAT_TURN_TIMEOUT_MS and CORE_PROGRAM_CALL_TIMEOUT_MS: wire, they stop waiting for a reply and tell the person Core may still be working.
4. `scripted-model/scripts/*` minItems: threshold, a script's own assertion.
5. `bench/campaign/lease.ts` RECOVERY_ATTEMPTS: safety, a count that fails one acquisition after 8 races.
6. `machine-slots/acquire-machine-cell-slot.ts` waitTimeoutMs: timing, 30 min default wait for a slot.
7. `core-web-build/prepare.ts` BUILD_BOUND and GATEWAY_BOUND: timing, but they kill a silent or long build step.
8. Scenario-lab `maxPages`: ui, reason says it covers the fixture list, only sampled.
9. `demo-workspace/subflow-authoring.ts` min:256: numeric, a loop end of a UI walk.
10. `WEB_AUTOMATION_EXTRACT_MAX_PAGES`: safety, though it is a real cut pending t1134.
