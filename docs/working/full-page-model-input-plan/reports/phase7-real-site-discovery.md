# Phase 7 real-site discovery

Outcome: Done (read-only design evidence; no real-site acceptance).

## Existing seams and blockers

- `scripts/lab/run-lab.mjs:69` calls `scenario-guard/lab-scenario-refusal.mjs` before builds, ledger or provider setup. `ONE_SCENARIO` unconditionally applies the ten-scenario guard to `attempt`, `run`, `interactive` and replay/provider-free commands.
- `packages/test-runner/src/cli.ts:42`, `attempt-lane/live/run-attempt-command.ts:164` and `attempt-lane/run-attempt-series.ts` independently assert the same ten-scenario admission. Relaxing the launcher alone cannot admit a real task. Keep these checks for existing fixture commands and deterministic CI.
- `packages/test-runner/src/commands.ts` accepts `attempt <scenario> --task <id>` only. The current attempt adapter loads scenario manifests, fixture workflow/oracle, reset/variant controls and a local scenario server. Its comments saying “real site” mean a browser-rendered fixture, not an arbitrary reviewed HTTPS task.
- `packages/real-site-policy/src/{policy,cli}.ts` already validates exact HTTPS origin/path allowlists, read-only methods/actions, current operational review and private artifact policy. `node packages/real-site-policy/dist/cli.js <policy.json>` evaluates policy only; it launches nothing. `docs/architecture/testing-facility.md` explicitly says no real-site executor is connected.
- Existing safe actions exclude typing/clicking/submitting. Eldorado site search may need query controls: establish actual safe read/search behavior and authorize it narrowly in the new adapter/policy rather than allow arbitrary writes or silently skip the requested search. No network inspection was performed here.

## Authored task evidence and missing inputs

`docs/working/language-driven-flow-loop-plan/debugs/manual-eldorado-osrs-2026-11-27.md:4` records: “Go to eldorado.gg. Go to OSRS accounts. Search for mining accounts. Make a flow that returns all mining accounts where mining lvl is > 30 and return a list of up to 10 pages of results ... just use regex text search if you can in processing layer.”

This supplies the site, search, strict level threshold and page bound. Preserve those conditions; regex is permitted, not a reason to replace the site search. The quote contains an ellipsis, so obtain a frozen complete instruction if verbatim task fidelity requires the omitted text. No authored real-task manifest or current reviewed Eldorado policy was located. Requested columns/order are not explicit in this excerpt; do not invent them as user requirements. No raw logs, captures, credentials or account state were read.

## Proposed bounded implementation, separate from existing capability

1. **Admission/task contract:** own `scripts/lab/{run-lab.mjs,scenario-guard/**}`, `packages/test-runner/src/{commands.ts,cli.ts}` and new `real-site/{task,admission}/**` with adjacent tests/barrels. Add an explicit `real-attempt --task-file <reviewed.json>` path. Require versioned task identity/instruction, reviewed exact scope, start behavior, expected nonempty read and review method. Reject arbitrary URL-as-scenario and malformed/expired review before builds/spend. Preserve all fixture command refusals/provider-free checks.
2. **Browser attempt adapter:** own new `packages/test-runner/src/real-site/{session,driver}/**`; compose the existing authenticated extension/Core topology, model authorizer, watcher and evidence ports. Add a real-site network adapter enforcing the reviewed origins/methods/subresources before navigation; never substitute the loopback fixture reset/seed/control oracle. New explicit query-control authority, if needed, belongs in `packages/real-site-policy/src/**` plus owning tests, not a generic write allowance. No Core web concepts are needed.
3. **Continuation/review:** own new `real-site/{review,series}/**`, narrow reusable ports in `attempt-lane/{driver,run-attempt-series,continuation}.ts` and live evidence adapters. Keep fixture behavior unchanged. Reuse consecutive saved-Flow digest/project/Flow identity proof, call-kind accounting and panel answer capture; report manual review as pending until a reviewer signs actual evidence. Author current architecture/launch docs with the implementation.

