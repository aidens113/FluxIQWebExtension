# Full Page Model Input Plan

Status: Active
Status detail: Current views, batches, guards, complete capture, review readback and the canonical result data graph (t1110) integrated. Model tools, save/replay over the graph, output presentation (t1112) and reviewed real-site runs (t1109) remain.
Created: 2026-11-28
Last updated: 2026-12-01
Owner: Senior supervisor agent
Scope: Redo how the model sees and uses pages: the entire page every time with only markup syntax removed, no look tools, extraction of an element's whole hierarchy as data, node-based data processing separate from actions, chat text written for people, and an audit of extension logic in Core.
Paired document: ../!FluxIQ/docs/working/full-page-model-input-plan.md (t1103)
Related: [page-diff-delivery-plan.md](./page-diff-delivery-plan.md) (superseded in part: its page diffs, page budget, page window parts and full-page tool), [data-first-simplification-plan.md](./data-first-simplification-plan.md) (extraction and data layer rules this plan replaces), [ui-unification-plan.md](./ui-unification-plan.md) (statuses and UI text)

## Current State

- **No fixed limit cuts data, memory or a run: running as t1131 (2026-12-02, `fxwork/t1131/`, brief `full-page-model-input-plan/briefs/t1131-supervisor.md` in its tree).** t1125 found fixed-count caches left in the domain (`RETAINED_FLOWS`, `REMEMBERED_PAGES` and others) and a grep found capture caps (`EXTRACT_MAX_ITEMS = 1_000`, `EXTRACT_MAX_PAGES = 50`, `MAX_STATE_ELEMENTS = 1_500`). t1131 classifies every bound in both repositories, removes those that cut captured data, memory or a run, and adds a structure-audit rule with a bounds register so a new one fails the build.
- **Five gaps in what the model sees closed (t1122, 2026-12-01), found by the downstream sweep (t1120):**
  - **A read's rows:** a read shows the model the rows it returned, from the private capture, whole and screened, while they fit the page view's estimated token allowance (20,000, shared in `page-view/lean/allowance.ts`). An address in a shown row may be followed. Since t1106 the model saw counts only. Capture stays complete.
  - **Named elements:** an element that is not a control but carries an author-written name now prints in the page view (`page-view/element/authored-name.ts`), as "the entire page, no exceptions" requires.
  - **Printed handles across a restart:** a restarted host restores the handles it printed, with their numbering. A handle whose control is gone is still refused.
  - **Removed, and repaired:** the unanswered rejected-sample request and the browser collector, and the look's `page-find/` module, are removed (the readers old recordings need stay); two domain test files that failed to load now run, and a load failure now counts as a failure in both runners (t1123).
  - **Core work these found, now done:**
    - The domain build state no longer caps or drops state, records every failed write, and lives by each build's lifecycle (t1124).
    - The re-run row comparison reads the captured rows (t1114).
- **A lasting act's done mark survives a restart (t1124, 2026-12-01).** Under load a draft-save write (since t1075) could overwrite the mark, so the next Core could read an achieved act as not done. After an achieved ending every write goes out marked, in order, one final marked write reaches both stores, and `close()` drains task-memory writes. A restart during a still-running attempt is t1125's.

- **t1112 presenter verified and integrating (2026-11-30, Claude lead):** the resumable JSON walker (`walk.ts`, with `fragments.ts` on it, proved fragment-identical against a frozen copy of the old generator) and the token-bounded presenter (`runtime/model-presentation/`, reusing the UTF-8 bytes / 3 estimator) are built; the lead reran 452 contracts record-set and 45 presenter, real-graph and data-graph tests, fresh package checks and both audits. Versions contracts 0.31.0 / fluxiq 0.64.0. Not yet wired to model tools, completion feedback, the judges or transport: that is the next dependent unit. Report `reports/phase5-output-presentation.md`.

