# Brief (sub-supervisor): environment phase 2, the web onto `defineEnvironment`

**Goal.** Execute phase 2 of `docs/working/environment-definition-plan.md`. Read its Current State, "Why The Web Domain Moves In Phase 2", "Design" (Identity, What the model sees, What `registerEnvironment` compiles into) and "Phase 2". The user's words (`AGENTS.md`, 2026-11-30) bind: Core mints each node's id from the attributes the client sends, with weights the client declares; "the model should ONLY see an id next to each environmental node" plus the attributes the client marks `showToModel` (the user confirmed on 2026-12-02: "Yes keep showto model"); "node", not "element"; and the domain "stops minting its own handles and scoring its own matches". The model still gets the entire page, no exceptions (full-page plan): moving the ids must lose no text or control.

**First, map.** Phase 2 items 1 to 5 (the chat creating FluxNode runs) may already be done by the FluxNode-only plan's phases A to C (`docs/working/fluxnode-only-plan.md` Current State; `t1114`). Check each against the code. Write the map, done versus left, partitioned by file, to `docs/working/environment-definition-plan/briefs/t1134/_map.md` before any edit, and carry on from it without waiting; it opens your report.

**Then build what is left:**
- capture produces environment node trees with identity attributes; Core mints the ids and renders the view; the `tN` handles (`domain/src/runtime/llm-evidence/stable-handles.ts`), the web scorer (`domain/src/element-fingerprint/`) and the domain's renderer go, with no second path left behind;
- the offline simulation resolves targets through Core's identity engine on recorded environment views;
- not in scope: one process serving several environments at once (the MVP has only the web; cut 2026-12-02 with the user's approval);
- no backward compatibility (user, 2026-12-02: "no backwards compatability"): no converter for old saved Flows or recordings, and remove readers kept only for old recordings in your paths (for example those t1122 kept); saved test Flows re-explore once;
- node parameters bound to `$row`;
- a task that asks for no data completes without `core.set_result_processing`;
- the dead `controlIntent` companion the domain still sends (Core discards it) goes;
- the offline act guard t1125 found (`docs/working/fluxnode-only-plan/reports/t1125-supervisor.md`, "Ready-to-brief lane, replay of a Flow already in its end state"): a skipped `already_in_state` press reads as `succeeded` offline (`webTraceStateReadAnswer`), and the walker's `act()` should filter by `recordedAnswerFits` as `read()` does, if the trace shows that is the right guard;
- no fixed-count cache in anything you write or keep in your paths (the bounds lane registers yours as phase 2's; remove `RETAINED_*`/`REMEMBERED_*` counts in the files you rewrite, giving each memory an owner whose end releases it).

**Trees.** Paired task started by the lead: downstream `C:/Users/osrs_/FluxStuff/fxwork/t1134/!FluxIQWebExtension`, Core `C:/Users/osrs_/FluxStuff/fxwork/t1134/!FluxIQ`, branch `task/t1134-environment-phase2`.
**Owned:** `domain/src/runtime/llm-evidence/**`, `domain/src/element-fingerprint/**`, `domain/src/recording/**`, `domain/src/runtime/offline-reads/**`, `apps/extension/src/content/**`, Core `packages/fluxiq/src/framework/environments/**` except `tests/{made-up-environment,kiosk-context,fake-client}.ts`, and the Core files your map names (tell the lead before taking any under `service/{answer-first,fluxnode}/**`, `packages/contracts/src/{settings,fluxnode}/**`, `server/cli/**`, `packages/ui-components/**` or `apps/web/**`: other lanes own them now).
**Must not touch:** git; working documents except your reports and briefs.

**Team.** Opus for identity, view rendering and the simulation; Sonnet for mechanical moves and tests; as many workers as the partition allows, in parallel where files are disjoint. Make no live or provider call.

**Acceptance** (quote each command and its output): the eight recorded real pages (`fxwork/recorded-evidence/t1102-phase1b/`) render through Core's view with no lost text or controls and comparable estimated tokens (a table); the environment equivalence test (W6) and the web scorer's fixtures through Core's engine; the provider-free FluxNode lanes (`ten-scenario-offline-proof`, `toggle-offline-proof`, `judged-lasting-act`) with model calls unchanged or lower; Core `tsc` (fluxiq at 8 GB) and vitest in changed directories under both groups; downstream domain and extension tests in changed directories, `pnpm --filter @fluxiq-web-extension/domain check`, `apps/extension` `pnpm check`; both structure audits.

**Report** to `docs/working/environment-definition-plan/reports/t1134-supervisor.md`. End with the return contract. Nothing is committed. The lead runs the reviewed live run after merge.