Use one isolated retained workspace, one thread/browser profile and the live lane's `lab-slots/slot-1` through `slot-4` claim. Attempt 1 starts the task once; attempts 2–4 use the state it left, without reseeding/navigation resets or replacing the user's account/profile. Existing `runAttemptSeries(...between:"as_left")` seeds only before attempt 1. `proveContinuation` checks task/project/consecutive ordinal, nonempty saved work, exact draft digest and saved Flow identity, and refuses blank exploration or another Flow.

## Nonempty answer and review proof

- Before paid acceptance, a provider-free browser path must establish that the actual requested search/pages contain matching records. Keep the reviewer’s dated source observations and full retained safe capture receipts; a metadata-only preview cannot prove positive matches. If no matches exist, the run cannot count as scraping acceptance; report that fact without weakening the threshold or fabricating rows.
- For a changing real site, review the captured scope at that run's time rather than a static seed oracle: verify every returned account against source identity/title/mining-level evidence, strict `>30`, inclusion across each loaded page up to the requested ten, duplicates/order only as requested, and any unvisited/inaccessible pages explicitly. The person-visible panel answer must agree with the verified private processed output. A claimed full-site total is unjustified.
- Record an explicit reviewer verdict, task/instruction digest, visited-page/read receipts, source/selected/answer counts, exceptions and artifact references. A run is pending/failed until that review is complete; “no fixture oracle” never means automatically passed.
- Reuse `attempt-lane/continuation.ts` and deterministic series evidence for all three later attempts: path `run_flow`, exact predecessor saved digest/Flow, zero model calls by **every** kind, and elapsed time. Interpretation/judge-only calls still violate the user's ideal zero-call criterion and must be reported, never averaged away.

## Commands, currency and artifacts

Existing fixture command (not a real-site launch): `pnpm lab attempt <scenario> --task <id> --authoring-mode answer-first --live-llm --llm-provider anthropic --llm-model <approved-Claude-model> --llm-max-cost-usd 5 --attempts 4`.

Proposed real command, unavailable today: `pnpm lab real-attempt --task-file <reviewed-task.json> --authoring-mode answer-first --live-llm --llm-provider anthropic --llm-model <approved-Claude-model> --llm-max-cost-usd 5 --attempts 4`. Register it in both the scenario/admission router and `WATCHED_COMMANDS`; never bypass guards or invoke the runner directly to evade them.

Existing read-only supervision commands: `pnpm lab watch --steps <run>/steps`, `pnpm lab watch --from-steps <run>/steps [--evidence <dir>]`, `pnpm lab inspect <run-id>`, `pnpm lab flow-chart <run-dir> --out <dir>`. Stop only the affected launch with `pnpm lab stop <instance>` if necessary. The launcher prints its alert file before execution; the launching agent watches that file and reviews an alert before deciding to stop. No unsupervised paid launch.

Both paired trees must contain latest dev and current Core/domain/extension outputs. The launcher already enforces ancestry, Core currency/build lease, source fingerprints, instance-owned outputs and a build lock. Preserve balance/relaunch/undebugged-failure/unchanged-source guards and per-build $5 default. Use Anthropic Claude from the existing secret resolver, with exact approved model recorded; no DeepSeek fallback or secret printing. Slots permit four live lanes and never share runtime state.

Review each completed model step's `request.json`/`response.json` and `meta.json`, tool `call.json`/`result.json`/`page.txt`, screenshot or explicit skip, panel answer DOM/picture and Flow chart. `recorded-attempt-replay/read-step-logs.ts` reads exact request/response files. Preserve existing secret screening; keep safe full model requests privately, not in public reports. Record provider/model, total calls split by kind, tokens, billed dollars, runtime and verdict in the central run/attempt bundle; `attempt-lane/live/paid-attempt-bundle.ts` supplies ledger accounting. UI review artifacts remain private (`run-scenario/ui-review/review-paths.ts`), never published with the bundle.

Validation: read-only `rg`, `Get-Content` of the named authored docs and launch/task/watcher/review source; no executable test, browser, Lab, provider or network probe for this discovery.
Not verified: real-site availability, matching accounts, current robots/terms/operational review, authenticated behavior, complete user text beyond the authored ellipsis, or real-site execution/zero-call acceptance.