- **t1109 is held,** to be rebriefed onto FluxNode runs now that t1114 has landed; lanes lag dev (fluxnode-only-plan Current State).
- **t1110 canonical result data graph integrated (2026-11-30, Claude lead; merged and pushed in both repositories):** final gates passed on the frozen sources (worker report `reports/t1110-final-gates.md`), and the lead reran them: 68/68 canonical cases, 12/12 shared selection/JSON cases, the emitted public smoke (complete undeclared text in private nested output, none in the serialized result) and both full structure audits without baseline growth. Versions fluxiq 0.63.0 / contracts 0.30.1. Next in this plan: model edit/run/inspect tools and save/replay over the graph, t1112 presentation (API proposal in progress), then t1109 real-site runtime. The Core contamination work moves to `environment-definition-plan.md` (user, 2026-11-30: no web concept in Core's logical parts).

- **Selection correction independently verified:** lead12/12 contracts cases passed7.89s and68/68 canonical cases passed158.69s after t1111 synchronization. Row selection now preserves all safe fields regardless of comparator-schema completeness; explicit excluded fields remain absent from computed output even with no selection, while immutable originals remain intact. Final types, normal0.63.0/0.30.1 outputs and corrected public-entry smoke precede graph integration. t1112 separately owns the neutral presentation module; host/tools/save/replay and actual public bound-input evidence remain pending.

- **Latest integrated checkpoint:** t1111 is merged and pushed in both dev branches (Corec07da86d1, downstream8e3b35755); required Core prompt contracts70/70 passed19.09s. Both merged remote task branches are removed after ancestry checks. t1110/t1109 and all four idle test lanes contain these commits; shared Core output refresh is active before further downstream checks. Canonical graph integration is held for a discovered row-selection defect: schema-only retainedRows dropped safe undeclared fields. The shared selector correction preserves complete selected originals and explicit privacy handling; regression verification is active. Model tools/host/save/replay and live real-site acceptance remain pending.

- **t1111 ready to integrate:** lead independently passed public Node exports, built declaration imports and portable browser bundle proof (103 inputs); final normal-output Core package check passed19.735s. Versions are fluxiq0.62.0/contracts0.30.0. Both full audits passed without baseline growth. Paired merge/push and synchronization of active/test lanes are next; live review remains pending.

- **Authenticated capture inventory independently verified:** lead8/8 portable contracts and24/24 Core cases passed, including1,002 new capture heads, actual omitted/null/run filters, immutable-prefix expiry, token-kind separation and actual cookie-route before/after discovery. Known-ID byte paging regressions remain green. Final package typecheck, version/output/public-export gates and paired integration remain; this is not live Lab acceptance.

- **Known-ID source readback independently verified:** lead contracts6/6 and Core16/16 passed (46.47s), including10,002 records,80KiB/3,000-depth values, oversized Unicode chunks, zero parts/rows, authenticated cookie continuation, cursor restart/scope/refusal and leases. Worker package check passed85.735s; corrected structural rules passed. Public run summaries drop source refs, so t1111 now adds a signed metadata-inventory checkpoint over existing stored heads for complete isolated-project before/after discovery. No raw model tool, SQL workaround, new storage or live acceptance is introduced.

- **Complete capture integrated:** t1106 merged downstream a768b8a78 and Core0240c6dcd after independent211 extension/227 domain post-fix checks, contracts19/Core37 post-sync checks, both package checks/audits and70 merge prompt contracts. All four idle test lanes and t1109/t1110/t1111 now contain latest dev. Shared Core install/output refresh and all four lane extension builds completed successfully; no live run has started. t1111 implements approved authenticated byte-fragment original readback, hidden from model tools; t1110 canonical graph and t1109 real-site review remain active.

- **Final capture verification:** lead independently passed 211 extension and 227 domain tests after the final privacy/control and replay fixes, plus 19 contracts and 37 Core post-integration tests. Typed page metadata survives exploration and saved replay; raw hints and getters never enter model projection, while exact private records remain available. Core package check and both audits passed. Final normal extension check passed after public browser-entry registration and a test-only return-type annotation; paired integration is next. Canonical graph execution (t1110), authenticated original review (t1111) and reviewed real-site runtime (t1109) remain active dependent units. No live acceptance is claimed.
- **Original-source review bridge prepared:** t1111 will add the smallest authenticated, domain/project-scoped receipt/chunk readback seam for t1109 review. It remains hidden from model assistant tools and preserves complete framing/values. Existing public dataset APIs expose typed answers, so they cannot substitute for original-source verification. This dependency is prepared but not implemented; t1106 Core must be merged before edits.
- **Canonical expanded gate independently verified:** lead65/65 passed across17 files65.17s, covering unique nested/retry occurrences, same-value overwrite provenance, validated immutable graph state, complete source processing and private output traces. Worker typecheck found one erased test-only fixture import path; correction and final owning output/type/audit gates remain. Model tools and saved fresh replay are still dependent work, not accepted by this gate.

- **Latest integration and remaining gates:** complete capture t1106 is merged and pushed (Core0240c6dcd, downstream a768b8a78); all four idle test lanes contain these commits and their owning builds passed. Canonical graph t1110 is correcting repeated-dispatch provenance and adding unique runtime capture occurrence identity for nested retries; its broader gate passed54/55 before that correction. Authenticated review t1111 adds metadata inventory after its known-ID API passed lead6 contracts/16 Core tests. Real-site support t1109 remains implementation-only. No live acceptance or main promotion is claimed; older pending entries below are historical checkpoints.
- **Model-only budget boundary:** inspection, completion and judge prompts all require bounded presentation of complete private results. Deterministic verification, publication and stored/replayed output remain complete. The prepared tool brief explicitly covers these consumers, plus whole-Flow proof invalidation after processing-only edits. Scalar/nested output must retain its output kind rather than being mistaken for an empty table.

- **Canonical foundation independently verified:** lead15/15 graph/parser/source/state/execution-policy cases passed31.46s, including20,004 original records from repeated reads, a late-only deep/large value and private trace/output boundaries; shared JSON5/5 passed. Worker package typecheck passed. Full audit found8 structural findings (typed test fixture, barrel imports, source-type grouping, packed test lines and stale index); corrections are active without baseline growth. Trusted per-dispatch capture events and broader adversarial acceptance remain required before integration; model tools/save/replay are not yet implemented.

- **Canonical graph preparation:** t1110 is an isolated paired task prepared from the frozen capture branch. Its Core dependency must be merged before implementation, and both capture/kernel units must reach dev before graph integration. The approved API proposal preserves complete private sources, applies read selection once, uses the existing graph engine with a closed implementation registry, and returns private processed output. Tools and persistence follow a shared-interface checkpoint.

- **Current integration:** t1108 kernels are merged and pushed in both repositories (Core dad1d0588, downstream1143204f9). t1106 integrates latest dev before further tests. Capture70/domain397 and normal domain typecheck passed; the wider wrapper suite found26 outdated fixture expectations, now migrated but awaiting rerun. No fallback to uncaptured successful reads or raw model rows was introduced. Final hierarchy status label, paired outputs/types/audits and replay tests remain acceptance gates. Older pending entries below are historical checkpoints.

- **Latest capture boundary review:** external group-field sources outside list items must be retained and observed alongside item roots; original source occurrence counts remain distinct from derived item counts. Saved versioned read selection, canonical receipt-only projection and sealed read/processed presentation stages are under final verification.
- **Integration checkpoint:** t1107 is merged and pushed in both repositories (downstream4e1508376, Core5eb6908ba). All four idle test lanes contain the latest downstream dev; their shared Core sync/build completed exit0. One accidental Core full-check attempt was stopped after tooling tests; no full sweep acceptance or main promotion is claimed.

- **t1108 ready to integrate:** final lead Core package check and both structure audits passed. Final contracts78, affected service18 and built public-entry1 tests passed independently; prior63 pure/service regressions remain passing. Next: merge paired kernels, synchronize t1106/test lanes, finish capture integration, then implement canonical graph execution and model edit/run/inspect/save/replay.

- **Final phase5 kernel checks:** lead independently passed78 contracts tests,18 affected pipeline compatibility tests and the built public browser-import proof. Complete deeply nested data now survives validation diagnostics and event serialization. Final package/audit gates precede paired t1108 integration; canonical graph execution, edit/run/inspect tools and saved fresh replay remain the next dependent units. t1106 capture package/replay checks are finishing independently.

- **UnitA verification checkpoint:** lead independently passed56 contracts tests and63 Core pure/service compatibility tests. First Core typecheck passed. Full audit found value-import cycles, an undeclared portable dependency and web-vocabulary naming; fixes use a focused errors barrel and unshipped `json_select.path`/DataJsonPath contract. The re2js browser allow-list entry waits for public-entry browser proof. Lead bumped fluxiq0.60.0/contracts0.28.0 for this unit; final checks/output refresh remain pending.

- **Phase5 unitA interface frozen:** portable processing exports reuse existing expression/step behavior, preserving error identities. Strict JSON selection/expansion and pinned re2js2.10.0 regex extraction operate on complete source values. Iterative JSON validation, equality and canonicalization replace source-depth refusals without changing authored AST bounds. Public browser import and owning regressions remain acceptance gates. Both initial task branches are pushed; implementation is active.

- **Phase5 kernels started:** paired task t1108 owns reusable pure processing kernels and generic JSON/regex operations. It reuses the existing AST and pipeline operations through a neutral lower layer; it does not implement another scheduler or claim saved data-graph acceptance. Exact interfaces are frozen with the lead before code edits. Canonical execution, model tools/inspection and fresh-source save/replay remain dependent units. Discovery report and t1108 brief are under this plan.

- **Human-message unit verified:** t1107 passed the lead's 357 Core and 66 shared chat tests, plus both affected package typechecks. Existing summary carries human narration for decisions, ordered batches, repairs and both judges, without narration-only calls. Structured failures, permissions, retry states and verdicts remain authoritative. Six generated-punctuation baseline entries were removed without growth elsewhere. Paired integration is complete; browser visual acceptance remains pending.

- Phase 6 active: t1107 is an isolated paired task owned by implementation_map under briefs/t1107-human-messages.md. The existing required summary field remains the human-message envelope; no wire rename is needed. Approved implementation covers central screening, batch/judge/repair narration and UI precedence while retaining structured outcome truth. The t1106 capture unit remains active independently; no message acceptance is claimed yet.

- **Execution resumed (Codex, 2026-11-28):** user requested agents and execution. Task t1102 owns phase 1b and implementation preparation. Workers `lean_measurement`, `handoff_check`, and `implementation_map` have disjoint written briefs under this plan's `briefs/` directory. The first measures the latest lean view, the second checks t1099/t1101 integration readiness, and the third maps implementation interfaces. No new paid runs or panel management started. Existing main-checkout instruction edits are preserved.
- **Authoring compatibility gate:** t1106 registers complete root-graph reads, but legacy list authoring remains available with deprecation guidance until phase5 proves generic expansion, JSON access and processed-output inspection. A successful hierarchy read alone does not replace a working list-task authoring path.
- **Complete-data checkpoint:** lead independently passed24 engine/private-source tests and a real service Flow run reading durable canonical source with an80KiB field. Complete10002-row source, deliberate read selection and processed-answer limit stay separate. SQL tests proved100002 actual rows,12000-level JSON, immutable source history across derived deletion and forged-receipt refusal; streaming exceeded256MiB. Package/audit and full exploration/feed/replay integration remain pending. Additional gateway6 tests preserve complete originals plus failed-derived receipts even when client claims are missing or forged.
- **Read adapter checkpoint:** lead independently passed38 extension and18 domain tests, including complete sources before selection, privacy masks, source mutation failure, generic saved-node hydration, command receipt authority and metadata-only model results. Ambiguous old maxItems1000 retains originals then requires rebuild; a versioned authored1000 selection retains all1002 original/logical rows. Broader regression/type/audit work is active; required-field defaults remain unchanged.
- **Capture transport checkpoint:** lead independently passed 71 Core authorization/storage/dispatch tests, 107 extension transport tests, 52 SDK tests and the final 10 bridge tests after a test-only typing fix. The private source reader passed 11 tests, including 10,002 records. Source-to-graph/replay binding and shared package/audit checks remain pending; no live acceptance is claimed.
- **Current next step:** wire verified hierarchy capture and command-bound transport into new/legacy reads, then remove Core processing truncation and prove complete exploration/runtime/replay. Older V3/raw-page and fixed-ten-item instructions below are historical where they conflict with the latest user refinement.
- **Phase 1b accepted (2026-11-28):** lead independently ran 17 measurement tests and replayed all eight immutable real-page captures. Every unlimited projection retained the captured text and explicit controls; neither preview omitted controls outside detected records. The ten-record comparison measured Eldorado at 22,087 characters (6,311 estimated tokens), largest IKEA at 78,440 (22,412 estimated tokens); it is not the production default. All measurement token figures use characters / 3.5, not a tokenizer. Capture is not complete visual coverage: cross-origin frames, closed shadows and lazy unloaded content remain limitations. Report: reports/phase-1b-lean-view.md.
- **Observation clarification (user question, same session):** general look/describe tools are removed, but the approved shortened-list design retains a narrowly scoped show-more request. It reveals already captured records, not a new browser snapshot. This is still an observation request; removing every observation request would require showing all captured records initially.
- **Latest user correction (same session):** all limits apply ONLY to what the model sees. Flow reads capture all target records and fields during exploration, runtime and replay. Encourage the model to build Flows against complete data without inspecting every row, test the whole Flow, inspect processed output and repair against the user's request. Collapse lists only after the model view exceeds a token allowance, not unconditionally at ten records. The ten-record measurements remain comparative evidence, not the new default. Lead implementation choice: configurable 20k estimated-token preview allowance using the existing estimator; explicit estimates and unavoidable non-list overflow, no remote token-count round trip per decision.
- **Implementation ownership:** t1103 is a paired worktree for phases 2 and 3, which share capture/catalog/delivery files and therefore have one owner. Core's existing generic `core.current_view` is the preferred delivery seam; the domain owns rendering and list expansion. Batched decisions and message changes follow the frozen interfaces rather than concurrently editing those shared files.
- **Full-data retention gap confirmed by lead:** Core `packages/contracts/src/record-sets/output.ts` still declares a default 1,000 rows per capture, a 10,000-row capture ceiling, a 100,000-row dataset limit with dropping, 64 KiB per row and JSON depth 32. Phase 4 must trace and replace truncating storage behavior with complete retention and explicit failure/completeness reporting. Preview-isolation tests alone do not establish the user's 100% capture guarantee. User-requested filtering or output limits belong after raw capture; infrastructure must not silently discard originals.
- **Handoff verification:** t1099 and t1101 are merged into both dev branches. Lead independently verified t1101's 510 SQL and 899 parallel tests, then post-sync focused checks/typecheck; Core merge contract gate passed 70 tests. t1099 live visual acceptance remains outstanding (the isolated real-page gallery was unpaired and hidden). Old fixture Lab acceptance is not substituted for the latest real-site requirement.
- **Full-data implementation preparation:** t1106 is a paired worktree. Its worker is tracing pre-storage filtering, capture limits, JSON validation and dataset retention before freezing the raw capture/receipt contract. Preserve complete originals separately from the derived answer, including legacy Flow reads; inaccessible content is explicit, never labelled complete.
- **Boundary checks integrated:** t1105 is merged and pushed in both repositories. Three new AST rules fingerprint existing wording/address/punctuation debt; no old baseline entries grew. The new checks caught 24 further wording fingerprints in t1099, corrected with neutral defaults while preserving domain status text. Lead independently verified 24 rule/baseline tests, 47 Core and 24 UI tests, mirror equality and both structure audits; package typecheck and merge contract gate passed. Existing contamination still needs migration.
- **Capture foundation verified, integration pending:** t1106 implements neutral immutable record-framed chunk storage, explicit integrity/completeness receipts, trusted writer ownership and authorized project-level readback. Lead independently passed 21 SQL/schema tests (including 100,002 records and large/deep values), six portable digest tests, the browser bundle proof and Core structure audit. Final package checks and public-import checks passed. The foundation is checkpointed on its paired task branches; browser hierarchy capture is next. This is not wired into browser reads yet. Legacy processing must consume complete originals too: old default truncation is not an intentional user limit. Command-bound transport and legacy adapters remain required.
- **Show-more refinement (lead implementation decision):** expanding an arbitrarily large retained list in one response defeats the preview allowance. Show-more must expose another token-bounded range with explicit source/list cursor, shown range/count and next cursor, while retaining the complete capture and outside-list controls. No total record cap or recapture is introduced; prior permission for unlimited explicit expansion is superseded. This is presentation behavior, not a user-requested data limit.
- **Current-view unit integrated:** t1103 merged into both dev branches after the lead's 227 domain tests and 68 Core tests, affected package typechecks, both structure audits and mirror/model-text checks; Core merge contracts added 70 passing tests. It implements token-triggered previews, retained ranges, current-view delivery, look-tool admission removal and published-handle authorization. Live browser acceptance remains pending. These checks prove preview isolation, not removal of legacy capture/computation limits.
- **Ordered actions integrated:** t1104 merged and pushed into both dev branches after the lead's 90 batch/provider/service tests, 78 prior-call replay tests, 35 ordinary-loop tests, current package typecheck and both audits; Core merge contracts added 70 passing tests. It uses ordinary per-action execution/permissions/drafting, trusted continuation and partial-result reporting. No live batch/browser acceptance claimed.
- **Hierarchy producer verified:** t1106's standalone producer passed the lead's 18 serializer/privacy/consistency tests, three parser tests and isolated strict types. Its records preserve complete loaded root graphs; recordCount counts root occurrences, not automatically list items. Command-bound transport, new/legacy read adapters and Core processing integration are active. Full package/audit/live gates remain pending for that unit.

- **The user's direction (2026-11-28), recorded in AGENTS.md:**
  1. "we need to feed the entire page to the model, no exceptions ... just remove dead characters ('<','/>',etc)" and "we tried saving tokens by reducing data, but actually just made things 10x more complicated for no reason. That ends today."
  2. "remove the look action entirely."
  3. "just extract the jsonify data straight from elements ... preserve all the element's given data."
  4. "data processing should be node-based just like normal operation, but its separated from the part of the flow that does actions & interacts with the client entirely."
  5. "an immediate audit needs to be done on whether the extension logic is being contaiminated into the core fluxiq repo."
  6. "EVERY SINGLE MESSAGE should be completely tailored towards the human! ... (NO EM DASHES)".
  7. The same day: "you should push back if any specific suggestions seem like they would add too much time or be more complicated in some way, just tell me what they are." Pushback is under Risks And Pushback.
- **Why.** The user's three manual runs on eldorado.gg (logs in `test-runs/manual-panel/`) failed in how the model is fed. A full page of 180,000 characters arrived in 10 parts, with hidden menus first. Handles went stale between views. Repeat calls were refused, and look calls were spent on asking for what was already there.
- **Done:** initial audit, page-size investigation and phase 1b measurement tooling. Product implementation is in progress and has not been accepted. The original rules are in AGENTS.md (`0d8911be1`).
- **Running:** t1106 complete source capture, with disjoint workers on transport, downstream read adapters and Core complete-data processing. t1103, t1104, t1099 and t1101 are integrated in both repositories; their earlier running entries below are historical.
- **Phase 1 measured (2026-11-28, `reports/phase-1-page-size.md`, real Chromium, 8 real pages, chars/3.5 tokens):**
  - V1 (everything) is 79k-570k tokens per page: eldorado 113k, BBC 110k, Remote OK 261k, discuss.python.org 176k, IKEA 444k, Nike 570k.
  - V2 (no script or style bodies) cuts 15-59%. V3 (also no SVG path data or base64) cuts a further 12% on eldorado and 53% on discourse. V4 (long classes) adds little.
  - Per decision on Sonnet 5.5: eldorado $0.26 at V1 and $0.19 at V3; big shop listings $0.92-1.18 at V1.
  - Haiku 5.5 is $0.065 at V1 on eldorado, but its price rises 5x above 100K prompt tokens (the claude-api skill's table), so V1 costs about 6x V3 on eldorado.
  - Pushback 1 holds. The report recommends V2 or V3 for D1. The user decides.
- **The user's decisions (2026-11-28, end of day):**
  - "your points 1 and 2 i agree with". So D1 is **V3**: every element, attribute and text node, without script and style bodies, SVG path data or base64 payloads. D6 is **the starting node set plus a safe expression node** on Core's existing graph engine.
  - On messages: "we can basically do like a wrapper where every time we call model we tell it to generate short msg for user explaining exactly whats happening. Rather than random core messages that dont make much sense." D7 is updated below; AGENTS.md records it.
- **Running at the end of 2026-11-28** (integrate next session if they finish after /clear):
  - phase 0 audit (report `reports/core-contamination-audit.md`);
  - t1099 integration checks (live statuses: rebuild, extension check, ui:e2e F1-F4 on everything-store, kestrel and bigbox harnesses), in its trees `fxwork/t1099`;
  - t1101 (answer-first endings tests, plus `caller-seams` and `keep`).
- **Phase 0 done (`reports/core-contamination-audit.md`):** 63 clusters in Core, of which 24 are web logic to move downstream, 27 generic mechanisms with web names or wording, and 12 fine.
  - **Worst:**
    - Core parses page addresses (`answer-first/rows/address-split.ts`, `page-word.ts`, `task-key.ts`, `scope-rule.ts`);
    - Core reads the extension's own paging words (`summaries/extraction-summary.ts`, `read-account/stop.ts`);
    - Core's Flow guidance teaches web authoring (`flow-script-format.ts`, `render-act.ts`);
    - the chat hard-codes browser verbs (`ui/activity-status/wording.ts`, ui-components `step/words.ts`);
    - the handle shape `[tde]\d` lives in Core (`reason-text.ts`);
    - public contracts carry web shapes (FluxNode spec `sites`, `task-result` `{site, pages}`, `server.set_active_tab`).
  - **Guards miss it:** `web-vocabulary` reads names, not strings, and skips ui-components; nothing bans `URL` parsing in Core.
  - **Proposed checks:** a ratcheted `web-text` rule, an `address-parsing` ban, a fixture rule, and zero web words in model guidance once it has moved.
  - **Order:** paging words, address parsing and the verb catalogue move first (independent of phase 2); view-channel names fold into phase 2.
  - **Needs the user:**
    - moving fingerprint DOM scoring and the `selector` element kind reverses t842 and Phase T;
    - the contract changes need a compatibility plan and notice before Core is edited.
- **Final plan (lead, 2026-11-28, after the user's decisions and the consultant's review; the user asked to be told the final plan):**
  1. **The page:** under review after the user's 100k-token concern (phase 1b). Was: V3, the whole page every request (every element, attribute and text node, without script and style code, SVG path data or base64). One page per request. Short handles with a strict lifetime. **Not adopted** from the consultant: task-scoped views, inspection tools, and template-collapsed records, because they conflict with the user's rules and are the parts that failed.
  2. **No look tools.**
  3. **Several actions per call** (D8).
  4. **Extraction** of an element's whole hierarchy into a dataset. The model gets counts, a few samples and the exceptions, not every record (adopted from the consultant).
  5. **Node-based data processing** on Core's graph engine: the starting node set plus a safe expression node.
  6. **Model-written messages** for the person on every model call, with no em dashes.
  7. **The Core contamination audit's moves** (phase 0 is done): the checks first, then the 24 moves in the audit's order. The two items above need the user.
  8. **Real-site Lab tests,** each reviewed, measured by tokens and dollars per correctly completed workflow (the consultant's metric).
  9. **If real-site cost proves too high:** an A/B against a compact semantic projection on recorded workflows, decided on that number.
- **The user's concern, the same night:** "I'm a bit concerned about full page idea considering it may send like 100k tokens in a single request which cant happen." V3 measured about 94k tokens on eldorado.
  - **Lead's answer:** separate what the model reads from what FluxIQ keeps.
    - "Preserve all the element's given data" is met by extraction (phase 4), which pulls a container's whole hierarchy with every attribute into a dataset the model never has to read.
    - The model's view only needs what a decision needs: all visible text; every link, button and input with its handle; current values; and the nesting.
    - Drop class lists of any length, inline styles, text-less layout wrappers, and tracking or data attributes from the model's view only.
    - Nothing is cut silently. A page still too big shows explicit counts, and extraction still takes everything.
  - **The user's refinement (same night):** "other than stripping unneeded data like long URLs, image data, parent elements data with no actual data, etc. and lists of elements will be a big one. We can certainly limit the number of results in those until model asks for more. But the model should be told that it should try to make use of currently avialable data. Since it probably wont exclude thigns like buttons in that case (usually out side of the list unless web design is super bad)". So the lean view:
    - **Strips from the model's view:** long URLs (a short form stays; FluxIQ keeps the full one), image data, script and style bodies, class and style attributes, tracking attributes, and wrapper elements that carry no data of their own.
    - **Keeps:** all visible text; every link, button and input with its handle; current values; and the nesting.
    - **Shows the first few items of a long repeated list,** with one explicit line saying how many more there are, that all are captured, and that it can ask for more. "Show more of this list" is the one extra request the model gets.
    - **Tells the model to work from the data in front of it.** Controls and paging sit outside the list, so a shortened list does not hide them.
  - **Phase 1b (first thing next session):** measure this lean view (with list items shortened to 5 and to 10) on the same 8 pages, with a token breakdown by category. Target: 15k-30k tokens for a heavy page like eldorado.
  - If it cannot reach the target, item 9's compact or zoom view is measured against it. D1 is under review until phase 1b reports.
- **Execution now:** phase 1b is accepted under the user's execution authorization; t1103 owns phases 2+3, t1104 owns phase 3b, and t1105 owns boundary guards. Phase 6 follows the batch schema and t1099 integration. Phases 4/5 follow the view and dataset contracts; phase 7 proves real-site behavior.
- **Next session, in order:**
  1. Integrate t1099, t1101 and the phase 0 report: verify, merge, bump.
  2. Phase 2 (page input, V3), phase 3 (remove look tools) and phase 3b (several actions per call) in parallel: different files. Write briefs first.
  3. Phase 6 as the D7 wrapper, beside phase 2 once t1099 has merged.
  4. Phase 4 (element-hierarchy extraction) after phase 2; phase 5 (data graph) after phase 4.
  5. Phase 7: switch the Lab guards to real sites, then real-site runs reviewed by the lead, starting with the user's eldorado OSRS task.

## How It Works Today (the parts this plan changes)

- **Page capture.** The extension captures the tab's DOM. The web domain turns it into a compact text view:
  - one line per element, with a short handle (`t1234`), role, visible text and a few attributes;
  - hidden menus included.
- **Delivery.** Core's view channel (`runtime/llm/view-channel/`) sends:
  - the whole view of an address once per run, then only the changes;
  - within a page budget (about 20,000 characters per request);
  - in one trailing `core.page_window`.

  `core.full_page` returns the page in numbered parts.
- **Look tools offered to the model:** `web_detect_repeating_structure`, `web_describe_element`, `core_full_page`, and snapshot captures through `core.run_node`.
- **Reading data:** `dom-extract_list` needs a detected list, an item selector and named fields per row.
- **Processing:** `core_set_result_processing` holds one declaration over the result dataset (conditions, regex, dedupe, limit, columns). It is applied by the result feed and the data layer.
- **Chat text:** words come from Core's `runtime/automation-activity/wording/`, the conversations commands, and `@fluxiq/ui-components`. Some messages read like a bot, and some use em dashes.

## Decisions (lead's, within the user's direction; reversible)

- **t1112's presenter API (approved 2026-11-30; proposal `reports/phase5-output-presentation-proposal.md`).**
  - `fragments.ts` is rebuilt on the resumable walker in `walk.ts`, proved byte-identical against a frozen copy of the old generator.
  - `runtime/model-presentation/` returns finished text plus its embedded-string byte count.
  - Cursors are re-readable within a generation.
  - There is no ledger shared with t1113: both reuse the ceil(UTF-8 bytes / 3) estimator and the `{ startIndex, endIndexExclusive }` range shape.

- **D1. The page format follows the latest lean-view refinement.** Keep captured visible text, actionable handles, current values and meaningful nesting. Omit code/blob payloads, class/style/tracking noise and empty wrappers; shorten addresses while keeping originals privately. Render complete lists first; only collapse record groups when the model-view token allowance requires it. Explicitly name captured/shown counts, estimate method and retained-data expansion. Keep controls outside records even when non-list content exceeds the allowance. Preview never changes capture, extraction or dataset contents on any path.
- **D2. Every decision request carries the current lean view whole.** Earlier page copies are replaced by immutable references; datasets retain extracted data. Reuse Core's generic current-view projection. No page diffs, numbered page parts or page budget silently reduce the view.
- **D3. Handles stay** as the one way to point at an element: a short, stable attribute on each element line. Saved Flows keep using full fingerprints (the existing multi-signal identity), so replay does not depend on handles.
- **D4. No general look tools.** Removed from model offer and admission:
  - `web_detect_repeating_structure`;
  - `web_describe_element`;
  - `core_full_page`;
  - model-facing snapshot captures.

  Automatic capture remains internal. The one explicit exception is downstream show-more for records already retained from the current capture; stale sources are refused and expansion is never a Flow action.
- **D5. One extraction tool.** `extract(element)` returns JSON for the element's whole subtree:
  - for each child, its tag, all attributes, its text, links and image sources, and its nested children;
  - no field picking and no selectors from the model.

  The durable capture stores one complete root graph per selected root occurrence, preserving all safe loaded descendants and their order. Root counts are not inferred list-item counts; downstream schema guidance identifies children for pure processing. The new records port hydrates those full graphs privately. Paging stays an act (Next page, scroll), and the Flow repeats extract after it.
- **D6. Data processing is its own graph.** It is a data subgraph of pure nodes run by Core's existing graph engine, beside the action graph, never touching the client.
  - Starting node set: filter (conditions), extract-by-regex, derive or rename field, dedupe, sort, limit, group and count, join two datasets, branch on a condition, and an expression node in a safe expression language.
  - Complete root graphs are source records, not pre-inferred item rows. Generic JSON-path/array expansion in the pure data graph must let the model derive item rows without a new browser read; hierarchy interpretation and examples stay downstream.
  - The model edits the data graph with tools.
  - The judge sees verified source receipts, counts and completeness plus screened processed output. Raw source records remain available privately to computation; any model-facing list preview follows the token allowance and never constrains retained data.
- **D7. Messages are written by the model for the person** (user, 2026-11-28).
  - Every model call also returns a short message saying exactly what is happening, in plain first-person words for the person. The chat shows that message, in place of Core's canned step texts.
  - Core's own messages remain only where no model call is involved (a page loading, a humanness pause, a site's rate limit). Those are t1099's statuses, and they stay plain.
  - No internal codes. No em dashes: the instruction says so, and Core replaces any em dash the model writes.
  - A check fails the build when an em dash appears in Core's user-facing wording files.

- **D8. Several actions in one call** (user, 2026-11-28: "allow model to do multiple actions in a single call rather than having to always do only 1").
  - A decision may carry an ordered list of actions. Core runs them in order on the live page.
  - It stops at the first action that fails, or whose page no longer matches what the rest assumed (an element they name is gone, or the address changed).
  - It never runs past a lasting act that needs the person's permission; that act ends the batch.
  - The model then gets what ran, what was skipped and why, and the page as it now stands.
  - With the whole page in every request, fewer decisions is the biggest speed and cost win.

## Phases

### Phase 0: Core contamination audit (start now, read only)
- **What to list.** Every place in Core (`!FluxIQ/packages/**`) holding web or extension concepts, which AGENTS.md places downstream:
  - pages, handles, DOM, selectors, URLs and paging;
  - clicks, tabs, the browser, pagers, route reach;
  - page views and the page window;
  - web tool names.
- **For each one:**
  - **classify it:** generic and fine; web-shaped but harmless naming; or web logic that belongs in the domain;
  - **propose the move:** the port Core keeps and what moves downstream.
- Output: `full-page-model-input-plan/reports/core-contamination-audit.md`. One worker-heavy, read only.

### Phase 1: Measure before building (start now, provider-free)
- **On recorded pages,** measure the D1 format's size in characters and tokens: the eldorado runs plus three or four more real sites, and the ten scenario sites.
  - **Variants:** everything; with script and style bodies left out; with SVG path data and data URIs left out (see Risks).
- **Estimate per-decision cost and latency** on Haiku and Sonnet, with and without prompt caching.
- Output: a table in this document. It settles D1's exact rules and whether the pushback items hold.

### Phase 2: The page input
- **Downstream:** a DOM serializer in the domain (D1, D3), replacing the compact view builder.
- **Core:**
  - the view channel sends the current page whole every request (D2);
  - remove diffs, the page budget, page parts and `core.page_window`'s split logic;
  - the step log records the exact page sent.
- Tests on recorded pages; the provider-free harnesses must still pass 4 of 4.

### Phase 3: Remove the look tools
- Remove the D4 tools from the offered set, the guidance, the scripted model and the tests.
- The model text never mentions looking or describing.

### Phase 3b: Several actions per call (D8)
- **Core:** the decision may name a list of actions, run in order with the stop rules above. The step log records each action, and each saved Flow step stays one action.
- **Guidance:** batch actions that are known to follow (type, then press Enter; open a menu, then pick an item); act one at a time when the page must be seen in between.
- **Tests:**
  - a batch that runs fully;
  - one that stops at a failure;
  - one that stops at a page change;
  - one that stops at a permission question.
- Runs beside phase 2; it touches the decision loop, not the page input.

### Phase 4: Extraction of an element's hierarchy
- **Downstream:** `extract(element)` returns the subtree JSON (D5).
- **Core:**
  - datasets keep the raw rows;
  - the result feed reads them;
  - the Flow saves the container by fingerprint for replay.
- Replaces `dom-extract_list`'s fields and selectors. Migrate saved Flows or mark them for rebuild.

### Phase 5: Node-based data processing
- **Core:** the data subgraph (D6) on the existing graph engine; tools for the model to add, edit and run data nodes; dry runs on the stored rows.
- It replaces `core_set_result_processing`; its tests and judge evidence are updated.

### Phase 6: Chat text for people (the D7 wrapper)
- Every decision, judge and repair call supplies a short message for the person through its existing central `summary` field. Lead implementation choice: reuse that response contract rather than rename it to `say`; keep the instruction generic and out of action parameters.
- The chat shows it as the step's text. Core's canned step and ending words are kept only for moments with no model call.
- Measure the extra output tokens on a recorded run.
- Then rewrite the canned messages left (moments with no model call) in plain words. Cover:
  - step entries, endings, errors and statuses;
  - permission questions;
  - the panel's chat.
- Add the em-dash check to `pnpm check` in both repositories. Review on screenshots.

### Phase 7: Real-site Lab tests with review (AGENTS.md, 2026-11-28)
- Change the Lab's launch guards from the ten scenarios to real sites.
- Define real-site tasks with the answers checked by hand where an oracle cannot be written, starting with the user's eldorado OSRS task.
- **Review every run:** its steps, the exact requests the model was sent, and the UI.

## Order And Parallel Lanes

- **Now:** phase 0 and phase 1 together, each read only or provider-free.
- **Then:** phase 2.
  - Phase 3 can run beside it: different files.
  - Phase 6 can run beside it: wording files only, after t1099 merges.
- **Phase 4 after phase 2:** extraction needs the new page and handles.
- **Phase 5 after phase 4's row shape is fixed,** though the node set can be designed in parallel.
- **Phase 7's guard change can start any time;** its runs come after phases 2 to 4.

## Consultant Input (2026-11-28, for the next session's discussion)

The user shared a consultant's review of the page input. Their thesis: build one deterministic "observation projector" over the full state FluxIQ keeps. It would produce:
- a compact, semantic, task-specific view;
- short references;
- repeated structures as records;
- scoped regions with inspection tools;
- current state plus meaningful changes;
- bulk data moved through FluxIQ instead of the model.

Their key metric is total tokens per correctly completed workflow, including retries and repairs.

**Where it agrees with the user's decisions, and is adopted:**
- **Short references, rich targeting kept inside FluxIQ.** Handles valid only for their lifetime, never recycled, scoped to a frame, and invalidated when the element is replaced. This is D3; it also answers today's stale-handle failures.
- **Bulk data passes through FluxIQ, not the model.** The model picks the extraction; FluxIQ runs it over the whole collection into a dataset and returns counts, a few samples and the exceptions. This fits phases 4 and 5 exactly: element-hierarchy extraction into a dataset, then the data graph. The model reads records only when a decision needs them.
- **Explicit coverage.** Three counts: records captured, records shown to the model, and the total the site reports. Never a silent cut. The user's rule and V3 already send the whole page; the dataset summaries should carry these counts.
- **Bounded history.** Current state, latest meaningful changes and a short action history, not a pile of old pages. This is D2.
- **Prompt caching as a separate optimisation.** Stable instructions and tools first, the page last. It is already the request order, so keep it.
- **Measure with real tokenizers and real models,** by tokens per correct completion, not characters.

**Where it conflicts with the user's decisions (the user decides; nothing is changed tonight):**
- **A compact, task-scoped view with inspection tools** (`find`, `inspect`, `inspectElement`). The user has ruled: "feed the entire page to the model, no exceptions" and "remove the look action entirely". The current system was a home-made version of this approach, and the user's runs failed in its seams: the page in parts with hidden menus first, look calls, stale handles.
- **Repeated structures collapsed into schema plus records.** It is lossless in principle, but it needs template inference, the kind of custom parser the user asked to drop. Under the user's plan, records come from extraction (phase 4), not from the page view.
- **Semantic normalisation** (accessibility names, flattened wrappers) versus V3's raw DOM minus code and blobs. An established format such as Playwright's accessibility snapshot is not a custom parser, but it drops attributes the user wants kept.

**The user's zoom idea (same evening):** "allowing hte model to do like a heriarchy view of things & zoom in and out of whatever elements it wants to, sort of like a human does when looking at elements on the browser inspect element. This might be already what the consultant talked about".
- It is the consultant's "overview plus inspect a region", and it is the alternative to the full page, not an addition to it.
  - If the whole page is in every request, zooming adds nothing: every element is already in front of the model.
  - Zooming only helps when the default view is collapsed. Then each zoom is another round trip to the model, like the look calls today's runs looped on.
- **Lead's view:** pick one.
  - The full page (V3) is simpler, matches the user's earlier ruling, and needs no zoom calls. Its nesting shows the hierarchy by indentation, so the model sees the tree as an inspector does, fully expanded.
  - The zoom design is the natural "compact projection" for item 9's A/B, if full-page cost proves too high on real sites.

**Lead's recommendation for the discussion:**
- Build the user's plan first (V3, no look tools, extraction into datasets, the data graph). It is the simplest design, and today's failures came from the moving parts the compact approach needs.
- Adopt the consultant's points that agree: references, bulk data through FluxIQ with summaries, coverage counts, bounded history, caching, the metric.
- If cost per completed workflow then proves too high on real sites, run the consultant's A/B on recorded workflows: V3 against a compact semantic projection, by tokens per correct completion. Decide on that number, not on opinion.

## Risks And Pushback

- **Pushback 1: "entire page, no exceptions" may be too big for some real sites.**
  - Removing `<`, `/>` and quotes barely shrinks a page. What makes real pages huge is not the markup characters but:
    - script and style bodies;
    - hydration JSON (whole app state embedded in the page);
    - inline SVG path data;
    - base64 images;
    - long utility class lists.
  - A heavy page like eldorado could be several hundred thousand tokens. Each decision could then cost about $0.30 to $1 on Sonnet, wait tens of seconds, and crowd the context.
  - **My suggestion:** keep every element, attribute and text node (the user's intent), but drop the bodies of `script` and `style`, SVG path data and base64 payloads. None of those is page content. Phase 1 measures it so the user can decide on numbers.
  - If the user still wants literally everything, it is built that way. The cost and speed are then known up front.
- **Pushback 2: "any type of logical flow node" for data processing.**
  - A full node language is a large build, and running arbitrary code from a model is a security risk on a hosted product.
  - **My suggestion:** start with the D6 node set plus a safe expression node, built on Core's existing graph engine. That covers filtering, regex, reshaping, joins and branching without a new engine or code execution. Add nodes as tasks need them.
- **Pushback 3: rewriting every message at once.** Settled by the user's wrapper idea (D7).
  - Hundreds of strings live in Core and the extension.
  - **My suggestion:** do the messages a person sees on every run first: steps, statuses, endings and errors. Add the em-dash check so nothing new slips in, then sweep the rest.
- **Not pushback, but cost to know:** whole-page input raises the cost of every run several times. The paid round's remaining $16.80 will go faster, and Haiku versus Sonnet matters more.
- **Replay identity:** handles are per page, so saved Flows must keep using fingerprints (D3), or replays break.
- **Migration:** saved Flows that use `dom-extract_list` fields need a rebuild path (phase 4).
- **Lists not in one container** (virtualized or split tables) are rare. Extraction can take more than one element if needed.

## Validation

- **Every phase:** touched-package typechecks, owning tests and both structure audits per repository rules. Full sweeps run at most twice daily, not once per phase. Eligible real-site Flow acceptance requires exploration plus three saved-Flow continuations; unit probes are not a substitute.
- **Phase 2 and on:** the step log shows the exact page sent; review it on a real-site run.
- **Phase 7:** real-site runs reviewed by the lead, with the runs, costs and model inputs recorded here.

## Work Ledger

### 2026-11-30 - Token-bounded presenter and resumable JSON walker independently verified
- Validation: `pnpm.cmd exec vitest run src/record-sets --maxWorkers 2 --minWorkers 1` (Core packages/contracts) -> lead observed 452 passed, 37 files.
- Validation: `pnpm.cmd exec vitest run src/runtime/model-presentation src/tests/model-presentation-canonical-output.test.ts src/engine/automation/data-graph --maxWorkers 2 --minWorkers 1` (Core packages/fluxiq) -> lead observed 45 passed, 13 files, including 10,002 records and real t1110 output drained exactly at low and high allowances.
- Validation: lead checked `tests/fragments.test.ts` compares every fragment with `tests/historical-fragments.ts` in every formatting mode, and `budget.ts` imports the existing estimator. `node scripts/build-cache/cli.mjs contracts:check fluxiq:check` -> both rebuilt (inputs changed) and passed; `node scripts/structure-audit.mjs` -> Core passed (590 warnings, 1747 baselined), downstream passed (267, 579).
- Changed by the lead: contracts 0.31.0, fluxiq 0.64.0 (`pnpm.cmd install --offline --ignore-scripts` -> lockfile unchanged); Core architecture index links `model-presentation.md`.
- Follow-up: wire the presenter into model tools, completion feedback, both judges and transport.

### 2026-11-30 - t1110 integrated; lanes synchronized and rebuilt
- Integration: `pnpm.cmd task finish t1110` here -> structure audit passed, merged; in Core (with its checks) -> prompt contracts and package checks passed, `Merge task t1110: pure-result-graph` (687ca4150). Both dev branches pushed; both remote task branches deleted after `git merge-base --is-ancestor` held.
- Synchronization: four idle lanes fast-forwarded to dev; t1112 and t1109 merged around their own work (working-document conflicts kept both sides). `pnpm.cmd task sync-core` -> shared Core c07da86d1 to 687ca4150, outputs rebuilt, exit 0.
- Validation: worker-light ran the domain build, domain host:build, browser-host, extension and test-runner builds in five lanes (`reports/lane-rebuild-2026-11-30.md`) -> t1015, t1059, t1060, t1061 all exit 0; t1109 steps 1-4 exit 0, test-runner exit 2 on TS2834/TS2835 in `domain/src/client/index.ts` and missing exports from that barrel, all in t1109's uncommitted files (lead checked `git status` there).
- Follow-up: t1109 finishes its own build; no live run is authorized by this sync.

### 2026-11-30 - Canonical result data graph final gates independently verified
- Validation: `pnpm.cmd exec vitest run src/engine/automation/data-graph src/engine/automation/source-capture src/flows/executable/result-data-graph/tests src/engine/automation/node-execution/tests/execution-policy.test.ts src/engine/automation/node-execution/tests/result-path-outputs.test.ts src/engine/automation/tests/dataset-capture-source.test.ts src/engine/automation/tests/effect-check/tests/required-outcome.test.ts --maxWorkers 2 --minWorkers 1` (Core packages/fluxiq) -> lead observed 68 passed, 17 files, 48.19s.
- Validation: `pnpm.cmd exec vitest run src/record-sets/selection/tests src/record-sets/json/tests --maxWorkers 2 --minWorkers 1` (Core packages/contracts) -> lead observed 12 passed, 2 files.
- Validation: `node node_modules/.cache/t1110/public-smoke.mjs` (Core packages/fluxiq) -> lead observed `{"publicEntry":"fluxiq/automation","status":"succeeded","revision":3,"originalRecords":2,"selectedRecords":1,"outputKind":"value","serializedRawData":false}`; its assertions require the undeclared text in private output and its absence from the serialized result.
- Validation: `node scripts/structure-audit.mjs` -> lead observed Core passed (590 warnings, 1747 baselined), downstream passed (267 warnings, 579 baselined). Worker: build-cache refresh exit 0 and both package checks exit 0 from current stamps.
- Follow-up: paired finish of t1110, shared Core sync, then the graph's model tools and save/replay.

### 2026-11-28 - Complete selected-field preservation corrected and independently verified
- Finding: emitted public smoke exposed real field loss in the shared selector: generic retainedRows projected schema columns after row sorting/limiting. Fix preserves exact selected occurrence identity and reconstructs all safe fields from complete originals; explicit handling stays authoritative, with no implicit column projection or dedupe.
- Validation: `pnpm.cmd --filter @fluxiq/contracts exec vitest run src/record-sets/selection/tests/select.test.ts src/record-sets/json/tests --maxWorkers 2 --minWorkers 1` -> lead observed12/12 passed,2 files,7.89s.
- Validation: `pnpm.cmd exec vitest run src/engine/automation/data-graph src/engine/automation/source-capture src/flows/executable/result-data-graph/tests src/engine/automation/node-execution/tests/execution-policy.test.ts src/engine/automation/node-execution/tests/result-path-outputs.test.ts src/engine/automation/tests/dataset-capture-source.test.ts src/engine/automation/tests/effect-check/tests/required-outcome.test.ts --maxWorkers 2 --minWorkers 1` (Core packages/fluxiq) -> lead observed68/68 passed,17 files,158.69s after t1111 dev sync.
- Remaining: final owning types/normal outputs/public smoke/audits and paired graph integration; these tests do not claim model tools, saved fresh replay or live acceptance.

### 2026-11-28 - Authenticated review API integrated and active lanes synchronized
- Validation: `pnpm.cmd task finish t1111` downstream -> structure audit passed and paired downstream task merged/removed; `pnpm.cmd task finish t1111 --skip-checks` Core -> required prompt contract gate70/70 passed19.09s, then merged. Narrow independent8 contracts/24 Core/API public proof/type/audit gates preceded this integration.
- Integration: `git push origin dev` -> Corec07da86d1 and downstream8e3b35755 pushed. Each remote task deletion followed `git merge-base --is-ancestor origin/task/t1111-capture-review-api dev` -> exit0.
- Synchronization: dirty authoring trees preserved/restored around dev merges; only working-document conflicts combined histories. All four idle test lanes fast-forwarded to8e3b35755; `pnpm.cmd task sync-core` moved their shared detached Core to c07da86d1 and is refreshing owning outputs. No live run started.
- Follow-up: complete selector regression/privacy correction and canonical graph integration, then shared host/tool/inspection/save/replay; real-site runtime awaits those public result-evidence contracts.

### 2026-11-28 - Capture inventory and original byte review independently verified
- Validation: `Get-Content -LiteralPath 'node_modules/.cache/t1111-public-proof.mjs' -Raw | node --input-type=module` (Core packages/fluxiq) -> lead observed `Public Node exports, built declaration types and browser bundle verified (103 portable inputs).`, exit0,6.393s. `pnpm.cmd --filter fluxiq check` against final normal outputs -> lead observed exit0,19.735s.
- Validation: `node scripts/structure-audit.mjs` -> lead observed both passed: Core590 warnings/1747 baselined; downstream267/579. Standard Core package check passed132.543s; lead version step sets fluxiq0.62.0/contracts0.30.0 and offline ignore-scripts install passed1.8s with unchanged lockfile.
- Validation: `pnpm.cmd --filter @fluxiq/contracts exec vitest run src/dataset-captures/readback/tests --maxWorkers 2 --minWorkers 1` -> lead observed8/8 passed,2 files,1.90s.
- Validation: `pnpm.cmd --filter fluxiq exec vitest run src/framework/persistence/automation/project/dataset-capture-readback/tests/page.test.ts src/framework/automation-service/service/datasets/capture-readback/tests/readback.test.ts src/framework/automation-service/service/datasets/capture-readback/tests/leases.test.ts src/framework/automation-service/service/datasets/capture-readback/tests/inventory.test.ts src/framework/automation-service/service/datasets/capture-readback/tests/cursor.test.ts src/programs/automation-studio/api/handlers/capture-readback/tests/register.test.ts src/programs/automation-studio/api/handlers/capture-readback/tests/channel.test.ts --maxWorkers 2 --minWorkers 1` -> lead observed24/24 passed,7 files,78.88s.
- Finding: metadata inventory discovers failed/writing/unbound captures omitted from public action summaries without exposing private SQL or source write authority. Original bytes remain independently paged and integrity-verifiable; exhaustion is not completeness.
- Remaining: final owning types/outputs/public imports/audits, version update and paired integration, then downstream reviewed-run consumer. No provider/browser launch occurred.

### 2026-11-28 - Original readback checkpoint and discovery gap
- Validation: lead `pnpm.cmd --filter @fluxiq/contracts exec vitest run src/dataset-captures/readback/tests/parse.test.ts` ->6/6 passed,1.14s.
- Validation: lead Core command selecting service capture-readback/readback+leases, persistence dataset-capture-readback/page and API capture-readback/register+channel tests ->16/16 passed,46.47s. Actual API deep fixture is3,000 nested objects;12,000-depth persistence proof belongs to earlier t1106, not this test.
- Validation: worker `pnpm.cmd --filter fluxiq check` ->exit0,85.735s; first full audit found11 issues, corrected by coherent sibling pager placement, public imports, unpacked tests and explicit parser refusal; corrected rules ->0findings. Lead full audit precedes checkpoint.
- Finding: public runDetail projects away capture refs; internal last outputs can overwrite earlier dispatches. Known-ID readback alone cannot establish run-wide originals discovery.
- Decision: scoped t1111 metadata inventory over existing heads, hidden/authenticated like byte readback, with signed stable-snapshot checkpoints rather than timestamps or Lab SQL. Preserve writing/failed/unbound originals; inventory exhaustion is not source completeness. Exact contract approval precedes edits.

### 2026-11-28 - Complete capture integrated and dependent work synchronized
- Integration: t1106 merged and pushed downstream a768b8a78 / Core0240c6dcd; both merged task remotes removed after ancestry verification. Required Core prompt gate ->70/70 passed,20.84s.
- Validation: lead normal extension check -> current Core and matching successful domain/browser-host/extension stamps,exit0. Prior final211 extension/227 domain behavioral checks and both full audits passed.
- Synchronization: four idle test lanes and t1109/t1110/t1111 contain latest dev. Both paired API/graph trees preserve all authored work; only working-document conflicts combined histories.
- Validation: t1111 normal Core build refresh -> exit0,FluxIQ290.509s/UI25.365s; shared Core web build -> exit0,404.956s; all four lane domain/browser-host/Chrome/Firefox/e2e builds -> exit0. Some concurrent optional cache stores reported ENOTEMPTY/EPERM and skipped shared storage; local compilation and stamps succeeded. Existing Node/Edge instrumentation and placeholder Firefox add-on-id warnings remain; these are not live acceptance.
- Next: t1111 approved hidden authenticated original readback; t1110 canonical runner correction/tests; t1109 reviewed real-site runtime. No live provider/browser acceptance or main promotion claimed.
### 2026-11-28 - Canonical graph and source-capture expanded verification
- Validation: `node scripts/structure-audit.mjs` -> lead observed both passed: Core590 warnings/1747 baselined; downstream267/579. Worker corrected the erased fixture import and `pnpm.cmd --filter fluxiq check` passed26.264s; final normal outputs/public-entry and current-dependency lead typecheck remain.
- Validation: `pnpm.cmd exec vitest run src/engine/automation/data-graph src/engine/automation/source-capture src/flows/executable/result-data-graph/tests src/engine/automation/node-execution/tests/execution-policy.test.ts src/engine/automation/node-execution/tests/result-path-outputs.test.ts src/engine/automation/tests/dataset-capture-source.test.ts src/engine/automation/tests/effect-check/tests/required-outcome.test.ts --maxWorkers 2 --minWorkers 1` (Core packages/fluxiq) -> lead observed65/65 passed,17 files,65.17s.
- Finding: whole-child retries can reuse node/attempt/path labels; runtime run-scoped occurrence IDs now distinguish every dispatch. Provenance follows property overwrite precedence, preserving earlier source references while leaving unrelated equal values visible.
- Remaining: fix one test-only type import, finish owning types/outputs/audits and paired integration; host tools/publication/save/replay remain required. No live/provider/browser acceptance claimed.

### 2026-11-28 - Canonical result graph first lead checkpoint
- Validation: `pnpm.cmd --filter fluxiq exec vitest run src/engine/automation/data-graph src/flows/executable/result-data-graph/tests src/engine/automation/node-execution/tests/execution-policy.test.ts --maxWorkers 2 --minWorkers 1` ->15/15 passed,31.46s.
- Validation: `pnpm.cmd --filter @fluxiq/contracts exec vitest run src/record-sets/json/tests --maxWorkers 2 --minWorkers 1` ->5/5 passed,890ms.
- Validation: `node scripts/build-cache/cli.mjs structure-audit:check` ->8 findings across5rules,36.363s; no behavioral failure. Owned structural corrections and lead index regeneration precede a passing gate.
- Decision: trusted sourceCaptured hook records every capture-bearing dispatch with actual occurrence/output identity after command accounting; full originals remain behind opaque carriers. Multiple effects cannot collapse to last outputs.result. Exact proposal and downstream host constraints are in the canonical execution report.
- Follow-up: hook/adversarial tests and final package/audit/output checks, then model edit/run/inspect and saved fresh replay through one shared source/result host contract.

### 2026-11-28 - Final complete-data integration checks
- Validation: `node scripts/test-extension.mjs` with the exact 11 owning paths in reports/t1106-storage-integration.md -> 211/211 passed, 37.50s. `node scripts/test-domain.mjs` with the exact five capture/list/replay owners there -> 227/227 passed, 91.98s.
- Validation: post-kernel Core owning Vitest commands recorded in that report -> 19 contracts and 37 Core tests passed. `pnpm.cmd --filter fluxiq check` -> passed, 33.321s after the test-only catalog correction.
- Failure and correction: required prompt gate reached 69/70; only the catalog byte budget rejected the intended 111-byte no-truncation guidance (5,805 bytes). The owning test now explicitly checks that guidance and allows 5,820 bytes; its five tests passed. The full merge gate remains required.
- Limitations: complete capture means all safe loaded targeted source data; inaccessible or changing sources report incomplete/failure. No live browser acceptance or overall capture speedup is claimed; control checks across asynchronous writes still incur cost.
- Follow-up: final browser package and structure gates, paired merge and lane synchronization, then canonical graph tools/save/replay and reviewed real-site proof.

### 2026-11-28 - Final capture source and structure checks
- Validation: lead contracts owning matrix ->218passed11files; SQL capture/source/gateway matrix ->35passed7files; service/source/evidence matrix ->60passed9files. Exact commands/results are in the downstream storage-integration report.
- Validation: final capture/feed matrix ->92passed/1failed because the moved source-data test imported a parser absent from its public barrel. After adding the export, `pnpm.cmd exec vitest run src/framework/automation-service/service/answer-first/rows/tests/source-data.test.ts --maxWorkers 1 --minWorkers 1` ->3passed,exit0. The failed wrapper/preview-invariance assertion now actually ran.
- Validation: actual10002-row typed capture remains complete before explicit selection; its immutable read projection is hashed once across loop indices, independently verified. `node scripts/structure-audit.mjs` -> Core passed590warnings/1747baselined; downstream passed266warnings/579baselined. No baselines expanded.
- Remaining: finite >100000-step execution, refreshed public outputs, downstream owning regressions/types, final package checks and integration against the latest dev. No live/browser acceptance yet.

### 2026-11-28 - Capture structure gate before acceptance
- Validation: `node scripts/structure-audit.mjs --rule working-docs --update` -> baseline unchanged; generated working index refreshed.
- Validation: `node scripts/structure-audit.mjs` -> failed with 43 violations across 8 rules. Source completeness tests are not the cause; new structural violations include packed statements and barrel imports. Core additionally flags an error-as-absence path, one test-directory limit, capture lifecycle names colliding with the facade audit and a temp cleanup guard false match.
- Decision: correct source/test organization and explicit failure handling; do not grow baselines. Wait for the active Core compiler to finish before source corrections, then emit and run final narrow acceptance checks. No live run or main promotion.

### 2026-11-28 - Capture transport independently checked in extension and SDK
- Validation: from apps/extension, `$env:EXTENSION_TEST_BUILD_LABEL='t1106-lead-transport'; node scripts/test-extension.mjs content/dataset-capture/tests background/connection/dataset-capture/tests runtime/tests/action-runner.test.ts background/connection/tests/gateway-session.test.ts background/connection/tests/server-command-channel.test.ts` -> 107 passed, 0 failed (lead).
- Validation: paired Core `pnpm.cmd --filter @fluxiq/client-gateway-websocket exec vitest run src/connection/tests/live-send.test.ts src/connection/tests/connection.test.ts` -> 52 passed (lead).
- Evidence: private chunks stay out of durable outbox; exact issued sender/document and navigation invalidation govern uploads; duplicate active grants cannot rebind. Full gateway/storage and complete-read processing acceptance remains pending; no live browser run.

### 2026-11-28 - Pure data kernels independently verified
- Changed: portable pure processing kernels, JSON path/expansion, RE2JS extraction, complete source JSON/provenance, compatible service wrappers. Lead assigned fluxiq0.60.0/contracts0.28.0.
- Validation: lead `pnpm.cmd exec vitest run src/fluxnode/json/tests src/fluxnode/data/tests --maxWorkers 2 --minWorkers 1` ->26passed7files after final path rename/errors-barrel fix; independent type-schema directory ->30passed4files.
- Validation: lead owning processing/pipeline matrix including existing map and sink service regressions ->63passed12files23.30s after final source changes. Exact directories: components/automation/data/{processing/tests/execute.test.ts,processing/regex/tests,processing/json/tests,pipeline/tests} and framework/automation-service/service/pipelines/{expression,steps,run,compile,map,sinks}/tests.
- Remaining: final public component browser proof, authorized dependency allow-list entry, lead package checks/audits, paired integration. Canonical result graph runner/tools/save-replay are dependent units; kernel checks do not prove those capabilities.

### 2026-11-28 - Ordered actions independently verified
- Changed: strict action_batch decision, existing per-action execution/settlement, backend-only admission, isolated preflight capability, trusted constructor scopes and continuation, ordinary repeat/permission behavior and explicit partial receipts.
- Validation: lead `pnpm.cmd exec vitest run` with the exact matrix in `reports/t1104-action-batches.md` -> 90 passed in 11 files; `pnpm.cmd exec vitest run src/runtime/llm/prior-nodes/tests src/runtime/llm/loop-check/tests --maxWorkers 3 --minWorkers 1` -> 78 prior-node tests passed in 5 files. The second loop-check fragment did not exist; the actual loop-ladder test is checked separately, not claimed by that command.
- Validation: `pnpm.cmd --filter fluxiq check` -> exit 0, current inputs/output stamp reused; both `node scripts/structure-audit.mjs` -> passed (Core 587 warnings / 1753 baselined; downstream 266 / 580).
- Validation: `pnpm.cmd exec vitest run src/runtime/llm/repeat-guard/loop-detection/tests/ladder.test.ts --maxWorkers 3 --minWorkers 1` -> 35 passed; 203 lead-verified tests total for this unit.
- Limits: no provider call, live browser, real-site replay or full sweep. t1106 remains required to establish complete-data processing.

### 2026-11-28 - Current-view delivery independently verified
- Changed: domain lean view and token-triggered retained list ranges; look tools removed from offer/admission; unseen/stale handles refused; latest whole view projected through neutral Core current-view semantics.
- Validation: lead reran exact owner commands recorded in `reports/t1103-current-view.md`: `node scripts/test-domain.mjs` with its owner fragments -> 227 passed; Core `pnpm.cmd exec vitest run` with its owner paths -> 68 passed in 7 files.
- Validation: domain source/test `tsc` -> exit 0; `pnpm.cmd --filter fluxiq check` -> exit 0; both `node scripts/structure-audit.mjs` -> passed; mirror -> 88 files match; model-text -> ok. Baselines regenerated only to ratchet removed violations.
- Limits: no real-site Flow acceptance, exact tokenizer measurement or full-data capture integration claimed. Continue t1104 batching and t1106 complete capture before integrated real-site testing.

### 2026-11-28 - Capture foundation independently verified
- Changed: t1106 adds immutable streamed source captures, trusted write scope, authorized project readback and portable incremental integrity checks. Browser producers and runtime integration remain pending.
- Validation: `pnpm.cmd --filter fluxiq exec vitest run src/framework/persistence/automation/project/dataset-captures/tests src/framework/persistence/automation/project/tests/schema.test.ts` -> lead observed 21 passed, including 100,002 records and values beyond former size/depth limits.
- Validation: `pnpm.cmd --filter @fluxiq/contracts exec vitest run src/dataset-captures/tests/digest.test.ts` -> lead observed 6 passed; `pnpm.cmd exec esbuild packages/contracts/src/records.ts --bundle --platform=browser --format=esm --outfile="$env:TEMP/t1106-lead-records-browser.mjs"` -> exit 0, 125.5 KiB; `node scripts/structure-audit.mjs` -> passed, 588 warnings / 1757 baselined.
- Follow-up: stream complete browser hierarchies into authenticated command-bound storage, bind execution receipts and complete-data processing, then prove exploration/runtime/replay without truncation. No full sweep, paid calls or browser acceptance claimed.

### 2026-11-28 - Domain boundary guards integrated
- Changed: three AST guards and exact downstream mirror; initial intake of 801 wording, 16 address and 6 punctuation fingerprints; corrected 24 newly detected status wording findings without raising the baseline.
- Validation: lead owning Vitest commands in t1105 -> 47 Core tests and 24 UI tests passed; `node scripts/structure-audit.mjs` -> passed in both repositories; mirror -> 88 files match. Worker final 4 GiB typecheck -> exit 0; the prior default-heap failure is recorded in its report.
- Integration: both dev branches pushed; Core 0.56.1 includes neutral status defaults. No full sweep or main promotion claimed; no live/provider runs.
- Follow-up: t1103 current-view and actual-printed-handle checks, t1104 batches, t1106 full-source storage and capture adapters; remaining data graph/messages/real-site acceptance remain in scope.

### 2026-11-28 - Token-triggered previews and complete originals
- Decision: user limits only model presentation; lists remain fully shown until the configurable estimated-token allowance is exceeded. Build a Flow, test it against complete data, inspect processed output and repair. The previous fixed-ten-item default is superseded.
- Finding: existing collection/validation/storage can drop originals before the model preview stage; t1106 traces those paths and proposes complete raw retention with explicit completeness.
- Validation: lead `node --test scripts/structure-audit/rules/domain-boundary/tests/domain-boundary.test.mjs scripts/structure-audit/tests/baseline.test.mjs` in t1105 Core -> 24 passed, 0 failed.
- Integration: t1099 merged both repositories after independent 289 extension, 239 Core and 16 UI tests plus package typechecks; Core finish contract gate -> 70 passed. Real-page visual acceptance remains unverified.
- Follow-up: finish current-view and batch checks, integrate boundary guards, implement complete capture and data graph, then model messages and reviewed real-site runs.

### 2026-11-28 - Lean-view measurements independently verified; execution assigned
- Changed: reproducible provider-free measurement scripts, phase 1b report, implementation map and worker briefs.
- Decision: ten-record initial preview, explicit captured/shown counts, retained-data expansion and no general look tools. Current State supersedes the original raw-DOM proposal.
- Validation: `node --test scripts/page-input-measure/tests/*.test.mjs` -> 17 passed, 0 failed.
- Validation: `node scripts/page-input-measure/replay.mjs phase1b-reviewed-2026-11-28` -> eight sites reproduced; every `unlimitedCoverageExact` true and `missingOutsideControls` 0.
- Evidence: eight immutable captures copied outside the disposable task tree to `fxwork/recorded-evidence/t1102-phase1b/`.
- Outcome: measurement accepted; model quality and actual tokenizer counts remain unverified. No paid calls.
- Follow-up: t1103 current views and tool removal, t1104 action batches, t1105 boundary guards; t1099/t1101 integration verification continues.

### 2026-11-28 - Planned on the user's instruction
- Changed:
  - AGENTS.md: six new rules in the user's words (`0d8911be1`);
  - this document.
- Validation: not validated: plan only. Phase 0 dispatched read-only the same day.
- Follow-up: phase 0 and phase 1 reports, then phase 2.

### 2026-12-01 - Five gaps in what the model sees (t1122)
- Owner: worker-heavy (two rounds), lead (decisions, verification). Brief and report: `full-page-model-input-plan/{briefs,reports}/t1122-page-input-gaps.md`.
- Changed: domain `runtime/llm-evidence/{tools.ts,stable-handles.ts,node-run/**,page-view/**,plan-resolution/target-packets.ts,observed-state/read-rows-keys.ts,rejection-next/next-sentence.ts}`, `output-nodes/extract-list/dispatch.ts`, `client/index.ts`, `actions/extraction/capture/sample.ts`; `page-find/**` deleted; extension `content/extraction/{list-reader.ts,item-filter.ts,continued-read/read-checkpoint.ts}`, `shared/extraction-continuation.ts`, `rejected-samples.ts` and `item-offer/**` deleted; tests beside each; `docs/architecture/{dataset-captures.md,testing-facility.md}`.
- Validation: run by the lead on the task branch with dev (t1119) merged in.
  - `DOMAIN_TEST_BUILD_LABEL=t1122-lead node scripts/test-domain.mjs runtime/llm-evidence/node-run runtime/llm-evidence/page-view runtime/llm-evidence/plan-resolution output-nodes/extract-list client/tests/gateway-command-parameters io/tests/input-model` -> "# tests 1282, # pass 1282, # fail 0".
  - `EXTENSION_TEST_BUILD_LABEL=t1122-lead node scripts/test-extension.mjs content/extraction content/actions/tests/extract-list shared/tests/extraction-continuation` -> "# tests 629, # pass 629, # fail 0".
  - Before the merge: the wider domain set -> "# tests 1526, # pass 1517, # fail 9", the 9 in t1114's `recovery-selector-hints`.
  - Worker: domain check and extension check exit 0. `node scripts/structure-audit.mjs` -> "passed (268 warning(s), 579 baselined)".

### 2026-12-01 - Build state without caps, lifecycle and a durable done mark (t1124)
- Owner: worker-heavy (build state, cleared ways out, done-mark durability), worker (lifecycle wiring); lead (decisions, verification). Briefs `full-page-model-input-plan/briefs/t1124-{build-state,lifecycle,done-mark-durability}.md`; reports beside them.
- Changed:
  - Core `runtime/flow-authoring/domain-build-state/**` (one record per value, no size or count caps, lifecycle, own SQLite pool), `framework/automation-service/service.ts` (startBuild/endBuild around each build, close drains), `service/answer-first/{run-acts/act-writes.ts,attempt/{remember,run-attempt,state,draft-save,index}.ts,task-memory/store.ts}`, `docs/architecture/automation-studio/llm-flow-bootstrap.md`; fluxiq 0.68.0; structure baseline lowered (17 lowered, 422 removed).
  - Downstream `domain/src/cleared-way-outs/registry.ts`, `domain/src/runtime/llm-evidence/{tools.ts,node-run/build-state/**,node-run/printed-handles/memory.ts,node-run/shown-addresses.ts}`, `docs/architecture/build-loop.md`.
- Validation: run by the lead on the branches with both dev branches (t1114) merged in.
  - Core `FLUXIQ_TEST_GROUP=parallel vitest run src/framework/automation-service src/runtime/flow-authoring/domain-build-state` -> "357 passed, 2325 passed"; `real-sql` -> "166 passed, 988 passed | 1 skipped"; `pnpm --filter fluxiq check` -> exit 0; audit -> "passed (446 warning(s), 1325 baselined)".
  - Downstream `DOMAIN_TEST_BUILD_LABEL=t1124-lead node scripts/test-domain.mjs cleared-way-outs runtime/llm-evidence` -> "# tests 1913, # pass 1913, # fail 0"; domain check exit 0; audit -> "passed (245 warning(s), 524 baselined)".
  - Worker: the done-mark test fails with each part of the fix off and passes with it; `act-scope.test.ts` 5 of 5 beside a loaded real-sql run; the close test fails with the drain removed.

### 2026-12-04 - The real-site Lab attempt, checked and merged (t1139)
- Owner: worker t1139 (round 1, code) and t1139b (Sonnet, check and dry run); lead (verification, merge). Report: `full-page-model-input-plan/reports/t1139-real-site-lab.md`.
- Changed: `pnpm lab real-attempt --task-file <real-site task>`, a real-site task file format (`parseRealSiteTask`), the `publicWeb` network policy for that one command, a launch guard that ledgers a real-site launch under its own task id (it now reads the file with the one parser and throws a reason instead of an unnamed launch), and the docs in `docs/architecture/testing-facility.md`. A parity test's gateway actions now say `lasting`, as Core requires.
- Validation: worker: runner `check` exit 0; runner tests 75 of 75; `node --test "scripts/lab/**/tests/*.test.mjs"` -> 278 tests, 277 pass, 0 fail; `node scripts/structure-audit.mjs` -> passed. Lead: `pnpm lab real-attempt --task-file packages/test-runner/real-site-tasks/eldorado-osrs-mining.json --live-llm --llm-model claude-haiku-5-5 --dry-run` -> `"status":"ready","providerCallCount":0`, model claude-haiku-5-5, watch "finished", 0 alerts; `pnpm task finish t1139` -> structure audit passed, merged `eee654f13`, pushed.
- Lead's decisions: the idle local fixture the attempt starts stays (the shared topology serves other commands). A public name that resolves to a private address is not closed at the guard, which sees only addresses and cannot share the browser's own resolution; the boundary stays as `network-guard.ts` states it.
- Not verified: any live run (held under the user's $0.25 per task rule until the open Core causes are fixed); the extension's side panel on a real site.
- Open: the first live real-site attempt runs at $0.25 per task, on Haiku and on Sonnet, after t1146, t1147 and Team A's completion fix land.
