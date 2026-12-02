# Brief: FluxNode follow-ups after t1114 (sub-supervisor)

**Goal.** t1114 made FluxNode runs the only way into Core's engine. Its phase B2 and B3 reports, and t1124's, list known defects. Fix each at its root, from a failing test, so every client's run is correct before live runs resume.

**Trees.** Core `C:/Users/osrs_/FluxStuff/fxwork/t1125/!FluxIQ`, downstream `C:/Users/osrs_/FluxStuff/fxwork/t1125/!FluxIQWebExtension`, branch `task/t1125-fluxnode-followups` in both.

**Read first:**
- `docs/working/fluxnode-only-plan/reports/phase-b2.md` ("Open items for the lead");
- `reports/phase-b3/{w2-explored-page-window,w3-control-intent-checks}.md`;
- `docs/working/full-page-model-input-plan/reports/t1124-build-state.md`;
- `AGENTS.md`: the user's rules, especially "A task ends only with its final result or with its budget gone", the offline-engine hard rule, "Every chat message is written for the person", "No arbitrary limit", and "Fix the root cause".

**Items, with the lead's decisions:**
1. **Ending status.** A run that ends in failure (for example, when the offline engine cannot run) has no `failed` status or ending code in the run result contract, so the chat's closing line reads like a stop. Add an ending status and code to the contract in `@fluxiq/contracts`. The chat's closing line then says plainly what happened and why, written for the person, with no em dashes.
2. **Explore-mode drafts pay twice.** The draft keeps the saved Flow's steps and adds the new exploration's. Fix the cause in Core's answer-first draft code, so the draft carries each step once.
3. **Web engine and a toggled control.** A press that flips its control's own words carries `ensureState`, which the recording lacks, so the offline engine fails the Flow on its own exploration. Every live web run uses the engine (user rule), so this blocks live runs. Make the recording carry what the engine needs, or make the engine read the step as recorded. Write the test first, on the web FluxNode fixture.
4. **Judge and a web lasting act.** In the fixture, the judge's yes was held unconfirmed for missing before and after states. Find whether production runs miss them too, and fix the cause either way.
5. **The starting screen.** Each environment command now carries its starting screen on the wire (`metadata.environmentView`). Record the starting screen in Core's own recording instead, and take it off the wire. Older environment recordings have none; say so plainly when replaying them.
6. **Offers made optional on replay.** Core's replay can still make a step optional when its target is gone (`sometimes-present.ts`, applied in `dry-run-gate.ts`) without checking whether the press took an offer. A step whose press took an offer is never made optional. Also remove the unused `controlIntents` output, or wire it into this rule, and update `resolved-control-intent.md`.
7. **Build lifecycle in the domain.** t1124 (merged) calls `domainBuildState.startBuild`/`endBuild` around each build in `service.ts`. Give the domain a build-ended hook at that same point. The domain's in-process build memories (`domain/src/runtime/llm-evidence/**`: shown packets, printed handles, shown addresses and the t728/t743 memories) and the cleared-way-out in-process cache then drop a build's memory on that hook, and reload from the store on next use. This replaces the "16 most recently served builds" rule everywhere it appears in the domain.
8. **Dead code.** Remove the domain's explored-packet stores if Core no longer calls `validateTargetOverrideEvidence` or `handleEvidence` (check Core first); never extract-and-drop.
9. **Audit the deleted tests.** Phase B deleted about 760 tests as dead. At least one guarded code that still runs: the extraction-vocabulary budget, restored at merge. For every test file t1114 deleted (`git diff --diff-filter=D --name-only <t1114 merge>^1 <t1114 merge>` in Core and downstream), check whether what it tested still exists and runs in production. Restore each live one, adapted to today's API, and list the rest with the removed code that made them dead.
10. **A Core restart during a running attempt.** `close()` does not wait for an attempt still running (t1124's durability report says what one does at close today). Make a restart never leave a lasting act's outcome unrecorded: close waits for the attempt to reach a durable point, or stops it safely with what it did recorded, so the next run neither repeats a landed act nor loses its result. Test it with a held write.
11. **Orphaned Lab code:** delete `packages/test-runner/src/recovery-matrix/` and `src/recorded-attempt-replay/removed-commands.ts` with its export, plus `modelResetOnly` in `run-scenario.ts` and the comment in `coordinator.ts`.
12. **Small items:**
   - the duplicate of `automationStudioAnswerFirstEndsWithoutModel` (`judgeMayBeAsked`);
   - `docs/fluxnodes/reference/options.md` gains `recordings` and `offlineEngine`;
   - the `standing` principal kind and `apps/web/src/server/connect/key-principal-authority.ts:9` are removed if dead.

**Partition** by file, about six workers, Opus for 3, 4, 6 and 7. Check first that no file is changed in another live tree (none other is live today; t1109 holds uncommitted edits in its own lane only).

**Acceptance** (quote each command and its output):
- the tests in every changed directory, in both groups;
- every changed package's `check`;
- the domain check and the extension check;
- both structure audits;
- the provider-free FluxNode lanes t1114 measured, re-run with model-call counts unchanged or lower.

**Report** to `docs/working/fluxnode-only-plan/reports/t1125-supervisor.md`, workers to `reports/t1125/<label>.md`. Do not commit. End with the return contract.
