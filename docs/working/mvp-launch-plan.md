# MVP Launch

Status: Active
Status detail: Resumed 2026-12-07; its remaining W5 (t1191 panel-product) and W6 (t1190 handlers-add-ons) run from the hub hosted-platform-launch-plan.md. W1-W4 are done or carried by the live-testing waves.
Created: 2026-11-10
Last updated: 2026-12-07
Owner: Senior supervisor agent
Scope: Everything between today and a launchable MVP: data scraping and task execution (W1), a humanness setting from the extension slider down to Core and FluxNodes (W2), FluxNode developer overrides and docs (W3), the extension's brand and UI (W4), the Core web panel as a hosted product (W5), and pluggable person-needed handlers and extension add-ons (W6). It does not change a standing rule in either AGENTS.md.
Paired document: Core `docs/working/fluxnode-plan.md` (W3), Core `docs/working/hosted-production-plan.md` and this repository's `hosted-production-plan.md` (W5).
Related: [task speed](./task-speed-plan.md), [MVP seal](./mvp-seal-plan.md), [Answer First](./answer-first-plan.md)

---

## Current State

**Priority reconciliation, 2026-11-22:** [Data-first simplification](./data-first-simplification-plan.md) is the current implementation plan of record (approved S7). This pauses this separate plan, does not mark its remaining work complete, and does not cancel another running session. The earlier snapshot below is historical; its code and acceptance were not revalidated by this documentation change. Prior status detail: Plan written 2026-11-10 for about one month to go-live; five workstreams, W1 already running, W2-W5 dispatched the same day.

**Managed hosts integrated (2026-11-12).** t907 is merged into both dev branches: downstream 01a01946a and Core a47f7dcf0. Final-source Chromium proof 25764f49-644e-4974-9763-7dae7a3112d3 returned ten exact four-row results, with eight predecessor-Flow replays at zero engine/scripted calls and all fourteen lifecycle/isolation/accounting checks passed. Its 27 scripted calls were exploratory; paid/billed 0. Lead passed Core 43, SDK 9, web 17, extension connection 303, web-session 15, host/script 44 and guard 31 tests plus affected package checks and audits. Core merge passed 70 mandatory contracts. t905 exact-source/compiler-input/call-identity work passed 109 independent tests; final audit/error-path closure and remaining input/effect proof remain. t893 script correction passed 18 independent tests, awaiting t905 integration before browser rerun. Local-only t902 receipt/recovery work continues and is not pushed; t885 browser acceptance, P2c/P3b and simulation work remain open. No full sweep or main promotion.

**Remaining acceptance (2026-11-12).** t905 is checkpointed locally in both repositories and synchronized with the integrated host code. Lead acceptance passed 53 Core integration tests, Core typecheck/audit, rebuilt owning libraries, domain/extension/runner checks, 77 runner tests, 83 domain tests and 14 extraction tests. The earlier exact-source identity gate passed 109 tests. Its durable nonsecret input-owner foundation is now locally committed after 53 independent tests, a matching package-check stamp and the unchanged structure audit passed. Graph-entry execution-use proof is now locally committed after82 independent tests, package check and unchanged audit passed. Node-use coverage is in design; service wiring and fresh post-Continue action evidence remain open before browser acceptance. t893's actual result-read authoring fix is committed locally after 18 independent tests; its four-attempt acceptance awaits t905. t885 remains locally validated but browser-unaccepted. t902 receipt and Core recovery-transport checkpoints are local-only. Its extension recovery behavior passed250 independent tests, but structural cleanup, final checks and public-dev reconciliation remain open; no private lane push or real credential access. Core t910 runtime-bundle registry foundation is merged and pushed after 22 independent tests, typecheck/audit and 70 merge contracts; service routing is not enabled. Task t911 reproduced the two cross-instance lease failures and passed 14 independent authority/adapter tests; full wiring and durable pretransport refusal settlement are in progress. Dependent extension task t912 is prepared with isolated Core libraries; implementation waits for the Core dependency. Nine standalone simulation read-utility tests passed independently; Linux read replay/repair still awaits current-interface validation. No paid run, full sweep or main promotion in this continuation.

**Codex continuation (2026-11-11).** t908 pager humanness is integrated and pushed. t906 fixes delayed press readiness and restores meaningful site-reset assertions: lead independently passed 305 units and all four installed-extension browser cases; merged into dev. t901 hosted identity, own-name UI and fresh key-consent fixes passed focused checks and independent security review; both sides are merged into dev, with all 70 mandatory Core contract tests passing. No fixed delay, extra press or weaker data oracle was added. t902 stays off GitHub; t898 private notes and original user edits remain untouched. t905 has a local intake-report-only commit, with its WIP unaccepted/unpushed. Codex touched t901, t906 and t908 implementation lanes; no paid run or full sweep.

**Continuation resumed (2026-11-11).** The user explicitly asked to keep going beyond the three completed lanes. One Sol Max worker each owns t905 result evidence, t907 managed browser host and t909 action scope; intake precedes source edits and lead-owned dev sync. Remaining queue: t885 stopped runtime/evidence WIP, t893 replay-deviation proof, local-only t902 security/handler work, and the stopped TestEnvironments simulation branch. t904 is already fully in dev on both sides (zero unique commits), so its old WIP wording is not a reason to redo it. After these reconcile, re-evaluate the launch plan's remaining P3b/live/browser/deployment gates rather than treating a few merged lanes as completion. No worker may move git, spend on live providers, or modify another lane. t902 never pushes under the current instruction; the t898 private note and original root edits stay untouched.

**Dependency verification (2026-11-11, late).** Snapshot API/SQL tests passed independently in t909, but real services exposed older private migration lists appended after new administration migrations. t905's ordered-composition fix preserves strict validation; lead transferred it to t909 and independently passed the three ordering plus six previously failing action tests. Snapshot source folders have also moved into audited paths. The original snapshot commit `9167d7141` remains a local dependency, not full lane acceptance. t909's ownership/resume and pre-next-call persistence repairs passed 433 tests; its only six failures were that now-fixed composition defect. Final package/structure gates and source-adapter proof remain.

**Host and capture verification.** Lead independently passed t907's 73 extension, 16 browser-host, 23 domain and 40 Core authorization/host tests. The company-website lifecycle-only diagnostic launched two real hosts and exercised crash/reaper-loss replacement, but failed normal shutdown: a disconnected IPC send crashed the engine, and the harness then waited for an impossible child close event. The owned stuck runner was stopped after confirming product children had exited; the worker is adding regressions before relaunch. Model calls were zero; Flow/continuation were NOT RUN. t885 passed domain check, runner build and 22 scripts after an obsolete single-attempt assertion was fixed. Capture review then reproduced and fixed two scoped-group mismatches; 78 structure tests, domain typecheck and audit passed (`b5278e377`, local). Its seven capture source/test files and the earlier Saturday script were transferred to t905; broader replay work remains.

**Action ownership verification (late).** Lead independently passed 83 tests across seven files for keyed execution, restart/resume, durable act records and persistence before the next call. The four-attempt case used the predecessor's saved Flow with zero calls on continuations. The subsequent audit corrections and dynamic source-adapter acceptance are tracked below; this is not full t909 acceptance.

**Coherent dependency transfer (late).** t909 corrected its nine audit violations and passed its package check without exemptions or baseline changes. Lead transferred its frozen source/test/document slice into t905 and t907, including the independently validated snapshot and migration-order dependencies needed by t907. t905's only overlap, run-attempt.ts, preserves both result wiring and scoped act persistence. Lead passed all 18 combined result-service/action-scope/idempotency cases; the combined package check passed. Dynamic pipeline source snapshots remain separate work in t909. Lead also passed t905's 12 writer/preservation/service cases and 42 pagination/place/shown-value cases. The browser proof's shutdown fix passed nine independent units, but real lifecycle acceptance still needs its rerun after host integration.

