# Brief (sub-supervisor): FluxNode follow-ups, round 3

**Goal.** Close what t1130, t1136 (README) and the lead's hosted trace found. Read `docs/working/fluxnode-only-plan/reports/{t1130-supervisor,t1136-readme}.md` ("Open items", "Open questions") and the hosted note in `docs/working/hosted-platform-launch-plan.md`. Root causes only; the user's rules in `AGENTS.md` bind (a task ends only with its result or its budget gone; no arbitrary limit; no backward compatibility; docs assume any client).
1. **No client connected.** Trace what a FluxNode run becomes when no client for its environment is connected (`environment.no_client`, `framework/environments/views/client-session.ts`; hosted and `fluxiq dev` alike) and make it a plain `waiting_for_person` that says which client to connect, carried on by its resume handle, never a loop, a failure or a silent spend. Include the panel's own words and a test of the whole path. Same for a client that disconnects mid-run.
2. **One `fluxiq` command.** `fluxiq` and `@fluxiq/sdk` both install `fluxiq`, and with pnpm the engine's wins, so `init`, `learn`, `runs`, `inspect` and `pin` fail. Give one command that does all of it wherever either package is installed, with help text that lists everything, and tests.
3. **`createEnvironmentClient` requires a `clientId`**, so a client is not approved again on every reconnect. No default, no compatibility.
4. **Secret inputs where a person is asked for them.** The chat (`packages/ui-components`, its words for that wait, its ports) and the panel take them for a resume, and downstream's carry on passes them (`relay-fluxnode-run.ts`, `shared/protocol.ts`, `run-again.ts`); they never enter a log, storage, URL or a later render.
5. **The run's trace records a person's stop, pause and resume again** (lost in t1114), and a stopped run's final activity event says it was stopped.
6. **A failed replay press keeps its `actionAttempts`** in the run detail (trace it).
7. **`outcome-of-record.ts`** must not read a held-only replay of a never-proven Flow as `ready`: the row carries what the task memory decided.
8. **Remove dead code:** the `rerunAuthority` / `runtime/llm/prior-nodes` chain (about 1,200 lines) with its tests, `AutomationStudioParkedRunExpiry.cancel`, and anything the reports name as having no caller.
9. **One provider cache miss per run:** `flowDraftGuide` moves into the constant head of the request; the prefix test asserts no miss.

**Trees.** Paired task started by the lead: downstream `C:/Users/osrs_/FluxStuff/fxwork/t1138/!FluxIQWebExtension`, Core `C:/Users/osrs_/FluxStuff/fxwork/t1138/!FluxIQ`, branch `task/t1138-followups-round3`.
**Heavy steps.** Run every typecheck, vitest group, build and audit through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1138 -- <command>`, one at a time; put that in every worker brief.
**Must not touch** (other teams or the lead own them): `framework/environments/**` beyond item 1's read path (report what it needs to environment phase 2), `domain/src/runtime/llm-evidence/**`, contracts `settings/**`, `packages/fluxiq/src/platform/server-settings/**` and `server/cli/{dev-arguments,run-dev}.ts` while settings E3 runs (item 2 waits for it), git, working documents except your reports.

**Team.** Opus for 1, 4, 6, 7; Sonnet for the rest; about five workers.
**Acceptance:** every item's tests; Core `tsc` in each package touched (fluxiq at 8 GB), both vitest groups in changed directories (`node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <dirs>`), both structure audits; downstream domain and extension tests in changed directories with `pnpm --filter @fluxiq-web-extension/domain check` and `apps/extension` `pnpm check`; provider-free model calls unchanged or lower.
**Report** to `docs/working/fluxnode-only-plan/reports/t1138-supervisor.md`. End with the return contract. Nothing is committed.
