# Brief (worker): the Lab opens real sites, slim

**Goal.** `lab attempt` and its series run on a real website, with the Lab that exists: the extension's chat, live provider, run watcher, spend ledger, step files, continuation proof. The user (2026-11-28): "From now on I want all lab tests to be on real websites, properly reviewed". Today every launch entry refuses anything outside the ten scenarios. Smallest change that works: no policy language, no request relay, no extension or domain edits.

**Trees.** Work only in `C:/Users/osrs_/FluxStuff/fxwork/t1139-real-site-lab`. An older, unfinished and much larger attempt sits uncommitted in `fxwork/t1109-real-site-lab` (read only; never edit, stage or clean it). Reuse from it only the external-site parts of `packages/test-runner/src/{coordinator.ts,attempt-lane/live/attempt/session.ts,attempt-lane/continuation.ts}` and `scripts/lab/live-guards/live-launch.mjs` (read them with `git diff HEAD -- <file>` there). Leave out its review protocol, gateway relay, target and request scopes, host scope and evidence bridge.

**Build.**
1. A task file, JSON: `taskId` (lowercase words and hyphens), `instruction`, `startUrl` (https), `expect` (plain sentences a reviewer checks), `readOnly: true`. Tasks live in `packages/test-runner/real-site-tasks/*.json`. Write one: eldorado.gg, the user's OSRS task, taking its words from `docs/working/page-diff-delivery-plan.md`, `full-page-model-input-plan.md` and the t1109 report ("Eldorado instruction"); say in `expect` what the words leave open.
2. `lab real-attempt --task-file <file> [--attempts N] --live-llm ...` with the same options, guards, watcher, ledger and output as `lab attempt`, minus the fixture server, seed, reset, variant, oracle and scripted model. Reuse `run-attempt-command.ts` and `run-attempt-series.ts`; split shared parts out rather than copying. `--dry-run` validates and starts nothing.
3. The browser may reach the public web for this command only; loopback services other than this run's own Core, gateway and panel stay refused, and provider keys stay out of the browser. Every other command's network guard is unchanged (test it).
4. The scenario guard admits `real-attempt` with a valid task file and still refuses every other non-realistic start (tests for both).
5. The verdict is `needs_review`, never passed, and the run folder has one `review.md`: the instruction, `expect`, the chat's answer as shown, rows and columns, per attempt path, Flow, model calls, billed cost and time, the continuation proof, and links to each step's request and page view. Screenshots of the chat as the Lab takes them today.
6. `docs/architecture/testing-facility.md`: a short section.

**Rules.** Read only unless listed: `apps/extension/**`, `domain/**`, Core. `packages/test-runner/src` and `scripts/lab` are also edited by t1131, so keep edits narrow. Root causes, no caps or new limits. Never print or copy a key. Start no live run, browser, panel or Lab run; the lead does. Git is the lead's.

**Heavy steps.** One at a time, through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1139-<job> --need-gb <n> -- <command>`; if one waits long, keep waiting.

**Acceptance.** `packages/test-runner` typecheck; the tests beside what you changed plus `node --test "scripts/lab/**/tests/*.test.mjs"`; `node scripts/structure-audit.mjs`; `pnpm lab real-attempt --task-file <eldorado> --live-llm --llm-model claude-sonnet-5-5 --dry-run` prints the plan and starts nothing.

**Report** to `docs/working/full-page-model-input-plan/reports/t1139-real-site-lab.md`, ending with the exact launch command and the return contract.