**Final edge checks and browser preparation.** t909 reproduced mutable source re-enumeration across a keyed restart (five acts instead of four); its snapshot fix passed 16 focused cases, including three fresh zero-call parent runs. A separate corrupt-memory reproduction then repeated a keyed act (three instead of two after A/B/restart); strict scoped state reads and owner-held admission checks are in progress. t907's first integrated host group passed 19 cases, but review found parent-controller finalization must also drain before instance shutdown; its regression is running. t905's ordered Core/downstream builds and package checks passed, including Chrome, Firefox and e2e Chromium bundles; remaining focused tests precede its three approved provider-free four-attempt browser series. Lead reserved machine slot 3 for t905-result-slot-3 and slot 1 for t907-host-slot-1. The latter reconciles stopped t885 ownership from the handoff and a zero-match prior-lane process check; no process was killed for reservation.

**Continuation, 2026-11-12.** Strict scoped state now refuses corruption before admission: worker 35 cases passed, retaining two acts after A/B/restart and leaving the bad file untouched. A separate two-store regression then lost one scope during concurrent task updates; a per-document transaction fix is under process-level validation. Lead independently passed all eight integrated managed-host cases, including parent-owner cleanup before instance shutdown; a subsequent late-admission race was reproduced and fixed, with four registry tests and Core typecheck passing. t905's focused downstream run reached 876/879; two listKey assertions and one wrong-cwd invocation were corrected, then exact reruns passed 25 and task scripts passed 38. Final take/parser gates, audits, package checks and build refreshes passed. Its first hubs four-attempt provider-free series is active in slot 3, still preparing the isolated Core web build; no task verdict yet. t907 is rebuilding its frozen host source before the lifecycle rerun. No new full sweep, paid call or main promotion.

**Latest acceptance and failures (2026-11-12).** Lead independently passed atomic task/document storage: 27 tests, including two processes, both layouts and crash release. Pin changes and changed named specifications then each reproduced a duplicate keyed act; original task/resolved-target binding is in progress. The second real t907 lifecycle diagnostic passed all ten checks, with zero engine/scripted/paid calls and no owned processes left; lead inspected its four-stage report, which correctly says Flow acceptance NOT RUN. Per-run scripted attribution is being added before full hosted Flow proof. The hubs series ended unjudged at attempt 1: traffic check cleared, but the Lab's real panel press never reached Continue. Its simulator swallowed that error and marked the pending ask handled. Zero attempts ended/scored, no extraction or saved Flow. Driver hit/geometry diagnostics and original-error propagation are under regression; no coordinate workaround, weaker oracle or changed timeout. Six engine decisions/seven scripted requests were made, with zero paid calls; the artifact's $0.245926 is simulated accounting, not a bill.
**Current diagnoses (2026-11-12).** The full managed-host proof reached two distinct hosted sessions but failed before extraction: 38 engine/scripted decisions, zero paid calls, no accepted Flow or continuations. The script repeatedly requested absolute scroll position 4000 instead of relative movement and observed batch readiness; Core correctly detected repetition. One run exhausted its diagnostic replies; its peer was stopped by that shared diagnosis, not a second independent exhaustion. The worker is adding script and attribution regressions. The second hubs diagnostic preserved the original panel failure immediately: the same Continue button moved 166 pixels after the Lab centered it, because the panel scroll follower restored its position. A driver fix keeps visible buttons still and uses trusted wheel input for clipped controls; no Core behavior, oracle or timeout change. Lead independently passed 43 person-observer/press/proof tests before that scroll fix, then all 49 expanded cases after it (exit 0, 9.580s). The third unchanged-oracle hubs four-attempt series is queued under the corrected driver. Task-binding regressions now pass 14 worker tests, including pin and named-specification changes. Child-target version binding remains in progress, including mid-run changes and restart refusal; 40 coherent cases have passed so far. Review also found missing children could be resolved after admission, so missing reachable targets will be refused before admission rather than introducing a new task ending. All three lanes remain unaccepted and unpushed; no paid run or new full sweep.

**Browser result and continuation gap (2026-11-12).** The corrected real side-panel driver accepted Continue throughout hubs run run-mwdbj3vf-90abb4ba. All four attempts achieved the exact ten stored and ten shown rows, with no reseed. Exploration took 21.888s and 11 scripted calls (1 interpretation, 9 decisions, 1 judge). Replays took 18.625/18.759/19.149s, each with zero decisions but one judge call. Lead inspected attempt.json: every saved record says notes_only/not_assembled; later starts carry only the draft digest, and all three continuation proofs are refused. This is correct-answer evidence, not saved-Flow or zero-call acceptance. Towels/Saturday are held while the worker traces assembly/save and judge causes; paid calls/billed cost remain zero. Lead also independently passed all 85 corrected hosted script/correlation/proof tests (15.655s); the corrected two-host proof then failed before completion (88a64854-2f44-4790-9aaa-fc397003a695): host B extracted four rows but reached its 25th scripted decision; host A had zero rows and was stopped by that shared diagnosis. Lead inspected the report: 37 engine/scripted decisions, zero paid calls, distinct hosts/sessions, and correct per-run failure attribution. The model-visible extraction success guard is under diagnosis before another run. The action worker passed its coherent 18-file/71-case check (224.47s), then began the approved missing-target admission tests/type/audit; independent final acceptance remains pending.

**Integrated scope and accepted host proof (2026-11-12).** t909 is merged into both dev branches (Core c9eae465b, downstream 789775735). Lead independently passed the final 31 scope/source/target cases in 130.21s; Core finish passed all 70 mandatory contracts, and downstream finish passed its audit and removed the authoring worktree. Earlier independent 83 ownership and 27 atomic-storage cases remain valid. The complete t907 proof 7bda2559-3d0f-4a9e-b028-541debe9d7ef exited 0: all ten SDK executions returned the exact four-row dataset, all eight later executions proved their predecessor saved Flow with zero engine and zero actual scripted requests, and all fourteen host/lifecycle/accounting checks passed. Its 26 scripted requests were confined to exploration; paid calls and billed cost were zero. Lead transferred the final 34-path t909 dependency into t905/t907, resolving three host admission overlaps while preserving shutdown and result wiring; combined validation is running. Both dev branches have been pushed (Core 9319a1410, downstream a5ffd4035). t885 now has a reproduced and unit-validated interruption-answer attribution fix (lead independently passed 46 domain cases in 3.742s; remaining protection/type/audit checks queued), awaiting browser acceptance. t905 combined Core typecheck, 22 replay tests and audit passed; lead save/carry checks are running. Its next phase requires exact executable and binding identity plus a verified post-clearance effect; no judge bypass is enabled. t893 inventory confirmed the dining fix already in dev; professional-network remains open. t902 local read-only security intake is complete; a bounded evidence-port sender gate and regression tests are now assigned, entirely local and off GitHub. Credential migration, guarded outbound transport, trusted answer provenance and restart/value recovery remain open.

**State (2026-11-10).** Plan written from five read-only surveys (brand, extension UI, Core panel, FluxNode surface, timing paths). W1 is running as the live lane t885, t897, the held t893 and the coming t898. W2-W5 are dispatched as sub-supervisor workstreams with the interfaces below fixed first.

