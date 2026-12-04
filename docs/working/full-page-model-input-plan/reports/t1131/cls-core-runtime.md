# cls-core-runtime (t1131)

350 entries under `packages/fluxiq/src/runtime/` classified into `register-cls-core-runtime.json`.

Counts: safety 179, ui 42, numeric 41, cuts 31 (rows below), threshold 26, wire 19, timing 8, rule 3, model-view 1, owned 0. 180 entries carry `unsure` (see the end).

## cuts (31 entries)

Owner/ending is the root fix; "model view" rows move to the one token allowance (downstream `page-view/lean/allowance.ts`, Core `runtime/model-presentation/`).

| path:key | what it cuts | root fix | callers / owned paths | test idea |
| --- | --- | --- | --- | --- |
| action-permission-requests/declared.ts AUTOMATION_STUDIO_ACTION_DECLARATIONS_MAX (500) | gate stops recording declarations | the gate's owner (the run) ends the list; no count | gate in same dir; no owned path | 600 declarations all recorded |
| answer-first/act-record/item-names.ts MOST_ROWS (5000) | drops oldest rows' words | attempt/Flow store owns the record; end with attempt close, no count | act-record only | 6000-row read keeps all |
| answer-first/act-record/row-ties.ts MOST_ROWS (5000) | drops oldest read rows (acted kept) | same | same | same |
| answer-first/act-record/row-ties.ts MOST_READS_KEPT (8) | row forgets reads past 8 | keep all reads per row or derive ties from the run's reads | same | row in 10 reads still ties to read 1 |
| automation-parking/person-needed-tool-calls.ts PERSON_NEEDED_MAX_ASKS (3) | ends work `asks_exhausted` after 3 asks | person's Stop / purse / loop detection decide; ask again with steering | flow-authoring/bootstrap/person-needed.ts | 4th ask still asked |
| conversations/instructions/interpret.ts LIMITS.attempts (3) | interpretation gives up after 3 attempts then falls back | retry until answered or purse (unsure: chat classification, not a run) | interpret.ts | 4th attempt after 3 failures |
| flow-authoring/bootstrap/explored-interruptions.ts MAX_RECORDS (64) | shifts off oldest presses | build-state owner keeps all, ends at buildEnded | build state store | 65 presses all kept |
| flow-authoring/bootstrap/explored-toggles.ts MAX_RECORDS (256) | shifts off / restores only last 256 | same | same | same |
| generation-failure/candidate-kept.ts MAX_TRIALS (16) | failure record names 16 trials (unsure: diagnostic only, trialCount keeps all) | store all trials or point to run ids | record validator | 20 trials round-trip |
| reset-settlement/value-witness.ts MAX_REPLACED (256), values-of.ts MAX_VALUES (2000) and MAX_REPLACED (256) | past it, no reset witness / no values | witness over all values; cost belongs in the token-free reset compare (unsure) | reset-settlement only | 3000-value read still gives a witness |
| flow-authoring/draft/step-words.ts MAX_WORDS (160) | model view by fixed count: draft line words cut | token allowance | draft/control-words callers | long control words under allowance not cut |
| flow-authoring/draft/condition-account.ts MOST_VALUES (3) | model view by fixed count | token allowance | draft lines | 5 values shown |
| llm/draft-statement/changed.ts MOST_CHANGED_LINES (16), chosen.ts MOST_CHOSEN (16) | model view by fixed count | token allowance | statements shown to model | 20 changes shown |
| llm/harness/context-packet.ts IN_RUN_REPAIR_HISTORY_MAX_ENTRIES (40) | model view by fixed count: newest 40 repair entries | token allowance | same file | 50 entries within allowance all shown |
| llm/view-channel/budget.ts PAGE_BUDGET_CHARS (20000) | model view by fixed count: characters per delivery | route through token allowance (default 20k tokens in `environment-nodes/view/default-token-allowance.ts`) | binding.ts, judge-evidence/page-views.ts (same runtime tree, none owned elsewhere) | page of 25k chars in one part when allowance fits |
| llm/project-parts/shortlist/rank.ts KNOWN_PARTS_LIMIT (5) | model view by fixed count: 5 parts offered | token allowance | shortlist callers | 8 parts offered |
| llm/node-tools/replay/span.ts REPEAT_DEFAULT_MOST (50) | default cap of 50 passes when the node has none | no default cap: all rows, as the read captured them | replay span | 80-row repeat replays all |
| llm/run-budget.ts RUN_CALL_RECORD_LIMIT (250) | keeps newest 250 call records | ledger owned by the run, ends at run end (unsure) | model budget policy | 300 calls all recorded |
| llm/step-log/span.ts SPANS_MAX (200) | later spans dropped from meta.json | step log owned by step (unsure: diagnostic) | step-log | 300 spans |
| loop-limits/flow-bootstrap-evidence-loop.ts MAX_DURATION_MS (540000) | deadline ends the build | only result, purse, Stop or loop detection end a build | only this file builds it | 10 minute build continues |
| models/failures/unanswered.ts MAX_PROVIDER_UNANSWERED_IN_A_ROW (3) | ends loop `provider_unavailable` | keep retrying with backoff; purse/Stop end it | `unfinished-build/provider-unavailable.ts` reads the ending | 4th unanswered call asked again |
| models/failures/unreadable-reply.ts MAX_UNREADABLE_REPLIES_IN_A_ROW (6) | ends loop `unreadable_replies` | ask again; loop detection steers | `unfinished-build/replies-unreadable.ts` | 7th unreadable reply asked again |
| models/retry/limits.ts maxAttempts (3), maxCallMs (60000), maxRunAddedMs (120000) | a provider call gives up and fails the attempt | retry until answered, purse or Stop end it | models/retry/decision.ts | 4th attempt made |
| models/retry/limits.ts ledgerRuns (64) | evicts oldest run's retry allowance | ledger entry ends at run end (unsure) | retry/ledger.ts | 70 runs concurrently |
| recording/gateway-trace/episodes.ts maxEvents (50000), maxArtifactBytes (256 MiB) | overflow declared lost (`buffer_overflow`) (unsure) | flush as it fills; stream to the store, no loss | client-gateway/trace/recorder.ts | 60000 events all stored |

## unsure

Rows marked `cuts` with "(unsure)" above, plus all `unsure: true` entries in the JSON (180). Most of those are class `safety`, assigned by path and name to input validation of model- or person-written text, plan shape, schema keywords, record shapes and recursion depth. I read the line and the code for each flagged cut candidate, a timing or counter or loop-threshold entry, and every `cuts`; for the many bulk `safety` entries (text lengths, schema maxima, depth guards) I classified by a rule over the file path and key after reading a sample of them, not each caller. A reviewer should spot-check these first: `llm/node-tools/*`, `flow-authoring/bootstrap/instructed-acts/*` (value scans capped at 64 to 400 values), `flow-authoring/bootstrap/plan/limits.ts`, `llm/harness-options/plan/parameter-resolution.ts` (MAX_PRECEDING_STEPS 200, MAX_HANDLE_VIEWS 64), `flow-authoring/draft/control-words.ts` (class wire), `router-runtime.ts` MAX_RECORDED_EVALUATIONS (unreachable, routers hold 8 rules), `activity/limits.ts` `recent` (60 events of the display feed, class ui), `llm/repeat-guard/*` and `evidence-progress/refusal-run.ts` (classed threshold because they hand over to loop detection's ladder).