**The user's words (2026-11-10):**
- "Realistically have 1 month from today" (no hard date), "We're almost to the finish line of MVP!"
- "Focus heavy on data scraping & task execution, UX/UI, and the core web panel."
- Humanness: "a slider that you can change on the extension, and should 100% be available in core as well". Higher humanness: "node times should be randomized, click positions randomized where possible, random missclicks added". Minimum: "just max efficiency... useful for something like web scraping with no account"; the human side is "meant to look more human-like on higher rate limit type websites".
- FluxNodes: "developer overrides that allow developer to fine tune exactly how certain behavior works... highly customize every part of fluxnodes if they want to, everything down to the prompts used. We'll need good docs for FluxNodes as well."
- Extension: "REALLY refine the UI... rebrand it so it matches the website stuff" (getfluxiq.com, FluxIQWebsite); "see all chats, easily navigate everything, set user settings that are important for extension".
- Panel: "users will be able to use the core fluxiq panel hosted in the cloud & customized for that specific usecase."

**Promoted (2026-11-11).** The day's first full sweep passed on Core b445ad6f4 and extension 42da23a9f, and both mains were fast-forwarded: 337 Core and 247 extension commits since 2026-11-03. The sweep failures before it were fixed by lane t904, all in tests: tests never moved with intended changes, a stub whose check never cleared, and load-dependent tests.

**Lanes (2026-11-11, evening).** Landed on dev today: t904, t885 (twice; the second carries fixes 32-36), t903, t897, t899 (W3), t900 (W4), t905 phase 0, and t898 (W2: humanness end to end, each person's starting value, and the run-request and reviewer security fixes). All are pushed.

New lanes on 2026-11-11:
- t906 fixes the site-reset specs that drifted.
- t907 builds the managed browser host (Core's P5).
- feat/fluxnode-sims in `!FluxIQTestEnvironments` puts FluxNodes on the simulated Android, Linux and Windows environments (P8).
- P2c (one engine for many runtimes) is designed in Core's `fluxnode-plan/reports/p2c-multi-runtime-design.md`.
- A next-page humanness follow-up is opening, because Next page presses do not yet aim.
- P3b keys starts after t901.
- W1, live checks (E1): Saturday causes R1-R7, including the ending (a caught loop is steered onto a new approach, never parked for a person); reruns of follow-official-store and priya; breadth tasks 5-10; the Lab recording each run's exact model, which it does not do today.
- W1, structural (t905, sub-supervisor): the design in `reports/result-evidence-design.md` makes the result exactly what the draft's read steps read. A read outside the draft is a look that never changes the result. The model is always told the result as it stands, and the judge gets every contributing page whole.
  - Lead decisions D1-D4: draft steps only, with `take` to promote a look; fold identical steps; exploring reads return only kept rows; one evidence shape for both judges.
  - Phases 0-1 run now. Phase 2's wiring waits for t885 to land call-chain.ts and the amendment handler. Phase 4 (exploration overhead in the Lab report) is E1's.
  - R3's Core half is dropped and R7 is confirmed by the user's result-or-budget rule. F5 (real hover) waits on the user, because it would need the debugger.
- W2 (t898): humanness end to end, per FluxNode, task and Flow (user, 2026-11-11: "humanness slider should be for each individual fluxnode/task/flow"). Open: the run-session security fix, the person's preferences, and a rerun at level 100, whose first replay needed a repair.
- W4 follow-ups: the Firefox popup manual check (user), and the limits.ts swap after t898.
- W5 (t901): dock project threads, members' model and send, case-insensitive usernames; the mirrored route test after t898.
- W6 (t902, local while security findings are open): checkpoint 10, a check inside a called Flow survives a restart. Core dev is merged (dfdfbf7ec). Checkpoint 11 covers the deferred store patch, the panel-transport test, one step per resumed Call, no withheld secret reaching a step, and checks inside handler bodies surviving a restart. The child seed becomes a declared field after t898.

**Live review (2026-11-09 to 11-11).** 22 launches, $11.79. Zero-call replays are proven on towels, auction, Post and apprentices (humanness 0 and 100). Of 8 failed or costly runs, the model had the answer in nearly all of them. The causes:
- how found rows become the result: 7 of 8;
- the judge seeing part of the evidence: 4 of 8;
- capture gaps, where the model saw a value no read could hold: 3 of 8.

A judge's wrong no starts the 50-120-call retry storms. Even the passing towels exploration took 38 browser steps against its Flow's 8.

**Next.** t898, t901, t906 and t908 are integrated. Resume remaining lanes from their own reports, especially t905 result evidence and t907 browser hosting; t902 remains local pending its security work. Run the next allowed full sweep on the combined dev commits before main promotion.

---

## Shared Interfaces (fixed before dispatch)

**I1. Humanness.** One integer `humanness` from 0 to 100, stored per FluxNode, task and Flow (user, 2026-11-11); the person's extension setting is only the starting value for new ones.
- 0 is today's code path exactly: no added waits, centre-first click points, synchronous typing. 0 is the default everywhere, because speed is the user's top priority and a person raises it per site or per use.
- Core: `@fluxiq/contracts` exports the type, bounds and default. It travels on a run's options, a FluxNode's options and per-run overrides, and the answer-first caller options. The engine reads it for node timing.
- Extension: `FluxIQSettings.humanness` (shared/protocol.ts, normalised in background storage). It is sent to Core with the run, and to the content script on each `BrowserActionCommand` as `humanness`, so click, type and scroll read it.
- The evidence-based page pace (slow down only after a 429 or 503) applies at every level.

**I2. Brand tokens.** The website is the source: ink #0c0d0f ground, panel #111214, one amber accent #f5b83d (hover #ffc95c), text fg #e8e6e3 / muted #b5b2ac / dim #8c8a85, hairlines #1b1d21 / #23252a / #2e3035, ok #7fc99b, Geist and Geist Mono, 2px amber focus ring at 4px offset, no gradients, glows or icon tiles (`FluxIQWebsite/src/app/globals.css`, `docs/architecture/README.md` "Brand").
- Core `packages/ui-components/src/theme/tokens.css` becomes the single token source for the extension and the panel. Dark is the brand default; a light theme derived from the same tokens stays for people who need it.
- The website has no warning or danger token; W4 adds them in the same restraint (red #fa6571 and orange #f5b94a from the site's demo) and records the choice.
- Logo: `FluxIQWebsite/design/brand/fluxiq-mark.svg` replaces the CSS "F" and the generated indigo icons.

**I3. Chat threads.** Core's chat transport port (`packages/ui-components/src/chat/ports/transport.ts`) carries `listAllThreads`, `newThread`, `renameThread` and `deleteThread`. The ui-components chat renders a conversation list with New chat, search and per-thread rename and delete. The extension implements the port through background relays to Core's conversations API, and the panel through its loaders. One component serves both clients.

**I4. Person-needed handlers.** Core defines one handler interface for every moment a run needs someone other than the model: a robot check, a sign-in, a permission question.
- A handler receives the need (kind, site, step, what the page shows, screenshot reference) and returns one of: resolved (the page is past it), handed off (wait for an outside answer, with a deadline), or declined (fall back to the next handler).
- Handlers are chained. The default chain is today's behaviour: pause and ask the person in the chat.
- Developers register handlers per FluxNode, per run (through W3's overrides) or per workspace. The extension registers its own handlers (W6).
- A handler can never skip the permission question for a dangerous act, and the step log records which handler resolved each need.

---

## Decisions

- **Humanness safety (lead).**
  - A misclick lands only on an inert point next to its target. The point is verified non-interactive before dispatch (no control, link, input or handler on it or its ancestors), and never on another control.
  - No misclick on a step whose act is lasting (change, send, money, delete).
  - Randomised click points stay inside the target's visible box and are re-hit-tested; a point that misses falls back to today's deterministic search.
  - Robot checks still pause for the person at every level; humanness never touches them.
  - Randomness comes from a seeded generator recorded in the step log, so a run is reproducible.
- **Humanness is pacing, not a symptom cap.** The standing root-cause rule is about fixing failures; humanness is the person's chosen behaviour, and level 0 keeps the speed work's results.
- **FluxNode overrides are layered.** Defaults < FluxNode declaration < per-run overrides, with every prompt, tool description, judge text, pace, retry, deadline and model reachable through one typed `overrides` object. Overrides that would weaken a safety rule (permission for dangerous acts, robot-check pauses, secret screening) are refused with a named error.
- **A repeated request after an achieved attempt is a new act (lead, from the user's rules).** Holding acts as done applies only to continuing an attempt that did not achieve. The Lab judges each attempt by its change. This is lane t898 (W1).
- **No PIN for the MVP, and merged task branches are deleted (lead, 2026-11-10, at the user's request).** Recorded in AGENTS.md (the edit awaits the user's commit, since agent instruction files are protected).

---

## Workstreams

Each workstream owns its paths and must not touch another's. A path two need is serial, and the owner is named here.

### W1. Data scraping and task execution (running)
- Lanes: t885 (live checks, rows, named columns; then breadth at `--attempts 4`, one task per site, alternating Haiku and Sonnet), t897 (replay endings, S9 deviation persisted, absent-interruption deviation, answer card, dining), t898 (new act after an achieved attempt; the chat's "already done" wording), t893 (faster page actions, re-proof now unblocked).
- Then speed Phase B: S1 effort per decision (towels attempt 1 was 79% model thinking), S5 judge verdict-first, A2 (S2) batched read-only looks.
- Acceptance: every realistic site has at least one task proven live at `--attempts 4` with replays at 0 calls, and every scraping task has nonempty record-by-record data.

### W2. Humanness (sub-supervisor)
- Owns: Core contracts humanness module; Core `engine/automation/pacing/**`; fluxnode and answer-first caller options' humanness field; extension `shared/protocol.ts` (humanness field only), `background/storage.ts` normalisation, `content/actions/{click,type,scroll}.ts`, `content/action-runtime/{click-gesture,actionability}.ts`, `content/action-runtime/keyboard/**`, the runtime's command builder for the humanness field; their tests.
- Must not touch: `content/actions/execute.ts`, `content/action-runtime/page-work/**`, `runtime/navigation-events/**`, `runtime/automation-tab.ts` (t893); `panel/**` (W4); Core `answer-first/**` other than the options reader (W1 lanes).
- Phases: H1 contract and plumbing at level 0 (no behaviour change; every existing test passes unchanged); H2 node timing jitter in Core; H3 click point jitter, typing cadence and scroll dwell in the content script; H4 inert misclicks; H5 Lab measurement at levels 0, 50 and 100 on two realistic sites.

### W3. FluxNode developer overrides and docs (sub-supervisor, Core)
- Owns: Core `packages/contracts/src/fluxnode/**`, `packages/sdk/**`, `framework/automation-service/service/fluxnode/**`, the prompt and tool-description modules it makes overridable (by injection, not by editing their wording), FluxNode docs under Core `docs/`.
- Must not touch: answer-first `rows/**`, `attempt/**`, `completion/**`, `flow-run/**`, `run-acts/**` (W1); `engine/automation/pacing/**` (W2); ui-components and apps/web (W4, W5).
- Phases: F1 fix `retries` (accepted but never passed on); F2 the overrides object and its resolution; F3 prompt, tool, judge and deadline overrides wired; F4 docs (reference for every option and override, guides, examples, errors and limits) checked by Core's docs check.

### W4. Brand and extension UI (sub-supervisor)
- Owns: Core `packages/ui-components/src/theme/**` and `src/chat/**` (the conversation list and I3, plus the chat step card's "already done" wording, D1); extension `apps/extension/src/panel/**` (except `panel/chat/transport/ports/**`, which it also owns for I3), extension icons and release icon script; the extension's background relays for I3.
- Must not touch: Core `apps/web/**` (W5); content scripts (W2, t893, t897).
- Phases: B1 tokens and fonts from the website into ui-components; B2 extension shell, top bar, logo and icons; B3 conversation list (I3) and New chat; B4 settings (humanness slider bound to I1, model and key status, permissions, connection); B5 every screen reviewed against the brand, in Chrome side panel and Firefox popup.

### W5. Core web panel as a hosted product (sub-supervisor, Core)
- Owns: Core `apps/web/**` and Core hosting/deployment files (Dockerfile, deploy config, CI deploy job).
- Must not touch: ui-components (W4: it adopts W4's tokens and I3 conversation list once they land); `packages/fluxiq/**` outside `platform/profile` and the conversations API routes it serves.
- Phases: P1 adopt the brand tokens (one token system, dark default, remove the bridge); P2 conversation list and New chat (I3); P3 Data and Security screens from existing IAM, audit and dataset code; P4 retire the legacy `/programs/*` UI; P5 hosting: container build, deploy config, service-profile sign-up, invite and user screens, and per-use-case panel configuration (branding plus feature presets); P6 end-to-end specs for each screen.

### W6. Handlers and add-ons (sub-supervisor; design first)
- The user's words (2026-11-10): "we will add ability to change how that works as well. Especially in fluxnodes. For instance they might want to add auto solving capability, or pass to a human via custom API... And same on the extension, we should add ability to add extensions. This will form the way for marketplace of extensions later... Possibly even by 3rd party devs".
- Lead's lines:
  - FluxIQ ships the handler system and two first-party handlers: pause for the person, and hand-off through the developer's own HTTP API with a callback.
  - FluxIQ does not build or bundle a robot-check solver. A developer may register their own handler, under the site's terms and their responsibility.
  - Extension add-ons cannot be remotely loaded code: Chrome's extension platform forbids it. Add-ons are either companion extensions that talk to FluxIQ through a published, permissioned messaging API (`externally_connectable`), or Core-side plugins.
- Owns: Core `runtime/parking/**` (permission and person-needed asks) and a new Core `runtime/handlers/**`; extension `background/add-ons/**` (new) and its manifest keys; a new design doc pair.
- Must not touch: W3's fluxnode overrides object (W3 wires `overrides.handlers` to I4 once I4 lands); W4's panel (an Add-ons settings page is W4's, built on W6's API).
- Phases:
  - A0 design document (Mode 1): the handler interface (I4), the add-on API (capabilities, permissions, versioning, signing, review), and the marketplace path. Reviewed by the lead before code.
  - A1 the Core handler chain with the default handler: no behaviour change, and the robot-check pause tests unchanged.
  - A2 the HTTP hand-off handler, with a deadline and callback.
  - A3 the extension add-on messaging API and one first-party sample add-on.
  - A4 docs for handler and add-on authors.

---

## Schedule (cut for parallel lanes)

- **Week 1 (11-10 to 11-16):** W1 lands t897, t898, t893 and the named columns, then starts breadth. W2 H1-H2. W3 F1-F2. W4 B1-B2. W5 P1 (after B1 tokens) and P3. W6 A0 design, then A1. Constraint: W5's P1 waits on W4's B1.
- **Week 2 (11-17 to 11-23):** W1 speed Phase B. W2 H3-H4. W3 F3, plus `overrides.handlers` once W6's A1 lands. W4 B3-B4. W5 P2 (after B3's component) and P4. W6 A2-A3. Constraint: the slider (B4) waits on H1's field.
- **Week 3 (11-24 to 11-30):** W1 breadth across all ten sites. W2 H5. W3 F4 docs. W4 B5 and the Add-ons settings page. W5 P5 hosting. W6 A4 docs. Full sweeps twice a day and promotion to main on each green sweep.
- **Week 4 (12-01 to 12-07):** release candidate: every workstream's acceptance re-run, live breadth on the release build, docs complete, a hosted deployment of the panel.

The machine has 12 GB. Lanes keep code and unit work in parallel, and take turns for whole-tree builds and Lab runs. Each lane checks free memory (at least 2.5 GB) before a heavy run, and never runs two at once itself.

---

## Work Ledger

### 2026-11-12 ? Final managed-host proof and paired merge

- Agent: lead, browser_host and host_integration_review.
- Changed: t907 completed and merged in both repositories; current-source proof/report committed.
- Validation: `pnpm lab fluxnode-host --scenario company-website --task company-website-apprentices --hosts 2 --scripted-model --attempts 4` -> exit0, ten correct datasets, eight zero-call continuations, all fourteen checks true. `pnpm task finish t907` -> exit0/audit passed; Core `pnpm task finish t907 --skip-checks` -> exit0/70 mandatory contracts passed. A first Core finish refused the still-attached clean worktree; detaching it as the tool instructed allowed finish.
- Outcome: downstream01a01946a/Corea47f7dcf0. No matching run processes remain; slot1 PID cleared. See reports/codex-t907-final-source-proof.md for calls, runtimes and limits. Original user edits and private/off-GitHub lanes remain untouched by integration.

### 2026-11-12 - Current-source readiness and bounded follow-ups

- Agent: Codex lead with result_evidence_resume, host_integration_review and act_scope_resume (Sol Max); t893_inventory completed its read-only discovery.
- Validation: t893 guarded `pnpm task sync-core` -> exit 0, clean detached shared Core advanced to6ebed75eb and owning builds passed. Lead exact five readiness test files ->46 passed,50.433s; extension check ->exit0,96.409s; unchanged audit ->passed,250 warnings/552 baselined. Log TEMP/fluxiq-codex-t893-current-gates.log. The historical process/ports were absent and no running-process guard was bypassed.
- Active: t893 provider-free professional-network/accept-messaged-invitations, notes-back form, `--attempts 4`, isolated instance t893-readiness-slot-2 in reconciled slot2. Prelude passed in148.908s; isolated Core startup/build is underway, no task verdict. Prior failure diagnosis is committed before launch. No paid calls authorized.
- Validation: t885 after both dev syncs ->Core replay9 passed, package check passed, library refresh passed; downstream domain/extension/test-runner checks passed and124 affected domain cases passed in4.754s; audit passed249 warnings/552 baseline. Local acceptance report and commits preserve both lanes' brief-name conflicts; browser continuation still open.
- Assigned: t905 strict candidate-source/stamped-executable identity carrier only, via exact existing authority and before/after freshness; no persisted proof or judge exemption. Summary/name differences remain unknown pending authored-plan correspondence.
- Assigned: t907 close failure tracking and reachable managed-runtime preadmission validation reproduced5 red failures; initial green16 passed, then lead found preadmission cleanup failure also absent from close. Its regression reproduced1 failure; final green17 passed, with type/audit in progress.
- Assigned: local t902 bounded revocation-receipt implementation and shared web/headless adapter parity, following independent49-case evidence-boundary acceptance. Security branch/source/reports remain off GitHub. No main promotion or full sweep.


### 2026-11-12 - Independent continuation checks and final host review

- Agent: Codex lead; result_evidence_resume, act_scope_resume, host_integration_review, t893_inventory.
- Validation: lead save/carrier Vitest group (draft-save, save-checks, person-cleared, steps-ran/replay/interruption) -> 6 files / 35 passed, 77.91s. Lead combined host/runtime group (managed-hosts, registry shutdown, act scope, idempotency, corrupt memory, pinned scope) -> 6 files / 31 passed, 123.41s; Core check passed in 109.610s; structure audit passed with 544 warnings / 916 baselined. Logs TEMP/fluxiq-codex-t905-save-carrier.log and fluxiq-codex-t907-combined-core.log.
- Validation: lead t885 domain ownership/draft-control/answered-layer group -> 46 passed, 3.742s; Core sometimes-present -> 15 passed, 7.97s; package check matched its valid stamp and structure audit passed (249 warnings / 552 baselined). Bounded correction committed locally as 9e49d0db4; broader browser acceptance remains open.
- Findings: final t907 static review found close could conceal execution-owner cleanup failure and nested pipeline leaves lacked preadmission runtime validation. Both are assigned as failing regressions and scoped fixes; integration waits for independent acceptance.
- Coordination: t893 historical process/ports are clear, current dev merged cleanly, guarded shared-Core sync/build is running. t902 bounded local fix passed lead 49 cases and remains committed only locally; package compilation waits for its Core build reconciliation. No t902 source/report transfer or push.
- Remaining: t905 exact saved executable/input/result proof and generic post-clearance witness, post-fix browser continuations, host fixes/integration, readiness replay, broader security and P2c/P3b/simulation gates. No paid calls, full sweep or main promotion.


### 2026-11-12 - t909 integrated; complete managed-host proof passed

- Agent: lead, act_scope/act_scope_resume, browser_host/browser_host_resume and result_evidence workers; t893_inventory read-only.
- Validation: lead `pnpm lab fluxnode-host --scenario company-website --task company-website-apprentices --hosts 2 --scripted-model --attempts 4` -> exit 0, report 7bda2559-3d0f-4a9e-b028-541debe9d7ef passed; ten exact four-row executions, eight zero-request saved-Flow continuations, all 14 checks true, zero unknown/unattributed requests and zero billed cost. Marker-specific cleanup scan found no owned Node/Chrome processes; slot reservation retained with cleared PID.
- Validation: final t909 nine-file command in codex-t909-resume.md -> lead 31/31 passed, 130.21s; `pnpm task finish t909` downstream -> audit passed and merged; Core `pnpm task finish t909 --skip-checks` -> all mandatory 70 contracts passed and merged. Narrow checks replace per-merge full sweeps under the standing policy.
- Changed: final scoped dependency transferred to t905/t907, with reviewed three-way merges for create/run. Host proof accepts its pre-transfer frozen source; combined checks follow before that lane integrates. No full sweep, paid calls, npm publication or main promotion.


### 2026-11-12 - Exact hubs answers; continuation remains unaccepted

- Agent: lead and three Sol Max lane workers.
- Validation: lead read `test-runs/instances/t905-result-slot-3/attempts/run-mwdbj3vf-90abb4ba/attempt.json` -> four right answers, ten stored/shown rows each, all three continuation proofs false, zero zero-call replays (one judge request each). Saved state is notes_only, why not_assembled; no metadata shortcut is accepted. The real trusted Continue interaction succeeded repeatedly.
- Validation: lead `node --test packages/test-runner/dist/attempt-lane/scripted-model/scripts/tests/*.test.js packages/test-runner/dist/attempt-lane/scripted-model/tests/model-server.test.js packages/test-runner/dist/fluxnode-host-proof/tests/*.test.js` in t907 -> 85 passed, exit 0, 15.655s; source held for the same corrected full hosted proof.
- Outcome: result rows and panel fix exercised, durable continuation/judge cause under diagnosis. No paid calls, full sweep, implementation push or main promotion.


### 2026-11-12 - Hosted script and real panel scroll diagnoses

- Agent: lead; browser_host, result_evidence and act_scope (Sol Max), one worker per lane.
- Changed: ownership/status only in this checkout. Approved bounded script/attribution fixes in t907 and trusted scroll-owner driver fixes in t905. t909 continues durable child-target identity; no contract expansion.
- Validation: lead `pnpm lab fluxnode-host --scenario company-website --task company-website-apprentices --hosts 2 --scripted-model --attempts 4` -> exit 1, report a9e847f8-1975-4fe9-becc-454e08de121c; two distinct hosts, 38 engine/scripted decisions, zero paid calls, no extraction or continuation. One reply refusal caused both runs to stop; cleanup confirmed by worker. Lead `node --test packages/test-runner/dist/person-simulation/tests/simulation.test.js packages/test-runner/dist/attempt-lane/live/tests/follow-attempt.test.js packages/test-runner/dist/extension-chat-check/tests/panel-driver-press.test.js packages/test-runner/dist/extension-chat-check/tests/panel-driver.test.js packages/test-runner/dist/attempt-lane/live/tests/unscored-attempt-evidence.test.js` in t905 -> 43 passed, exit 0, 11.634s, before new scroll fix.
- Follow-up validation: the same lead five-file `node --test` command after the trusted scroll-owner fix -> 49 passed, exit 0, 9.580s. Third unchanged-oracle hubs four-attempt series queued; no browser acceptance yet.
- Outcome: lifecycle remains accepted, full hosted Flow and hubs acceptance remain open. Both failures reached real browser execution; neither reached extraction. Source-level regressions precede relaunch, with unchanged data oracles.


### 2026-11-12 - Atomic storage verified, lifecycle passed, Lab handoff failed

- Agent: lead; act_scope, browser_host and result_evidence (Sol Max).
- Validation: lead t909 `pnpm --filter fluxiq exec vitest run src/framework/persistence/program-state/document-transaction/tests/transaction.test.ts src/framework/automation-service/service/answer-first/task-memory/tests/store.test.ts --maxWorkers 1 --minWorkers 1` -> 2 files / 27 passed, 54.49s, exit 0. Unlocked test-only counterfactual fails in both layouts; the native probe requires SQLITE_BUSY, never just any failure. No product timeout changed.
- Findings: worker pin/restart and changed-named-spec regressions -> 2 failures, each three acts instead of two, 58.42s. An execution-owned durable original task/target binding is being implemented; no accepted fix claimed yet.
- Validation: second t907 lifecycle command from the prior entry, instance t907-host-slot-1 -> exit 0. Lead inspected report `35b42038-ff13-4c0a-ba7e-c6687d9b8aaf`: all ten lifecycle checks true, Chromium 134.0.6998.35, e2e-chromium/company-website, initial/hard-death/named-first/named-resume stages, engine/scripted/paid 0, billed $0, Flow acceptance NOT RUN. Worker reports no marker-owned processes after cleanup.
- Failure: hubs run `run-mwd9p5kz-e1a3e8c6` -> exit 1/not_judged, zero completed/scored attempts, seven live steps and six engine decisions. Original handoff error recovered from the owned runner: trusted panel press did not reach Continue; Core ask remained pending. Lab swallowed the error and marked it handled, leading to existing 600s stuck guard. Lead verified attempt.json and outer log; seven scripted requests, zero paid calls, simulated spend separate from billed cost. Runner/browser exited; evidence/profile retained and slot 3 reserved.
- Next: validate failure propagation and target diagnostics before changed-source hubs rerun; prove hosted Flow continuations with exact per-run request attribution; finish original execution identity and merge only coherent verified units. No t902 transfer/push, paid call, new full sweep or main promotion.

### 2026-11-12 - Independent host shutdown checks and first scraping series

- Agent: lead; browser_host, act_scope and result_evidence (Sol Max).
- Validation: lead t907 `pnpm --filter fluxiq exec vitest run src/framework/automation-service/service/fluxnode/tests/managed-hosts.test.ts --maxWorkers 1 --minWorkers 1` -> 8 passed, 62.16s, exit 0. Covers nested one-host pipelines, queued Stop, active authority revocation, exactly-once ownership cleanup, failed registration and parent cleanup drain. Worker late-admission regression then failed before add() was changed to stop late runs before scheduling; registry 4 and Core typecheck passed afterwards.
- Findings: t909 scoped corruption repair -> worker 35 passed; concurrent updates from two independent stores -> 18 passed / 1 failed, one scope lost. Generic per-document transaction helper now uses the existing layout-v2 transaction or a data-free legacy SQLite guard; independent-process, crash and layout cases are pending. Lead reviewed ownership and RMW paths, no acceptance yet.
- Validation: t905 focused domain command -> 876 passed / 3 failed, 274.08s; two metadata assertions corrected, third rerun from package cwd -> exact 25 passed. Task scripts/provider-free launch checks -> 38 passed. Core amendment/parser group -> 220 passed and typecheck passed; relocating only the new parser block under line budget -> 41 passed and audit passed. Final ordered libraries/currentness/domain check/extension audit passed.
- Run: t905 hubs series `FLUXIQ_LAB_INSTANCE=t905-result-slot-3 FLUXIQ_ATTEMPT_SCRIPT_FORM=left-out node scripts/lab/run-lab.mjs attempt crossborder-marketplace --task crossborder-marketplace-free-hubs-under-ten --authoring-mode answer-first --scripted-model --attempts 4` started with provider variables/keys absent. Prelude 126.998s; isolated Core cold web compilation completed, typechecking still in progress. No browser task result claimed. Lead verified runner identity before recording PID 16968 in the slot owner.
- Ownership: t905 and t907 source/dist remain frozen during their active builds/readers. t902 stays local; t898 private note and original user edits remain untouched. No paid calls, new full sweep or main promotion.

### 2026-11-11 - Restart persistence edges and isolated browser reservations

- Agent: lead; act_scope, browser_host and result_evidence (Sol Max).
- Findings: t909's reordered/changed source with an added row made a keyed retry perform five acts instead of four across actual Core restart. Snapshot repair -> worker 4 files / 16 passed, 108.99s; fresh-parent continuations used the saved Flow with zero calls (1640/1631/1870ms). Corrupt task memory then reproduced three acts instead of two for A/B/restart; strict scoped reads and pre-admission refusal are under repair, not accepted.
- Validation: t907 focused host integration -> worker 6 files / 19 passed, 70.75s. Parent-controller cleanup is not covered by draining leaf leases; regression and registry-owned stop/drain follow. No full real-host acceptance yet.
- Validation: t905 ordered library/downstream builds and package checks -> worker exit 0; focused downstream tests still running. Browser commands/manifests and unchanged 10/16/2-row oracles are recorded in its report before launch.
- Coordination: lead reserved released slot 3 for t905 and reconciled stopped t885's slot 1 for t907 after confirming no resumed t885 lane and zero matching prior-lane processes. First t907 diagnostic lacked an explicit machine reservation; corrected before relaunch. No paid calls, guard overrides or user panel launch.

### 2026-11-11 - Shared action dependency integrated for result and host checks

- Agent: lead; result_evidence, act_scope and browser_host (Sol Max).
- Changed: copied the frozen t909 manifest into t905 (48 files) and t907 (73 including snapshot/order dependencies), with target preflight and one clean run-attempt merge. Initial CRLF-only merge conflicts aborted before target writes; normalized temporary inputs merged cleanly. No unaccepted source adapter or t902 code transferred.
- Validation: t905 `pnpm --filter fluxiq exec vitest run src/framework/automation-service/service/summaries/run/tests/detail-writer.test.ts src/framework/automation-service/service/summaries/tests/run-detail-preservation.test.ts src/framework/automation-service/service/answer-first/result-feed/tests/service.test.ts --maxWorkers 1 --minWorkers 1` -> 3 files, 12 passed, 79.42s (lead). PowerShell reported wrapper exit 1 from redirected native stderr; a separate zero-exit stderr probe reproduced that wrapper behavior. Subsequent commands explicitly return LASTEXITCODE.
- Validation: t905 `pnpm --filter fluxiq exec vitest run src/framework/automation-service/service/answer-first/result-feed/tests/service.test.ts src/framework/automation-service/service/fluxnode/tests/act-scope.test.ts src/framework/automation-service/service/fluxnode/tests/idempotency.test.ts --maxWorkers 1 --minWorkers 1` -> 3 files, 18 passed, 96.19s; combined package check passed (68.328s), exit 0. Continuations used the predecessor Flow with zero calls (454/415/443ms).
- Validation: t905 `node apps/extension/scripts/test-extension.mjs content/extraction/list-place content/extraction/tests/detect-pagination.test.ts content/extraction/item-mark/tests/shown-value.test.ts` -> 42 passed, 0.85s, exit 0 (lead). Earlier-only final pages retain unknown position; generic stepper exclusions remain.
- Validation: t907 `node --test packages/test-runner/dist/fluxnode-host-proof/tests/*.test.js` -> 9 passed, 1.30s, exit 0 (lead); IPC races, nonzero exit rejection and output drain covered. `node --test scripts/lab/tests/provider-free-run.test.mjs scripts/lab/scenario-guard/tests/lab-scenario-refusal.test.mjs scripts/lab/prelude/tests/build-phase.test.mjs` -> 22 passed, 7.24s (lead).
- Next: finish combined types/builds, host leaf allocation and real lifecycle rerun; prove dynamic source snapshot behavior and downstream result continuations. Lanes remain unaccepted/unpushed; no paid calls or new full sweep.

### 2026-11-11 - Independent action checks and failed host shutdown diagnostic

- Agent: lead; act_scope and browser_host (Sol Max).
- Validation: in t909 Core, `pnpm --filter fluxiq exec vitest run src/framework/automation-service/service/fluxnode/tests/act-scope.test.ts src/framework/automation-service/service/fluxnode/tests/idempotency.test.ts src/runtime/answer-first/act-record/tests/record.test.ts src/runtime/answer-first/act-record/gate/tests src/framework/automation-service/service/answer-first/run-acts/tests/settled-before-return.test.ts --maxWorkers=1 --minWorkers=1` -> 7 files, 83 passed, 94.39s, exit 0 (lead).
- Validation: `pnpm lab fluxnode-host --scenario company-website --task company-website-apprentices --hosts 2 --scripted-model --attempts 4 --lifecycle-only` -> worker observed both hosts enroll and replacements after browser crash/reaper loss; normal shutdown failed with closed IPC, engine exit 1, followed by harness waiting for ChildProcess.close despite observed exit. Owned runner stopped after product children exited; artifacts retained. No model calls; Flow/continuation not run.
- Next: repair IPC/observed-exit lifecycle handling with regressions and a debug note before relaunch; resolve t909 audit findings and source-adapter proof. Neither lane is accepted or pushed.

### 2026-11-11 - Persistence boundaries and audit coverage

- Agent: lead; result_evidence, act_scope and browser_host (Sol Max).
- Changed: t909 now awaits settled-act persistence before returning exploration/replay evidence, and recovers from an old failed write only after a newer whole-record save succeeds. t905 fixes migration composition without changing IDs/statements/strict validation, and configured typed-storage failure will no longer hide behind first-write legacy fallback. Lead fixed the audit's broad `-snapshots/` exclusion in Core and mirrored it downstream; executable source is always checked while image artifacts remain outside source rules. No baseline growth.
- Validation: lead target `vitest run .../migration-order/tests/compose.test.ts .../run-acts/tests/double-act.test.ts --maxWorkers=1 --minWorkers=1` -> 2 files / 9 passed (81.81 s). Worker unchanged real-service ledger tests plus ordering/storage/evidence cases -> 4 files / 15 passed. Lead audit regression first failed (9/10), then `node --test scripts/structure-audit/tests/untracked-files.test.mjs` -> 10/10 in each repository; `node scripts/check/core-mirror.mjs` -> 74 mirrored files match. Lead t907 boundary/behavior reruns -> 152 passed; its first rerun was invalidated by overlapping Core clean emit, the next source-inspection failure came from the wrong package cwd, and the final correct-package run passed.
- Outcome: audit coverage fix committed on paired dev; push and lane sync are in progress. Snapshot helper/rename dependencies stay local until complete lane acceptance. Core/extension product work, t902 security, t885/t893 replay and simulations remain; no full sweep or paid provider run.

### 2026-11-11 - Verified dependency transfers and queued E1 baseline

- Agent: lead; result_evidence, act_scope and browser_host (Sol Max).
- Changed: snapshot-only dependency transferred t905 to t909 and committed locally; Saturday script/test transferred t885 to t905 with only the existing covers constant exported and additive registration. t885's stale one-attempt test corrected without changing its filter/oracle assertions. No t902 work or private note included.
- Validation: lead `pnpm --filter fluxiq exec vitest run src/framework/persistence/automation/project/dataset-snapshots/tests/store.test.ts src/framework/automation-service/service/datasets/tests/snapshots.test.ts --maxWorkers=1 --minWorkers=1` in t909 -> 2 files / 10 passed (37.73 s); lead `vitest run .../act-scope/tests/execution-owner.test.ts .../act-scope/tests/request-identity.test.ts --maxWorkers=1 --minWorkers=1` -> 2 files / 6 passed (3.04 s). Worker `pnpm --filter fluxiq check` -> exit 0 after three test-source type errors were fixed. Lead t885 `domain check`, Core library and test-runner builds -> exit 0; three named Saturday/apprentices script files -> initially 21/22, then 22/22 after the obsolete reply-count assertion was corrected.
- Outcome: no remaining lane accepted. Cross-engine ownership must also cover resumes; t907 pending lease-write/reaper checks; t905 ledger checks/browser proofs remain. Local dependency/baseline commits wait on their unaccepted lane WIP before pushing. Earlier documentation push failed solely on generated index line count; regenerated via `node scripts/structure-audit.mjs --rule working-docs --update` (baseline unchanged) and pushed successfully.

### 2026-11-11 - Snapshot dependency and concurrency review

- Agent: lead; result_evidence, act_scope and browser_host (Sol Max).
- Changed: t905 immutable occurrence snapshots prepared for t909; transfer waits on structural fixes. Lead review requested pointer-position secret comparison and verified execution ownership before admitting a keyed request. t907 prerequisite libraries built; lease-handoff cache regression added to acceptance.
- Validation: lead `pnpm --filter fluxiq exec vitest run src/framework/persistence/automation/project/tests/dataset-snapshot-store.test.ts src/framework/automation-service/service/datasets/tests/snapshots.test.ts --maxWorkers=1 --minWorkers=1` through the coordinator -> 2 files / 10 tests passed (31.41 s). `node scripts/structure-audit.mjs` in t905 -> exit 1, 17 violations across 5 rules; snapshot-specific failures are unsafe test casts, a cross-directory import, and statement packing in store/tests. Worker owns corrections, no baseline increase.
- Outcome: no lane accepted from partial tests. t885 prerequisite library rebuild started; t893's old reports still require fresh professional-network and replay-deviation proof. No paid run or full sweep.

### 2026-11-11 - Verified scoped acts; coordinate pipeline snapshots and host dependencies

- Agent: lead and the same three lane workers; implementation continues, not accepted as complete.
- Findings: t909 reproduced interleaved keyed restart and explore-resume repeats (3 renewals instead of 2), then repaired them with scope-owned write-through task records. Lead independently verified its five-test integration file. A pipeline continuation still reproduced 8 renewals instead of 5; stable child invocation identity and immutable source snapshots are being built. Lead also found that raw keyed-request hashing retains a secret-derived verifier; durable opaque scopes and secret-free request comparison are required, including restart conflicts.
- Interfaces: t905 owns a true immutable dataset snapshot service/store (0037, independent of batch-evidence0036); t909 owns reference-only task state and secret-rebinding adapters. Full data rows do not belong in hot task-memory JSON. t907 waits for the coherent create/run host seam, and never leases a host to a pipeline controller waiting on children.
- Validation: lead `pnpm --filter fluxiq exec vitest run src/framework/automation-service/service/fluxnode/tests/act-scope.test.ts --maxWorkers=1 --minWorkers=1` -> 5 passed (60.80s). Lead t885 script-wiring/replay baseline -> 9 passed; its domain check stopped before TypeScript at the stale Core library guard. t907 worker Core types and focused groups -> 52 passed; lead registry check -> 9 passed. Lead `pnpm install --offline --ignore-scripts` in t907 -> exit0, downloaded0, only the SDK link added to lockfile and verified to its paired Core.
- Next: finish the pipeline/security regressions and shared snapshot slice, validate the ledger storage/judge migration, wire and prove managed hosts, then continue the remaining stopped lanes. No paid/model network run, full sweep, main promotion or panel server.


### 2026-11-11 - Resume the remaining structural lanes

- Agent: lead; result_evidence, browser_host and act_scope (Sol Max), one worker per lane.
- Changed: lead synced t905/t907/t909 in both repositories. t905 conflicts preserve both result-feed batch collection and dev humanness precedence. t885 is prepared next; its script merge preserves variants plus four-attempt replies. All source changes remain on their lane branches, unaccepted until scoped checks pass.
- Findings: t905's old checkpoint omitted later WIP; result publication can point at the last page while the answer combines pages. t907 lacks CLI/pool/proofs and requires authenticated, lease-restricted machine authority plus headless routes, not relaxed person checks. t909's interleaved-key persistence and explore-resume gaps are inferred and under regression, not yet verified.
- Ownership: t909 holds shared attempt/run-attempt.ts until its minimal scoped-persistence seam is stable; t905 continues elsewhere. t909 also holds FluxNode create/run files before t907's host wiring. Machine IAM/cache and upload authorization need adversarial tests. P3b remains the owner of production key custody.
- Validation: t905 mocked ledger baseline -> 11 files, 80 tests passed (worker); t907 build registry -> 9 tests passed (worker). Lead checked merge resolutions and source path overlaps; no implementation acceptance or new full sweep claimed.
- Next: finish these units, then resume t885, held t893, local-only t902, simulation work and remaining P2c/P3b gates; do not stop at an intermediate lane report.


### 2026-11-11 - Final readiness and hosted continuation acceptance

- Agent: lead; click_readiness and hosted_panel (Sol Max); independent hosted_security_review (Sol Max).
- Changed: generic unanswered-press observation retains the original effect watch through finite deferred binding work; independent per-watch marks are released. Site-reset assertions inspect real actions, exact nonempty data and generated arrival navigation. Hosted fixes guard username recasing at mutation and recheck key consent before/after each reveal; members can edit their own name without broader identity reads.
- Validation: lead adjacent-unit command in `reports/codex-t906-readiness.md` -> 305 passed; direct serial Playwright command recorded there -> 4 passed (2.2m); office trial press/binding/retry 338/1261/1295 ms, succeeded. Extension source/test check, Chrome/Firefox/e2e builds and structure passed. Hosted lead vitest commands in `reports/codex-t901.md` -> 25 casing, 12 consent, 13 own-name UI/route and 77 API route tests passed; worker affected web tests -> 404 passed; required package typechecks, structure and generated-reference freshness passed.
- Outcome: both scoped implementations merged through their task tools; t906 worktree removed, t901 Core contract gate passed 70/70. No new full sweep, main promotion, production deployment, live model run or manual Firefox claim. t901's older production-browser evidence remains historical.


### 2026-11-11 - t908 integrated; t906 and t901 causes reproduced

- Agent: lead; pager_humanness (Sol Medium), reset_assertions (Sol High), click_readiness and hosted_panel (Sol Max), hosted_security_review (Sol Max).
- Changed: t908 pager humanness and architecture docs merged through `pnpm task finish t908`; its extension worktree removed. t906 merged the updated dev. No commits unique to t902 occur in any selected lane (Core or extension).
- Validation: lead `node apps/extension/scripts/test-extension.mjs content/action-runtime/humanness/tests content/extraction/page-advance/tests content/actions/tests/next-page.test` -> 133 passed after dev integration; direct Chromium `playwright test -c e2e/playwright.content.config.ts --workers=1 everything-store-next-page.spec.ts` -> 3 passed (1.6m); extension package check -> current matching successful cache stamp; finish structure audit -> passed. Worker also passed 140 initial tests, 91 final page-advance tests, and the browser spec. No installed-extension transport/Firefox/paid replay proof is claimed for t908.
- Outcome: t906's serial browser run reproduced two pre-hydration presses (359/1178 ms; listener 1274 ms); a Sol Max worker is fixing generic readiness. Lead independently ran t901 casing API/service tests -> 25 passed; its other acceptance remains pending the member UI and fresh key-consent fixes. No main promotion.

### 2026-11-11 - Codex continuation intake and preparation

- Agent: lead; discovery workers inventory_product, inventory_runtime, inventory_validation; implementation workers hosted_panel (Sol Max), reset_assertions (Sol High), pager_humanness (Sol Medium).
- Changed: continuation ownership; t906 and t901 extension branches merged with dev; shared detached Core updated through the task tooling's guarded move with only its four library packages, all restored from cache. No private notes or pre-existing user edits staged.
- Validation: `node scripts/structure-audit.mjs` -> passed (249 warnings, 552 baselined); `node scripts/check/core-build.mjs` in t906 -> Core build current with source. The first direct `pnpm` invocation was blocked by PowerShell's script policy; use `pnpm.cmd`. A stale root git index lock was removed only after confirming no git process was running; the ownership-doc commit was pushed to dev.
- Outcome: workers repairing evidenced pager metadata and test-observability defects; hosted-panel worker investigating a casing/write race. Acceptance and integration pending; no full sweep, live model call or main promotion.

### 2026-11-10 - Plan

- Agent: lead; five read-only surveys (Haiku Explore).
- Changed: this document.
- Validation: surveys only; no code changed.
- Outcome: W2-W5 dispatched as sub-supervisors; W1 continues.

### 2026-11-11 - Main promoted on a green sweep

- Agent: lead; lane t904 (sweep triage, Opus).
- Changed: tests and scripts only (t904); both mains fast-forwarded.
- Validation: promotion sweep on Core b445ad6f4 / extension 42da23a9f -> core build 0, core check 0, core test 0, ext build 0, ext check 0, ext test 0.
- Outcome: main promoted in both repositories (Core 1ae3240d3 -> b445ad6f4, extension 186c028b4 -> 42da23a9f). Known and routed: four content-harness specs that also fail on the dev base (photo-social load-more, professional-network Rotterdam) and two chat-UI assertions, to t904.

### 2026-11-11 - Live-test review and the t902 Core merge

- Agent: lead; W6 checkpoint 10 (worker-heavy); result-evidence design (worker-heavy, running).
- Changed: t902 Core branch, local only: the checkpoint 10 commit and the dev merge dfdfbf7ec. Conflicts: contracts `automation.ts`, where both barrels were kept, and `service.ts`, where W6's run-endings structure was kept and dev's judge-model choice was carried into `run-ending/run-endings.ts`. Also this document.
- Validation: `heavy-slot.mjs run lead-t902-merge` -> contracts check 0, fluxiq check 0, the tests beside both changes 47 files / 476 passed plus 2 / 12, structure audit passed (537 warnings, 969 baselined), Core libraries 0.
- Outcome: the review of 22 live launches since 11-09 ($11.79) traced the failures to FluxIQ's result and evidence plumbing, not model reasoning, and a structural design was dispatched. The Lab records no model per run, which breaks the testing-facility rule; that went to E1. A hung t897 finish process was stopped, and the t897 branch was deleted locally and on origin after the ancestor check.
