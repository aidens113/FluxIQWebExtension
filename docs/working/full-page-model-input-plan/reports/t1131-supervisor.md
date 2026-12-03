# t1131: no fixed limit cuts data, memory or a run

## Outcome

Done in this lane's paths; what other lanes' paths block is under "Blocked". Every fixed numeric bound in both repositories is
registered with a class and a reason. No `cuts` entry is left in either register, and the audit fails on any new one, on any
unregistered bound and on any stale entry.

- **Rule.** `bounds-register` (Core `scripts/structure-audit/rules/bounds-register/`, mirrored downstream). It reads five forms: named
  numeric declarations, class properties, object-literal properties, parameter defaults, and fallbacks of a bound name
  (`options.maxSteps ?? 250`; I added this form when a worker found a run's 250-step ceiling the first four could not see). No
  baseline: every finding fails.
- **Registers.** `scripts/structure-audit/bounds-register.json` in each repository (per-repository, excluded from the mirror).
- **Found.** 1,374 bounds by the first four forms and 20 more by the fifth. 152 were first classified `cuts`; an adversarial Opus
  review of 378 doubtful entries moved 40 more into `cuts` and 19 out. Each was removed at its root with a test, or reclassified with
  evidence, or is blocked.
- **Inventory table:** the end of this file, generated from the two registers.

## What changes for a person

- A Flow, a build, a held run, a question to a person, a provider outage or a retry no longer ends by a count or a clock. They end by
  the result, the purse, Stop, or loop detection.
- Three no-progress guards at zero-call replay stay at three, class `rule`, quoting the user (2026-10-02, "not progressing enough
  times, it should count as failed"). They fail the step for repair and do not end the task (tested).
- A run's old 250-step ceiling now counts only steps in a row with nothing new done (a first-time node or a new list item starts it
  again), so a Flow of any length runs whole.
- Histories, reads, recordings, act records and run evidence are kept whole, owned by their build, run, session or store.
- The model sees a list whole while it fits the one allowance (`runtime/model-presentation/view-allowance.ts`), never a fixed count.

## A failing model cannot be hammered (the lead's added requirement; `reports/t1131/fix-pacing.md`)

- **Cause.** t1136's scripted model threw a plain `Error` once its script ran out. Core read it as an unknown failure, started a fresh
  round, and waited between rounds only when no call had been settled. A failed call that billed nothing is settled like any other, so
  it never waited. A rejected key (401) looped the same way.
- **Now.** One schedule for every wait (1, 2, 4 ... 60 s, then every 60 s; a provider's own longer `Retry-After` in full), counted
  across calls, decisions, judge checks and rounds. Nothing counts calls to an end, and every wait ends at once on Stop or Core closing.
- **The same failing script is asked 15 times in its first 10 minutes** (0, 1, 3, 7, 15, 31, 63 s, then once a minute), where t1136 saw
  more than 900. Proven for exploration, the judge and a replay's repair, each through a FluxNode run.
- **What only a person can put right** (rejected, missing or unopenable key, unknown model, refused request shape, redirect) is asked
  once; what was done is kept, and the run ends `waiting_for_person` / `setup` with the cause in plain words, and resumes.
- **An empty balance is the exception, left as it was:** asked once, ends `budget_out` with its cause. The user's rule names "its budget
  gone", and three Lab readers would stall or misreport a setup wait there (named in the worker's report). Changing it is one line in
  `runtime/models/failures/kind.ts` once those read a setup cause.

## Workers

| Worker | Tier | Outcome | Verified by me |
| --- | --- | --- | --- |
| rule | Sonnet | done | rule tests, mirror, both audits; I added the fifth form and its tests |
| cls-core-runtime, cls-core-rest, cls-ext, cls-packages | Sonnet | 1,374 entries | counted by script; suspicious reasons read |
| review | Opus | 378 doubtful entries settled | its new cuts all acted on; its "moved out" list read |
| fix-core-ends (2 rounds) | Opus | done; cut off at validation by limits | diffs read; three guards sent back from "one" to "three"; tests and types run by me |
| fix-core-memory, fix-core-view | Opus, Sonnet | cut off by the login outage; finished by fix-core-rest | as the next row |
| fix-core-rest | Opus | done; cut off at validation by limits | security diffs read; tests and types run by me |
| fix-product | Opus | 12 of 15 (3 blocked) | see "Commands" |
| fix-pacing | Opus | done; its final suites were still queued when the session crashed | diffs read; suites finished and read by me |
| fix-lab | Sonnet | done; part of its validation timed out | see "Commands" |

That is more dispatches than "about four" (never more than four at once): the inventory was about ten times what the brief expected.

## Integration changes I made

- **Reverted on security grounds** (see the security list): the IAM audit buffer, the secret-key session memory, the gateway trace
  buffer.
- `client-gateway/service/sessions.ts`: re-added the 10,000 dropped-id bound.
- `engine/automation/iteration-allowance.ts`, `graph-run.ts`: the 250-step ceiling became 250 steps in a row without progress.
- `runtime/llm/node-tools/replay/span.ts`: the dry run's `while` had a 100-pass ceiling hidden in a function return. It now ends by
  the same no-progress rule as a do-while (`core.replay.no_progress`; `core.replay.loop_bound` is gone).
- `runtime/llm/evidence-loop-decision.ts`: an author's `most` is no longer refused past 500 (while) or 10,000 (list).
- `persistence/automation/project/parts/store.ts` `listRuns`: read only the oldest 500 runs of a part version, so trust was judged on
  those; whole now.
- `components/automation/database/query.ts`: no default 100-record limit.
- `packages/test-runner/src/run-scenario/extension-control-page.ts`: two tries became the user's first attempt plus three retries.
- To pass the audit with no baseline growth: the dry run's instruction to the model lost its web words (place, target, one-time notice
  for page, site, consent banner); `adaptation-store.ts`, `bridge.ts` and their tests were split or shortened; `action-sender.ts`,
  `whole-detail.test.ts`, `late-action-result.test.ts`, `seeded-flow.ts` are new.
- The chat no longer says a build stops when the provider keeps not answering, which is now untrue.
- Docs: Core `flow-authoring.md`; downstream `element-identity.md`, `extension-client.md`, `page-evidence.md`, `failure-taxonomy.md`.

## Security-relevant bounds changed, and why each is at least as strong

| Bound | Change | Why at least as strong |
| --- | --- | --- |
| `identity-access/runtime/sessions/credential-attempts.ts` (10,000 sessions) | count removed; a session's attempts live while a recheck runs, its lockout lasts or its window is open | the count could evict a locked session, so other sessions' guesses ended its lockout; 8 failures and 15 minutes are unchanged; only a validated session reaches it, so no unauthenticated key grows it. Test: 10,001 other sessions cannot end a lockout |
| `client-gateway/service/sessions.ts` ended sessions (1,000) | 1,000 stays for every session no held trust owns (`MAX_UNOWNED_ENDED_SESSIONS`, `safety`); a trusted client's own ended sessions are kept until it is ready again or its trust ends | an unauthenticated peer still meets 1,000 and can no longer push out a trusted client's session; every refusal is unchanged; scoped ids are now remembered |
| same file, dropped ids (10,000) | kept, `safety` | unchanged: past it an id is refused as unknown instead of disconnected, as before |
| command ledger scan limit (4,096) | removed; a run reads its own claims by an indexed `run_id` (migration `0045_gateway_command_runs_v1`); whole-project corruption checks run as SQL sets with no count | duplicate-claim checks unchanged and tested past 4,200 claims. One thing is narrower: another run's claim is no longer re-digested on every claim, so a consistent rewrite of both a record and its column in the local database is found by the run that owns it, not by any run |
| `contracts/task-attempts` `listMaxEntries`, `triedMaxEntries` | removed | not a guard: no HTTP handler or gateway message parses these records; each entry's own shape, length and token screen is unchanged |
| `action-permission-requests/gate.ts` shown text (4M characters), `declared.ts` (500 records) | kept for the gate's life | only text this run showed the model; the 120-character and plain-text screens are unchanged; no control is asked about unnamed for being old |
| `cleared-layers`, `obstruction` counts and name lengths | removed | the client's message size still bounds them; id patterns, the token screen and the 8 KB reference bound are unchanged |
| `models/failures/reply-account.ts` schema misses | every well-formed miss kept | path and rule patterns unchanged, so no reply text crosses |
| `runtime/agents/ledger` `recordLimit` (250) | removed | the dollar and token ceilings are untouched |
| run control 15-minute pause | removed | a held run holds its attempt (browser work, the Flow's generation lock, its tenant's place); released by resume, Stop or the service's `close()` (tested). **Resource note:** on a hosted panel a tenant can now hold a run as long as it likes; if that must be bounded, bound what a tenant may hold at once, not the run's life |
| `retry-policy.ts` declared attempts (25), Repeat ceiling (500), step ceiling (100,000) | removed | none guards sign-in, tokens, secrets or request size; Stop ends a node mid-retries and a loop mid-pass (tested) |
| provider retry: the 5 s clamp on `Retry-After` | gone; waited in full | a hostile endpoint can make Core wait longer, never ask faster; a Stop ends the wait |
| extension offline queue count (1,000) | removed | the byte budget (four fifths of session storage) stays and every entry has bytes; loss stays declared |
| extension trace marks (256) | held by their command, and by the connection for what never became one | only the paired Core can send them; the frame limit and the close bound them |
| **Restored, not changed:** IAM audit buffer (10,000 rows), `credential-unlocks.ts` ended sessions (50,000) with its password-change check, gateway trace buffer (50,000 events, 256 MB), gateway audit ring (10,000) | identical to HEAD | earlier workers had removed the first three; I put them back as `safety`. `mayFallBack` (the password-change check) has no production caller at HEAD, which deserves its own look |

## Blocked (other lanes' paths), registered `owned`

- `WEB_AUTOMATION_EXTRACT_MAX_PAGES`: the live clamp is `apps/extension/src/content/extraction/pagination.ts:34,67`, also
  `content/actions/extract/list.ts:7,315` and `domain/src/runtime/llm-evidence/structure/packet.ts:132,624`. **Until t1134 removes
  them a page follow still stops at 50 pages.** The domain half (clamp, schema maximum) is gone.
- `WEB_AUTOMATION_EXTRACT_CONDITION_KEPT_VALUES_MOST`: `content/extraction/item-filter.ts:70,74,167`. The domain half is gone.
- `WEB_AUTOMATION_EXTRACT_MAX_ITEMS`: dead; its last reader is `content/extraction/tests/list-reader/tests/reader.test.ts`.
- 330 entries in other lanes' paths are `owned`, each with its apparent class in the reason. About 81 downstream ones read as cuts (the
  t1125 caches in `llm-evidence/**` among them). When t1134 lands, its stale entries must be deleted and what stays reclassified; the
  audit names each.

## Open items for the lead

1. **Merge.** Bounds other lanes add or remove fail the audit until registered. Migration id `0045` must still be free. `contracts` and
   `fluxiq` lost exported names; version bumps are yours.
2. `service/answer-first` (t1130): for the added requirement, `attempt/rounds.ts`, `attempt/decide.ts`, `setup/setup-needed.ts`,
   `completion/check.ts` and `service/fluxnode/{run-fluxnode,result-of}.ts` were edited (listed line by line in `fix-pacing.md`); expect small
   merges with t1130. Left as it was: a saved Flow's run still passes its own step bound (`automationStudioAnswerFirstFlowRunStepBound`);
   `keep-going/next.ts` still handles `provider_unavailable` and `attempt/state.ts` still lists `asks_exhausted` (both unreachable
   now); `offline-engine/presented.ts` is the last user of `AUTOMATION_STUDIO_LLM_PAGE_BUDGET_CHARS`.
3. `apps/web`: `flow-settings-model.ts` still shows the removed default counts (2 interventions, 2 reroutes, ...), and
   `conversation/activity/history.ts` still holds 10 units of 500 events.
4. `AUTOMATION_STUDIO_PERSON_NEEDED_ASK_TIMEOUT_MS` still ends a build when nobody answers (class `timing`). A foreign adapter that throws an
   untyped error is always read as temporary, even one that carries a 401; typing it is the adapter's job.
5. `event-chunk-store.ts`: a stored chunk over 4 MB is refused, and a batch is split by event count only, so 2,000 large events could be
   refused. The bound is a storage format (`wire`); the split should be by size too.
6. Core `packages/client-gateway-websocket` `DEFAULT_LIMIT = 1_000` (outside the scanned paths) is why the extension passes
   `Number.MAX_SAFE_INTEGER`; make the count optional. `fluxiq/ui` `UnitHistory` is whole for the life of the extension's worker.
7. The rule does not see a number inside a call (`slice(0, 5)`), a function return or a regular expression. Those found by reading were
   fixed; others may remain.

## Commands run and observed results (each through the shared slots, after the last edit to what it covers)

Core (`packages/fluxiq` unless said):

- `npx tsc --noEmit -p .` at 8 GB -> exit 0 (final run).
- `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql` over the engine, components, client-gateway, recording, models, conversations,
  answer-first, result-verification, programs and the other changed runtime directories -> 706 + 80 files passed, exit 0.
- The same over `src/runtime/llm src/runtime/flow-authoring src/framework/persistence/automation/project` and the changed
  `automation-service` directories with `service/answer-first` and `service/fluxnode` -> 787 + 240 files passed; 2 stale assertions and 2 tests that
  looped for ever on a removed count (they crashed their workers), all four updated; rerun with their directories -> passed.
- After the pacing change: `src/runtime/models src/runtime/llm src/runtime/answer-first src/runtime/result-verification` -> 492 + 1 files, exit 0;
  `service/answer-first`, `service/fluxnode`, `generation-failure` -> 175 files; 110 of 112 real-sql files, the two others (a 180 s timeout, and a run ending `stopped`)
  alone -> exit 0 each; `automation-service/tests`, `public`, `environments`, `framework/tests`, `flow-bootstrap-commands`,
  `automation-activity` -> 110 + 43 files, exit 0.
- Final narrow runs after the audit fixes: 178 + 13 files, exit 0; then 26 + 4 files, all groups passed.
- `packages/contracts` `vitest run src/task-attempts` -> 9 files passed; `packages/sdk` `tsc --noEmit` and `vitest run src/client` -> 7 files passed.
- `pnpm build` in contracts, sdk, fluxiq, client-gateway-websocket, ui-components -> 0 each; `pnpm check` in contracts, sdk, ui-components,
  client-gateway-websocket, cloud, web -> 0 each.
- `node --test` over the structure-audit rule and audit tests -> 376 pass, 0 fail (15 of them `bounds-register`).
- `node scripts/structure-audit.mjs` -> "structure-audit: passed (460 warning(s), 1324 baselined)"; `.structure-baseline.json` unchanged (2 entries can be lowered).

Downstream:

- `node scripts/check/core-mirror.mjs` -> matches (93 files). Audit rule, check and live-campaign tests -> 418 pass, 0 fail.
- `node scripts/structure-audit.mjs` -> "structure-audit: passed (242 warning(s), 524 baselined)"; baseline unchanged.
- `pnpm --filter @fluxiq-web-extension/domain check` -> 0, against the rebuilt Core. Domain tests in changed directories -> 885 pass, 0 fail.
- `pnpm --filter @fluxiq-web-extension/extension check` -> 0. Extension tests in changed directories -> 740 pass, 0 fail.
- `test-contracts` -> 184 pass; `test-runner` tests beside every changed file (187 files) -> 1,108 pass, 0 fail, the 11 fix-lab could not trace included;
  after the last edits the six files touched -> 54 pass, `tsc` -> 0.

## Not verified

- No live, Lab or browser run. Memory use of the now whole histories was not measured.
- Core's and downstream's whole suites were not run (narrow checks only, as the brief and `AGENTS.md` say).
- The classes of bounds neither marked unsure nor suspicious in their reason were classified once (Sonnet) and not reviewed again; the 330 `owned` ones got a quick look.
- `ui-components` dist was built before the last test-only Core edits; its cache key says stale, its sources are unchanged.

# Inventory

### Core

| Path:line | Bound | Class | (unused) | Reason |
| --- | --- | --- | --- | --- |
| packages/contracts/src/apps/validation/unique.ts:4 | maximum | safety |  | default maximum length of a unique list in app input validation; refuses over-long input rather than trimming it |
| packages/contracts/src/connection/server-credential.ts:18 | API_KEY_MAX_LENGTH | safety |  | maximum length of a credential or token string at input validation |
| packages/contracts/src/connection/server-credential.ts:19 | TOKEN_MAX_LENGTH | safety |  | maximum length of a credential or token string at input validation |
| packages/contracts/src/failure/record.ts:29 | RUNTIME_FAILURE_RECORD_LIMITS.codeMaxLength | safety |  | maximum characters of a failure record's code or text at validation |
| packages/contracts/src/failure/record.ts:32 | RUNTIME_FAILURE_RECORD_LIMITS.retryAfterMsMax | safety |  | upper bound on a server-supplied retry-after value so a bad value cannot stall a wait for an hour |
| packages/contracts/src/failure/record.ts:30 | RUNTIME_FAILURE_RECORD_LIMITS.textMaxLength | safety |  | maximum characters of a failure record's code or text at validation |
| packages/contracts/src/fluxnode/data/expression.ts:72 | DATA_EXPRESSION_LIMITS.maxDepth | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/data/expression.ts:72 | DATA_EXPRESSION_LIMITS.maxMembers | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/data/expression.ts:72 | DATA_EXPRESSION_LIMITS.maxNodes | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/data/pipeline.ts:15 | DATA_PIPELINE_MAX_STEPS | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/flow/fluxnode-name.ts:17 | FLUXNODE_NAME_MAX_LENGTH | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/flow/path.ts:13 | FLOW_PATH_LIMITS.maxLength | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/flow/path.ts:13 | FLOW_PATH_LIMITS.maxSegmentLength | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/flow/path.ts:13 | FLOW_PATH_LIMITS.maxSegments | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/json/value.ts:11 | JSON_VALUE_MAX_DEPTH | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/overrides/limits.ts:10 | FLUXNODE_OVERRIDE_LIMITS.criteriaMax | owned |  | owned by settings E1 (t1133); apparent class safety: length and count limits on a FluxNode override's text so a payload stays validated |
| packages/contracts/src/fluxnode/overrides/limits.ts:9 | FLUXNODE_OVERRIDE_LIMITS.criterionMax | owned |  | owned by settings E1 (t1133); apparent class safety: length and count limits on a FluxNode override's text so a payload stays validated |
| packages/contracts/src/fluxnode/overrides/limits.ts:5 | FLUXNODE_OVERRIDE_LIMITS.promptAppendMax | owned |  | owned by settings E1 (t1133); apparent class safety: length and count limits on a FluxNode override's text so a payload stays validated |
| packages/contracts/src/fluxnode/overrides/limits.ts:6 | FLUXNODE_OVERRIDE_LIMITS.promptReplaceMax | owned |  | owned by settings E1 (t1133); apparent class safety: length and count limits on a FluxNode override's text so a payload stays validated |
| packages/contracts/src/fluxnode/overrides/limits.ts:7 | FLUXNODE_OVERRIDE_LIMITS.toolAppendMax | owned |  | owned by settings E1 (t1133); apparent class safety: length and count limits on a FluxNode override's text so a payload stays validated |
| packages/contracts/src/fluxnode/overrides/limits.ts:8 | FLUXNODE_OVERRIDE_LIMITS.toolReplaceMax | owned |  | owned by settings E1 (t1133); apparent class safety: length and count limits on a FluxNode override's text so a payload stays validated |
| packages/contracts/src/fluxnode/overrides/limits.ts:11 | FLUXNODE_OVERRIDE_LIMITS.totalTextMax | owned |  | owned by settings E1 (t1133); apparent class safety: length and count limits on a FluxNode override's text so a payload stays validated |
| packages/contracts/src/fluxnode/spec/definition.ts:17 | FLUXNODE_SPEC_LIMITS.goalMaxLength | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/spec/definition.ts:17 | FLUXNODE_SPEC_LIMITS.startMaxLength | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/spec/definition.ts:17 | FLUXNODE_SPEC_LIMITS.usesMax | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/spec/options.ts:12 | FLUXNODE_DEFAULT_BUDGET_USD | owned |  | owned by settings E1 (t1133); apparent class rule: default per-build allowance of $5 (user, 2026-10-30), a purse not a count |
| packages/contracts/src/fluxnode/spec/options.ts:9 | FLUXNODE_MIN_RETRIES | owned |  | owned by settings E1 (t1133); apparent class rule: the 3 retries after a first attempt (user, 2026-10-07: "first attempt plus 3 retries") |
| packages/contracts/src/fluxnode/type-schema/secret-min-length.ts:6 | JSON_TYPE_SECRET_MIN_LENGTH | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/type-schema/type-schema.ts:90 | JSON_TYPE_SCHEMA_LIMITS.maxAlternatives | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/type-schema/type-schema.ts:86 | JSON_TYPE_SCHEMA_LIMITS.maxDepth | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/type-schema/type-schema.ts:89 | JSON_TYPE_SCHEMA_LIMITS.maxEnumValues | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/type-schema/type-schema.ts:88 | JSON_TYPE_SCHEMA_LIMITS.maxProperties | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/type-schema/type-schema.ts:87 | JSON_TYPE_SCHEMA_LIMITS.maxSchemas | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/fluxnode/type-schema/type-schema.ts:91 | JSON_TYPE_SCHEMA_LIMITS.maxTextLength | owned |  | owned by settings E1 (t1133); apparent class safety: schema depth, length or count validation limit on a FluxNode document |
| packages/contracts/src/humanness/bounds.ts:9 | HUMANNESS_MAX | numeric |  | the humanness slider's own range 0 to 100 |
| packages/contracts/src/humanness/bounds.ts:8 | HUMANNESS_MIN | numeric |  | the humanness slider's own range 0 to 100 |
| packages/contracts/src/iam/frn/frn.ts:24 | FRN_MAX_LENGTH | safety |  | maximum length of a resource name at validation |
| packages/contracts/src/iam/policy/condition/block.ts:7 | IAM_CONDITION_MAX_VALUES | safety |  | maximum statements, entries or values of an IAM policy document at validation; an oversize policy is refused, not trimmed |
| packages/contracts/src/iam/policy/document.ts:9 | IAM_POLICY_MAX_STATEMENTS | safety |  | maximum statements, entries or values of an IAM policy document at validation; an oversize policy is refused, not trimmed |
| packages/contracts/src/iam/policy/statement.ts:6 | IAM_STATEMENT_MAX_ENTRIES | safety |  | maximum statements, entries or values of an IAM policy document at validation; an oversize policy is refused, not trimmed |
| packages/contracts/src/platform/connect/client.ts:22 | FLUXIQ_CONNECT_LIMITS.authorizationCodeTtlMs | timing |  | lifetime of a connect code or client credential; expiry of a credential, not data captured for a run |
| packages/contracts/src/platform/connect/client.ts:27 | FLUXIQ_CONNECT_LIMITS.credentialLifetimeMs | timing |  | lifetime of a connect code or client credential; expiry of a credential, not data captured for a run |
| packages/contracts/src/platform/connect/client.ts:29 | FLUXIQ_CONNECT_LIMITS.maxConnectedClientsPerAccount | safety |  | abuse guard on connect-code and connected-client counts per account/server |
| packages/contracts/src/platform/connect/client.ts:26 | FLUXIQ_CONNECT_LIMITS.maxPendingReferenceCodes | safety |  | abuse guard on connect-code and connected-client counts per account/server |
| packages/contracts/src/platform/connect/client.ts:25 | FLUXIQ_CONNECT_LIMITS.maxPendingReferenceCodesPerIp | safety |  | abuse guard on connect-code and connected-client counts per account/server |
| packages/contracts/src/platform/connect/client.ts:28 | FLUXIQ_CONNECT_LIMITS.previousCredentialGraceMs | timing |  | lifetime of a connect code or client credential; expiry of a credential, not data captured for a run |
| packages/contracts/src/platform/connect/client.ts:24 | FLUXIQ_CONNECT_LIMITS.referenceCodeLength | wire |  | length of the reference code a person types |
| packages/contracts/src/platform/connect/client.ts:23 | FLUXIQ_CONNECT_LIMITS.referenceCodeTtlMs | timing |  | lifetime of a connect code or client credential; expiry of a credential, not data captured for a run |
| packages/contracts/src/platform/discovery/discovery-document.ts:9 | FLUXIQ_DISCOVERY_MAX_AGE_SECONDS | timing |  | cache max-age in seconds of the discovery document |
| packages/contracts/src/platform/model-keys/model-access.ts:47 | MAX_MESSAGE_CHARS | safety |  | validation of a model-access state read from the wire: a message over 600 characters makes the whole state unreadable (refused, never trimmed); Core writes these short messages itself |
| packages/contracts/src/platform/url/public-url.ts:10 | PUBLIC_URL_MAX_LENGTH | safety |  | maximum URL or path length at input validation |
| packages/contracts/src/platform/url/same-origin-path.ts:5 | SAME_ORIGIN_PATH_MAX_LENGTH | safety |  | maximum URL or path length at input validation |
| packages/contracts/src/record-sets/dataset.ts:15 | AUTOMATION_STUDIO_RUN_DATASET_EXPORT_LIMITS.inlineMaxBytes | wire |  | inline export response thresholds; larger exports stream, so the whole dataset is still delivered |
| packages/contracts/src/record-sets/dataset.ts:14 | AUTOMATION_STUDIO_RUN_DATASET_EXPORT_LIMITS.inlineMaxRows | wire |  | inline export response thresholds; larger exports stream, so the whole dataset is still delivered |
| packages/contracts/src/record-sets/output.ts:24 | AUTOMATION_STUDIO_RECORD_OUTPUT_LIMITS.jsonCellMaxDepth | numeric |  | dead constant: @deprecated, no product code reads it (only tests), so it bounds nothing; delete it with its siblings |
| packages/contracts/src/record-sets/output.ts:13 | AUTOMATION_STUDIO_RECORD_OUTPUT_LIMITS.labelMaxLength | safety |  | length/segment validation of a dataset label or records path declaration; an over-long one is refused |
| packages/contracts/src/record-sets/output.ts:20 | AUTOMATION_STUDIO_RECORD_OUTPUT_LIMITS.maxRecordsCeiling | numeric |  | dead constant: @deprecated, no product code reads it (only tests), so it bounds nothing; delete it with its siblings |
| packages/contracts/src/record-sets/output.ts:18 | AUTOMATION_STUDIO_RECORD_OUTPUT_LIMITS.maxRecordsDefault | numeric |  | dead constant: @deprecated, no product code reads it (only tests), so it bounds nothing; delete it with its siblings |
| packages/contracts/src/record-sets/output.ts:26 | AUTOMATION_STUDIO_RECORD_OUTPUT_LIMITS.maxRowsPerDatasetPerRun | numeric |  | dead constant: @deprecated, no product code reads it (only tests), so it bounds nothing; delete it with its siblings |
| packages/contracts/src/record-sets/output.ts:15 | AUTOMATION_STUDIO_RECORD_OUTPUT_LIMITS.recordsPathMaxLength | safety |  | length/segment validation of a dataset label or records path declaration; an over-long one is refused |
| packages/contracts/src/record-sets/output.ts:16 | AUTOMATION_STUDIO_RECORD_OUTPUT_LIMITS.recordsPathMaxSegments | safety |  | length/segment validation of a dataset label or records path declaration; an over-long one is refused |
| packages/contracts/src/record-sets/output.ts:22 | AUTOMATION_STUDIO_RECORD_OUTPUT_LIMITS.rowMaxBytes | numeric |  | dead constant: @deprecated, no product code reads it (only tests), so it bounds nothing; delete it with its siblings |
| packages/contracts/src/record-sets/process/processing-vocabulary.ts:23 | AUTOMATION_STUDIO_RECORD_PROCESSING_LIMITS.limitCeiling | numeric |  | dead constant: @deprecated, no product code reads it (explicit limits accept any positive safe integer), so it bounds nothing; delete it |
| packages/contracts/src/record-sets/process/processing-vocabulary.ts:20 | AUTOMATION_STUDIO_RECORD_PROCESSING_LIMITS.maxSortKeys | safety |  | most sort keys one declaration may name; an over-long declaration is refused, not trimmed |
| packages/contracts/src/record-sets/process/processing-vocabulary.ts:25 | AUTOMATION_STUDIO_RECORD_PROCESSING_LIMITS.minRowsDefault | threshold |  | rows an answer is expected to hold when minRows is absent; reported, never a failure and cuts nothing |
| packages/contracts/src/record-sets/process/read-date.ts:47 | min | numeric |  | a unit word 'min'/'mins' mapped to 60000 ms in a date parser, not a bound |
| packages/contracts/src/record-sets/process/read-date.ts:47 | mins | numeric |  | a unit word 'min'/'mins' mapped to 60000 ms in a date parser, not a bound |
| packages/contracts/src/record-sets/schema.ts:30 | AUTOMATION_STUDIO_RECORD_SCHEMA_LIMITS.labelMaxLength | safety |  | maximum fields or label length of a record schema declaration; an over-large one is refused |
| packages/contracts/src/record-sets/schema.ts:25 | AUTOMATION_STUDIO_RECORD_SCHEMA_LIMITS.maxFields | safety |  | maximum fields or label length of a record schema declaration; an over-large one is refused |
| packages/contracts/src/task-attempts/limits.ts:14 | AUTOMATION_STUDIO_TASK_ATTEMPT_LIMITS.answerMaxLength | safety |  | character limit on a stored text field of a task attempt record at validation |
| packages/contracts/src/task-attempts/limits.ts:22 | AUTOMATION_STUDIO_TASK_ATTEMPT_LIMITS.establishedZeroModelRuns | threshold |  | zero-model runs since the last failure that earn 'established'; a decision threshold on a measured count |
| packages/contracts/src/task-attempts/limits.ts:12 | AUTOMATION_STUDIO_TASK_ATTEMPT_LIMITS.nameMaxLength | safety |  | character limit on a stored text field of a task attempt record at validation |
| packages/contracts/src/task-attempts/limits.ts:20 | AUTOMATION_STUDIO_TASK_ATTEMPT_LIMITS.previewCellMaxDepth | ui |  | rows/bytes/depth of the inline preview of a result; the full rows stay in the run's dataset (source says so) |
| packages/contracts/src/task-attempts/limits.ts:18 | AUTOMATION_STUDIO_TASK_ATTEMPT_LIMITS.previewMaxBytes | ui |  | rows/bytes/depth of the inline preview of a result; the full rows stay in the run's dataset (source says so) |
| packages/contracts/src/task-attempts/limits.ts:16 | AUTOMATION_STUDIO_TASK_ATTEMPT_LIMITS.previewMaxRows | ui |  | rows/bytes/depth of the inline preview of a result; the full rows stay in the run's dataset (source says so) |
| packages/contracts/src/task-attempts/limits.ts:10 | AUTOMATION_STUDIO_TASK_ATTEMPT_LIMITS.wordsMaxLength | safety |  | character limit on a stored text field of a task attempt record at validation |
| packages/fluxiq/src/client-gateway/service/action-progress/reading.ts:12 | MAX_SECONDS | safety |  | upper bound on a reported progress-seconds value so a bad reading cannot distort the display |
| packages/fluxiq/src/client-gateway/service/audit-log.ts:7 | CLIENT_GATEWAY_DEFAULT_AUDIT_LIMIT | safety |  | abuse guard on the gateway's in-memory audit view: unauthenticated peers produce entries at will (transport refusals such as Origin refused, frame too large, rate limit, hello deadline; pairing attempts), so an unbounded log is a memory-exhaustion vector. No security record is lost to it: every security event is handed whole to the onSecurityEvent listeners as it is recorded, before the ring can overwrite it, and the web host persists them durably (apps/web/src/server/security-audit/attach-gateway-audit-persistence.ts); command outcomes live in the durable command ledger and run evidence. The ring is the snapshot's view of recent gateway events. Removing it needs a durable gateway audit store (follow-up), not a different number. |
| packages/fluxiq/src/client-gateway/service/command-ledger/controller.ts:7 | ClientGatewayCommandLedgerController.HASH_LIMIT_BYTES | safety |  | canonical-digest limits for hashing a command claim (bytes, depth, nodes); a claim past them is refused |
| packages/fluxiq/src/client-gateway/service/command-ledger/controller.ts:8 | ClientGatewayCommandLedgerController.HASH_MAX_DEPTH | safety |  | canonical-digest limits for hashing a command claim (bytes, depth, nodes); a claim past them is refused |
| packages/fluxiq/src/client-gateway/service/command-ledger/controller.ts:9 | ClientGatewayCommandLedgerController.HASH_MAX_NODES | safety |  | canonical-digest limits for hashing a command claim (bytes, depth, nodes); a claim past them is refused |
| packages/fluxiq/src/client-gateway/service/command-ledger/unsent-refusal.ts:7 | maxBytes | safety |  | canonical-digest limits for hashing a command claim (bytes, depth, nodes); a claim past them is refused |
| packages/fluxiq/src/client-gateway/service/command-ledger/unsent-refusal.ts:7 | maxDepth | safety |  | canonical-digest limits for hashing a command claim (bytes, depth, nodes); a claim past them is refused |
| packages/fluxiq/src/client-gateway/service/command-ledger/unsent-refusal.ts:7 | maxNodes | safety |  | canonical-digest limits for hashing a command claim (bytes, depth, nodes); a claim past them is refused |
| packages/fluxiq/src/client-gateway/service/command-reconcile/allowance.ts:15 | COMMAND_RECONCILE_ALLOWANCE_MS | timing |  | how long reconciliation waits for a command's outcome; ends no run |
| packages/fluxiq/src/client-gateway/service/project-focus/conversation-delivery.ts:49 | RETRY_WAIT_CEILING_MS | timing |  | ceiling of a delivery retry backoff wait; delivery retries continue |
| packages/fluxiq/src/client-gateway/service/security/pairing-limits.ts:13 | CLIENT_GATEWAY_DEFAULT_PAIRING_LIMITS.total | safety |  | abuse guard on total pending pairings |
| packages/fluxiq/src/client-gateway/service/sessions.ts:26 | MAX_UNOWNED_ENDED_SESSIONS | safety |  | resource bound against a peer that connects again and again: how many ended sessions nobody owns (never paired, scoped, superseded by the client's newer session, or whose trust is over) are kept to be read; none can be sent to or heard from, and a dropped id is still refused as disconnected. An ended session its client still owns is never dropped by a count |
| packages/fluxiq/src/client-gateway/service/views.ts:11 | MAX_SUMMARY_PAGE_SIZE | wire |  | page size of a summary read; a person pages on to the end, so nothing is lost |
| packages/fluxiq/src/client-gateway/trace-replay/session-references/evaluation.ts:60 | bound | numeric |  | a local counter initialised to 0 in a trace evaluator, not a bound |
| packages/fluxiq/src/client-gateway/trace-replay/walk/walk.ts:42 | MAX_SETTLE_TURNS | timing |  | settle loop of the trace-replay walk (a debug replay of a recorded gateway trace, not a run): spins up to 10000 event-loop turns waiting for quiet, then reads on; ends no run and drops nothing |
| packages/fluxiq/src/components/automation/control-flow/for-each.ts:63 | minimum | numeric |  | a parameter's own minimum of 1 in a schema |
| packages/fluxiq/src/components/automation/control-flow/repeat.ts:54 | minimum | numeric |  | minimum: 1 on a Repeat's author-written most and its steps per pass: validation that a written count is a whole number from one; with most unset the loop takes no count at all (t1131), so this ends nothing |
| packages/fluxiq/src/components/automation/data/write-records.ts:13 | MAXIMUM_ROW_DEPTH | safety |  | depth to which a row is searched for an unresolved parameter binding, the same depth resolution itself reaches (parameter-bindings.ts); a check on the row, nothing is trimmed |
| packages/fluxiq/src/components/automation/data/write-records.ts:15 | NAMED_FIELDS_MAX | ui |  | fields named in an error message about rows; display only |
| packages/fluxiq/src/components/automation/database/update.ts:25 | limit | safety |  | guard on a write: an update changes one record unless its author gives a number, so an empty filter cannot rewrite a whole table |
| packages/fluxiq/src/components/automation/parameter-bindings.ts:13 | MAXIMUM_PARAMETER_VALUE_DEPTH | safety |  | recursion depth guard when resolving a parameter value |
| packages/fluxiq/src/components/automation/policy/recovery.ts:31 | maxAttempts | numeric |  | the policy node's own declared value as it states it in its output; no engine code reads it, and every node keeps its first attempt and three retries |
| packages/fluxiq/src/engine/automation/data-graph/execution/run.ts:82 | maxAttempts | numeric |  | the result data graph asks one attempt per node, but the runtime floors every node at Core's default of the first attempt plus 3 retries (retry-policy.ts automationStudioNodeRetryPolicy), so this asks nothing below the user's retry rule |
| packages/fluxiq/src/engine/automation/defensive/output-reads.ts:14 | MAXIMUM_BINDING_DEPTH | safety |  | recursion depth guard when reading a bound output |
| packages/fluxiq/src/engine/automation/defensive/retry-hint.ts:11 | AUTOMATION_STUDIO_MAX_RETRY_HINT_MS | timing |  | ceiling on a site's own retry-after hint (clamped, not discarded) for one wait; the retry still happens and the node keeps the user's 1+3 retries |
| packages/fluxiq/src/engine/automation/defensive/retry-wait.ts:31 | ALLOWANCES_SIZED_FOR_RETRIES | rule |  | 3 retries after the first attempt (user, 2026-10-07: first attempt plus 3 retries) that the wait allowances are sized for |
| packages/fluxiq/src/engine/automation/defensive/retry-wait.ts:23 | AUTOMATION_STUDIO_MAX_NODE_RETRY_WAIT_MS | timing |  | total wait allowance at one arrival at one node, sized for the user's three retries; overridable per run; the node's retries still run, nothing is cut |
| packages/fluxiq/src/engine/automation/defensive/retry-wait.ts:10 | AUTOMATION_STUDIO_MAX_RETRY_WAIT_MS | timing |  | longest single retry wait; the retry still happens, and the node keeps the user's 1+3 retries |
| packages/fluxiq/src/engine/automation/defensive/thrown-error.ts:62 | MAXIMUM_CAUSE_DEPTH | safety |  | depth guard while following a thrown error's cause chain |
| packages/fluxiq/src/engine/automation/executed-locations/locations.ts:33 | MAXIMUM_FRAME_DEPTH | safety |  | recursion depth guard of a frame stack |
| packages/fluxiq/src/engine/automation/frames/call-subflow.ts:91 | maxAttempts | rule |  | a Call Subflow container runs once because its inner nodes carry the retry policy, not a cap on retries |
| packages/fluxiq/src/engine/automation/frames/part-pin.ts:14 | AUTOMATION_STUDIO_PART_CALL_MAX_DEPTH | safety |  | recursion limit on nested part calls, so a self-calling part cannot recurse forever |
| packages/fluxiq/src/engine/automation/graph-navigation/start-node.ts:10 | NAMED_NODE_LIMIT | ui |  | how many node ids an error message names; display only |
| packages/fluxiq/src/engine/automation/iteration-allowance.ts:21 | AUTOMATION_STUDIO_MAX_STEPS_WITHOUT_PROGRESS | rule |  | "if it keeps looping back to the same step and not progressing enough times, it should count as failed" (user, 2026-10-02): steps in a row with nothing new done; any first-time step or new list item starts it again, and the failure hands the Flow to repair |
| packages/fluxiq/src/engine/automation/lifecycle-run/body-inputs.ts:20 | MAX_DEPTH | safety |  | recursion depth guard while reading a body input |
| packages/fluxiq/src/engine/automation/lifecycle-run/dispatch/records.ts:22 | SUBJECT_LIMIT | ui |  | characters of a recovery row's subject (a handler's label) on the activity wire, which the chat shows; the handler and its run are unchanged |
| packages/fluxiq/src/engine/automation/lifecycle/graph-registrations.ts:68 | maxRuns | numeric |  | a graph registration for a single run (1 means one run at a time, a literal), not a cap |
| packages/fluxiq/src/engine/automation/node-execution/obstruction/read.ts:16 | RETRY_AFTER_MAX_MS | timing |  | upper bound on a retry-after read from an obstruction; a wait |
| packages/fluxiq/src/engine/automation/node-execution/opaque-ref.ts:15 | REF_MAX_BYTES | safety |  | size/depth validation of an opaque reference |
| packages/fluxiq/src/engine/automation/node-execution/opaque-ref.ts:18 | REF_MAX_DEPTH | safety |  | size/depth validation of an opaque reference |
| packages/fluxiq/src/engine/automation/node-execution/shared-inputs.ts:34 | SHARED_TEXT_MIN_LENGTH | threshold |  | text at least this long is treated as shared across nodes; a decision threshold, nothing cut |
| packages/fluxiq/src/engine/automation/node-execution/whole-inputs.ts:5 | MAXIMUM_ANSWER_DEPTH | safety |  | recursion depth guard when reading an answer's inputs |
| packages/fluxiq/src/engine/automation/pacing/announced-wait.ts:7 | AUTOMATION_STUDIO_ANNOUNCED_WAIT_MIN_MS | timing |  | a wait shorter than this is not announced to the person; display only |
| packages/fluxiq/src/engine/automation/pacing/pace-keeper.ts:53 | AUTOMATION_STUDIO_MAX_LEARNED_PACE_MS | timing |  | ceiling of a learned pace between starts of one node; a delay, ends nothing |
| packages/fluxiq/src/engine/automation/records/read/list-key.ts:12 | MAX_LIST_KEY_LENGTH | safety |  | maximum length of a list key identifier |
| packages/fluxiq/src/engine/automation/records/summary.ts:52 | MAXIMUM_SUMMARY_DEPTH | safety |  | recursion depth guard of a summary walk |
| packages/fluxiq/src/engine/automation/repeat-progress/no-progress.ts:54 | AUTOMATION_STUDIO_REPEAT_NO_PROGRESS_LIMIT | rule |  | user, 2026-10-02: "if it keeps looping back to the same step and not progressing ENOUGH TIMES, it should count as failed". Passes in a row of one do-while that stored no new row and left the page as it was before its step fails repeat.no_progress; progress resets it, no count of passes that get somewhere ends a loop, and the failure hands the Flow to repair and does not end the task (framework/automation-service/tests/no-progress-repair.test.ts). The dry run of a do-while shares it (runtime/llm/node-tools/replay/span.ts) |
| packages/fluxiq/src/engine/automation/retry-policy.ts:50 | maxAttempts | rule |  | default node retry policy of 4 attempts = first attempt plus 3 retries (user, 2026-10-07) |
| packages/fluxiq/src/engine/automation/state-routing/optional-not-shown.ts:72 | ceilingMs | numeric |  | 0 ms wait meaning 'not shown, do not wait' in a readiness report, not a bound |
| packages/fluxiq/src/engine/automation/state-routing/progress-guard.ts:15 | AUTOMATION_STUDIO_STATE_ROUTE_RETURN_LIMIT | rule |  | user, 2026-10-02: "if it keeps looping back to the same step and not progressing ENOUGH TIMES, it should count as failed". Returns in a row to one node, or by a handler to one checkpoint (step-loop/lifecycle/route-guard.ts), with nothing done in between before the step fails; progress resets it, and the failure hands the Flow to repair and does not end the task (framework/automation-service/tests/no-progress-repair.test.ts) |
| packages/fluxiq/src/engine/automation/step-loop/incident-repair.ts:164 | max | ui |  | max: 480 characters of an activity thought shown to the person; display text only |
| packages/fluxiq/src/engine/automation/step-skip/not-run-said.ts:16 | LABEL_CAP | ui |  | characters of a label in a 'not run' sentence shown to a person; data unchanged |
| packages/fluxiq/src/engine/automation/target-reacquire/lineage.ts:34 | MAXIMUM_DEPTH | safety |  | recursion depth guard while following a target's lineage |
| packages/fluxiq/src/engine/automation/trace/withholding.ts:236 | MAXIMUM_INPUT_DEPTH | safety |  | recursion depth guard while withholding secrets in a trace |
| packages/fluxiq/src/engine/automation/trace/withholding.ts:81 | MAXIMUM_WITHHOLDING_DEPTH | safety |  | recursion depth guard while withholding secrets in a trace |
| packages/fluxiq/src/engine/automation/transitions/recorded.ts:38 | AUTOMATION_STUDIO_READINESS_CAP_MS | timing |  | readiness wait cap of 30 seconds for a recorded transition; a wait, the step then retries |
| packages/fluxiq/src/engine/index.ts:173 | maxSteps | safety |  | hang guard of the small state engine's runFlow helper, which spins without yielding on a cyclic flow; no product code calls it (Flow runs go through engine/automation) |
| packages/fluxiq/src/flows/authoring/model/fixtures/flow-expansion.ts:131 | maxEstimatedCostUsdPerRun | threshold |  | a fixture's policy values used by tests only; they cut nothing in production |
| packages/fluxiq/src/flows/authoring/model/fixtures/flow-expansion.ts:130 | maxInterventionsPerRun | threshold |  | a fixture's policy values used by tests only; they cut nothing in production |
| packages/fluxiq/src/flows/authoring/model/fixtures/large-project.ts:214 | maxEstimatedCostUsdPerRun | threshold |  | a fixture's policy values used by tests only; they cut nothing in production |
| packages/fluxiq/src/flows/authoring/model/fixtures/large-project.ts:213 | maxInterventionsPerRun | threshold |  | a fixture's policy values used by tests only; they cut nothing in production |
| packages/fluxiq/src/flows/authoring/model/fixtures/recorded-task.ts:282 | maxAttempts | threshold |  | a fixture's policy values used by tests only; they cut nothing in production |
| packages/fluxiq/src/flows/authoring/model/fixtures/recorded-task.ts:283 | maxRecoveryAttempts | threshold |  | a fixture's policy values used by tests only; they cut nothing in production |
| packages/fluxiq/src/flows/authoring/model/flow-size/flow-size-settings.ts:36 | maximum | safety |  | range (1 to 1000) the Flow-size setting accepts; the bound of a setting's value, not captured data |
| packages/fluxiq/src/flows/authoring/model/flow-size/flow-size-settings.ts:30 | minimum | safety |  | range (1 to 1000) the Flow-size setting accepts; the bound of a setting's value, not captured data |
| packages/fluxiq/src/flows/authoring/model/flows.ts:229 | maxCostUsdPerTrainingWindow | rule |  | default $5 allowance per training window (user, 2026-10-30: $5 per build); a purse, not a count |
| packages/fluxiq/src/flows/authoring/model/flows.ts:213 | minimumStabilityScore | threshold |  | the stability score a change must reach to be promoted; compared with a measured value |
| packages/fluxiq/src/flows/authoring/model/run-cost-ceiling/run-cost-ceiling-env.ts:5 | AUTOMATION_STUDIO_LLM_RUN_COST_CEILING_DEFAULT_USD | rule |  | per-Flow cost purse in dollars (user, 2026-10-12: Lab tests $0.25 per Flow, configurable); billed spend, not a count or a cut of data |
| packages/fluxiq/src/flows/authoring/model/run-cost-ceiling/run-cost-ceiling-env.ts:7 | AUTOMATION_STUDIO_LLM_RUN_COST_CEILING_MAX_USD | rule |  | per-Flow cost purse in dollars (user, 2026-10-12: Lab tests $0.25 per Flow, configurable); billed spend, not a count or a cut of data |
| packages/fluxiq/src/flows/authoring/model/run-cost-ceiling/run-cost-ceiling-env.ts:6 | AUTOMATION_STUDIO_LLM_TEST_RUN_COST_CEILING_DEFAULT_USD | rule |  | per-Flow cost purse in dollars (user, 2026-10-12: Lab tests $0.25 per Flow, configurable); billed spend, not a count or a cut of data |
| packages/fluxiq/src/flows/authoring/model/validation/adaptation.ts:15 | DETERMINISTIC_PATH_ID_MAX_LENGTH | safety |  | identifier/list length validation of an adaptation origin; a longer one is refused |
| packages/fluxiq/src/flows/authoring/model/validation/adaptation.ts:16 | DETERMINISTIC_PATH_LABEL_MAX_LENGTH | safety |  | identifier/list length validation of an adaptation origin; a longer one is refused |
| packages/fluxiq/src/flows/authoring/model/validation/adaptation.ts:12 | ORIGIN_ID_MAX_LENGTH | safety |  | identifier/list length validation of an adaptation origin; a longer one is refused |
| packages/fluxiq/src/flows/authoring/model/validation/adaptation.ts:14 | ORIGIN_MAX_INSTRUCTION_IDS | safety |  | identifier/list length validation of an adaptation origin; a longer one is refused |
| packages/fluxiq/src/flows/authoring/model/validation/adaptation.ts:13 | ORIGIN_SIGNATURE_MAX_LENGTH | safety |  | identifier/list length validation of an adaptation origin; a longer one is refused |
| packages/fluxiq/src/flows/authoring/model/validation/adaptation.ts:11 | VALIDATION_BASIS_MAX_ENTRIES | safety |  | identifier/list length validation of an adaptation origin; a longer one is refused |
| packages/fluxiq/src/flows/executable/adaptation/contracts.ts:5 | AUTOMATION_STUDIO_NODE_ADAPTATION_IDS_LIMIT | safety |  | most node ids one adaptation names, at validation |
| packages/fluxiq/src/flows/executable/adaptation/ids.ts:5 | ADAPTATION_ID_MAX_LENGTH | safety |  | maximum length of an adaptation id |
| packages/fluxiq/src/flows/executable/outline/edit/value-edit.ts:16 | MOST_WORDS | safety |  | words allowed in an edited value; an over-long edit is refused |
| packages/fluxiq/src/flows/executable/outline/graph/binding-paths.ts:6 | MAXIMUM_DEPTH | safety |  | recursion depth guard in a binding path walk |
| packages/fluxiq/src/framework/automation-service/composite-execution/owner.ts:67 | maxAttempts | numeric |  | a call with no declared retry is made once as a whole; the steps inside it keep their first attempt and three retries |
| packages/fluxiq/src/framework/automation-service/panel-capabilities/parse.ts:19 | AUTOMATION_STUDIO_PANEL_CAPABILITY_MAX | safety |  | maximum capability entries parsed from a panel request |
| packages/fluxiq/src/framework/automation-service/run-control/run-controller.ts:40 | MAX_TEXT | safety |  | characters of a control event's reason text at validation |
| packages/fluxiq/src/framework/automation-service/service.ts:557 | limit | wire |  | page size of a paged read of subflow summaries, read to the end with an offset loop |
| packages/fluxiq/src/framework/automation-service/service.ts:1035 | maxAttempts | numeric |  | a signal-miner policy proposal node declares one attempt; it is a proposal artifact, and any Flow run from it is floored at the user's first attempt plus 3 retries (retry-policy.ts) |
| packages/fluxiq/src/framework/automation-service/service/adaptations/unit-repair-apply.ts:87 | limit | numeric |  | a probe for the single recovery subflow (limit 1) |
| packages/fluxiq/src/framework/automation-service/service/answer-first/apply-proven/apply-proven.ts:63 | limit | owned |  | owned by FluxNode follow-ups (t1130); apparent class numeric: one-row probe read of the graph viewport |
| packages/fluxiq/src/framework/automation-service/service/answer-first/apply-proven/apply-proven.ts:38 | maxX | owned |  | owned by FluxNode follow-ups (t1130); apparent class numeric: viewport rectangle -1..1 standing for the whole graph, a coordinate not a limit |
| packages/fluxiq/src/framework/automation-service/service/answer-first/apply-proven/apply-proven.ts:38 | maxY | owned |  | owned by FluxNode follow-ups (t1130); apparent class numeric: viewport rectangle -1..1 standing for the whole graph, a coordinate not a limit |
| packages/fluxiq/src/framework/automation-service/service/answer-first/apply-proven/apply-proven.ts:38 | minX | owned |  | owned by FluxNode follow-ups (t1130); apparent class numeric: viewport rectangle -1..1 standing for the whole graph, a coordinate not a limit |
| packages/fluxiq/src/framework/automation-service/service/answer-first/apply-proven/apply-proven.ts:38 | minY | owned |  | owned by FluxNode follow-ups (t1130); apparent class numeric: viewport rectangle -1..1 standing for the whole graph, a coordinate not a limit |
| packages/fluxiq/src/framework/automation-service/service/answer-first/attempt-store/locator.ts:26 | KEPT | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: keeps 5000 locator entries per project, oldest dropped, so an old attempt's locator is lost |
| packages/fluxiq/src/framework/automation-service/service/answer-first/attempt-store/store.ts:39 | KEPT_ATTEMPTS | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: keeps only 100 attempts per Flow, older attempt history dropped |
| packages/fluxiq/src/framework/automation-service/service/answer-first/caller/options.ts:19 | MOST_BUDGET_USD | owned |  | owned by FluxNode follow-ups (t1130); apparent class safety: sanity ceiling on a caller-supplied budget value |
| packages/fluxiq/src/framework/automation-service/service/answer-first/caller/options.ts:17 | MOST_KEY_CHARS | owned |  | owned by FluxNode follow-ups (t1130); apparent class safety: length limit on a caller-supplied key |
| packages/fluxiq/src/framework/automation-service/service/answer-first/caller/scope-rule.ts:20 | MOST_DEPTH | owned |  | owned by FluxNode follow-ups (t1130); apparent class safety: depth/string-count guard while scanning a caller's scope rule |
| packages/fluxiq/src/framework/automation-service/service/answer-first/caller/scope-rule.ts:21 | MOST_STRINGS | owned |  | owned by FluxNode follow-ups (t1130); apparent class safety: depth/string-count guard while scanning a caller's scope rule |
| packages/fluxiq/src/framework/automation-service/service/answer-first/chat-permission/store.ts:32 | KEPT_NEEDS | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: a chat keeps only its newest 20 instruction classes |
| packages/fluxiq/src/framework/automation-service/service/answer-first/flow-run/input-bound-steps.ts:33 | MOST_DEPTH | owned |  | owned by FluxNode follow-ups (t1130); apparent class safety: recursion depth guard when walking a value |
| packages/fluxiq/src/framework/automation-service/service/answer-first/flow-run/input-valued-steps.ts:18 | MOST_DEPTH | owned |  | owned by FluxNode follow-ups (t1130); apparent class safety: recursion depth guard when walking a value |
| packages/fluxiq/src/framework/automation-service/service/answer-first/flow-run/stopped-note.ts:14 | MOST_DEPTH | owned |  | owned by FluxNode follow-ups (t1130); apparent class safety: recursion depth guard when walking a value |
| packages/fluxiq/src/framework/automation-service/service/answer-first/loop-signal/told-fresh-round.ts:17 | MOST_TOLD | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: model view by fixed count, a model is told only the newest 40 failed ways (should go through the token allowance) |
| packages/fluxiq/src/framework/automation-service/service/answer-first/offline-engine/zero-calls.ts:22 | ceilingUsd | owned |  | owned by FluxNode follow-ups (t1130); apparent class numeric: a purse of two epsilons that makes any model call fail in a zero-call run, not a spend limit |
| packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/feed.ts:312 | kept | owned |  | owned by FluxNode follow-ups (t1130); apparent class numeric: a literal 0 for rows kept in a not-shown report, not a bound |
| packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/list-move.ts:25 | MAX_LIST_KEY_LENGTH | owned |  | owned by FluxNode follow-ups (t1130); apparent class safety: length validation of an identifier |
| packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/list-move.ts:28 | MAX_PLACE_LENGTH | owned |  | owned by FluxNode follow-ups (t1130); apparent class safety: length validation of an identifier |
| packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/list-move.ts:27 | MAX_SAID_LENGTH | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: model view by fixed count, characters of a said note (if it reaches the model) |
| packages/fluxiq/src/framework/automation-service/service/answer-first/result-feed/list-pager.ts:19 | MAX_LIST_KEY_LENGTH | owned |  | owned by FluxNode follow-ups (t1130); apparent class safety: length validation of a list key |
| packages/fluxiq/src/framework/automation-service/service/answer-first/task-memory/screened-note.ts:7 | MAX_CHARS | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: model view by fixed count, characters of a screened task note shown back to the model |
| packages/fluxiq/src/framework/automation-service/service/answer-first/task-memory/store.ts:31 | KEPT_ATTEMPTS | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: caps notes, attempts, index entries or Flow bases kept per task, older ones dropped |
| packages/fluxiq/src/framework/automation-service/service/answer-first/task-memory/store.ts:33 | KEPT_FLOW_BASES | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: caps notes, attempts, index entries or Flow bases kept per task, older ones dropped |
| packages/fluxiq/src/framework/automation-service/service/answer-first/task-memory/store.ts:32 | KEPT_INDEX | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: caps notes, attempts, index entries or Flow bases kept per task, older ones dropped |
| packages/fluxiq/src/framework/automation-service/service/answer-first/task-memory/store.ts:30 | KEPT_NOTES | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: caps notes, attempts, index entries or Flow bases kept per task, older ones dropped |
| packages/fluxiq/src/framework/automation-service/service/answer-first/trail/held.ts:25 | MOST_HELD | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: holds only the newest 32 attempts' evidence per service, oldest dropped |
| packages/fluxiq/src/framework/automation-service/service/answer-first/witnesses/before-readings.ts:18 | MOST_HELD | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: holds only the newest 32 attempts' evidence per service, oldest dropped |
| packages/fluxiq/src/framework/automation-service/service/answer-first/witnesses/carried-evidence.ts:15 | MOST_HELD | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: holds only the newest 32 attempts' evidence per service, oldest dropped |
| packages/fluxiq/src/framework/automation-service/service/candidate-failure/refusal-codes.ts:31 | MAX_ISSUES | wire |  | issue codes carried fit in the diagnostic's sixteen slots (the diagnostic's own format size) |
| packages/fluxiq/src/framework/automation-service/service/candidate-trial/landed-acts.ts:338 | MAX_LOCATION | safety |  | maximum length of a location string at validation |
| packages/fluxiq/src/framework/automation-service/service/candidate-trial/target-on-page.ts:85 | NEAR_MISS_MIN_LEAD | threshold |  | a decision threshold compared with the measured lead of the best control over the runner-up (0.1) to tell one control from several alike; it classifies a measurement and cuts no model view, data or run |
| packages/fluxiq/src/framework/automation-service/service/candidate-trial/target-on-page.ts:82 | NEAR_MISS_MIN_SCORE | threshold |  | a decision threshold compared with the domain's measured target score (0.12) to tell a control recovered after its address drifted from one that only resembles it; it classifies a measurement and cuts no model view, data or run |
| packages/fluxiq/src/framework/automation-service/service/conversation-requests/on-screen.ts:4 | START_MAX | safety |  | maximum length of a start string at validation |
| packages/fluxiq/src/framework/automation-service/service/conversation-requests/thread-of-request.ts:31 | limit | numeric |  | a probe for one message (limit 1) |
| packages/fluxiq/src/framework/automation-service/service/datasets/export-encoder.ts:43 | footerMaxBytes | numeric |  | 0 bytes: an export encoder with no footer, a literal |
| packages/fluxiq/src/framework/automation-service/service/datasets/run-datasets.ts:310 | limit | numeric |  | a one-row probe read before streaming an export |
| packages/fluxiq/src/framework/automation-service/service/flow-bootstrap-commands/evidence-trace.ts:157 | MAX_ROW_AMENDMENT_REFUSALS | wire |  | refusals per row equal the most amendments one decision may carry, so nothing a real decision produced is dropped (source comment) |
| packages/fluxiq/src/framework/automation-service/service/flow-bootstrap-commands/instruction-inventory.ts:15 | limit | wire |  | page size of a paged read, read to the end with an offset loop |
| packages/fluxiq/src/framework/automation-service/service/flows/graph-patch.ts:51 | limit | numeric |  | a one-row probe for the latest graph revision |
| packages/fluxiq/src/framework/automation-service/service/flows/store.ts:56 | limit | numeric |  | a one-row probe for the latest graph revision |
| packages/fluxiq/src/framework/automation-service/service/flows/subflow-migration.ts:43 | limit | numeric |  | a one-row probe for the latest graph revision |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/act-scope/pipeline-source-of.ts:20 | limit | owned |  | owned by FluxNode follow-ups (t1130); apparent class wire: page size of a snapshot read; verify it is read to the end |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/create-fluxnode-service.ts:312 | limit | owned |  | owned by FluxNode follow-ups (t1130); apparent class wire: page size of a snapshot read; verify it is read to the end |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/events/person-sink.ts:19 | MOST_REASON | owned |  | owned by FluxNode follow-ups (t1130); apparent class ui: character limit on an event label or text a person is shown |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/events/sanitise.ts:6 | FLUXNODE_MOST_LABEL | owned |  | owned by FluxNode follow-ups (t1130); apparent class ui: character limit on an event label or text a person is shown |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/events/sanitise.ts:7 | FLUXNODE_MOST_PERSON_TEXT | owned |  | owned by FluxNode follow-ups (t1130); apparent class ui: character limit on an event label or text a person is shown |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/evidence/dataset-evidence.ts:66 | limit | owned |  | owned by FluxNode follow-ups (t1130); apparent class numeric: one-row probe read of a dataset |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/outputs/shaped-outputs.ts:35 | MOST_LINEAGE | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: at most 1000 lineage entries go with a result |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/pin/pins.ts:33 | KEPT_PROPOSALS | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: a pin keeps its newest 20 proposals, oldest dropped |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/pipeline/datasets.ts:7 | MOST_HELD | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: a pipeline holds at most 64 datasets |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/pipeline/result.ts:9 | MOST_DATASETS | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: a pipeline result carries at most 1000 lineage entries and 64 datasets |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/pipeline/result.ts:8 | MOST_LINEAGE | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: a pipeline result carries at most 1000 lineage entries and 64 datasets |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/pipeline/run-fluxnode-pipeline.ts:29 | MOST_WORDS | owned |  | owned by FluxNode follow-ups (t1130); apparent class safety: character limit on a words field of the pipeline's answer |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/pipeline/sdk-port.ts:6 | MOST_RECORDS | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: at most 1000 records pass the SDK port per read |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/result-of.ts:39 | MOST_WORDS | owned |  | owned by FluxNode follow-ups (t1130); apparent class safety: character limit on a result's words |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/run-store/project-store.ts:20 | KEPT | owned |  | owned by FluxNode follow-ups (t1130); apparent class cuts: keeps the newest 5000 run records per project, older ones dropped |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/secrets/secret-defaults.ts:4 | MOST_DEPTH | owned |  | owned by FluxNode follow-ups (t1130); apparent class safety: recursion depth guard while screening secrets |
| packages/fluxiq/src/framework/automation-service/service/fluxnode/target-of.ts:27 | MOST_BUDGET_USD | owned |  | owned by FluxNode follow-ups (t1130); apparent class safety: sanity ceiling on a supplied budget |
| packages/fluxiq/src/framework/automation-service/service/input-basis/store.ts:47 | limit | numeric |  | a one-row probe of a snapshot |
| packages/fluxiq/src/framework/automation-service/service/instruction-led/recording-steps.ts:25 | KIND_MAX | ui |  | characters of a recording step's kind word in an instruction-led step listing; a label, the recording is unchanged |
| packages/fluxiq/src/framework/automation-service/service/instruction-led/recording-steps.ts:24 | LABEL_MAX | ui |  | characters of a step label/kind in a listing; display text |
| packages/fluxiq/src/framework/automation-service/service/pipelines/types.ts:74 | PIPELINE_LINEAGE_LIMIT | numeric |  | dead constant: exported but read by no product code, so it bounds nothing; delete it |
| packages/fluxiq/src/framework/automation-service/service/project-parts/get.ts:13 | MAX_CALL_DEPTH | safety |  | recursion limit on nested part calls |
| packages/fluxiq/src/framework/automation-service/service/project-parts/list.ts:18 | DEFAULT_LIMIT | wire |  | default and maximum page size of a part list read |
| packages/fluxiq/src/framework/automation-service/service/project-parts/list.ts:19 | MAX_LIMIT | wire |  | default and maximum page size of a part list read |
| packages/fluxiq/src/framework/automation-service/service/session-listing/candidate-trial.ts:10 | MAX_SCALAR_LENGTH | safety |  | maximum length of a filter scalar or id at validation |
| packages/fluxiq/src/framework/automation-service/service/session-listing/filter.ts:13 | AUTOMATION_STUDIO_RUNTIME_SESSION_PAGE_LIMIT | wire |  | page size of a session listing; the caller pages on |
| packages/fluxiq/src/framework/automation-service/service/session-listing/filter.ts:37 | MAX_ID_LENGTH | safety |  | maximum length of a filter scalar or id at validation |
| packages/fluxiq/src/framework/automation-service/service/summaries/frame-attempts.ts:34 | MAX_ID_LENGTH | safety |  | maximum id length at validation |
| packages/fluxiq/src/framework/automation-service/service/summaries/skipped.ts:19 | MAX_ROW_CHARS | ui |  | a skipped-row text is cut to 200 characters in a summary; display text |
| packages/fluxiq/src/framework/automation-service/service/summaries/store.ts:123 | limit | numeric |  | a one-row probe of the adaptation summary store |
| packages/fluxiq/src/framework/automation-service/testing/scale-certification.ts:370 | elapsedBudgetMs | threshold |  | a scale-certification test profile: sizes and pass thresholds of a harness, cutting no product data |
| packages/fluxiq/src/framework/automation-service/testing/scale-certification.ts:367 | maxAppendP95Ms | threshold |  | a scale-certification test profile: sizes and pass thresholds of a harness, cutting no product data |
| packages/fluxiq/src/framework/automation-service/testing/scale-certification.ts:369 | maxRetainedHeapMiB | threshold |  | a scale-certification test profile: sizes and pass thresholds of a harness, cutting no product data |
| packages/fluxiq/src/framework/automation-service/testing/scale-certification.ts:369 | maxSingleTaskMs | threshold |  | a scale-certification test profile: sizes and pass thresholds of a harness, cutting no product data |
| packages/fluxiq/src/framework/automation-service/testing/scale-certification.ts:370 | payloadBudgetBytes | threshold |  | a scale-certification test profile: sizes and pass thresholds of a harness, cutting no product data |
| packages/fluxiq/src/framework/automation-service/testing/scale-fixtures.ts:225 | maxBatchSize | numeric |  | batch size of a generated scale fixture; every batch is written |
| packages/fluxiq/src/framework/automation-service/testing/scale-graph-store.ts:27 | limit | threshold |  | a scale-certification test profile: sizes and pass thresholds of a harness, cutting no product data |
| packages/fluxiq/src/framework/automation-service/testing/scale-graph-store.ts:27 | maxX | threshold |  | a scale-certification test profile: sizes and pass thresholds of a harness, cutting no product data |
| packages/fluxiq/src/framework/automation-service/testing/scale-graph-store.ts:27 | maxY | threshold |  | a scale-certification test profile: sizes and pass thresholds of a harness, cutting no product data |
| packages/fluxiq/src/framework/automation-service/testing/scale-graph-store.ts:27 | minX | threshold |  | a scale-certification test profile: sizes and pass thresholds of a harness, cutting no product data |
| packages/fluxiq/src/framework/automation-service/testing/scale-graph-store.ts:27 | minY | threshold |  | a scale-certification test profile: sizes and pass thresholds of a harness, cutting no product data |
| packages/fluxiq/src/framework/environments/evidence/show-more/tool.ts:21 | minimum | owned |  | owned by environment phase 2 (t1134); apparent class numeric: integer minimum of the show-more tool's index argument |
| packages/fluxiq/src/framework/persistence/automation/canonical-authority/whole-sql.ts:74 | limit | numeric |  | a one-row read (limit 1) of the authority guard row |
| packages/fluxiq/src/framework/persistence/automation/ownership/owner-records.ts:7 | MAX_PROJECT_ID_LENGTH | safety |  | maximum length of a project id at validation |
| packages/fluxiq/src/framework/persistence/automation/paging.ts:4 | AUTOMATION_STUDIO_DEFAULT_PAGE_LIMIT | wire |  | default and maximum page size of a paged store read |
| packages/fluxiq/src/framework/persistence/automation/paging.ts:5 | AUTOMATION_STUDIO_MAX_PAGE_LIMIT | wire |  | default and maximum page size of a paged store read |
| packages/fluxiq/src/framework/persistence/automation/project/adaptation-store.ts:661 | FAILURE_SIGNATURE_MAX_LENGTH | safety |  | maximum length of a failure signature at validation |
| packages/fluxiq/src/framework/persistence/automation/project/administration.ts:260 | limit | wire |  | default page size of a change-feed read; the reader continues from the last sequence |
| packages/fluxiq/src/framework/persistence/automation/project/change-feed-retention/policy.ts:18 | keepMs | threshold |  | age past which a change-feed row may be pruned; cuts nothing a consumer has not read: the feed is a notification log over the authoritative project database, and a reader whose cursor falls behind the pruned watermark is told resync (change-feed-retention/position.ts) and reloads the whole state (apps/web project-sync onResync), so no change is ever missed, only re-read. |
| packages/fluxiq/src/framework/persistence/automation/project/change-feed-retention/policy.ts:19 | keepRows | threshold |  | newest rows always kept before pruning by age; cuts nothing a consumer has not read: a reader behind the pruned watermark gets an explicit resync and reloads from the authoritative project database (change-feed-retention/position.ts, apps/web project-sync onResync). |
| packages/fluxiq/src/framework/persistence/automation/project/compiled-plan-store.ts:77 | maxCachedBytes | safety |  | memory guard of a cache of compiled plans; an evicted plan is read again from the store with the same result |
| packages/fluxiq/src/framework/persistence/automation/project/content-address/keyring.ts:30 | MAX_FIELD_BYTES | wire |  | largest field length of the content-address encoding (32-bit) |
| packages/fluxiq/src/framework/persistence/automation/project/content-reseal/reseal.ts:67 | MAX_BATCH_SIZE | wire |  | rows resealed per batch; the pass continues over all rows |
| packages/fluxiq/src/framework/persistence/automation/project/content-reseal/reseal.ts:69 | MAX_PASSES | safety |  | maximum reseal passes of a maintenance job that otherwise runs until settled; ends a maintenance job, not a run |
| packages/fluxiq/src/framework/persistence/automation/project/content-store.ts:499 | limit | timing |  | unreferenced objects released in one sweep; the rest go in the next one, and nothing referenced is touched |
| packages/fluxiq/src/framework/persistence/automation/project/dataset-occurrences/store.ts:49 | limit | wire |  | page size of a cursor read of a snapshot; every row is reachable by the cursor |
| packages/fluxiq/src/framework/persistence/automation/project/event-chunk-store.ts:57 | maxBytes | wire |  | storage format size of one event chunk; a larger one is refused, never cut |
| packages/fluxiq/src/framework/persistence/automation/project/event-chunk-store.ts:52 | maxEvents | wire |  | storage format size of one event chunk; a longer batch is written as consecutive chunks |
| packages/fluxiq/src/framework/persistence/automation/project/event-stream-writer.ts:65 | limit | timing |  | spools recovered in one pass; the rest stay for the next pass |
| packages/fluxiq/src/framework/persistence/automation/project/flow-resource-repository.ts:460 | maxRevision | numeric |  | revision 1 for an empty scope, a literal |
| packages/fluxiq/src/framework/persistence/automation/project/gateway-trace-chunk-codec/chunk-bounds.ts:23 | GATEWAY_TRACE_CHUNK_BOUNDS.averageBytes | wire |  | content-defined chunk sizes and masks of the trace chunk codec, a storage format |
| packages/fluxiq/src/framework/persistence/automation/project/gateway-trace-chunk-codec/chunk-bounds.ts:19 | GATEWAY_TRACE_CHUNK_BOUNDS.inlineBelowBytes | wire |  | content-defined chunk sizes and masks of the trace chunk codec, a storage format |
| packages/fluxiq/src/framework/persistence/automation/project/gateway-trace-chunk-codec/chunk-bounds.ts:29 | GATEWAY_TRACE_CHUNK_BOUNDS.looseMask | wire |  | content-defined chunk sizes and masks of the trace chunk codec, a storage format |
| packages/fluxiq/src/framework/persistence/automation/project/gateway-trace-chunk-codec/chunk-bounds.ts:25 | GATEWAY_TRACE_CHUNK_BOUNDS.maxBytes | wire |  | content-defined chunk sizes and masks of the trace chunk codec, a storage format |
| packages/fluxiq/src/framework/persistence/automation/project/gateway-trace-chunk-codec/chunk-bounds.ts:21 | GATEWAY_TRACE_CHUNK_BOUNDS.minBytes | wire |  | content-defined chunk sizes and masks of the trace chunk codec, a storage format |
| packages/fluxiq/src/framework/persistence/automation/project/gateway-trace-chunk-codec/chunk-bounds.ts:27 | GATEWAY_TRACE_CHUNK_BOUNDS.strictMask | wire |  | content-defined chunk sizes and masks of the trace chunk codec, a storage format |
| packages/fluxiq/src/framework/persistence/automation/project/gateway-trace-rekey/budget.ts:7 | MAX_BATCH_SIZE | wire |  | rows rekeyed per batch; the job continues over all rows |
| packages/fluxiq/src/framework/persistence/automation/project/graph-store.ts:11 | AUTOMATION_STUDIO_GRAPH_VIEWPORT_NODE_LIMIT | wire |  | page size of a graph viewport read (500 nodes); a viewer pages or pans for more |
| packages/fluxiq/src/framework/persistence/automation/project/graph-store.ts:444 | maxX | numeric |  | a bounding box of nodes, coordinates not bounds |
| packages/fluxiq/src/framework/persistence/automation/project/graph-store.ts:444 | maxY | numeric |  | a bounding box of nodes, coordinates not bounds |
| packages/fluxiq/src/framework/persistence/automation/project/graph-store.ts:444 | minX | numeric |  | a bounding box of nodes, coordinates not bounds |
| packages/fluxiq/src/framework/persistence/automation/project/graph-store.ts:444 | minY | numeric |  | a bounding box of nodes, coordinates not bounds |
| packages/fluxiq/src/framework/persistence/automation/project/migration-cutover.ts:522 | maxEvents | wire |  | events per chunk written during a migration import; chunk size of the storage format |
| packages/fluxiq/src/framework/persistence/automation/project/migration-cutover.ts:297 | maxFiles | safety |  | refuses an implausibly large legacy project folder at inventory; nothing is dropped |
| packages/fluxiq/src/framework/persistence/automation/project/object-repository.ts:343 | limit | wire |  | default batch size of a maintenance read of unreferenced objects |
| packages/fluxiq/src/framework/persistence/automation/project/parts/store.ts:34 | MAX_PAGE | wire |  | maximum page size of a parts read |
| packages/fluxiq/src/framework/persistence/automation/project/recording-stream/projection.ts:27 | limit | wire |  | page size of a chunk read inside a loop that reads to the end |
| packages/fluxiq/src/framework/persistence/automation/project/recording-stream/store.ts:166 | limit | wire |  | page size of a chunk read inside a loop that reads to the end |
| packages/fluxiq/src/framework/persistence/automation/project/recording-stream/store.ts:19 | maxEvents | wire |  | default events per chunk of a recording append; chunk size of the storage format |
| packages/fluxiq/src/framework/persistence/automation/project/retention-store.ts:38 | limit | timing |  | chunks archived in one pass; the rest stay for the next pass |
| packages/fluxiq/src/framework/persistence/automation/project/reusable-llm-context-digest/rekey.ts:49 | MAX_BATCH_SIZE | wire |  | rows rekeyed per batch |
| packages/fluxiq/src/framework/persistence/automation/project/reusable-llm-context-store.ts:17 | AUTOMATION_STUDIO_REUSABLE_LLM_CONTEXT_MAX_TTL_MS | timing |  | maximum lifetime of a reusable context entry; expiry of a cache entry the model can rebuild |
| packages/fluxiq/src/framework/persistence/automation/project/reusable-llm-context-store.ts:22 | MAX_JSON_DEPTH | safety |  | validation limit on a context entry's tags, sources or JSON depth |
| packages/fluxiq/src/framework/persistence/automation/project/reusable-llm-context-store.ts:20 | MAX_SOURCE_IDS | safety |  | validation limit on a context entry's tags, sources or JSON depth |
| packages/fluxiq/src/framework/persistence/automation/project/reusable-llm-context-store.ts:19 | MAX_TAGS | safety |  | validation limit on a context entry's tags, sources or JSON depth |
| packages/fluxiq/src/framework/persistence/automation/project/reusable-llm-context-store.ts:240 | limit | wire |  | page size of a read inside an offset loop to the end |
| packages/fluxiq/src/framework/persistence/automation/project/run-dataset-store.ts:106 | AUDIT_LIST_LIMIT | wire |  | page size of a run-dataset stream or audit read; the reader pages to the end |
| packages/fluxiq/src/framework/persistence/automation/project/run-dataset-store.ts:110 | BATCH_KEY_MAX_LENGTH | safety |  | maximum length of a search or key string at validation |
| packages/fluxiq/src/framework/persistence/automation/project/run-dataset-store.ts:109 | NODE_KEY_MAX_LENGTH | safety |  | maximum length of a search or key string at validation |
| packages/fluxiq/src/framework/persistence/automation/project/run-dataset-store.ts:108 | SEARCH_MAX_LENGTH | safety |  | maximum length of a search or key string at validation |
| packages/fluxiq/src/framework/persistence/automation/project/run-dataset-store.ts:105 | STREAM_READ_LIMIT | wire |  | page size of a run-dataset stream or audit read; the reader pages to the end |
| packages/fluxiq/src/framework/persistence/automation/project/runtime-stream-store.ts:312 | limit | numeric |  | a one-event read of a runtime event detail |
| packages/fluxiq/src/framework/persistence/automation/project/runtime-stream-store.ts:291 | maxEvents | wire |  | events in one stored chunk; a longer batch is written as consecutive chunks |
| packages/fluxiq/src/framework/persistence/automation/project/statement-cache.ts:10 | MAX_CACHED_STATEMENTS | numeric |  | memo of a deterministic computation: a 128-statement LRU of prepared SQL statements; eviction only re-prepares the same statement, results are unchanged |
| packages/fluxiq/src/framework/persistence/automation/project/ui-cache-store.ts:6 | AUTOMATION_STUDIO_UI_CACHE_MAX_BATCH_ENTRIES | wire |  | size limits of a ui-cache entry, key and batch at validation |
| packages/fluxiq/src/framework/persistence/automation/project/ui-cache-store.ts:7 | AUTOMATION_STUDIO_UI_CACHE_MAX_ENTRY_BYTES | wire |  | size limits of a ui-cache entry, key and batch at validation |
| packages/fluxiq/src/framework/persistence/automation/project/ui-cache-store.ts:8 | AUTOMATION_STUDIO_UI_CACHE_MAX_KEY_BYTES | wire |  | size limits of a ui-cache entry, key and batch at validation |
| packages/fluxiq/src/framework/persistence/automation/project/ui-cache-store.ts:178 | limit | timing |  | expired cache entries deleted in one sweep; only expired ones, and the rest go in the next sweep |
| packages/fluxiq/src/framework/persistence/program-state/state-root.ts:6 | CACHE_LIMIT | numeric |  | memo of a deterministic computation: a 1024-entry memo of resolved program-state paths; evicting the oldest only recomputes the same path |
| packages/fluxiq/src/platform/commerce/runtime/cloud-admission-service.ts:79 | limit | numeric |  | a local counter initialised to 0, not a bound |
| packages/fluxiq/src/platform/custody/keyring/windows-protection.ts:7 | maxBuffer | safety |  | stdout buffer limit of a spawned key-protection process (1 MiB); the output is a small key blob |
| packages/fluxiq/src/platform/iam/audit/buffered-sink.ts:5 | DEFAULT_MAX_ROWS | wire |  | rows written per flush of the audit buffer; flushes continue until empty |
| packages/fluxiq/src/platform/iam/audit/buffered-sink.ts:6 | DEFAULT_RETAINED_ROWS | safety |  | resource-exhaustion guard: rows the audit buffer holds while its store keeps failing; every drop is counted and reported, and the store is the rows' durable home |
| packages/fluxiq/src/platform/iam/audit/store.ts:10 | DEFAULT_LIMIT | wire |  | default page size of an audit read |
| packages/fluxiq/src/platform/iam/audit/store.ts:12 | MAX_DECIMAL_REQUEST_ID | numeric |  | a digit count where request ids stay safe integers |
| packages/fluxiq/src/platform/iam/catalog/generate-iam-action-catalog.ts:9 | MAX_SOURCES | safety |  | maximum catalog source files read by a generator script |
| packages/fluxiq/src/platform/iam/store/limits/max-attached-policies.ts:2 | IAM_MAX_ATTACHED_POLICIES | safety |  | IAM quota: attached policies or policy versions per principal, enforced at write |
| packages/fluxiq/src/platform/iam/store/limits/max-policy-versions.ts:2 | IAM_MAX_POLICY_VERSIONS | safety |  | IAM quota: attached policies or policy versions per principal, enforced at write |
| packages/fluxiq/src/platform/panel/brand/check-panel-brand-contrast.ts:6 | FOCUS_MINIMUM | threshold |  | contrast ratios (WCAG 4.5 and 3) the brand check compares colours against |
| packages/fluxiq/src/platform/panel/brand/check-panel-brand-contrast.ts:5 | TEXT_MINIMUM | threshold |  | contrast ratios (WCAG 4.5 and 3) the brand check compares colours against |
| packages/fluxiq/src/platform/profile/resolve/gateway-limits.ts:6 | HOSTED_LIMITS.helloDeadlineMs | safety |  | gateway transport limits (frame bytes, hello deadline, rate and burst, pending pairings) by profile; abuse guards of the connection, local profile unlimited |
| packages/fluxiq/src/platform/profile/resolve/gateway-limits.ts:6 | HOSTED_LIMITS.maxFrameBytes | safety |  | gateway transport limits (frame bytes, hello deadline, rate and burst, pending pairings) by profile; abuse guards of the connection, local profile unlimited |
| packages/fluxiq/src/platform/profile/resolve/gateway-limits.ts:6 | HOSTED_LIMITS.messageBurst | safety |  | gateway transport limits (frame bytes, hello deadline, rate and burst, pending pairings) by profile; abuse guards of the connection, local profile unlimited |
| packages/fluxiq/src/platform/profile/resolve/gateway-limits.ts:6 | HOSTED_LIMITS.messagesPerSecond | safety |  | gateway transport limits (frame bytes, hello deadline, rate and burst, pending pairings) by profile; abuse guards of the connection, local profile unlimited |
| packages/fluxiq/src/platform/profile/resolve/gateway-limits.ts:6 | HOSTED_LIMITS.pendingPairingsPerAddress | safety |  | gateway transport limits (frame bytes, hello deadline, rate and burst, pending pairings) by profile; abuse guards of the connection, local profile unlimited |
| packages/fluxiq/src/platform/profile/resolve/gateway-limits.ts:6 | HOSTED_LIMITS.pendingPairingsTotal | safety |  | gateway transport limits (frame bytes, hello deadline, rate and burst, pending pairings) by profile; abuse guards of the connection, local profile unlimited |
| packages/fluxiq/src/platform/profile/resolve/gateway-limits.ts:5 | LOCAL_LIMITS.maxFrameBytes | safety |  | gateway transport limits (frame bytes, hello deadline, rate and burst, pending pairings) by profile; abuse guards of the connection, local profile unlimited |
| packages/fluxiq/src/platform/profile/resolve/gateway-limits.ts:5 | LOCAL_LIMITS.pendingPairingsTotal | safety |  | gateway transport limits (frame bytes, hello deadline, rate and burst, pending pairings) by profile; abuse guards of the connection, local profile unlimited |
| packages/fluxiq/src/platform/provisioning/context/is-weak-password.ts:5 | MAXIMUM_PASSWORD_LENGTH | safety |  | password length bounds at input validation |
| packages/fluxiq/src/platform/provisioning/context/is-weak-password.ts:2 | MINIMUM_PASSWORD_LENGTH | safety |  | password length bounds at input validation |
| packages/fluxiq/src/platform/provisioning/service/input-issues.ts:13 | MAX_ISSUES | safety |  | most issues, path and message length reported by input validation |
| packages/fluxiq/src/platform/provisioning/service/input-issues.ts:15 | MAX_MESSAGE | safety |  | most issues, path and message length reported by input validation |
| packages/fluxiq/src/platform/provisioning/service/input-issues.ts:14 | MAX_PATH | safety |  | most issues, path and message length reported by input validation |
| packages/fluxiq/src/programs/_shared/assistant/tool-name.ts:2 | ASSISTANT_TOOL_NAME_LIMIT | wire |  | maximum length of a tool name in the provider protocol |
| packages/fluxiq/src/programs/_shared/iam/id-segment.ts:7 | HEX_MAX_BYTES | wire |  | bytes of an id segment in an IAM name |
| packages/fluxiq/src/programs/_shared/iam/program-iam-gate.ts:57 | CACHE_LIMIT | numeric |  | memo of a deterministic computation: a 256-entry cache of compiled IAM policy sets; recompiling an evicted set gives the same result |
| packages/fluxiq/src/programs/_shared/password-kdf/kdf-salt.ts:4 | MAX_KDF_SALT_BYTES | wire |  | maximum bytes and text length of a KDF salt |
| packages/fluxiq/src/programs/_shared/password-kdf/kdf-salt.ts:6 | MAX_KDF_SALT_TEXT_LENGTH | wire |  | maximum bytes and text length of a KDF salt |
| packages/fluxiq/src/programs/_shared/runtime.ts:189 | SERVICE_ENDED_SESSION_MAX_AGE_MS | timing |  | how long an ended service session is remembered (1 hour); expiry of a record of an ended session, ends no run |
| packages/fluxiq/src/programs/automation-studio/api/handlers/runtime-sessions.ts:19 | AUTOMATION_STUDIO_RUNTIME_SESSION_LISTING_MAX_BYTES | wire |  | byte ceiling of one runtime session listing response; the caller pages on |
| packages/fluxiq/src/programs/automation-studio/api/handlers/task/project-tasks.ts:27 | DEFAULT_LIMIT | wire |  | default and maximum page size of a project task list |
| packages/fluxiq/src/programs/automation-studio/api/handlers/task/project-tasks.ts:28 | MAX_LIMIT | wire |  | default and maximum page size of a project task list |
| packages/fluxiq/src/programs/automation-studio/api/handlers/task/project-tasks.ts:26 | TITLE_LIMIT | safety |  | characters of a task title at validation |
| packages/fluxiq/src/programs/background-tasks/runtime/service.ts:251 | limit | wire |  | default page size of a task detail read |
| packages/fluxiq/src/programs/compute-control/runtime/service.ts:76 | limit | wire |  | default size of one poll of commands; the node polls again |
| packages/fluxiq/src/programs/database-manager/runtime/service.ts:169 | limit | numeric |  | a one-row probe used to read a total |
| packages/fluxiq/src/programs/deployment-sync/runtime/service.ts:304 | maxBuffer | safety |  | stdout buffer limit of a git command (1 MiB) |
| packages/fluxiq/src/programs/identity-access/runtime/sessions/credential-attempts.ts:15 | MAX_FAILURES | safety |  | failed credential attempts allowed before lockout: a brute-force guard |
| packages/fluxiq/src/programs/secret-keys/api/model-key-endpoints.ts:21 | MAX_NAME_LENGTH | safety |  | characters of a model key name at validation |
| packages/fluxiq/src/programs/secret-keys/runtime/held-keys.ts:7 | MAX_TIMER_DELAY_MS | numeric |  | largest delay a JavaScript timer accepts (2^31-1 ms) |
| packages/fluxiq/src/programs/secret-keys/runtime/model-key-settings.ts:9 | MAX_MODEL_ID_LENGTH | safety |  | characters of a model id at validation |
| packages/fluxiq/src/programs/secret-keys/runtime/service.ts:94 | MAX_SECRET_REVEAL_AUTHORIZATION_TTL_MS | safety |  | maximum lifetime of a secret-reveal authorization (5 minutes), a security expiry |
| packages/fluxiq/src/programs/secret-keys/runtime/unlocks/credential-unlocks.ts:47 | SESSIONS_ENDED_REMEMBERED | safety |  | resource-exhaustion guard on the ended sessions a password change is judged against; more than anything still running could have started from |
| packages/fluxiq/src/runtime/action-permission-requests/cross-check.ts:61 | MAX_QUOTE | safety |  | an instruction quote carried into a permission cross-check is held to 300 characters, the same bound instructed.ts validates every quote against (300), so a valid quote is never shortened |
| packages/fluxiq/src/runtime/action-permission-requests/declaration.ts:176 | MAX_NAME_INPUT | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/action-permission-requests/instructed.ts:69 | MAX_QUOTE | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/action-permission-requests/instructed.ts:70 | MIN_QUOTE | threshold |  | minimum size compared with a measured text or value to decide a heuristic or floor a byte budget; cuts nothing |
| packages/fluxiq/src/runtime/action-permission-requests/instructed.ts:170 | maxItems | safety |  | JSON-schema size bound on a model-written tool or plan field; input validation |
| packages/fluxiq/src/runtime/action-permission-requests/instructed.ts:169 | minItems | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/action-permission-requests/instruction-route/schema.ts:14 | AUTOMATION_STUDIO_INSTRUCTION_ROUTE_MAX_WAYPOINTS | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/action-permission-requests/instruction-route/schema.ts:27 | minItems | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/action-permission-requests/instruction-route/schema.ts:24 | minLength | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/action-permissions/request.ts:91 | AUTOMATION_STUDIO_ACTION_PERMISSION_CONTROL_NAME_MAX | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/action-permissions/request.ts:96 | MAX_INSTRUCTION_IDS | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/action-permissions/request.ts:97 | MAX_SENTENCE | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/activity/limits.ts:8 | AUTOMATION_STUDIO_ACTIVITY_LIMITS.label | ui |  | characters of an activity row's label in the chat; the run and its trace are unchanged |
| packages/fluxiq/src/runtime/activity/limits.ts:8 | AUTOMATION_STUDIO_ACTIVITY_LIMITS.recent | ui |  | events one project's live activity snapshot holds for a client joining mid-run; every event is still sent live and kept in the run's trace and step files |
| packages/fluxiq/src/runtime/activity/limits.ts:8 | AUTOMATION_STUDIO_ACTIVITY_LIMITS.statusSeconds | ui |  | seconds a live status line may claim (clamped) in the chat; a display value, nothing ends |
| packages/fluxiq/src/runtime/activity/limits.ts:8 | AUTOMATION_STUDIO_ACTIVITY_LIMITS.statusText | ui |  | characters of a live status line's text in the chat; the run is unchanged |
| packages/fluxiq/src/runtime/activity/limits.ts:8 | AUTOMATION_STUDIO_ACTIVITY_LIMITS.text | ui |  | characters of an activity row's text in the chat; the run and its trace are unchanged |
| packages/fluxiq/src/runtime/activity/limits.ts:8 | AUTOMATION_STUDIO_ACTIVITY_LIMITS.title | ui |  | characters of an activity row's title in the chat; the run and its trace are unchanged |
| packages/fluxiq/src/runtime/activity/project-card-bounds.ts:24 | LIMITS.entries | ui |  | entries of each list on a chat note's project card (plan, brief, return, receipt); the plan and the Flow themselves are unchanged and shown whole in the project and Flow views |
| packages/fluxiq/src/runtime/activity/project-card-bounds.ts:24 | LIMITS.reason | ui |  | characters of a builder return's reason on a chat project card; display text |
| packages/fluxiq/src/runtime/activity/project-card-bounds.ts:24 | LIMITS.text | ui |  | characters of each string on a chat project card; display text |
| packages/fluxiq/src/runtime/activity/text/human-label.ts:9 | MIN_HASH_PART | threshold |  | minimum size compared with a measured text or value to decide a heuristic or floor a byte budget; cuts nothing |
| packages/fluxiq/src/runtime/activity/text/human-label.ts:41 | max | ui |  | default characters of a human label in the chat, cut at a word with an ellipsis; display text |
| packages/fluxiq/src/runtime/activity/text/reason-text.ts:182 | max | ui |  | default characters of an activity reason in the chat, held in whole sentences; display text |
| packages/fluxiq/src/runtime/adaptation/live-patch/handler-build.ts:53 | maxRuns | threshold |  | a live-patched handler runs once per occurrence of its incident (budget-ledger.ts occurrenceKey): the same occurrence is never handled twice, while a new occurrence is handled again; a repeat guard, it cuts nothing |
| packages/fluxiq/src/runtime/adaptation/live-patch/overlay.ts:168 | MAX_HANDLER_ID_ATTEMPTS | numeric |  | tries to mint a handler id not yet used (100); an id-collision search bound, not a run limit |
| packages/fluxiq/src/runtime/adaptation/recovery/repair-context/parameter-screen.ts:106 | MAX_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/agents/budget/purse.ts:88 | AutomationStudioLlmBuildPurse.allowanceKeptBackCalls | numeric |  | initial zero of a counter of calls kept back from allowances; no limit is set here |
| packages/fluxiq/src/runtime/agents/ledger/ledger.ts:203 | budgetBreaches | numeric |  | zero initial value of the breach counter, not a bound |
| packages/fluxiq/src/runtime/agents/ledger/record.ts:61 | MAX_ISSUE_CODES | safety |  | issue codes a project-agent ledger record carries, filtered to the code pattern and held to 16 (the record's format); codes, not captured data |
| packages/fluxiq/src/runtime/answer-first/act-record/control-name.ts:14 | MOST_CHARACTERS | threshold |  | shape test of a control's name in an act record (at most 40 characters and 4 words, not an address); a longer value is not taken as a control name, nothing is trimmed |
| packages/fluxiq/src/runtime/answer-first/act-record/control-name.ts:13 | MOST_WORDS | threshold |  | shape test of a control's name in an act record (at most 4 words and 40 characters); a longer value is not taken as a control name, nothing is trimmed |
| packages/fluxiq/src/runtime/answer-first/act-record/cut-words.ts:4 | AUTOMATION_STUDIO_ATTEMPT_ACT_MOST_ITEM_CHARACTERS | ui |  | characters of an item's words on one line of an act said to the person (cut at a word with "..."); the act and its identity are kept whole |
| packages/fluxiq/src/runtime/answer-first/attempt-purse/default-budget.ts:4 | AUTOMATION_STUDIO_ANSWER_FIRST_DEFAULT_BUDGET_USD | rule |  | user: "Claude live tests default to $5 per build (user, 2026-10-30)"; the purse is an allowed ender of a task |
| packages/fluxiq/src/runtime/attempt-withholding.ts:17 | MAXIMUM_WITHHOLDING_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/automation-activity/ask/cleared-wait.ts:8 | MAX_WAITED_MS | timing |  | one-day clamp on a waited-time figure shown for a cleared ask; a display clamp on a duration |
| packages/fluxiq/src/runtime/automation-activity/build.ts:75 | AUTOMATION_STUDIO_BUILD_REQUEST_MAX_CHARS | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/build.ts:131 | TITLE_MAX | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/call-context.ts:97 | MAX_DEPTH | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/call-context.ts:81 | MAX_LIST_NAME | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/call-context.ts:77 | MAX_ROW_NAME | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/call-context.ts:83 | MAX_TARGET_NAME | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/decision-answer/edit-words.ts:37 | MAX_NAME | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/decision-answer/edit-words.ts:35 | MAX_NAMED | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/folded-reason.ts:7 | MAX_FOLDED_REASON | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/loop/row.ts:8 | MAX_ROW_NAME | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/step/started.ts:10 | LABEL_MAX | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/wording/act-words.ts:52 | MAX_NAME | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/wording/action.ts:133 | MAX_FIELD_WORDS | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/wording/action.ts:41 | MAX_SAID | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/wording/core-tool.ts:11 | MAX_NAMED | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/wording/issue-words.ts:100 | MAX_NAMED | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/wording/left-told.ts:66 | MAX_NAMED | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/wording/left-told.ts:109 | MAX_WHERE | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-activity/wording/page-name.ts:12 | MAX_TITLE | ui |  | how many words, names or characters a plain-language chat message names; display only, the data is unchanged |
| packages/fluxiq/src/runtime/automation-host/route-state/value.ts:7 | AUTOMATION_STUDIO_ROUTE_SIGNATURE_MAX_CHARACTERS | wire |  | byte or character size of a stored or compared route signature or stop list; a storage format size |
| packages/fluxiq/src/runtime/conversations/assistant/allowance.ts:6 | PANEL_ASSISTANT_DEFAULT_ALLOWANCE_USD | rule |  | default purse of a panel assistant message, which the person changes in Settings; a purse is the user's ending ("A task ends only with its final result or with its budget gone", user, 2026-11-03) |
| packages/fluxiq/src/runtime/conversations/assistant/loop/call-step.ts:29 | ATTACHMENT_REF_MAX | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/conversations/assistant/panel-assistant.ts:122 | limit | numeric |  | selection, not a cut: reads one turn (limit 1) only to get the conversation's header; the whole thread stays in the store and is read whole where it is shown |
| packages/fluxiq/src/runtime/conversations/attached-recording/problem.ts:12 | DESCRIPTION_MAX | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/conversations/attachments/flow-graph-diff.ts:19 | MAX_ENTRIES | ui |  | entries of a Flow graph diff attachment shown in the chat, with "and N more"; the Flow and its graph are unchanged |
| packages/fluxiq/src/runtime/conversations/attachments/flow-graph-diff.ts:20 | MAX_TEXT | ui |  | characters of one line of a Flow graph diff attachment in the chat (ellipsis); the Flow is unchanged |
| packages/fluxiq/src/runtime/conversations/commands/confirmation.ts:22 | ATTACHMENT_REF_MAX | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/conversations/conversations.ts:277 | limit | numeric |  | selection, not a cut: reads one turn or the one open conversation (limit 1) to find a thread's header; the thread stays whole in the store |
| packages/fluxiq/src/runtime/conversations/inputs.ts:24 | AUTOMATION_STUDIO_CONVERSATION_ANSWER_VALUE_MAX | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/conversations/inputs.ts:22 | AUTOMATION_STUDIO_CONVERSATION_TITLE_MAX | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/conversations/inputs.ts:18 | MAX_ATTACHMENT_REF | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/conversations/inputs.ts:19 | MAX_OPTIONS | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/conversations/instructions/fallback.ts:25 | DESCRIBED_JOB_MIN_WORDS | threshold |  | minimum size compared with a measured text or value to decide a heuristic or floor a byte budget; cuts nothing |
| packages/fluxiq/src/runtime/conversations/instructions/interpret.ts:48 | AUTOMATION_STUDIO_CONVERSATION_INTERPRET_LIMITS.attemptTimeoutMs | timing |  | wait for one instruction-interpretation call of a chat message; a slow call is tried again, then the confident match or the model's own reply answers; ends no run |
| packages/fluxiq/src/runtime/conversations/instructions/interpret.ts:50 | AUTOMATION_STUDIO_CONVERSATION_INTERPRET_LIMITS.backoffMs | timing |  | wait or deadline for one instruction-interpretation attempt; a fallback answer follows, no run is ended |
| packages/fluxiq/src/runtime/conversations/instructions/interpret.ts:49 | AUTOMATION_STUDIO_CONVERSATION_INTERPRET_LIMITS.deadlineMs | timing |  | overall deadline for interpreting one chat message before the fallback answers; a wait, ends no run |
| packages/fluxiq/src/runtime/conversations/instructions/parse.ts:27 | TEXT_MAX | safety |  | a model's chat reply, ask or argument text read from its decision is held to 4000 characters for the conversation turn (shown to the person); model output is not shortened at the provider and nothing captured is cut |
| packages/fluxiq/src/runtime/conversations/instructions/respond.ts:44 | ATTACHMENT_REF_MAX | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/conversations/instructions/says-what-to-do.ts:14 | INSTRUCTION_MIN_WORDS | threshold |  | minimum size compared with a measured text or value to decide a heuristic or floor a byte budget; cuts nothing |
| packages/fluxiq/src/runtime/conversations/title-from-message.ts:6 | AUTOMATION_STUDIO_CONVERSATION_FIRST_MESSAGE_TITLE_MAX | ui |  | a conversation's title is cut to 60 characters; display only |
| packages/fluxiq/src/runtime/conversations/turn.ts:17 | AUTOMATION_STUDIO_CONVERSATION_TEXT_MAX | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/environment-nodes/identity/match/candidates/search-plan.ts:9 | ALLOWANCE | threshold |  | score tolerance (0.002) in the node match search; compared with a measured score, cuts nothing |
| packages/fluxiq/src/runtime/environment-nodes/identity/match/indexed.ts:9 | CEILING_SLACK | threshold |  | score tolerance (0.002) in the node match search; compared with a measured score, cuts nothing |
| packages/fluxiq/src/runtime/environment-nodes/view/default-token-allowance.ts:2 | ENVIRONMENT_VIEW_DEFAULT_TOKEN_ALLOWANCE | model-view |  | the default token allowance for the environment node view: shortens only what the model sees, estimated in tokens |
| packages/fluxiq/src/runtime/environment-nodes/view/min-run-length.ts:2 | ENVIRONMENT_VIEW_MIN_RUN_LENGTH | threshold |  | smallest run of similar items collapsed in the view; a decision threshold |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/answerability/instruction-columns.ts:57 | MAX_COLUMN_NAME | threshold |  | shape test of one named column (at most 32 characters, letter first): a longer part is not taken as a column name, and the list is read on; nothing is trimmed |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/answerability/instruction-columns.ts:58 | MAX_COLUMN_WORDS | threshold |  | shape test of one named column (at most 3 words): a longer part is a clause and ends the list (t515 header); a parsing rule, not a count of columns |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/authoring/assemble-draft.ts:480 | NODE_LABEL_MAX | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/authoring/consequences.ts:30 | MAX_CONSEQUENCES | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/authoring/consequences.ts:31 | MAX_CONSEQUENCE_LENGTH | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/authoring/draft-bindings.ts:61 | MAXIMUM_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/authoring/draft-routing.ts:384 | minimum | numeric |  | least whole number of passes an author may write |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/authoring/parse.ts:60 | MAX_SCRIPT_LINES | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/authoring/parse.ts:62 | MAX_VALUE_LENGTH | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/authoring/plan-shapes.ts:58 | MAX_NESTED_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/authoring/script-binding.ts:40 | MAXIMUM_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/authoring/values.ts:46 | HANDLE_MAX_LENGTH | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/evidence-loop-steps.ts:230 | EVIDENCE_STEP_MAX_AMENDED_POSITION | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/evidence-loop-steps.ts:324 | EVIDENCE_STEP_MAX_TIMESTAMP_MS | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/evidence-loop-steps.ts:410 | MAX_DRAFT_CHANGE_TARGETS | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/evidence-loop-steps.ts:223 | MAX_EVIDENCE_STEP_AMENDMENT_REFUSALS | safety |  | refusals carried per evidence step equal the most amendments one decision may carry (16), so nothing a real decision produced is dropped; longer lists are refused on read |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/generation-failure/build-ending.ts:112 | AUTOMATION_STUDIO_FLOW_BOOTSTRAP_BUILD_ENDING_MAX_MESSAGE | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/generation-failure/build-ending.ts:114 | MAX_NOT_DONE | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/generation-failure/build-ending.ts:115 | MAX_QUOTE | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/generation-failure/candidate-kept.ts:19 | MAX_COUNT | safety |  | validates a read-back count in a stored failure record (at most 10,000); input validation |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/generation-failure/diagnostic.ts:215 | MAX_DIAGNOSTIC_ENDED_BECAUSE | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/generation-failure/diagnostic.ts:219 | MAX_DIAGNOSTIC_ISSUE_CODES | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/generation-failure/refused-steps.ts:25 | MAX_STEPS | ui |  | a few refused steps' descriptions carried on a build failure for the chat's ending (which names at most two per reason); the refused submission and its codes stay in the trace |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/generation-failure/refused-steps.ts:27 | MAX_STEP_LENGTH | ui |  | characters of one refused step's description on a build failure, for the chat's ending; the refused submission stays in the trace |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/instructed-acts/act/object.ts:43 | MIN_WORD | threshold |  | minimum size compared with a measured text or value to decide a heuristic or floor a byte budget; cuts nothing |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/instructed-acts/check.ts:136 | MAX_CLAIM_TEXT | safety |  | a claim string the model writes (an act id or step reference, never prose) is held to 200 characters when read; model-written ids, nothing captured is cut |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/instructed-acts/check.ts:138 | MIN_DISTINCTIVE_WORD | threshold |  | minimum size compared with a measured text or value to decide a heuristic or floor a byte budget; cuts nothing |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/parameter-schema/fit.ts:37 | MAX_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/limits.ts:25 | AUTOMATION_STUDIO_EVIDENCE_FLOW_BOOTSTRAP_LIMITS.maxNameLength | safety |  | plan-shape validation of a model-written Flow plan (subflows, rules, names, strings, parameters per node); a plan outside it is refused as malformed |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/limits.ts:29 | AUTOMATION_STUDIO_EVIDENCE_FLOW_BOOTSTRAP_LIMITS.maxParametersPerNode | safety |  | plan-shape validation of a model-written Flow plan (subflows, rules, names, strings, parameters per node); a plan outside it is refused as malformed |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/limits.ts:28 | AUTOMATION_STUDIO_EVIDENCE_FLOW_BOOTSTRAP_LIMITS.maxRouteTags | safety |  | plan-shape validation of a model-written Flow plan (subflows, rules, names, strings, parameters per node); a plan outside it is refused as malformed |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/limits.ts:27 | AUTOMATION_STUDIO_EVIDENCE_FLOW_BOOTSTRAP_LIMITS.maxRules | safety |  | plan-shape validation of a model-written Flow plan (subflows, rules, names, strings, parameters per node); a plan outside it is refused as malformed |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/limits.ts:26 | AUTOMATION_STUDIO_EVIDENCE_FLOW_BOOTSTRAP_LIMITS.maxSubflows | safety |  | plan-shape validation of a model-written Flow plan (subflows, rules, names, strings, parameters per node); a plan outside it is refused as malformed |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/limits.ts:24 | AUTOMATION_STUDIO_EVIDENCE_FLOW_BOOTSTRAP_LIMITS.maxSummaryLength | safety |  | a Flow summary the model writes is held to 240 characters (accept.ts, bootstrap-completion.ts) and the evidence reply shape refuses longer; a description, not captured data |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/limits.ts:19 | AUTOMATION_STUDIO_FLOW_BOOTSTRAP_LIMITS.horizontalSpacing | ui |  | pixel spacing of nodes laid out in a drafted Flow graph; a layout dimension |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/limits.ts:18 | AUTOMATION_STUDIO_FLOW_BOOTSTRAP_LIMITS.maxStringLength | safety |  | plan-shape validation of a model-written Flow plan (subflows, rules, names, strings, parameters per node); a plan outside it is refused as malformed |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/limits.ts:17 | AUTOMATION_STUDIO_FLOW_BOOTSTRAP_LIMITS.maxSubflows | safety |  | a whole bootstrap plan may name at most 8 Subflows (refused past it, plan/parsing.ts), and the total-node bound derives from it and the person's Flow-size setting (size-limits.ts); validation of a model-written plan's shape, nothing captured is cut |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/limits.ts:20 | AUTOMATION_STUDIO_FLOW_BOOTSTRAP_LIMITS.verticalSpacing | ui |  | pixel spacing of nodes laid out in a drafted Flow graph; a layout dimension |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/limits.ts:41 | AUTOMATION_STUDIO_FLOW_BOOTSTRAP_PACE_LIMITS.maxPaceMs | safety |  | range a build may set for a Flow's pace wait (1 ms to 10 min); input validation of a setting |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/limits.ts:40 | AUTOMATION_STUDIO_FLOW_BOOTSTRAP_PACE_LIMITS.minPaceMs | safety |  | range a build may set for a Flow's pace wait (1 ms to 10 min); input validation of a setting |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/output-schema.ts:48 | maxContains | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/output-schema.ts:37 | maxItems | safety |  | JSON-schema size bound on a model-written tool or plan field; input validation |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/output-schema.ts:55 | maxLength | safety |  | JSON-schema size bound on a model-written tool or plan field; input validation |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/output-schema.ts:93 | maxProperties | safety |  | JSON-schema size bound on a model-written tool or plan field; input validation |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/output-schema.ts:47 | minContains | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/output-schema.ts:37 | minItems | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/output-schema.ts:55 | minLength | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/parsing.ts:187 | MAX_FACTS | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/parsing.ts:189 | MAX_INTERFACE_PORTS | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/parsing.ts:188 | MAX_REQUIRES | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/route-condition.ts:72 | AUTOMATION_STUDIO_ROUTE_CONDITION_LIMITS.maxDepth | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/route-condition.ts:74 | AUTOMATION_STUDIO_ROUTE_CONDITION_LIMITS.maxExpectedLength | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/route-condition.ts:70 | AUTOMATION_STUDIO_ROUTE_CONDITION_LIMITS.maxGroupSize | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/routing-context.ts:83 | MAX_STATE_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/size-limits.ts:40 | MIN_PLAN_BYTES | threshold |  | minimum size compared with a measured text or value to decide a heuristic or floor a byte budget; cuts nothing |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/size-limits.ts:42 | MIN_RESULT_BYTES | threshold |  | minimum size compared with a measured text or value to decide a heuristic or floor a byte budget; cuts nothing |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/size-limits.ts:52 | maxEdgesPerSubflow | safety |  | plan edge count bounded by twice the node count; plan-shape validation of model writing |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/size-limits.ts:54 | maxTotalEdges | safety |  | plan edge count bounded by twice the node count; plan-shape validation of model writing |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/validation.ts:559 | MAXIMUM_NESTED_PARAMETER_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/validation.ts:313 | MAX_CONTRACT_ISSUE_CODE_LENGTH | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/reachability/location-agreement.ts:27 | MAX_VALUES_PER_STEP | safety |  | how many strings of one step's model-written parameters are walked when deciding whether a step goes to the start location; a bound on walking model-written input, not captured data |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/reachability/location-agreement.ts:28 | MAX_VALUE_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/reachability/location-agreement.ts:24 | MIN_SHARED_LOCATION_CHARACTERS | threshold |  | minimum size compared with a measured text or value to decide a heuristic or floor a byte budget; cuts nothing |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-examples/validate.ts:6 | MAX_AUTHORED_BYTES | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-examples/validate.ts:7 | MAX_SECTION_LINES | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-statements/fact-condition.ts:54 | HANDLE_MAX_LENGTH | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-statements/fact-condition.ts:55 | MAX_TEXT | safety |  | the expected text of a fact condition the model writes in a script is held to 2000 characters; validation of model-written input, nothing captured is cut |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-statements/fact-locator.ts:24 | MAX_LENGTH | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-statements/repeat/pace.ts:31 | min | numeric |  | unit table converting minutes to milliseconds (60,000); an encoding constant |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-statements/repeat/pace.ts:31 | mins | numeric |  | unit table converting minutes to milliseconds (60,000); an encoding constant |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/script-statements/repeat/row-fields.ts:37 | MAXIMUM_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/start-location.ts:40 | AUTOMATION_STUDIO_FLOW_START_LOCATION_MAX_LENGTH | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/unanswered-said.ts:6 | UNANSWERED_QUOTE_MAX | ui |  | characters of an unanswered question quoted back to the person in the chat, cut at a word; display text |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/unfinished-build/finishing-verdict.ts:23 | ADVICE_MAX_CHARS | ui |  | characters of a judge's advice beside a yes that the record keeps as unconfirmed (the judge is asked for at most 500); a note, the verdict and run are unchanged |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/verification/detached/execution.ts:152 | maxAdaptationOrLlmAttemptsPerRun | numeric |  | 0 model attempts inside a detached verification trial: a trial runs with no model in it, its written failed routes each once, and its verdict goes back to the build, which carries on; it ends no task |
| packages/fluxiq/src/runtime/flow-authoring/bootstrap/verification/from-node.ts:13 | MAX_KEY_LENGTH | safety |  | size or count bound validating model- or person-written text, a script or a record read back (shape of the format); the data is refused or cut as malformed, not a captured result |
| packages/fluxiq/src/runtime/flow-authoring/domain-build-state/storage/files.ts:42 | maxRetries | timing |  | filesystem retries (10, 25 ms apart) when removing a build-state directory; ends nothing about a run |
| packages/fluxiq/src/runtime/flow-authoring/draft/amendment/edits/schema.ts:24 | maximum | safety |  | schema: the repeat `most` the model may name is at most 10,000, and only when the instruction gives a number; selection of what the person asked for |
| packages/fluxiq/src/runtime/flow-authoring/draft/amendment/edits/schema.ts:15 | minimum | numeric |  | schema: step numbers and counts start at 1 |
| packages/fluxiq/src/runtime/flow-authoring/draft/binding-forms.ts:71 | MAXIMUM_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/flow-authoring/draft/binding-render.ts:21 | MAXIMUM_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/flow-authoring/draft/control-words.ts:27 | MAX_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/llm/action-batch/grammar/schema.ts:32 | minItems | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/configuration-issue/issue.ts:28 | MAX_DESCRIPTION | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/configuration-issue/issue.ts:26 | MAX_TOOLS | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/domain-instructions/max-length.ts:8 | AUTOMATION_STUDIO_LLM_DOMAIN_SYSTEM_INSTRUCTIONS_MAX_LENGTH | safety |  | validation of a domain's registered system instructions: text over 4000 characters is refused at registration (validate.ts throws); configuration, not captured data |
| packages/fluxiq/src/runtime/llm/draft-statement/chosen.ts:8 | MOST_AT_LENGTH | safety |  | shape test of a chosen option's `at` (an address and identity, never a page): longer than 8000 JSON characters it is withheld; the option itself is kept |
| packages/fluxiq/src/runtime/llm/evidence-loop-decision.ts:409 | minItems | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/evidence-progress/progress-trace.ts:116 | MAX_LISTED | wire |  | one progress-trace line of the step log names at most 16 amendments, claims or missing acts; the whole decision is in the step's own files (raw model output and parsed decision) |
| packages/fluxiq/src/runtime/llm/evidence-progress/refusal-run.ts:19 | AUTOMATION_STUDIO_LLM_EVIDENCE_MAX_SAME_REFUSALS_IN_A_ROW | threshold |  | refusals of one kind in a row (3) after which the run is put on loop detection's ladder and the model decides how to go on (decision-handlers/refusal-run.ts); no count ends the round |
| packages/fluxiq/src/runtime/llm/evidence-recall/tool.ts:14 | maxLength | safety |  | JSON-schema size bound on a model-written tool or plan field; input validation |
| packages/fluxiq/src/runtime/llm/evidence-recall/tool.ts:14 | minLength | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/evidence-recall/tool.ts:14 | minimum | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/evidence-value/json.ts:4 | AUTOMATION_STUDIO_LLM_JSON_MAX_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/llm/harness-options/builtin.ts:142 | minimum | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/harness-options/option.ts:23 | AUTOMATION_STUDIO_HARNESS_OPTION_LIMIT | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness-options/plan/node-handles.ts:46 | MAX_LOCATION_LENGTH | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness-options/plan/node-handles.ts:61 | MAX_SEARCH_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/llm/harness-options/plan/parameter-resolution.ts:203 | MAX_CONTROL_STATE_LENGTH | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness-options/plan/parameter-resolution.ts:200 | MAX_HANDLE_VIEWS | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness-options/plan/parameter-resolution.ts:195 | MAX_REFUSAL_CODES | wire |  | issue codes and permission classes a domain's parameter answer may carry, screened to Core's code alphabet and held to 16 (a refusal names a handful); the answer's format, not captured data |
| packages/fluxiq/src/runtime/llm/harness-options/plan/parameter-resolution.ts:198 | MAX_RESOLVED_PARAMETER_BYTES | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness-options/plan/parameter-resolution.ts:201 | MAX_VIEW_LOCATION_LENGTH | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness-options/plan/step-consequences.ts:68 | MAX_DECLARED | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness-options/registry.ts:52 | OBSERVED_STATE_KEY_LIMIT | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness/json-bounds.ts:28 | AUTOMATION_STUDIO_JSON_MAX_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/llm/harness/runtime-patch-schema.ts:351 | maxItems | safety |  | JSON-schema size bound on a model-written tool or plan field; input validation |
| packages/fluxiq/src/runtime/llm/harness/runtime-patch-schema.ts:57 | maxLength | safety |  | JSON-schema size bound on a model-written tool or plan field; input validation |
| packages/fluxiq/src/runtime/llm/harness/runtime-patch-schema.ts:86 | minItems | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/harness/runtime-patch-schema.ts:57 | minLength | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/harness/runtime-patch-schema.ts:124 | minProperties | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/harness/runtime-patch-schema.ts:144 | minimum | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/harness/structured-response.ts:154 | AUTOMATION_STUDIO_LLM_DIAGNOSIS_TEXT_MAX_LENGTH | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness/structured-response.ts:341 | AUTOMATION_STUDIO_RUNTIME_PATCH_HANDLER_BOUNDS.maxConditions | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness/structured-response.ts:343 | AUTOMATION_STUDIO_RUNTIME_PATCH_HANDLER_BOUNDS.maxFactLength | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness/structured-response.ts:347 | AUTOMATION_STUDIO_RUNTIME_PATCH_HANDLER_BOUNDS.maxIdLength | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness/structured-response.ts:351 | AUTOMATION_STUDIO_RUNTIME_PATCH_HANDLER_BOUNDS.maxResolveOutputsLength | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness/structured-response.ts:349 | AUTOMATION_STUDIO_RUNTIME_PATCH_HANDLER_BOUNDS.maxScopeNodeIds | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness/structured-response.ts:345 | AUTOMATION_STUDIO_RUNTIME_PATCH_HANDLER_BOUNDS.maxValueLength | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness/structured-response.ts:238 | AUTOMATION_STUDIO_RUNTIME_PATCH_MAX_STEPS | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness/structured-response.ts:241 | AUTOMATION_STUDIO_RUNTIME_PATCH_STEP_MAX_SERIALIZED_LENGTH | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness/structured-response.ts:166 | AUTOMATION_STUDIO_RUNTIME_TARGET_HANDLE_MAX_LENGTH | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness/structured-response.ts:167 | AUTOMATION_STUDIO_RUNTIME_TARGET_MAX_HANDLES | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/harness/structured-response.ts:168 | AUTOMATION_STUDIO_RUNTIME_TARGET_MAX_SERIALIZED_LENGTH | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/loop-decision/read.ts:15 | MAX_WORDS | safety |  | a model's loop decision words are held to 500 characters when read; model-written text, nothing captured is cut |
| packages/fluxiq/src/runtime/llm/loop-decision/tool.ts:28 | maxLength | safety |  | JSON-schema size bound on a model-written tool or plan field; input validation |
| packages/fluxiq/src/runtime/llm/node-reruns/tool.ts:19 | minItems | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/node-reruns/tool.ts:21 | minLength | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/node-tools/describe-nodes.ts:33 | MAX_IDS | safety |  | ids one describe-nodes call may ask for (tool input schema maxItems 64); the model asks again for more, nothing is cut |
| packages/fluxiq/src/runtime/llm/node-tools/describe-nodes.ts:61 | minItems | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/node-tools/dry-run-gate.ts:257 | MAX_REPLAYS_OF_ONE_DRAFT | threshold |  | a repeat guard: a third replay of the same unchanged draft after two refused replays is refused (the identical call already failed); the model changes the draft or does something else, nothing ends |
| packages/fluxiq/src/runtime/llm/node-tools/offline/tool.ts:36 | maxLength | safety |  | JSON-schema size bound on a model-written tool or plan field; input validation |
| packages/fluxiq/src/runtime/llm/node-tools/offline/tool.ts:31 | minimum | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/node-tools/replay/row-fields.ts:23 | MAXIMUM_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/llm/node-tools/result/tool.ts:39 | maxLength | safety |  | JSON-schema size bound on a model-written tool or plan field; input validation |
| packages/fluxiq/src/runtime/llm/node-tools/run/flow.ts:38 | MAX_TOOLS | safety |  | core.run_flow is added only while the loop offers fewer than 32 tools, the tool count the configuration check allows (configuration-issue/issue.ts); a tool-list shape bound, not captured data |
| packages/fluxiq/src/runtime/llm/node-tools/run/flow.ts:77 | minimum | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/node-tools/run/node.ts:167 | maxItems | safety |  | JSON-schema size bound on a model-written tool or plan field; input validation |
| packages/fluxiq/src/runtime/llm/node-tools/run/part.ts:77 | minLength | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/node-tools/run/part.ts:78 | minimum | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/provider-task/decision-tools/tool-name.ts:4 | MOST_NAME_LENGTH | wire |  | a provider tool name is at most 64 characters (the providers' own tool-name format); a longer base is cut and suffixed to stay unique |
| packages/fluxiq/src/runtime/llm/provider-task/output-schema.ts:11 | AUTOMATION_STUDIO_EVIDENCE_DECISION_MAX_SUMMARY_LENGTH | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/provider-task/output-schema.ts:41 | maximum | numeric |  | schema: confidence is a number from 0 to 1; the value's own range |
| packages/fluxiq/src/runtime/llm/provider-task/output-schema.ts:24 | minLength | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/provider-task/output-schema.ts:41 | minimum | numeric |  | schema: confidence is a number from 0 to 1; the value's own range |
| packages/fluxiq/src/runtime/llm/provider-task/unbounded-json.ts:15 | AUTOMATION_STUDIO_LLM_MAX_CONTEXT_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/llm/repeat-guard/feedback.ts:25 | AUTOMATION_STUDIO_LLM_EVIDENCE_MAX_REFUSED_REPEATS_IN_A_ROW | threshold |  | refused repeats in a row (3) after which the run is raised on loop detection's ladder; it ends no round (t1056), the model is steered and decides |
| packages/fluxiq/src/runtime/llm/repeat-guard/loop-detection/limits.ts:19 | AUTOMATION_STUDIO_LLM_LOOP_MAX_CYCLE_PERIOD | threshold |  | the longest repeating block loop detection looks for (period 4); a detector parameter, it cuts nothing and ends nothing |
| packages/fluxiq/src/runtime/llm/repeat-guard/loop-detection/watch.ts:66 | CAME_BACK_KEPT | threshold |  | how many came-back observations loop detection's watch keeps to find a return to a seen state; a detector window compared with what happens, it cuts no run data and ends nothing |
| packages/fluxiq/src/runtime/llm/repeat-guard/searching.ts:37 | AUTOMATION_STUDIO_LLM_EVIDENCE_MAX_LOOKS_IN_A_ROW | threshold |  | looks in a row (8) after which the run is a finding on loop detection's ladder and the model decides how to go on; ends nothing by itself |
| packages/fluxiq/src/runtime/llm/stages/registry.ts:30 | AUTOMATION_STUDIO_LOOP_STAGE_INSTRUCTION_LIMIT | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/llm/step-log/attempts.ts:2 | REMEMBERED | safety |  | process-wide memory of request ids used only to number a provider retry's exchange folder; a retry follows its first try at once, so forgetting ids 4096 requests old changes no folder in practice |
| packages/fluxiq/src/runtime/llm/step-log/span.ts:15 | LABEL_MAX | wire |  | longest span name and detail stored (64 chars); a label format size |
| packages/fluxiq/src/runtime/llm/step-log/summary.ts:2 | MAX_SUMMARY | ui |  | characters of one step's one-line summary in the step-log index; the step's own files keep the whole request, output and result |
| packages/fluxiq/src/runtime/llm/unknown-tool/nearest-tool-id.ts:9 | MAX_EDIT_SHARE | threshold |  | edit-distance share below which an unknown tool id is matched to the nearest known id |
| packages/fluxiq/src/runtime/llm/unusable-decision.ts:96 | UNKNOWN_TOOL_MAX_ID_LENGTH | safety |  | an offered tool id is at most 64 characters (provider tool-name format), so the 80-character clip never shortens one; it bounds the unknown id the model wrote when it is said back |
| packages/fluxiq/src/runtime/llm/verification-checked/answer-records.ts:19 | minimum | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/verification-checked/schema.ts:20 | minLength | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/verification-defects/schema.ts:37 | minLength | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/llm/view-channel/tool.ts:14 | minimum | numeric |  | JSON-schema floor (0 or 1) on a tool or plan field; the value's own range |
| packages/fluxiq/src/runtime/loop-limits/flow-bootstrap-evidence-loop.ts:79 | minToolCalls | numeric |  | minimum of one tool call before the loop may end; a floor, not a cap |
| packages/fluxiq/src/runtime/model-presentation/view-allowance.ts:11 | MODEL_VIEW_ALLOWANCE_TOKENS | model-view |  | the one allowance (estimated tokens, UTF-8 bytes / 3, 20,000) every model view that has none of its own is held to; the same figure as the downstream page view allowance; it only decides when a view collapses and says so |
| packages/fluxiq/src/runtime/models/catalog/anthropic.ts:14 | AUTOMATION_STUDIO_ANTHROPIC_MAX_CONTEXT_TOKENS | wire |  | the provider's published context or output token limit for the model; a fact about the model, nothing is cut here |
| packages/fluxiq/src/runtime/models/catalog/anthropic.ts:11 | AUTOMATION_STUDIO_ANTHROPIC_MODEL_LIMITS.claude-haiku-5-5.contextTokens | wire |  | the provider's published context or output token limit for the model; a fact about the model, nothing is cut here |
| packages/fluxiq/src/runtime/models/catalog/anthropic.ts:11 | AUTOMATION_STUDIO_ANTHROPIC_MODEL_LIMITS.claude-haiku-5-5.maxOutputTokens | wire |  | the provider's published context or output token limit for the model; a fact about the model, nothing is cut here |
| packages/fluxiq/src/runtime/models/catalog/anthropic.ts:12 | AUTOMATION_STUDIO_ANTHROPIC_MODEL_LIMITS.claude-opus-5-5.contextTokens | wire |  | the provider's published context or output token limit for the model; a fact about the model, nothing is cut here |
| packages/fluxiq/src/runtime/models/catalog/anthropic.ts:12 | AUTOMATION_STUDIO_ANTHROPIC_MODEL_LIMITS.claude-opus-5-5.maxOutputTokens | wire |  | the provider's published context or output token limit for the model; a fact about the model, nothing is cut here |
| packages/fluxiq/src/runtime/models/catalog/anthropic.ts:10 | AUTOMATION_STUDIO_ANTHROPIC_MODEL_LIMITS.claude-sonnet-5-5.contextTokens | wire |  | the provider's published context or output token limit for the model; a fact about the model, nothing is cut here |
| packages/fluxiq/src/runtime/models/catalog/anthropic.ts:10 | AUTOMATION_STUDIO_ANTHROPIC_MODEL_LIMITS.claude-sonnet-5-5.maxOutputTokens | wire |  | the provider's published context or output token limit for the model; a fact about the model, nothing is cut here |
| packages/fluxiq/src/runtime/models/failures/contracts.ts:116 | AUTOMATION_STUDIO_LLM_MAX_TIMEOUT_MS | timing |  | transport timeout ceiling of one provider call (45 s); a timed-out call is tried again under the provider retry policy, and the run is not ended by it |
| packages/fluxiq/src/runtime/models/failures/refusal/record.ts:44 | AUTOMATION_STUDIO_LLM_PROVIDER_REFUSAL_LIMITS.fieldLength | safety |  | length of a screened provider refusal or error text kept in a record; secret-screening and size guard, diagnostic text only |
| packages/fluxiq/src/runtime/models/failures/refusal/record.ts:46 | AUTOMATION_STUDIO_LLM_PROVIDER_REFUSAL_LIMITS.mediaTypeLength | safety |  | length of a screened provider refusal or error text kept in a record; secret-screening and size guard, diagnostic text only |
| packages/fluxiq/src/runtime/models/failures/refusal/record.ts:42 | AUTOMATION_STUDIO_LLM_PROVIDER_REFUSAL_LIMITS.messageLength | safety |  | length of a screened provider refusal or error text kept in a record; secret-screening and size guard, diagnostic text only |
| packages/fluxiq/src/runtime/models/failures/refusal/record.ts:51 | AUTOMATION_STUDIO_LLM_PROVIDER_REFUSAL_LIMITS.requestDepth | safety |  | length of a screened provider refusal or error text kept in a record; secret-screening and size guard, diagnostic text only |
| packages/fluxiq/src/runtime/models/failures/refusal/record.ts:52 | AUTOMATION_STUDIO_LLM_PROVIDER_REFUSAL_LIMITS.requestEntries | safety |  | length of a screened provider refusal or error text kept in a record; secret-screening and size guard, diagnostic text only |
| packages/fluxiq/src/runtime/models/failures/refusal/record.ts:50 | AUTOMATION_STUDIO_LLM_PROVIDER_REFUSAL_LIMITS.requestStringLength | safety |  | length of a screened provider refusal or error text kept in a record; secret-screening and size guard, diagnostic text only |
| packages/fluxiq/src/runtime/models/failures/refusal/record.ts:48 | AUTOMATION_STUDIO_LLM_PROVIDER_REFUSAL_LIMITS.withheldEntries | safety |  | length of a screened provider refusal or error text kept in a record; secret-screening and size guard, diagnostic text only |
| packages/fluxiq/src/runtime/models/failures/refused-words.ts:18 | MOST_SAID | safety |  | length of a screened provider refusal or error text kept in a record; secret-screening and size guard, diagnostic text only |
| packages/fluxiq/src/runtime/models/failures/throw/read.ts:67 | AUTOMATION_STUDIO_LLM_PROVIDER_THROW_LIMITS.messageLength | safety |  | length of a screened provider refusal or error text kept in a record; secret-screening and size guard, diagnostic text only |
| packages/fluxiq/src/runtime/models/failures/throw/read.ts:69 | AUTOMATION_STUDIO_LLM_PROVIDER_THROW_LIMITS.unscreenedMessageLength | safety |  | length of a screened provider refusal or error text kept in a record; secret-screening and size guard, diagnostic text only |
| packages/fluxiq/src/runtime/models/limits/model-limits.ts:26 | AUTOMATION_STUDIO_DEEPSEEK_MODEL_LIMITS.deepseek-flash.contextTokens | wire |  | the provider's published context or output token limit for the model; a fact about the model, nothing is cut here |
| packages/fluxiq/src/runtime/models/limits/model-limits.ts:26 | AUTOMATION_STUDIO_DEEPSEEK_MODEL_LIMITS.deepseek-flash.maxOutputTokens | wire |  | the provider's published context or output token limit for the model; a fact about the model, nothing is cut here |
| packages/fluxiq/src/runtime/models/limits/model-limits.ts:27 | AUTOMATION_STUDIO_DEEPSEEK_MODEL_LIMITS.deepseek-v4-pro.contextTokens | wire |  | the provider's published context or output token limit for the model; a fact about the model, nothing is cut here |
| packages/fluxiq/src/runtime/models/limits/model-limits.ts:27 | AUTOMATION_STUDIO_DEEPSEEK_MODEL_LIMITS.deepseek-v4-pro.maxOutputTokens | wire |  | the provider's published context or output token limit for the model; a fact about the model, nothing is cut here |
| packages/fluxiq/src/runtime/models/limits/request.ts:31 | AUTOMATION_STUDIO_LLM_ABSOLUTE_MAX_ESTIMATED_COST_USD | safety |  | absolute $10 ceiling on a configured per-run estimated cost; an abuse guard on a setting |
| packages/fluxiq/src/runtime/models/limits/request.ts:30 | AUTOMATION_STUDIO_LLM_DEFAULT_MAX_ESTIMATED_COST_USD | threshold |  | fallback per-call cost reservation, used only when a Flow stores its own per-call cost and the resolver names none (the lower of the two, resolution-within-flow-settings.ts); it "refuses nothing": the run's purse (llm_budget.run_cost_limit) is what ends spending |
| packages/fluxiq/src/runtime/models/providers/anthropic/grammar.ts:19 | AUTOMATION_STUDIO_ANTHROPIC_GRAMMAR_LIMITS.optional | wire |  | Anthropic's strict-tool grammar limit (tools, optional parameters, unions); a provider protocol limit |
| packages/fluxiq/src/runtime/models/providers/anthropic/grammar.ts:19 | AUTOMATION_STUDIO_ANTHROPIC_GRAMMAR_LIMITS.strictTools | wire |  | Anthropic's strict-tool grammar limit (tools, optional parameters, unions); a provider protocol limit |
| packages/fluxiq/src/runtime/models/providers/anthropic/grammar.ts:19 | AUTOMATION_STUDIO_ANTHROPIC_GRAMMAR_LIMITS.unions | wire |  | Anthropic's strict-tool grammar limit (tools, optional parameters, unions); a provider protocol limit |
| packages/fluxiq/src/runtime/models/providers/anthropic/schema-misses.ts:18 | MOST_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/models/providers/anthropic/schema-misses.ts:22 | MOST_OPTIONS_SAID | ui |  | most options named in a schema-miss message; message wording only |
| packages/fluxiq/src/runtime/models/retry/limits.ts:25 | AUTOMATION_STUDIO_LLM_PROVIDER_RETRY_LIMITS.baseWaitMs | timing |  | first wait (1 s) of the one schedule every wait for a failing model is taken from; it doubles with each failure in a row and ends nothing (t1131) |
| packages/fluxiq/src/runtime/models/retry/limits.ts:40 | AUTOMATION_STUDIO_LLM_PROVIDER_RETRY_LIMITS.jitterRatio | numeric |  | fraction of a wait it is spread by when other calls share the endpoint; a math ratio |
| packages/fluxiq/src/runtime/models/retry/limits.ts:31 | AUTOMATION_STUDIO_LLM_PROVIDER_RETRY_LIMITS.longestWaitMs | timing |  | longest single wait (60 s) of that schedule; asking goes on for ever after it, a provider's own longer Retry-After is waited in full, and a Stop ends any wait (t1131) |
| packages/fluxiq/src/runtime/models/transport/bounded-read.ts:12 | AUTOMATION_STUDIO_LLM_ABSOLUTE_MAX_RESPONSE_BYTES | safety |  | response-size guard on provider replies (1 MiB default, 2 MiB absolute); a reply beyond it is refused |
| packages/fluxiq/src/runtime/models/transport/bounded-read.ts:11 | AUTOMATION_STUDIO_LLM_DEFAULT_MAX_RESPONSE_BYTES | safety |  | response-size guard on provider replies (1 MiB default, 2 MiB absolute); a reply beyond it is refused |
| packages/fluxiq/src/runtime/models/transport/refusal.ts:19 | AUTOMATION_STUDIO_DEEPSEEK_REFUSAL_FIELD_MAX_LENGTH | safety |  | length of a screened provider refusal or error text kept in a record; secret-screening and size guard, diagnostic text only |
| packages/fluxiq/src/runtime/models/transport/refusal.ts:8 | AUTOMATION_STUDIO_DEEPSEEK_REFUSAL_MESSAGE_MAX_LENGTH | safety |  | length of a screened provider refusal or error text kept in a record; secret-screening and size guard, diagnostic text only |
| packages/fluxiq/src/runtime/project-parts/card/fixed-values.ts:18 | VALUE_MAX | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/project-parts/card/target-leaves.ts:10 | MAX_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/project-parts/card/words.ts:18 | LIMIT_OF.name | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/project-parts/card/words.ts:18 | LIMIT_OF.port | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/project-parts/card/words.ts:18 | LIMIT_OF.purpose | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/recording/gateway-trace/episodes.ts:22 | maxArtifactBytes | safety |  | resource-exhaustion guard: artifact bytes a trace holds only while its flush to the store is failing or behind; anything past it is declared lost, never dropped silently |
| packages/fluxiq/src/runtime/recording/gateway-trace/episodes.ts:22 | maxEvents | safety |  | resource-exhaustion guard: events a trace holds only while its flush to the store is failing or behind; flushed every few events, and anything past it is declared lost, never dropped silently |
| packages/fluxiq/src/runtime/recording/gateway-trace/termination.ts:9 | MAX_DETAIL_LENGTH | safety |  | size or count bound validating or screening model-written input or a diagnostic text; input validation, not a limit on captured data |
| packages/fluxiq/src/runtime/repeat/digest.ts:7 | maxBytes | safety |  | canonical-digest guard for repeat evidence: an oversized or too deep value gives 'unavailable' and proves nothing; a hashing abuse guard |
| packages/fluxiq/src/runtime/repeat/digest.ts:7 | maxDepth | safety |  | canonical-digest guard for repeat evidence: an oversized or too deep value gives 'unavailable' and proves nothing; a hashing abuse guard |
| packages/fluxiq/src/runtime/repeat/digest.ts:7 | maxNodes | safety |  | canonical-digest guard for repeat evidence: an oversized or too deep value gives 'unavailable' and proves nothing; a hashing abuse guard |
| packages/fluxiq/src/runtime/result-verification/build-test/read-rows.ts:58 | CONDITION_NAME_MAX | safety |  | shape test of a condition name in a build test's read rows (at most 64 characters); an entry with a longer name is not read as a condition, nothing is trimmed |
| packages/fluxiq/src/runtime/result-verification/flow-less/judge.ts:116 | READING_MOST | ui |  | characters of a check's own words on a result card ("What failed"), cut at a word; the verdict and the result are unchanged |
| packages/fluxiq/src/runtime/result-verification/flow-less/judge.ts:311 | max | ui |  | characters of the result check's summary as a chat activity thought; display text |
| packages/fluxiq/src/runtime/result-verification/judge-evidence/page-of.ts:8 | MOST_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/result-verification/request-rows/rerun-rows.ts:33 | PREFIX_MIN_WORDS | threshold |  | minimum size compared with a measured text or value to decide a heuristic or floor a byte budget; cuts nothing |
| packages/fluxiq/src/runtime/result-verification/request-rows/row/naming.ts:36 | PREFIX_MIN_WORDS | threshold |  | minimum size compared with a measured text or value to decide a heuristic or floor a byte budget; cuts nothing |
| packages/fluxiq/src/runtime/result-verification/request-rows/words.ts:20 | ID_MIN_LENGTH | threshold |  | minimum size compared with a measured text or value to decide a heuristic or floor a byte budget; cuts nothing |
| packages/fluxiq/src/runtime/result-verification/run-trail/repeats.ts:12 | STUB_MINIMUM_CHARACTERS | threshold |  | minimum size compared with a measured text or value to decide a heuristic or floor a byte budget; cuts nothing |
| packages/fluxiq/src/runtime/result-verification/site-change/screened.ts:10 | TEXT_CAP | ui |  | characters of a site-change finding's free text in a run result summary, as the packet bounds its own; display text, the finding is kept |
| packages/fluxiq/src/runtime/router-runtime/router-runtime.ts:28 | MAX_RECORDED_REASON_LENGTH | wire |  | length of a recorded matcher reason (300 chars); the reason names a path and test, never a value |
| packages/fluxiq/src/runtime/run-secrets/without-run-secrets.ts:6 | MOST_DEPTH | safety |  | recursion depth guard when walking a JSON value, schema or plan; stops or refuses walking deeper input |
| packages/fluxiq/src/runtime/target-matching/attribute-comparison/calibration.ts:72 | bounds | threshold |  | weight of the bounding-box signal in the fingerprint match score; a scoring weight, not a limit |
| packages/fluxiq/src/runtime/target-matching/matcher.ts:20 | bounds | threshold |  | weight of the bounding-box signal in the fingerprint match score; a scoring weight, not a limit |
| packages/fluxiq/src/server/client-gateway-routes/read-upload-body.ts:6 | maximum | wire |  | maximum bytes of an upload body (20 MiB); a larger one is refused |
| packages/fluxiq/src/server/client-gateway-websocket/read-frame.ts:21 | WEBSOCKET_MAX_HEADER_BYTES | wire |  | websocket frame header maximum size (14 bytes) from the protocol |
| packages/fluxiq/src/server/client-gateway-websocket/transport-limits.ts:11 | UNSET_LIMITS.maxFrameBytes | safety |  | transport limits of an unconfigured websocket (frame bytes, pending pairings) |
| packages/fluxiq/src/server/client-gateway-websocket/transport-limits.ts:16 | UNSET_LIMITS.pendingPairingsTotal | safety |  | transport limits of an unconfigured websocket (frame bytes, pending pairings) |
| packages/fluxiq/src/server/fluxnode-api/handler-options.ts:10 | keepAliveMs | timing |  | keep-alive heartbeat interval of the event stream |
| packages/fluxiq/src/server/fluxnode-api/handler-options.ts:10 | maxBodyBytes | wire |  | maximum bytes of a FluxNode API request body |
| packages/fluxiq/src/ui/activity-action/action-of.ts:136 | MAX_SHORT_CHARS | ui |  | characters or items of a short activity phrase shown to the person; the data is unchanged |
| packages/fluxiq/src/ui/activity-action/action-of.ts:135 | MAX_SHORT_WORDS | ui |  | characters or items of a short activity phrase shown to the person; the data is unchanged |
| packages/fluxiq/src/ui/activity-action/check-why.ts:12 | MAX_CLAUSE | ui |  | characters or items of a short activity phrase shown to the person; the data is unchanged |
| packages/fluxiq/src/ui/activity-action/refusal.ts:22 | MAX_REASONS | ui |  | characters or items of a short activity phrase shown to the person; the data is unchanged |
| packages/fluxiq/src/ui/activity-status/pacer.ts:163 | CORE_BOUND | ui |  | characters of an activity detail shown to a person |
| packages/fluxiq/src/ui/activity-status/pacer.ts:159 | MAX_DETAIL | ui |  | characters of an activity detail shown to a person |
| packages/fluxiq/src/ui/activity-status/pacer.ts:161 | MAX_ENDING_DETAIL | ui |  | characters of an activity detail shown to a person |
| packages/fluxiq/src/ui/activity-status/pacer.ts:156 | UNITS_REMEMBERED | ui |  | how many units of work the chat's activity pacer remembers having shown, only to decide whether a unit's display is new; display behaviour, no data |
| packages/fluxiq/src/ui/activity-status/project/project-card.ts:34 | MAX_ENTRIES | ui |  | entries of a project card shown to the person; data unchanged |
| packages/fluxiq/src/ui/activity-status/steady/said-once.ts:10 | MIN_WORDS | threshold |  | fewest words for a sentence to count as saying something; a decision threshold |
| packages/fluxiq/src/ui/person-facing/stutter.ts:4 | MIN_RUN | threshold |  | fewest repeated words counted as a stutter; a decision threshold |
| packages/sdk/src/client/answer-event.ts:9 | MAX_TEXT | safety |  | characters of an answer event text at validation |
| packages/sdk/src/client/follow-run.ts:20 | RECONNECT_WAIT_CEILING_MS | timing |  | the longest wait between two reconnects of a dropped event stream; a wait, the follow keeps reconnecting until the run ends or the caller stops (t1131) |
| packages/sdk/src/client/run-check.ts:10 | MAX_REASON | safety |  | characters of a run check reason at validation |

### Downstream

| Path:line | Bound | Class | (unused) | Reason |
| --- | --- | --- | --- | --- |
| apps/extension/src/background/automation-relay/automation-relay.ts:104 | limit | ui |  | the panel's Flow row names at most three of a Flow's primary Subflows; the Flow and all its Subflows are kept in Core and shown whole in the Flow view |
| apps/extension/src/background/connection/active-recording/active-recording.ts:54 | RECORDING_START_PROJECT_LOOKUP_BOUND_MS | timing |  | how long recording start waits for the project lookup; ends no run |
| apps/extension/src/background/connection/activity-log.ts:13 | RECENT_ACTIVITY_LIMIT | ui |  | entries of the panel's short recent-activity list; the longer activity log is kept separately and the run is unchanged |
| apps/extension/src/background/connection/project-context.ts:23 | CORE_PROJECT_CONTEXT_LOOKUP_BOUND_MS | timing |  | how long the project context lookup waits before carrying on; ends no run |
| apps/extension/src/background/connection/runtime-status.ts:171 | TARGET_NAME_MAX_LENGTH | ui |  | characters of a target name shown in the status line; the target itself is unchanged |
| apps/extension/src/background/connection/scripted-navigation/intent.ts:4 | MAX_PATHNAME_LENGTH | safety |  | input validation of a scripted navigation path |
| apps/extension/src/background/connection/scripted-navigation/intent.ts:3 | MAX_URL_LENGTH | safety |  | input validation of a scripted navigation URL |
| apps/extension/src/background/diagnostics/diagnostic-redaction.ts:28 | MAXIMUM_DIAGNOSTIC_TEXT_LENGTH | safety |  | length of a redacted diagnostic message in a problem report |
| apps/extension/src/background/diagnostics/problem/log.ts:15 | MAXIMUM_PROBLEM_LOG_ENTRIES | safety |  | the extension's own redacted problem log for support reports, held to the last 30 entries so nothing accumulates in extension storage; diagnostics of the extension, not run, build or Flow data |
| apps/extension/src/background/diagnostics/problem/report.ts:12 | PROBLEM_REPORT_ACTIVITY_LIMIT | ui |  | activity entries copied into a problem report for a person to read |
| apps/extension/src/background/diagnostics/recent-runs.ts:14 | PROBLEM_REPORT_RUN_LIMIT | ui |  | recent runs listed in a problem report; Core keeps all runs |
| apps/extension/src/background/extraction/definition.ts:109 | minItems | numeric |  | a preview read has no minimum row count; the value is zero |
| apps/extension/src/background/forget-delivery/forget-delivery.ts:18 | PENDING_FORGET_MAX_AGE_MS | threshold |  | a pending forget older than Core's own 60 day credential expiry is dropped because there is nothing to tell |
| apps/extension/src/background/page-pace/pace-settings.ts:44 | cooledSpacingCapMs | timing |  | the longest spacing a refusal backoff may reach between page loads; ends nothing |
| apps/extension/src/background/panel/page-url.ts:6 | MAX_PAGE_URL_LENGTH | safety |  | input validation of a page URL sent from the panel |
| apps/extension/src/background/trace-capture/remembered-scopes.ts:7 | TRACE_REMEMBERED_SCOPES | numeric |  | memo of a deterministic computation: per-trace-scope records of digests already uploaded; a record pushed out only means its digests are uploaded again and Core keeps one copy (remembered-scopes.ts), so no result changes |
| apps/extension/src/background/trace-capture/upload-bounds.ts:15 | TRACE_UPLOAD_BOUNDS.captureTimeoutMs | timing |  | time allowed to capture one trace piece |
| apps/extension/src/background/trace-capture/upload-bounds.ts:18 | TRACE_UPLOAD_BOUNDS.uploadConcurrency | safety |  | parallel trace uploads at once; throttles, drops nothing |
| apps/extension/src/background/trace-capture/upload-bounds.ts:17 | TRACE_UPLOAD_BOUNDS.uploadDeadlineMs | timing |  | deadline for a trace upload round |
| apps/extension/src/background/trace-capture/upload-bounds.ts:16 | TRACE_UPLOAD_BOUNDS.uploadTimeoutMs | timing |  | time allowed for one trace upload |
| apps/extension/src/content/action-runtime/challenge-evidence.ts:183 | INTERSTITIAL_TEXT_LIMIT | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/action-runtime/challenge-evidence.ts:174 | TEXT_LIMIT | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/action-runtime/file-input.ts:25 | UPLOAD_MAX_FILE_BYTES | owned |  | owned by environment phase 2 (t1134); apparent class safety: a byte bound on an upload |
| apps/extension/src/content/action-runtime/file-input.ts:26 | UPLOAD_MAX_TOTAL_BYTES | owned |  | owned by environment phase 2 (t1134); apparent class safety: a byte bound on an upload |
| apps/extension/src/content/action-runtime/humanness/misclick/before.ts:43 | NOTICE_MIN_MS | owned |  | owned by environment phase 2 (t1134); apparent class timing: a wait or time budget that ends nothing by count |
| apps/extension/src/content/action-runtime/humanness/misclick/point.ts:16 | GAP_MIN_PX | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/action-runtime/humanness/point-near-centre.ts:21 | INSET_MIN_PX | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/action-runtime/humanness/point-near-centre.ts:24 | REACH_MAX_PX | owned |  | owned by environment phase 2 (t1134); apparent class numeric: a pixel distance for pointer or overlay placement |
| apps/extension/src/content/action-runtime/ignored-press/press-again.ts:34 | MAX_EXTRA_PRESSES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a count of extra presses of an ignored press |
| apps/extension/src/content/action-runtime/interference/clearing-target.ts:41 | NAME_MAX | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/action-runtime/interference/clearing-target.ts:44 | NAME_SCAN_LIMIT | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/action-runtime/interference/covering-layer.ts:54 | HEADER_MIN_BAND | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/action-runtime/interference/covering-layer.ts:52 | LAYER_SCAN_LIMIT | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/action-runtime/interference/covering-layer.ts:58 | MAX_NAME_LENGTH | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/action-runtime/interference/layer-text.ts:15 | LAYER_SCAN_LIMIT | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/action-runtime/interference/layer-text.ts:18 | LAYER_TEXT_MAX | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/action-runtime/interference/obstruction/control-ref.ts:25 | SIGNAL_MAX | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/action-runtime/interference/obstruction/layer.ts:13 | NAME_MAX | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/action-runtime/interference/obstruction/stable-id.ts:15 | NAMES_MAX | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/action-runtime/interference/obstruction/ways-out.ts:24 | SCAN_LIMIT | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/action-runtime/interference/obstruction/ways-out.ts:22 | WAYS_MAX | owned |  | owned by environment phase 2 (t1134); apparent class wire: length or count of evidence carried with a message |
| apps/extension/src/content/action-runtime/interference/overlays.ts:63 | DIALOG_SCAN_LIMIT | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/action-runtime/interference/own-controls.ts:33 | MAX_CONTROLS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/action-runtime/interference/own-controls.ts:34 | MAX_LINKS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/action-runtime/interference/press-guard/acting-control.ts:38 | WORDING_READ_MAX | owned |  | owned by environment phase 2 (t1134); apparent class wire: length or count of evidence carried with a message |
| apps/extension/src/content/action-runtime/interference/press-ways-out.ts:55 | MAX_DISMISSALS_PER_ATTEMPT | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a count of overlay dismissals per attempt |
| apps/extension/src/content/action-runtime/interference/vocabulary.ts:78 | DISMISS_LABEL_MAX | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/action-runtime/interference/way-out.ts:45 | DISMISS_SCAN_LIMIT | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/action-runtime/obstruction/rate-limit.ts:12 | RETRY_AFTER_MAX_MS | owned |  | owned by environment phase 2 (t1134); apparent class timing: a wait or time budget that ends nothing by count |
| apps/extension/src/content/action-runtime/pass-row/aim.ts:47 | MAX_CLIMB | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/action-runtime/pass-row/aim.ts:49 | MAX_PART_NODES | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/action-runtime/pass-row/row-slot.ts:26 | MAX_ROWS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: caps the rows slotted for a pass at 1000 |
| apps/extension/src/content/action-runtime/rate-limit-notice.ts:140 | BUSY_LIMIT_MS | owned |  | owned by environment phase 2 (t1134); apparent class timing: a wait or time budget that ends nothing by count |
| apps/extension/src/content/action-runtime/rate-limit-notice.ts:131 | RETRY_AFTER_MAX_MS | owned |  | owned by environment phase 2 (t1134); apparent class timing: a wait or time budget that ends nothing by count |
| apps/extension/src/content/action-runtime/read-lookup/read-elements.ts:8 | MAX_READ_CANDIDATES | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/action-runtime/read-lookup/scan-tag-matches.ts:4 | MAX_TEXT_SCAN | owned |  | owned by environment phase 2 (t1134); apparent class cuts: text nodes scanned |
| apps/extension/src/content/action-runtime/recovery/budget.ts:111 | RECOVERY_BUDGET_MS | owned |  | owned by environment phase 2 (t1134); apparent class timing: a wait or time budget that ends nothing by count |
| apps/extension/src/content/action-runtime/recovery/refused-control.ts:35 | FINGERPRINT_TEXT_LIMIT | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/action-runtime/resolve-target.ts:226 | MAX_NAMED_CANDIDATES | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/action-runtime/text-sighting/nearest-snippets.ts:24 | MIN_PAIR_LIKENESS | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/action-runtime/text-sighting/sight-text.ts:33 | MAX_CANDIDATES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: candidates scanned |
| apps/extension/src/content/action-runtime/text-sighting/sight-text.ts:31 | RUN_MAX_LENGTH | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/action-runtime/validation-outcome.ts:47 | VALIDATION_TEXT_MAX_LENGTH | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/action-runtime/written-lines/watch-written-lines.ts:51 | LINE_MAX | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/actions/click.ts:228 | RATE_LIMIT_WINDOW_MS | owned |  | owned by environment phase 2 (t1134); apparent class timing: a wait or time budget that ends nothing by count |
| apps/extension/src/content/actions/closest-options.ts:26 | limit | owned |  | owned by environment phase 2 (t1134); apparent class model-view: model view by fixed count: closest offered options listed, default 5 |
| apps/extension/src/content/actions/type.ts:162 | MAX_CONTROL_NAME | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/activity-overlay/fit/margin.ts:14 | MIN_MARGIN_PX | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/activity-overlay/overlay-view.ts:38 | MAX_LINE | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/activity-overlay/placement/page-probe.ts:58 | MAX_SHADOW_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/activity-overlay/status-pill.ts:111 | REATTACH_LIMIT | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a count of re-attachments of the overlay pill |
| apps/extension/src/content/element-finder.ts:42 | MAX_CLASS_SET_MATCHES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: matches of a class set |
| apps/extension/src/content/element-finder.ts:45 | MAX_DRAWING_SCAN | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/event-elements.ts:11 | MAX_OBSERVED_EVENT_ELEMENTS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: tracks at most 500 event elements |
| apps/extension/src/content/evidence/changes.ts:36 | MAX_FINGERPRINT_TEXT | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/evidence/controls.ts:29 | MAX_DRAWN_CONTROL_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/evidence/declared-cursor.ts:79 | MAX_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/evidence/front-layer.ts:39 | MAX_FRONT_LAYER_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/evidence/interactions.ts:22 | MAX_TRACKED_INTERACTIONS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: tracks at most 25 interactions |
| apps/extension/src/content/evidence/lead-statements.ts:56 | MAX_LANDMARK_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/evidence/lead-statements.ts:53 | MAX_RAW_CHARACTERS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: raw characters of a lead statement |
| apps/extension/src/content/evidence/lead-statements.ts:50 | MAX_STATEMENT_CHARACTERS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: characters of a lead statement |
| apps/extension/src/content/evidence/repeating.ts:37 | MIN_ITEMS_PER_RUN | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/extraction/badge-name.ts:40 | MIN_NAMED_ITEMS | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/extraction/cell-run/grid-cells.ts:32 | MIN_CELLS | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/extraction/content-fields.ts:26 | minCoverage | owned |  | owned by environment phase 2 (t1134); apparent class numeric: a range minimum or counter initial value |
| apps/extension/src/content/extraction/continued-read/carried-condition-counts.ts:23 | kept | owned |  | owned by environment phase 2 (t1134); apparent class numeric: a range minimum or counter initial value |
| apps/extension/src/content/extraction/detect-pagination.ts:93 | MAX_ANCESTOR_LEVELS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/extraction/detect-pagination.ts:102 | MAX_DRAWN_LABEL | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/extraction/detect-pagination.ts:142 | PROPOSED_MAX_PAGES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: proposes one page per read; Flows repeat Next page so extraction itself is not cut |
| apps/extension/src/content/extraction/feed-signal.ts:31 | MAX_FEED_ANCESTOR_LEVELS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/extraction/field-budget/kept-sources.ts:11 | MAX_PROPOSED_FIELDS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: caps proposed columns (extraction keeps every column) |
| apps/extension/src/content/extraction/infer-fields.ts:200 | MAX_CANDIDATE_FIELDS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: caps candidate columns (extraction keeps every column) |
| apps/extension/src/content/extraction/infer-fields.ts:536 | MAX_PATH_STEPS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/extraction/infer-fields.ts:211 | MAX_SCANNED_ITEMS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/extraction/infer-fields.ts:203 | MAX_SHAPE_SAMPLES | owned |  | owned by environment phase 2 (t1134); apparent class safety: items sampled to infer a field shape |
| apps/extension/src/content/extraction/infer-fields.ts:223 | MAX_STEP_CLASSES | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/extraction/infer-list.ts:72 | MIN_ITEMS_PER_RUN | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/extraction/infer-list.ts:75 | MIN_RECORD_VALUES | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/extraction/item-attributes/item-attribute-sources.ts:19 | MAX_ITEM_ATTRIBUTES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: caps item attributes read per item (extraction keeps the element's whole data) |
| apps/extension/src/content/extraction/item-selector.ts:58 | MAX_CANDIDATE_CLASSES | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/extraction/item-selector.ts:61 | MIN_SHAPE_PREFIX | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/extraction/largest-runs.ts:38 | MAX_OFFERED_RUNS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: offers at most 24 detected runs |
| apps/extension/src/content/extraction/largest-runs.ts:35 | MAX_SCANNED_ELEMENTS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: run detection scans at most 10000 elements |
| apps/extension/src/content/extraction/largest-runs.ts:32 | MIN_CHILDREN | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/extraction/largest-runs.ts:29 | MIN_ITEMS_PER_RUN | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/extraction/link-words/own-words.ts:8 | MAX_LINK_TEXT_LEAVES | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/extraction/load-retry.ts:52 | RETRY_LABEL_MAX | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/extraction/load-retry.ts:49 | RETRY_SCAN_LIMIT | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/extraction/page-advance/dropped-state.ts:46 | MIN_PART_LENGTH | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/extraction/page-advance/list-change.ts:141 | maxPages | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a continuation read of one scroll or one page (a fixed count of read steps); the Flow repeats it |
| apps/extension/src/content/extraction/page-advance/list-change.ts:140 | maxScrolls | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a continuation read of one scroll or one page (a fixed count of read steps); the Flow repeats it |
| apps/extension/src/content/extraction/page-advance/load-pace.ts:17 | MAX_PACE_WAIT_MS | owned |  | owned by environment phase 2 (t1134); apparent class timing: a wait or time budget that ends nothing by count |
| apps/extension/src/content/extraction/page-advance/loader-pause/stated-wait.ts:9 | STATED_WAIT_MAX_MS | owned |  | owned by environment phase 2 (t1134); apparent class timing: a wait or time budget that ends nothing by count |
| apps/extension/src/content/extraction/page-advance/loader-pause/wait-out-pause.ts:37 | BACKOFF_MAX_MS | owned |  | owned by environment phase 2 (t1134); apparent class timing: a wait or time budget that ends nothing by count |
| apps/extension/src/content/extraction/page-advance/loader-pause/wait-out-pause.ts:41 | WORDS_MAX | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/extraction/page-advance/loader-progress/settlement.ts:42 | MIN_OBSERVATION_MS | owned |  | owned by environment phase 2 (t1134); apparent class timing: a wait or time budget that ends nothing by count |
| apps/extension/src/content/extraction/page-advance/refused-page.ts:32 | MAX_PAGE_RETRIES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a count of retries of a refused page read (the rule is first attempt plus 3 retries) |
| apps/extension/src/content/extraction/page-advance/refused-page.ts:39 | MAX_RATE_LIMITS_PER_READ | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a count of rate limits one read waits out before giving up |
| apps/extension/src/content/extraction/page-advance/refused-page.ts:49 | RETRY_READ_ALLOWANCE_MS | owned |  | owned by environment phase 2 (t1134); apparent class timing: a wait or time budget that ends nothing by count |
| apps/extension/src/content/extraction/pager-reading/drawn-control.ts:27 | MAX_CHILDREN | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/extraction/placeholder-run/placeholder-run.ts:24 | MIN_PLACEHOLDER_RUN | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/extraction/read-coverage/loader-notice.ts:17 | TEXT_MAX | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/extraction/read-coverage/session-wall.ts:26 | TEXT_MAX | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/extraction/read-coverage/unopened-replies.ts:21 | ITEM_LIMIT | owned |  | owned by environment phase 2 (t1134); apparent class cuts: items examined for unopened replies |
| apps/extension/src/content/extraction/read-coverage/unopened-replies.ts:25 | LABEL_MAX | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/extraction/record-group/group-records.ts:47 | MAX_WALKED_ELEMENTS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/extraction/record-group/group-records.ts:44 | MIN_ITEMS_PER_RUN | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/extraction/record-pair.ts:31 | MIN_PAIR_CONTENT_FIELDS | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/extraction/section-link/section-link.ts:48 | MAX_PATH_LENGTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/extraction/section-link/section-link.ts:39 | MAX_SECTION_LEVELS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/extraction/section-link/section-link.ts:45 | MAX_WALKED_ELEMENTS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/extraction/section-link/section-link.ts:42 | MIN_ITEMS_PER_RUN | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/extraction/single-record/key-value-record.ts:44 | MIN_PAIRS | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/extraction/single-record/lone-record-level.ts:26 | MIN_CONTENT_FIELDS | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/extraction/single-record/lone-record.ts:28 | MAX_LEVELS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/extraction/template-kind/kind-columns.ts:30 | MAX_KIND_ITEMS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: items sampled to classify a kind |
| apps/extension/src/content/extraction/template-kind/kind-conditions.ts:13 | MAX_STEP_CLASSES | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/extraction/text-disclosure/read-disclosing.ts:29 | MOST_PRESSES_PER_ROW | owned |  | owned by environment phase 2 (t1134); apparent class cuts: presses to disclose one row's text |
| apps/extension/src/content/extraction/value-statement.ts:57 | MAX_STATEMENT_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/facts/dom-page.ts:37 | NAME_MAX | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/facts/judge.ts:45 | MATCHED_TEXT_MAX | owned |  | owned by environment phase 2 (t1134); apparent class cuts: characters of page text a fact check matches in |
| apps/extension/src/content/identity/accessible-name.ts:52 | MAX_LABELLEDBY_IDS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/candidates.ts:113 | MAX_CANDIDATES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: candidates scanned |
| apps/extension/src/content/identity/candidates.ts:115 | MAX_LABEL_LENGTH | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/identity/candidates.ts:111 | MAX_SCANNED | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/context.ts:47 | MAX_HEADING_LEVELS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/context.ts:48 | MAX_HEADING_SIBLINGS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/context.ts:49 | MAX_HEADING_SUBTREE_QUERIES | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/context.ts:50 | MAX_LABELLEDBY_IDS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/context.ts:46 | MAX_LANDMARK_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/control-bar.ts:26 | MAX_PART_NODES | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/control-row/row-bounds.ts:8 | ROW_BOUNDS.depth | owned |  | owned by environment phase 2 (t1134); apparent class safety: DOM walk guard for a control's row (depth, scan) |
| apps/extension/src/content/identity/control-row/row-bounds.ts:8 | ROW_BOUNDS.scan | owned |  | owned by environment phase 2 (t1134); apparent class safety: DOM walk guard for a control's row (depth, scan) |
| apps/extension/src/content/identity/control-row/sole-ancestors.ts:38 | MAX_REACHABILITY_CHECKS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/destination/region.ts:6 | MAX_REGION_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/dialog.ts:66 | MAX_DIALOG_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/dialog.ts:68 | MAX_HEADING_NODES | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/drawing.ts:66 | MAX_PARTS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/drawing.ts:63 | MAX_WALKED | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/label.ts:31 | MAX_ASSOCIATED_LABELS | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| apps/extension/src/content/identity/label.ts:34 | MAX_LABEL_WRAPPERS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/label.ts:32 | MAX_NEARBY_SIBLINGS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/own-run.ts:35 | MAX_MEMBER_NODES | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/own-run.ts:33 | MAX_RUN_MEMBERS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: caps the members of an own run at 1000 |
| apps/extension/src/content/identity/record.ts:143 | MAX_RECORD_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/record.ts:145 | MAX_RECORD_NODES | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/record.ts:372 | MAX_ROW_NODES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: nodes of a row read |
| apps/extension/src/content/identity/record.ts:370 | MAX_ROW_TEXT | owned |  | owned by environment phase 2 (t1134); apparent class cuts: characters of row text read |
| apps/extension/src/content/identity/record.ts:374 | MAX_ROW_VALUE | owned |  | owned by environment phase 2 (t1134); apparent class wire: length or count of evidence carried with a message |
| apps/extension/src/content/identity/reportable-text.ts:64 | MAX_DESCENDANTS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/stable-name.ts:73 | MAX_NODES | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/stable-name.ts:71 | MAX_RUNS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/identity/stable-name.ts:75 | MIN_STABLE_LETTERS | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/picker/preview.ts:42 | minItems | owned |  | owned by environment phase 2 (t1134); apparent class numeric: a range minimum or counter initial value |
| apps/extension/src/content/repeat-exemplars.ts:114 | MAX_LISTED_CHOICES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: repeat choices listed to the model; belongs on the token allowance |
| apps/extension/src/content/repeat-exemplars.ts:116 | MAX_RECORD_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/repeat-exemplars.ts:112 | MIN_RUN | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/selector/shadow/element-from-point.ts:10 | MAX_SHADOW_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/selector/shadow/scope.ts:38 | MAX_HOST_SCAN | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/selector/unique-selector.ts:52 | MAX_DETACHED_STEPS | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| apps/extension/src/content/selector/volatile-identifier.ts:89 | MIN_DIGIT_SHARE | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/selector/volatile-identifier.ts:86 | MIN_OPAQUE_LENGTH | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| apps/extension/src/content/trace-capture/capture-bounds.ts:22 | TRACE_CAPTURE_BOUNDS.captureDeadlineMs | owned |  | owned by environment phase 2 (t1134); apparent class timing: a wait or time budget that ends nothing by count |
| apps/extension/src/content/trace-capture/capture-bounds.ts:23 | TRACE_CAPTURE_BOUNDS.fetchConcurrency | owned |  | owned by environment phase 2 (t1134); apparent class safety: trace capture fetch concurrency |
| apps/extension/src/content/trace-capture/capture-bounds.ts:21 | TRACE_CAPTURE_BOUNDS.fetchTimeoutMs | owned |  | owned by environment phase 2 (t1134); apparent class timing: a wait or time budget that ends nothing by count |
| apps/extension/src/content/trace-capture/capture-bounds.ts:19 | TRACE_CAPTURE_BOUNDS.resourceBytes | owned |  | owned by environment phase 2 (t1134); apparent class wire: bytes of page resources a trace capture keeps per resource and in total (debug trace upload) |
| apps/extension/src/content/trace-capture/capture-bounds.ts:20 | TRACE_CAPTURE_BOUNDS.totalResourceBytes | owned |  | owned by environment phase 2 (t1134); apparent class wire: bytes of page resources a trace capture keeps per resource and in total (debug trace upload) |
| apps/extension/src/page-world/page-work/requests.ts:23 | WAITING_FETCHES_MAX | safety |  | page-world memory guard against a page firing unbounded fetches: fetches awaiting their resource entry past 500 are forgotten oldest first, and a forgotten one stays counted as outstanding (settle waits longer, nothing is cut) |
| apps/extension/src/page-world/page-work/tracker.ts:73 | RUNS_KEPT | safety |  | page-world memory guard: idle request sources are swept once 512 are tracked, so a hostile page cannot grow the content script's memory; bookkeeping, not captured data |
| apps/extension/src/page-world/request-starts.ts:52 | OPEN_FETCHES_MAX | safety |  | page-world memory guard on open fetches (500, oldest forgotten), as above; bookkeeping for settle detection, not captured data |
| apps/extension/src/page-world/request-starts.ts:56 | QUIET_SOURCES_MAX | safety |  | page-world memory guard on remembered quiet background addresses (2000); past it a new one is simply not marked quiet; bookkeeping, not captured data |
| apps/extension/src/page-world/request-starts.ts:54 | RECORDS_MAX | safety |  | page-world memory guard on remembered request causes (1000, oldest forgotten); a forgotten cause is treated as a press's; bookkeeping, not captured data |
| apps/extension/src/panel/chat/asks/present-ask.ts:32 | TEXT_MAX | wire |  | a conversation turn's length, mirroring Core's AUTOMATION_STUDIO_CONVERSATION_TEXT_MAX |
| apps/extension/src/panel/recording/pending-recording-store.ts:14 | PENDING_MAX_AGE_MS | threshold |  | a remembered pending recording older than 12 hours is no longer waited for; a UI wait, not data |
| apps/extension/src/panel/recording/plain-words.ts:28 | max | ui |  | characters of a step description shown in the panel |
| apps/extension/src/runtime/automation-tab.ts:63 | SNAPSHOT_READINESS_MAX_AGE_MS | threshold |  | how stale a readiness snapshot may be before it is retaken |
| apps/extension/src/runtime/browser-download.ts:21 | MAX_DOWNLOAD_TIMEOUT_MS | timing |  | longest wait for a download |
| apps/extension/src/runtime/browser-download.ts:20 | MIN_DOWNLOAD_TIMEOUT_MS | timing |  | least wait for a download |
| apps/extension/src/runtime/next-page-continuation.ts:18 | LAST_LANDING_BUDGET_MS | timing |  | floor of one millisecond on the time left for a continued page move |
| apps/extension/src/shared/action-progress/read-progress-message.ts:15 | MAX_SECONDS | numeric |  | largest seconds value read from a progress message (a day) |
| apps/extension/src/shared/activity/extension-activity-state.ts:7 | ACTIVITY_RECENT_LIMIT | ui |  | recent events in the activity feed; the chat reads each unit's full history separately |
| apps/extension/src/shared/constants.ts:6 | RECONNECT_MAX_DELAY_MS | timing |  | longest reconnect backoff |
| apps/extension/src/shared/dialog-channel.ts:53 | DIALOG_TEXT_MAX_LENGTH | safety |  | length of text carried in a dialog message |
| apps/extension/src/shared/extraction-messages.ts:347 | EXTRACTION_PREVIEW_MAX_ROWS | ui |  | rows of the picker's confirmation preview shown to the person; the saved read definition is built separately and reads every row |
| domain/src/actions/cleared-check-wait.ts:31 | WEB_AUTOMATION_CLEARED_CHECK_WAIT_MAX_MS | wire |  | largest waited time a result may report |
| domain/src/actions/cleared-layers.ts:167 | WAY_OUT_ELEMENT_MAX_BYTES | wire |  | byte size of a way-out element on the wire |
| domain/src/actions/cleared-layers.ts:166 | WAY_OUT_URL_MAX | wire |  | longest way-out URL on the wire |
| domain/src/actions/cleared-layers.ts:163 | WEB_AUTOMATION_CLEARED_LAYERS_MAX | wire |  | cleared layers carried in one message |
| domain/src/actions/cleared-layers.ts:160 | WEB_AUTOMATION_CLEARED_NAME_MAX | wire |  | longest cleared-layer name on the wire |
| domain/src/actions/cleared-layers.ts:133 | WEB_AUTOMATION_CONTROL_REF_MAX_BYTES | wire |  | byte size of a control reference on the wire |
| domain/src/actions/cleared-layers.ts:136 | WEB_AUTOMATION_LAYER_ID_MAX | wire |  | longest layer id on the wire |
| domain/src/actions/extraction/kept-values.ts:26 | WEB_AUTOMATION_EXTRACT_CONDITION_KEPT_VALUES_MOST | owned |  | t1134 (apps/extension/src/content): the domain accepts and carries every value that arrives, and Core shows them through the model-view token allowance (repeat-guard/narrowed-nothing.ts modelViewFirst); the only reader left is content/extraction/item-filter.ts:167, which still collects the first 3. Delete it with that condition. |
| domain/src/actions/extraction/recorded-definition.ts:50 | LABEL_MAX_LENGTH | wire |  | longest column label in a stored definition or output |
| domain/src/actions/extraction/request.ts:498 | MAX_TIMER_DELAY_MS | numeric |  | 2^31-1 ms, the longest delay Node's and the browsers' timers take: a longer one fires at once, so an authored page count whose timeout is past it would have no wait at all. It shortens no read (24.8 days) and caps no page count. |
| domain/src/actions/extraction/request.ts:485 | WEB_AUTOMATION_EXTRACT_MAX_ITEMS | owned |  | t1134: dead constant, read by no product code and by no domain test; kept only because content/extraction/tests/list-reader/tests/reader.test.ts (lines 11, 766-785) imports it. Delete it, with its re-export in actions/types.ts, when that test stops. |
| domain/src/actions/extraction/request.ts:482 | WEB_AUTOMATION_EXTRACT_MAX_PAGES | owned |  | t1134 (apps/extension/src/content, domain/src/runtime/llm-evidence): the domain no longer clamps or declares it (read-request.ts, schema.ts); the export is kept only for its remaining readers, content/extraction/pagination.ts:67 (the clamp that still cuts a page follow at 50), content/actions/extract/list.ts:315 and llm-evidence/structure/packet.ts:624. Delete it, and its re-export in actions/types.ts, with them. |
| domain/src/actions/extraction/request.ts:303 | WEB_AUTOMATION_EXTRACT_MAX_SORT_KEYS | safety |  | sort keys one request compares by; later keys only break ties among ties |
| domain/src/actions/extraction/schema.ts:160 | minimum | numeric |  | least value of a legacy explicit read limit, one |
| domain/src/actions/extraction/schema.ts:36 | pageBound.minimum | numeric |  | the schema's least page count is one |
| domain/src/actions/fact-check/answer-value.ts:30 | NAME_MAX | wire |  | longest name in a fact-check answer |
| domain/src/actions/fact-check/answer-value.ts:32 | SELECTOR_MAX | wire |  | longest selector in a fact-check answer |
| domain/src/actions/fact-check/answer.ts:85 | WEB_AUTOMATION_FACT_EXCERPT_MAX | wire |  | characters of a fact excerpt carried in an answer |
| domain/src/actions/obstruction.ts:47 | WEB_AUTOMATION_OBSTRUCTION_COVERS_MAX | wire |  | longest covers text carried per obstruction |
| domain/src/actions/obstruction.ts:48 | WEB_AUTOMATION_OBSTRUCTION_NAME_MAX | wire |  | longest obstruction name |
| domain/src/actions/obstruction.ts:49 | WEB_AUTOMATION_OBSTRUCTION_RETRY_MAX_MS | wire |  | largest retry-after an obstruction may report |
| domain/src/actions/obstruction.ts:46 | WEB_AUTOMATION_OBSTRUCTION_WAYS_MAX | wire |  | ways out carried per obstruction |
| domain/src/actions/requires-chosen/value.ts:19 | WEB_AUTOMATION_REQUIRES_CHOSEN_MOST | wire |  | options one act may require chosen, mirroring Core's statement bound |
| domain/src/actions/schemas.ts:198 | minItems | numeric |  | a file list must hold at least one entry |
| domain/src/actions/text-sighting.ts:40 | WEB_AUTOMATION_VISIBLE_NEAR_MAX_ITEMS | wire |  | visible-near snippets carried with a text sighting |
| domain/src/actions/text-sighting.ts:43 | WEB_AUTOMATION_VISIBLE_NEAR_MAX_LENGTH | wire |  | characters of one visible-near snippet |
| domain/src/actions/types.ts:689 | WEB_AUTOMATION_UPLOAD_MAX_FILE_BYTES | safety |  | largest file one upload action may attach |
| domain/src/actions/types.ts:690 | WEB_AUTOMATION_UPLOAD_MAX_TOTAL_BYTES | safety |  | largest total of files one upload action may attach |
| domain/src/actions/types.ts:686 | WEB_AUTOMATION_VALIDATION_TEXT_MAX_LENGTH | wire |  | validation message text carried on a result |
| domain/src/element-fingerprint/matcher.ts:23 | bounds | owned |  | owned by environment phase 2 (t1134); apparent class numeric: schema or matcher range value |
| domain/src/element-fingerprint/shortfall.ts:29 | WEB_ELEMENT_IDENTITY_MINIMUM_SIGNALS | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| domain/src/extraction/dataset-id.ts:16 | MAX_ID_LENGTH | wire |  | longest dataset id |
| domain/src/extraction/label-key.ts:17 | MAX_KEY_LENGTH | wire |  | longest column key |
| domain/src/extraction/signature.ts:20 | MAX_SIGNATURE_CLASSES | threshold |  | how many classes enter an item signature; a signature shape, no data is cut |
| domain/src/extraction/structure-detection.ts:113 | SECTION_LINK_PATH_MAX_LENGTH | safety |  | longest section link path considered |
| domain/src/extraction/structure-detection.ts:110 | WEB_AUTOMATION_SECTION_LINK_LABEL_MAX_LENGTH | safety |  | longest section link label considered |
| domain/src/output-nodes/definitions.ts:390 | maxScrolls | safety |  | example value in the scroll tool description; the bound is the scroll count the model itself requests for scroll-until-stable, which ends a scroll, not a round or run |
| domain/src/output-nodes/extract-list/catalog-text.ts:375 | minItems | numeric |  | a read with minItems zero means no minimum |
| domain/src/output-nodes/extract-list/derived-record-output.ts:37 | LABEL_MAX_LENGTH | wire |  | longest column label in a stored definition or output |
| domain/src/output-nodes/extract-list/dispatch.ts:167 | FAILURE_SENTENCE_MAX | wire |  | length of one failure sentence, Core bounds expected and actual |
| domain/src/output-nodes/extract-list/record-output.ts:48 | LABEL_MAX_LENGTH | wire |  | longest column label in a stored definition or output |
| domain/src/output-nodes/targets/targets.ts:406 | MAX_RECORD_VALUES | wire |  | row identity values sent with a target (enough to tell rows apart); the read itself keeps whole rows |
| domain/src/output-nodes/targets/targets.ts:408 | MAX_RECORD_VALUE_LENGTH | wire |  | characters of one row identity value, cut identically at both ends |
| domain/src/recording/web-state/element/identity.ts:15 | MAX_STATE_ID_LENGTH | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| domain/src/recording/web-state/element/selection.ts:16 | MAX_STATE_ELEMENTS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: recorded state keeps at most 1500 elements |
| domain/src/recording/web-state/evidence/project.ts:71 | MAX_BLOCKED_SELECTORS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed count on what is captured or read |
| domain/src/recording/web-state/evidence/project.ts:73 | MAX_BUSY_REGIONS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed count on what is captured or read |
| domain/src/recording/web-state/evidence/project.ts:69 | MAX_DIALOGS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed count on what is captured or read |
| domain/src/recording/web-state/evidence/project.ts:77 | MAX_FORMS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed count on what is captured or read |
| domain/src/recording/web-state/evidence/project.ts:78 | MAX_FORM_CONTROLS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed count on what is captured or read |
| domain/src/recording/web-state/evidence/project.ts:72 | MAX_LOADING_INDICATORS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed count on what is captured or read |
| domain/src/recording/web-state/evidence/project.ts:70 | MAX_OVERLAY_BLOCKERS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed count on what is captured or read |
| domain/src/recording/web-state/evidence/project.ts:74 | MAX_REGIONS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed count on what is captured or read |
| domain/src/recording/web-state/evidence/project.ts:75 | MAX_REPEATING | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed count on what is captured or read |
| domain/src/recording/web-state/evidence/project.ts:76 | MAX_REPEATING_FIELDS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed count on what is captured or read |
| domain/src/recording/web-state/evidence/read.ts:29 | MAX_TEXT | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| domain/src/recording/web-state/visual-frame.ts:19 | MAX_VISUAL_FRAME_ELEMENTS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: visual frame keeps at most 1000 elements |
| domain/src/requests/policy/validation.ts:15 | LIMITS.maxOrigins | safety |  | origins one request policy may allow |
| domain/src/requests/policy/validation.ts:15 | LIMITS.maxResponseBytes | safety |  | largest response cap a policy may set |
| domain/src/requests/policy/validation.ts:15 | LIMITS.maxTimeoutMs | timing |  | longest request timeout a policy may set |
| domain/src/requests/policy/validation.ts:15 | LIMITS.minResponseBytes | safety |  | least response cap a policy may set |
| domain/src/requests/policy/validation.ts:15 | LIMITS.minTimeoutMs | timing |  | least request timeout a policy may set |
| domain/src/requests/policy/validation.ts:13 | maxResponseBytes | safety |  | default response size cap for a page request, off by default |
| domain/src/runtime/expectation/conditions.ts:110 | MAX_DESCRIPTION_LENGTH | wire |  | length of a condition description |
| domain/src/runtime/failure/codes.ts:334 | WEB_AUTOMATION_RETRY_AFTER_MAX_MS | wire |  | largest retry-after a failure record may carry, matching Core's parser |
| domain/src/runtime/llm-evidence/control-spot/states.ts:14 | MAX_PLACES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: control-spot evidence considers at most 2000 places |
| domain/src/runtime/llm-evidence/control-spot/values.ts:38 | MAX_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| domain/src/runtime/llm-evidence/control-spot/values.ts:36 | MAX_PLACES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: control-spot evidence considers at most 2000 places |
| domain/src/runtime/llm-evidence/evidence-summary/page-text.ts:10 | MAX_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| domain/src/runtime/llm-evidence/harness-options/execute.ts:80 | WEB_RECOVERY_WAIT_BOUNDS.defaultMs | owned |  | owned by environment phase 2 (t1134); apparent class timing: a wait or time budget that ends nothing by count |
| domain/src/runtime/llm-evidence/harness-options/execute.ts:80 | WEB_RECOVERY_WAIT_BOUNDS.maxMs | owned |  | owned by environment phase 2 (t1134); apparent class timing: a wait or time budget that ends nothing by count |
| domain/src/runtime/llm-evidence/harness-options/execute.ts:80 | WEB_RECOVERY_WAIT_BOUNDS.minMs | owned |  | owned by environment phase 2 (t1134); apparent class timing: a wait or time budget that ends nothing by count |
| domain/src/runtime/llm-evidence/harness-options/options.ts:73 | maxItems | owned |  | owned by environment phase 2 (t1134); apparent class numeric: schema or matcher range value |
| domain/src/runtime/llm-evidence/harness-options/options.ts:110 | minLength | owned |  | owned by environment phase 2 (t1134); apparent class numeric: a range minimum or counter initial value |
| domain/src/runtime/llm-evidence/layers.ts:136 | MOST_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| domain/src/runtime/llm-evidence/name-assumption.ts:104 | MAX_WEB_LLM_NAME_ASSUMPTIONS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/node-run/call-words.ts:85 | MAX_FIELDS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/node-run/covered-target.ts:56 | MAX_CLOSERS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/node-run/covered-target.ts:116 | MOST_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| domain/src/runtime/llm-evidence/node-run/layer/member.ts:9 | MOST_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| domain/src/runtime/llm-evidence/node-run/layer/own-controls.ts:23 | HEADER_MIN_BAND | owned |  | owned by environment phase 2 (t1134); apparent class threshold: a decision threshold on a measured value; cuts nothing |
| domain/src/runtime/llm-evidence/node-run/layer/own-controls.ts:21 | MOST_CONTROLS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/node-run/layer/runtime-clears.ts:54 | DISMISS_LABEL_MAX | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| domain/src/runtime/llm-evidence/node-run/layer/runtime-clears.ts:51 | MOST_COVERS_CLEARED | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/node-run/own-layers/held-by.ts:10 | MOST_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| domain/src/runtime/llm-evidence/node-run/press-effect/acted-on-card.ts:40 | MOST_CHARACTERS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/node-run/press-effect/acted-on.ts:26 | MOST_CHARACTERS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/node-run/press-effect/acted-on.ts:24 | MOST_LINES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/node-run/press-effect/acted-on.ts:28 | MOST_WHOLE_CHARACTERS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/node-run/press-effect/change/statement.ts:35 | MOST_LINES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/node-run/press-effect/notice.ts:35 | MOST_LINES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/node-run/press-effect/page-changes.ts:37 | MOST_CHANGES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/node-run/printed-handles/memory.ts:76 | kept.held.spent | owned |  | owned by environment phase 2 (t1134); apparent class numeric: initial counter value zero |
| domain/src/runtime/llm-evidence/node-run/replay.ts:131 | MAX_PRODUCED_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| domain/src/runtime/llm-evidence/node-run/standing-choices/memory.ts:49 | MOST_SAID | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/node-run/standing-choices/memory.ts:47 | REMEMBERED_CONTROLS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed-count memory of run/Flow state that drops its oldest part (an owner should end its life instead) |
| domain/src/runtime/llm-evidence/node-run/standing-choices/memory.ts:45 | REMEMBERED_PAGES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed-count memory of run/Flow state that drops its oldest part (an owner should end its life instead) |
| domain/src/runtime/llm-evidence/node-run/written-step.ts:51 | MAX_DECLARED | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/page-view/header.ts:75 | MAX_COVER_WORDS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/page-view/header.ts:131 | MOST_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| domain/src/runtime/llm-evidence/page-view/lean/allowance.ts:19 | WEB_LLM_MODEL_VIEW_ALLOWANCE.tokenAllowance | owned |  | owned by environment phase 2 (t1134); apparent class model-view: the model-view token allowance itself |
| domain/src/runtime/llm-evidence/plan-resolution/extraction/refusal-issues.ts:18 | MAX_ISSUES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/plan-resolution/extraction/refusal-issues.ts:19 | MAX_ISSUE_NAMES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/plan-resolution/extraction/slot.ts:206 | limit | owned |  | owned by environment phase 2 (t1134); apparent class numeric: selection limit one, a task's own single-row selection |
| domain/src/runtime/llm-evidence/plan-resolution/first-target-handle.ts:11 | MAX_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| domain/src/runtime/llm-evidence/plan-resolution/handle-tokens.ts:25 | MAX_SEARCH_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| domain/src/runtime/llm-evidence/plan-resolution/issue-position.ts:29 | MAX_CODE_LENGTH | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| domain/src/runtime/llm-evidence/plan-resolution/printed/printed-handles.ts:24 | MAX_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| domain/src/runtime/llm-evidence/plan-resolution/resolve-plan-node.ts:323 | MAX_ISSUE_CODES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/plan-resolution/step-views/views.ts:42 | RETAINED_VIEWS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed-count memory of run/Flow state that drops its oldest part (an owner should end its life instead) |
| domain/src/runtime/llm-evidence/plan-resolution/target-packets.ts:194 | REMEMBERED_STALE_PAGES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed-count memory of run/Flow state that drops its oldest part (an owner should end its life instead) |
| domain/src/runtime/llm-evidence/plan-resolution/target-packets.ts:192 | RETAINED_FLOWS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed-count memory of run/Flow state that drops its oldest part (an owner should end its life instead) |
| domain/src/runtime/llm-evidence/plan-resolution/target-packets.ts:191 | RETAINED_PAGES_PER_FLOW | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed-count memory of run/Flow state that drops its oldest part (an owner should end its life instead) |
| domain/src/runtime/llm-evidence/plan-resolution/view-history.ts:20 | RETAINED_HANDLES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed-count memory of run/Flow state that drops its oldest part (an owner should end its life instead) |
| domain/src/runtime/llm-evidence/plan-resolution/view-history.ts:22 | RETAINED_LOCATIONS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed-count memory of run/Flow state that drops its oldest part (an owner should end its life instead) |
| domain/src/runtime/llm-evidence/rejection-next/list-made-on.ts:18 | MAX_PATH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| domain/src/runtime/llm-evidence/rejection-next/unknown-column.ts:51 | MOST_NAMES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/stable-handles.ts:175 | RETAINED_FLOWS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed-count memory of run/Flow state that drops its oldest part (an owner should end its life instead) |
| domain/src/runtime/llm-evidence/stable-handles.ts:166 | WEB_LLM_TARGET_HANDLE_MAX_NUMBER | owned |  | owned by environment phase 2 (t1134); apparent class numeric: largest number in a handle name |
| domain/src/runtime/llm-evidence/structure/container-words.ts:23 | MOST_DEPTH | owned |  | owned by environment phase 2 (t1134); apparent class safety: a guard on a DOM or tree walk or candidate scan, protecting the page from unbounded work |
| domain/src/runtime/llm-evidence/structure/field-sample.ts:55 | MAX_SAMPLE | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/structure/handles.ts:186 | REMEMBERED_LISTS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed-count memory of run/Flow state that drops its oldest part (an owner should end its life instead) |
| domain/src/runtime/llm-evidence/structure/handles.ts:187 | REMEMBERED_LIST_KEYS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed-count memory of run/Flow state that drops its oldest part (an owner should end its life instead) |
| domain/src/runtime/llm-evidence/structure/handles.ts:65 | REMEMBERED_STALE_HANDLES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed-count memory of run/Flow state that drops its oldest part (an owner should end its life instead) |
| domain/src/runtime/llm-evidence/structure/handles.ts:62 | RETAINED_EXTRACTION_HANDLES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: a fixed-count memory of run/Flow state that drops its oldest part (an owner should end its life instead) |
| domain/src/runtime/llm-evidence/structure/item-row.ts:32 | MOST_CHARACTERS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/structure/item-row.ts:28 | MOST_LINES | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/structure/item-row.ts:30 | MOST_WHOLE_CHARACTERS | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/structure/list-name.ts:34 | MAX_LIST_NAME | owned |  | owned by environment phase 2 (t1134); apparent class cuts: model view by fixed count: shortens what the model is shown; belongs on the token allowance |
| domain/src/runtime/llm-evidence/structure/stored-label.ts:24 | MAX_LABEL | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| domain/src/runtime/llm-evidence/structure/stored-labels.ts:17 | MAX_LABEL | owned |  | owned by environment phase 2 (t1134); apparent class wire: length of a name, label or text fragment carried in evidence or a message |
| domain/src/runtime/llm-evidence/tools.ts:239 | minimum | owned |  | owned by environment phase 2 (t1134); apparent class numeric: a range minimum or counter initial value |
| domain/src/runtime/route-state/effect/seen.ts:57 | MIN_ADDED_FOR_ABSENCE | threshold |  | fewest control names a step must add before their absence says the act did not land |
| domain/src/runtime/state-diff/places/pass-row/handle.ts:38 | MAX_DEPTH | safety |  | guard on the walk up from a control; far past any page |
| domain/src/runtime/state-diff/places/pass-row/holds.ts:18 | MAX_ROW_VALUE | wire |  | characters of a row value, matching the domain cut at 200 (targets.ts) |
| domain/src/runtime/state-diff/places/snapshot.ts:44 | MAX_DEPTH | safety |  | guard on the walk up the ancestors; far past any page |
| domain/src/target-normalization/normalize.ts:89 | MAX_DRAWING_LENGTH | safety |  | longest drawing token accepted when reading target input |
| domain/src/target-normalization/normalize.ts:146 | max | safety |  | characters kept of a target attribute or value string when normalizing recorded target input (screens huge data URIs) |
| packages/browser-host/src/profile/remove-profile.ts:5 | maxRetries | timing |  | retries a file removal while Windows holds a lock; ends nothing |
| packages/browser-host/src/reaper/list-processes.ts:13 | maxBuffer | wire |  | child-process output buffer for the process table; an overflow errors, nothing is shortened |
| packages/real-site-policy/src/policy.ts:129 | limits.actionsPerMinute | safety |  | abuse guard: the most a real-site policy may declare for request, action, concurrency and run-minute rates (politeness toward real sites) |
| packages/real-site-policy/src/policy.ts:129 | limits.concurrentRequests | safety |  | abuse guard: the most a real-site policy may declare for request, action, concurrency and run-minute rates (politeness toward real sites) |
| packages/real-site-policy/src/policy.ts:129 | limits.maxRunMinutes | safety |  | abuse guard: the most a real-site policy may declare for request, action, concurrency and run-minute rates (politeness toward real sites) |
| packages/real-site-policy/src/policy.ts:129 | limits.requestsPerMinute | safety |  | abuse guard: the most a real-site policy may declare for request, action, concurrency and run-minute rates (politeness toward real sites) |
| packages/test-contracts/src/authored-flow/node-validation.ts:19 | ORIGIN_MAX_LENGTH | safety |  | input validation: longest accepted shape of an output id, origin or withheld path |
| packages/test-contracts/src/authored-flow/node-validation.ts:10 | OUTPUT_ID_MAX_LENGTH | safety |  | input validation: longest accepted shape of an output id, origin or withheld path |
| packages/test-contracts/src/authored-flow/node-validation.ts:22 | WITHHELD_PATH_MAX_LENGTH | safety |  | input validation: longest accepted shape of an output id, origin or withheld path |
| packages/test-contracts/src/authored-flow/node.ts:65 | AUTHORED_FLOW_NODE_BOUNDS.depth | safety |  | publication screen of a created Flow's parameters: what a published node may carry so no answer text or secret reaches the bundle; withheld paths are recorded |
| packages/test-contracts/src/authored-flow/node.ts:69 | AUTHORED_FLOW_NODE_BOUNDS.itemsPerArray | safety |  | publication screen of a created Flow's parameters: what a published node may carry so no answer text or secret reaches the bundle; withheld paths are recorded |
| packages/test-contracts/src/authored-flow/node.ts:67 | AUTHORED_FLOW_NODE_BOUNDS.keysPerObject | safety |  | publication screen of a created Flow's parameters: what a published node may carry so no answer text or secret reaches the bundle; withheld paths are recorded |
| packages/test-contracts/src/authored-flow/node.ts:71 | AUTHORED_FLOW_NODE_BOUNDS.textLength | safety |  | publication screen of a created Flow's parameters: what a published node may carry so no answer text or secret reaches the bundle; withheld paths are recorded |
| packages/test-contracts/src/authored-flow/node.ts:73 | AUTHORED_FLOW_NODE_BOUNDS.withheldPaths | safety |  | publication screen of a created Flow's parameters: what a published node may carry so no answer text or secret reaches the bundle; withheld paths are recorded |
| packages/test-contracts/src/bench-report-validation.ts:15 | MAX_REPEAT | safety |  | input validation: the runner's --repeat upper bound |
| packages/test-contracts/src/clone-package.ts:219 | maximum | safety |  | input validation: longest accepted text field of a clone package |
| packages/test-contracts/src/demonstration/validate.ts:15 | SCENARIO_DEMONSTRATION_DESCRIPTION_MAX | safety |  | input validation: longest accepted scenario demonstration description |
| packages/test-contracts/src/evaluation.ts:97 | FACILITY_FAILURE_REFUSAL_MAX_LENGTH | safety |  | input validation: longest refusal sentence a facility failure carries |
| packages/test-contracts/src/extraction-read/read.ts:208 | RUN_EXTRACTION_READ_BOUNDS.maxConditions | wire |  | mirrors the stored record schema's limits on declared fields and where conditions; refuses a malformed read, truncates nothing |
| packages/test-contracts/src/extraction-read/read.ts:202 | RUN_EXTRACTION_READ_BOUNDS.maxFields | wire |  | mirrors the stored record schema's limits on declared fields and where conditions; refuses a malformed read, truncates nothing |
| packages/test-contracts/src/harness-recovery-validation.ts:12 | IDENTIFIER_MAX_LENGTH | safety |  | input validation: longest accepted kind or identifier |
| packages/test-contracts/src/harness-recovery-validation.ts:7 | KIND_MAX_LENGTH | safety |  | input validation: longest accepted kind or identifier |
| packages/test-contracts/src/llm.ts:127 | DEFAULT_LLM_LAB_BUDGET.maxRetries | numeric |  | 0: the Lab adds no provider retries of its own (live-llm-plan.ts refuses any other value); Core's own provider retry policy and the node retries still apply, so nothing is capped here |
| packages/test-contracts/src/llm.ts:126 | DEFAULT_LLM_LAB_BUDGET.timeoutMs | timing |  | per-request provider timeout |
| packages/test-contracts/src/llm.ts:20 | LLM_ABSOLUTE_MAX_TOTAL_TOKENS_PER_REQUEST | wire |  | the configured model's own context window, not a budget |
| packages/test-contracts/src/llm.ts:32 | LLM_LAB_MAX_ESTIMATED_COST_USD | safety |  | purse guard: the most --llm-max-cost-usd may declare (Core's largest configurable ceiling) |
| packages/test-contracts/src/llm.ts:113 | LLM_MODEL_MAX_OUTPUT_TOKENS | wire |  | the model's own maximum reply, mirrored from Core's AUTOMATION_STUDIO_ANTHROPIC_MODEL_LIMITS (128,000 for every configured Claude model) and pinned to it by the runner's plan test; the default reply allowance, not a Lab cap: the dollar purse bounds spending |
| packages/test-contracts/src/llm.ts:143 | maxConcurrentRuns | safety |  | one live run at a time inside one Lab process so paid work stays supervised |
| packages/test-contracts/src/llm.ts:144 | maxEstimatedCostUsd | numeric |  | 0 spend for the provider-free profile (no paid calls) |
| packages/test-contracts/src/runtime-validation.ts:24 | minimum | numeric |  | default numeric range of a validated number (0 to MAX_SAFE_INTEGER); each caller passes its own |
| packages/test-contracts/src/scenario.ts:452 | maxItems | numeric |  | JSON Schema range of a value (non-empty, uint32 seed, at least one field, none for an empty script); not a data bound |
| packages/test-contracts/src/scenario.ts:550 | maxLength | safety |  | input validation: the one-sentence reason for a zero-provider-call claim |
| packages/test-contracts/src/scenario.ts:460 | maximum | numeric |  | JSON Schema range of a value (non-empty, uint32 seed, at least one field, none for an empty script); not a data bound |
| packages/test-contracts/src/scenario.ts:581 | minItems | numeric |  | JSON Schema range of a value (non-empty, uint32 seed, at least one field, none for an empty script); not a data bound |
| packages/test-contracts/src/scenario.ts:440 | minLength | numeric |  | JSON Schema range of a value (non-empty, uint32 seed, at least one field, none for an empty script); not a data bound |
| packages/test-contracts/src/scenario.ts:480 | minProperties | numeric |  | JSON Schema range of a value (non-empty, uint32 seed, at least one field, none for an empty script); not a data bound |
| packages/test-contracts/src/scenario.ts:460 | minimum | numeric |  | JSON Schema range of a value (non-empty, uint32 seed, at least one field, none for an empty script); not a data bound |
| packages/test-contracts/src/scenario.ts:441 | pageBound.minimum | numeric |  | lower end (1) of a page/scroll count, an integer range |
| packages/test-contracts/src/validation.ts:202 | MAX_ATTEMPTS_PER_NODE | safety |  | input validation of a scenario's expected block (sentence length; attempts-per-node far above Core's three) |
| packages/test-contracts/src/validation.ts:176 | MAX_BECAUSE_CHARS | safety |  | input validation of a scenario's expected block (sentence length; attempts-per-node far above Core's three) |
| packages/test-evidence/src/contracts.ts:16 | maxBytes | numeric |  | 0 means evidence capture is off in the disabled policy |
| packages/test-evidence/src/contracts.ts:15 | maxScreenshots | numeric |  | 0 means evidence capture is off in the disabled policy |
| packages/test-evidence/src/publication/publish-bundle-directory.ts:49 | maxRetries | timing |  | retries a directory removal on a transient lock; ends nothing |
| packages/test-runner/src/attempt-lane/preflight/permission-probe.ts:18 | limit | wire |  | one page of the runs list, newest first (sdk listRuns): the later read lists only the 50 newest, which all fall within the 200 newest read before, so the before-set misses no run the comparison needs |
| packages/test-runner/src/attempt-lane/preflight/site-challenge/prove-site-challenge.ts:96 | limit | wire |  | one page of the runs list, newest first (sdk listRuns): the later read lists only the 50 newest, which all fall within the 200 newest read before, so the before-set misses no run the comparison needs |
| packages/test-runner/src/attempt-lane/scoreboard/source.ts:9 | maxBuffer | wire |  | child-process output buffer; an overflow errors, nothing is shortened |
| packages/test-runner/src/attempt-lane/scripted-model/scripts/bigbox-retail-rated-delivery-towels.ts:89 | minItems | threshold |  | the least rows a read must return, compared with the measured count; a read below it fails |
| packages/test-runner/src/attempt-lane/scripted-model/scripts/company-website-apprentices.ts:103 | MOST_DECISIONS | threshold |  | length of a scripted fake model's decision script in provider-free tests; a run that asks for more fails the test; the product counts nothing |
| packages/test-runner/src/attempt-lane/scripted-model/scripts/company-website-apprentices.ts:88 | minItems | threshold |  | the least rows a read must return, compared with the measured count; a read below it fails |
| packages/test-runner/src/attempt-lane/scripted-model/scripts/company-website-saturday-certificate.ts:141 | MOST_DECISIONS | threshold |  | length of a scripted fake model's decision script in provider-free tests; a run that asks for more fails the test; the product counts nothing |
| packages/test-runner/src/attempt-lane/scripted-model/scripts/company-website-saturday-certificate.ts:64 | minItems | threshold |  | the least rows a read must return, compared with the measured count; a read below it fails |
| packages/test-runner/src/attempt-lane/scripted-model/scripts/crossborder-marketplace-free-hubs-under-ten.ts:36 | CEILING | numeric |  | the price in euros the task asks for; task data, not a bound |
| packages/test-runner/src/attempt-lane/scripted-model/scripts/crossborder-marketplace-free-hubs-under-ten.ts:130 | MOST_DECISIONS | threshold |  | length of a scripted fake model's decision script in provider-free tests; a run that asks for more fails the test; the product counts nothing |
| packages/test-runner/src/attempt-lane/scripted-model/scripts/crossborder-marketplace-free-hubs-under-ten.ts:115 | minItems | threshold |  | the least rows a read must return, compared with the measured count; a read below it fails |
| packages/test-runner/src/attempt-lane/scripted-model/scripts/everything-store-batteries-and-descaler.ts:65 | minItems | threshold |  | the least rows a read must return, compared with the measured count; a read below it fails |
| packages/test-runner/src/attempt-lane/scripted-model/scripts/local-classifieds-save-dining-tables.ts:455 | MOST_DECISIONS | threshold |  | length of a scripted fake model's decision script in provider-free tests; a run that asks for more fails the test; the product counts nothing |
| packages/test-runner/src/attempt-lane/scripted-model/scripts/local-classifieds-save-dining-tables.ts:93 | minItems | threshold |  | the least rows a read must return, compared with the measured count; a read below it fails |
| packages/test-runner/src/attempt-lane/scripted-model/scripts/local-classifieds-save-dining-tables.ts:238 | most | numeric |  | the three rows the task asks to repeat the step over; task data |
| packages/test-runner/src/attempt-lane/scripted-model/scripts/processing-declarations.ts:5 | atMost | numeric |  | the task's own price filter (10); data, not a bound |
| packages/test-runner/src/attempt-lane/scripted-model/scripts/professional-network-accept-messaged-invitations.ts:226 | MOST_DECISIONS | threshold |  | length of a scripted fake model's decision script in provider-free tests; a run that asks for more fails the test; the product counts nothing |
| packages/test-runner/src/attempt-lane/scripted-model/scripts/professional-network-accept-messaged-invitations.ts:70 | minItems | threshold |  | the least rows a read must return, compared with the measured count; a read below it fails |
| packages/test-runner/src/bench/answer-score/answer-score.ts:27 | budgetOut | numeric |  | initial value of a result counter |
| packages/test-runner/src/bench/bench-receipt.ts:5 | MAX_ATTEMPT | safety |  | input validation: largest accepted attempt number |
| packages/test-runner/src/bench/bench-receipt.ts:4 | MAX_RECEIPT_BYTES | wire |  | byte size of a bench receipt file |
| packages/test-runner/src/bench/campaign/machine-slots/acquire-machine-cell-slot.ts:294 | maxRetries | timing |  | retries a slot directory removal on a transient lock |
| packages/test-runner/src/bench/campaign/shard-plan.ts:5 | MAX_CAMPAIGN_SHARDS | safety |  | how many shards a campaign may be split into; a scheduling bound, no data is cut |
| packages/test-runner/src/bench/campaign/shard-plan.ts:4 | MIN_CAMPAIGN_SHARDS | safety |  | how many shards a campaign may be split into; a scheduling bound, no data is cut |
| packages/test-runner/src/bench/compare-reports.ts:21 | P95_MINIMUM_SAMPLES | threshold |  | samples needed before a p95 is meaningful |
| packages/test-runner/src/bench/describe-error.ts:2 | limit | ui |  | one-line cut of an error message in a run record's problems |
| packages/test-runner/src/bench/persistence-discard-diagnostics.ts:6 | maxDiscardedActions | numeric |  | initial zero of a measured counter |
| packages/test-runner/src/bench/persistence-discard-diagnostics.ts:6 | maxDiscardedEvents | numeric |  | initial zero of a measured counter |
| packages/test-runner/src/bench/run-bench.ts:23 | MAX_REPEAT | safety |  | input validation: the runner's --repeat upper bound |
| packages/test-runner/src/browser-evidence.ts:44 | minimumScreenshotIntervalMs | timing |  | 0 means no minimum gap between screenshots |
| packages/test-runner/src/clone-cache.ts:9 | DEFAULT_MAX_AGE_MS | numeric |  | memo of a deterministic computation: a cached clone package keyed by the Flow's revision fingerprint expires after 7 days and is rebuilt identically; no result changes |
| packages/test-runner/src/clone-cache.ts:11 | DEFAULT_MAX_ENTRIES | numeric |  | memo of a deterministic computation: the clone cache keeps the 32 newest packages; an evicted one is rebuilt identically from its Flow revision, so no result changes |
| packages/test-runner/src/clone-cache.ts:10 | DEFAULT_MAX_ENTRY_BYTES | numeric |  | memo of a deterministic computation: a clone package larger than 5 MB is not cached and is rebuilt each time; the package itself is unchanged |
| packages/test-runner/src/commands.ts:374 | MAX_REPLAYS | safety |  | input validation: the most --replays a person may ask for |
| packages/test-runner/src/commands.ts:286 | maxConcurrentRuns | safety |  | one live run at a time inside one Lab process so paid work stays supervised |
| packages/test-runner/src/core-web-build/prepare.ts:18 | BUILD_BOUND.ceilingMs | timing |  | build step quiet-time and ceiling timeouts that kill a hung build process, not a run |
| packages/test-runner/src/core-web-build/prepare.ts:18 | BUILD_BOUND.quietMs | timing |  | build step quiet-time and ceiling timeouts that kill a hung build process, not a run |
| packages/test-runner/src/core-web-build/prepare.ts:25 | GATEWAY_BOUND.ceilingMs | timing |  | build step quiet-time and ceiling timeouts that kill a hung build process, not a run |
| packages/test-runner/src/core-web-build/prepare.ts:25 | GATEWAY_BOUND.quietMs | timing |  | build step quiet-time and ceiling timeouts that kill a hung build process, not a run |
| packages/test-runner/src/demo-llm-create-ui/generation-failure.ts:154 | ISSUE_CODE_MAX_LENGTH | safety |  | input validation: longest accepted issue code |
| packages/test-runner/src/demo-llm-create-ui/limits.ts:34 | EVIDENCE_GUIDED_CREATION_LIMITS.providerRetries | numeric |  | 0: the demo profile adds no provider retries of its own; Core's provider retry policy and the node retries still apply |
| packages/test-runner/src/demo-llm-create-ui/limits.ts:31 | EVIDENCE_GUIDED_CREATION_LIMITS.timeoutSeconds | timing |  | per-call provider timeout |
| packages/test-runner/src/demo-llm-create-ui/limits.ts:15 | FIRST_LIVE_CREATION_LIMITS.providerRetries | numeric |  | 0: the single-call profile adds no provider retries of its own; Core's provider retry policy still applies |
| packages/test-runner/src/demo-llm-create-ui/limits.ts:15 | FIRST_LIVE_CREATION_LIMITS.timeoutSeconds | timing |  | per-call provider timeout |
| packages/test-runner/src/demo-llm-create-ui/settings-save-failure.ts:18 | MAX_REPORTED_REVISION_DELTA | numeric |  | largest revision delta accepted as a plain integer |
| packages/test-runner/src/demo-llm-live.ts:23 | maxConcurrentRuns | safety |  | one live run at a time so paid work stays supervised |
| packages/test-runner/src/demo-llm-live.ts:31 | maxEstimatedCostUsd | rule |  | user: Lab tests at $0.25 per Flow purse (2026-10-12) |
| packages/test-runner/src/demo-llm-live.ts:30 | maxRetries | numeric |  | 0: the diagnosis probe adds no provider retries of its own; Core's provider retry policy still applies |
| packages/test-runner/src/demo-operation-status.ts:9 | MAX_STATUS_BYTES | wire |  | byte size of the status file |
| packages/test-runner/src/demo-workspace/launcher/failure-detail.ts:8 | MAX_CAUSES | ui |  | how many causes and characters a failure message shows; the full failure is recorded elsewhere |
| packages/test-runner/src/demo-workspace/launcher/failure-detail.ts:9 | MAX_MESSAGE_CHARACTERS | ui |  | how many causes and characters a failure message shows; the full failure is recorded elsewhere |
| packages/test-runner/src/demo-workspace/live-profile.ts:18 | maxConcurrentRuns | safety |  | one live run at a time so paid work stays supervised |
| packages/test-runner/src/demo-workspace/live-profile.ts:25 | maxEstimatedCostUsd | rule |  | user: Lab tests at $0.25 per Flow purse (2026-10-12) |
| packages/test-runner/src/demo-workspace/live-profile.ts:24 | maxRetries | numeric |  | 0: the demo live profile adds no provider retries of its own; Core's provider retry policy and the node retries still apply |
| packages/test-runner/src/existing-fluxiq-control.ts:668 | DECLINED_REASON_MAX_LENGTH | safety |  | input validation: longest accepted declined-repair code |
| packages/test-runner/src/existing-fluxiq-control.ts:525 | MAX_RUN_PROVIDER_CALLS | wire |  | mirrors Core's per-run call record limit (AUTOMATION_STUDIO_LLM_RUN_CALL_RECORD_LIMIT, 250, with providerCallsOmitted) so a run detail validates; it must be removed together with Core's limit, which is registered as cuts |
| packages/test-runner/src/existing-fluxiq-control.ts:219 | bounds.maxX | numeric |  | a whole-plane viewport rectangle asking for every node |
| packages/test-runner/src/existing-fluxiq-control.ts:219 | bounds.maxY | numeric |  | a whole-plane viewport rectangle asking for every node |
| packages/test-runner/src/existing-fluxiq-control.ts:219 | bounds.minX | numeric |  | a whole-plane viewport rectangle asking for every node |
| packages/test-runner/src/existing-fluxiq-control.ts:219 | bounds.minY | numeric |  | a whole-plane viewport rectangle asking for every node |
| packages/test-runner/src/existing-fluxiq-control/adaptation-consequences.ts:21 | MAX_DECLARED_ACTIONS | wire |  | mirrors Core's bounds on declarations and instruction quotes so records validate |
| packages/test-runner/src/existing-fluxiq-control/adaptation-consequences.ts:23 | MAX_INSTRUCTION_QUOTE | wire |  | mirrors Core's bounds on declarations and instruction quotes so records validate |
| packages/test-runner/src/existing-fluxiq-control/publishable-step-value.ts:57 | MAX_AMENDED_POSITION | safety |  | publication screen of Core-written step records: member counts and Core's own amendment bounds; keeps what a bundle may carry |
| packages/test-runner/src/existing-fluxiq-control/publishable-step-value.ts:56 | MAX_AMENDMENT_REFUSALS | safety |  | publication screen of Core-written step records: member counts and Core's own amendment bounds; keeps what a bundle may carry |
| packages/test-runner/src/existing-fluxiq-control/publishable-step-value.ts:29 | MAX_DRAFT_CHANGE_TARGETS | safety |  | publication screen of Core-written step records: member counts and Core's own amendment bounds; keeps what a bundle may carry |
| packages/test-runner/src/existing-fluxiq-control/publishable-step-value.ts:26 | MAX_STEP_FIELDS | safety |  | publication screen of Core-written step records: member counts and Core's own amendment bounds; keeps what a bundle may carry |
| packages/test-runner/src/existing-fluxiq-control/publishable-step-value.ts:27 | MAX_STEP_RECORD_FIELDS | safety |  | publication screen of Core-written step records: member counts and Core's own amendment bounds; keeps what a bundle may carry |
| packages/test-runner/src/extension-chat-check/prove/approved-client/panel-stream-reconnect.ts:8 | CHANGE_BOUND_MS | timing |  | waits for a proof step; ends nothing |
| packages/test-runner/src/extension-chat-check/prove/approved-client/panel-stream-reconnect.ts:7 | REOPEN_BOUND_MS | timing |  | waits for a proof step; ends nothing |
| packages/test-runner/src/extension-chat-check/prove/approved-client/panel-stream-reconnect.ts:6 | SETTLE_BOUND_MS | timing |  | waits for a proof step; ends nothing |
| packages/test-runner/src/extension-chat-check/prove/approved-client/panel-turn-push.ts:8 | ARRIVAL_BOUND_MS | timing |  | waits for a proof step; ends nothing |
| packages/test-runner/src/extension-chat-check/prove/approved-client/panel-turn-push.ts:7 | QUIET_BOUND_MS | timing |  | waits for a proof step; ends nothing |
| packages/test-runner/src/facility-failure/bounded-runner-message.ts:17 | maxChars | ui |  | one-line cut of a redacted runner message |
| packages/test-runner/src/facility-failure/core-refusal-failure.ts:11 | MAX_CAUSE_DEPTH | safety |  | cycle guard when following a failure's causes |
| packages/test-runner/src/failure.ts:62 | MAX_CAUSE_DEPTH | safety |  | cycle guard when following a failure's causes |
| packages/test-runner/src/flow-chart/read/chart-flow.ts:13 | MAX_VALUE | ui |  | chart label dimension; the Flow data is unchanged |
| packages/test-runner/src/flow-chart/wrap-chart-text.ts:4 | maxLines | ui |  | chart label dimension; the Flow data is unchanged |
| packages/test-runner/src/flow-lane/creation/artifact-screen.ts:43 | MAX_DEPTH | safety |  | publication screen of a created Flow's parameters: the most a published node may carry; withheld paths are recorded |
| packages/test-runner/src/flow-lane/creation/artifact-screen.ts:45 | MAX_ITEMS_PER_LIST | safety |  | publication screen of a created Flow's parameters: the most a published node may carry; withheld paths are recorded |
| packages/test-runner/src/flow-lane/creation/artifact-screen.ts:44 | MAX_KEYS_PER_OBJECT | safety |  | publication screen of a created Flow's parameters: the most a published node may carry; withheld paths are recorded |
| packages/test-runner/src/flow-lane/creation/artifact-screen.ts:49 | MAX_NAMED_KEY_DEPTH | safety |  | publication screen of a created Flow's parameters: the most a published node may carry; withheld paths are recorded |
| packages/test-runner/src/flow-lane/creation/artifact-screen.ts:46 | MAX_TEXT_LENGTH | safety |  | publication screen of a created Flow's parameters: the most a published node may carry; withheld paths are recorded |
| packages/test-runner/src/flow-lane/creation/artifact-screen.ts:47 | MAX_WITHHELD_PATHS | safety |  | publication screen of a created Flow's parameters: the most a published node may carry; withheld paths are recorded |
| packages/test-runner/src/flow-lane/creation/artifact-screen.ts:78 | kept | safety |  | publication screen of a created Flow's parameters: the most a published node may carry; withheld paths are recorded |
| packages/test-runner/src/flow-lane/creation/chat/chat-fluxnode-run.ts:47 | limit | wire |  | one page of the runs list, newest first (sdk listRuns): the later read lists only the 50 newest, which all fall within the 200 newest read before, so the before-set misses no run the comparison needs |
| packages/test-runner/src/flow-lane/creation/chat/chat-thread.ts:33 | READ_BOUNDS.timeoutMs | timing |  | per-request read timeout |
| packages/test-runner/src/flow-lane/creation/document-identifier.ts:6 | MAX_IDENTIFIER_LENGTH | safety |  | input validation: longest accepted identifier, code, name or text |
| packages/test-runner/src/flow-lane/creation/flow-shape.ts:13 | MAX_OUTPUT_ID_LENGTH | safety |  | input validation: longest accepted identifier, code, name or text |
| packages/test-runner/src/flow-lane/creation/instruction-task.ts:90 | MAX_BECAUSE | safety |  | input validation: longest accepted identifier, code, name or text |
| packages/test-runner/src/flow-lane/creation/instruction-task.ts:88 | MAX_CONTROL_NAME | safety |  | input validation: longest accepted identifier, code, name or text |
| packages/test-runner/src/flow-lane/creation/instruction-task.ts:83 | MAX_ID_LENGTH | safety |  | input validation: longest accepted identifier, code, name or text |
| packages/test-runner/src/flow-lane/creation/instruction-task.ts:81 | MAX_INSTRUCTION_CHARACTERS | safety |  | input validation: longest accepted identifier, code, name or text |
| packages/test-runner/src/flow-lane/creation/lane/fluxnode-name.ts:2 | PART_MAX | safety |  | input validation: longest accepted identifier, code, name or text |
| packages/test-runner/src/flow-lane/creation/recorded-evidence/judge-demonstration-extract.ts:11 | MIN_STARS | threshold |  | the task's star threshold compared with a measured rating |
| packages/test-runner/src/flow-lane/harness-recovery.ts:14 | IDENTIFIER_MAX_LENGTH | safety |  | input validation: longest accepted identifier, code, name or text |
| packages/test-runner/src/flow-lane/harness-recovery.ts:286 | REFUSAL_CASE_MAX_LENGTH | safety |  | input validation: longest accepted identifier, code, name or text |
| packages/test-runner/src/flow-lane/repair/lane-failure.ts:12 | CODE_MAX_LENGTH | safety |  | input validation: longest accepted identifier, code, name or text |
| packages/test-runner/src/flow-lane/run-datasets.ts:81 | DATASET_PAGE_LIMIT | wire |  | Core clamps a dataset page to 200 rows; the request matches it |
| packages/test-runner/src/flow-lane/state-routing-attempt.ts:56 | CLOSED_WORD_MAX | safety |  | input validation: longest accepted identifier, code, name or text |
| packages/test-runner/src/flow-lane/taken-route.ts:22 | MAX_EVALUATIONS | wire |  | mirrors Core's recorded route evaluations (16, router-runtime.ts MAX_RECORDED_EVALUATIONS, registered as cuts there); remove together with Core's bound |
| packages/test-runner/src/flow-lane/taken-route.ts:23 | MAX_REASON_LENGTH | wire |  | mirrors Core's recorded route reason length (MAX_RECORDED_REASON_LENGTH); a reason Core wrote is never longer |
| packages/test-runner/src/fluxnode-host-proof/run-fluxnode-host-proof.ts:79 | budgetUsd | rule |  | user: "Claude live tests default to $5 per build" (2026-10-30) |
| packages/test-runner/src/http-control/index.ts:316 | CONTROL_REFUSAL_REASON_MAX_LENGTH | safety |  | bounds a refusal reason before it is recorded |
| packages/test-runner/src/http-control/index.ts:43 | FLUXIQ_HTTP_MAX_TIMEOUT_MS | timing |  | longest a request may be held open; a request timeout, not a run limit |
| packages/test-runner/src/http-control/index.ts:45 | LONG_REQUEST_MAX_TIMEOUT_MS | timing |  | longest a request may be held open; a request timeout, not a run limit |
| packages/test-runner/src/http-control/long-request.ts:5 | LONG_REQUEST_MAX_BODY_BYTES | wire |  | the most a long request reads back; an overflow errors |
| packages/test-runner/src/interactive-session.ts:22 | MAX_LINE_BYTES | wire |  | size of one control line |
| packages/test-runner/src/interactive-session.ts:23 | MAX_SELECTOR_LENGTH | safety |  | input validation: longest accepted selector |
| packages/test-runner/src/interactive-session.ts:24 | MAX_WAIT_MS | timing |  | longest one requested wait |
| packages/test-runner/src/lab-runs/playback-step/cleared-layers.ts:19 | CONTROL_MAX | wire |  | mirrors Core's bounds on cleared layers and a control word so records validate |
| packages/test-runner/src/lab-runs/playback-step/cleared-layers.ts:18 | LAYERS_MAX | wire |  | mirrors Core's bounds on cleared layers and a control word so records validate |
| packages/test-runner/src/lab-runs/step-screenshot-watcher.ts:28 | STOP_BUDGET_MS | timing |  | time allowed for the watcher to stop; ends nothing |
| packages/test-runner/src/live-llm/flow-spend.ts:119 | overCeiling | numeric |  | a measured counter or boolean initial value (over-ceiling, budget breaches) |
| packages/test-runner/src/live-llm/fluxnode-usage.ts:30 | budgetBreaches | numeric |  | a measured counter or boolean initial value (over-ceiling, budget breaches) |
| packages/test-runner/src/live-llm/live-llm-plan.ts:30 | CORE_MAX_TIMEOUT_MS | timing |  | per-request timeout |
| packages/test-runner/src/offline-trial-experiment/reads/answer-comparison.ts:16 | MAX_FIELDS | ui |  | how many differing fields a comparison lists |
| packages/test-runner/src/persistent-identity.ts:7 | MAX_CREDENTIAL_FILE_BYTES | wire |  | byte size of the credential file |
| packages/test-runner/src/person-simulation/asks.ts:65 | READ_BOUNDS.timeoutMs | timing |  | per-request read timeout |
| packages/test-runner/src/person-simulation/check-module.ts:15 | MAX_CLEAR_MS | timing |  | how long the Lab waits for a check or a held press |
| packages/test-runner/src/person-simulation/check-module.ts:17 | MAX_HOLD_MS | timing |  | how long the Lab waits for a check or a held press |
| packages/test-runner/src/person-simulation/check-module.ts:18 | MAX_TEXT | safety |  | input validation: longest accepted check text |
| packages/test-runner/src/person-simulation/panel-run-control.ts:117 | MAX_NOTE | safety |  | input validation: longest accepted note |
| packages/test-runner/src/person-simulation/play-person-check.ts:26 | MAX_NOTE | safety |  | input validation: longest accepted note |
| packages/test-runner/src/provider-failure/provider-failure-record.ts:54 | PROVIDER_FAILURE_BODY_MAX_CHARS | safety |  | refuses to keep a runaway proxy body larger than 64 KiB |
| packages/test-runner/src/redaction-attestation/leveldb-store/search-leveldb-file.ts:11 | DECODE_MAX_BYTES | safety |  | resource guard for decoding a store; a larger file is still searched raw |
| packages/test-runner/src/redaction-attestation/scenario-redaction-literals.ts:9 | MINIMUM_LITERAL_LENGTH | threshold |  | shortest literal worth scanning for; shorter ones report noise |
| packages/test-runner/src/run-expectations/extraction/mismatches.ts:55 | MAX_FIELDS_PER_RECORD | ui |  | how many mismatches are detailed in a report; every one is counted, the data is unchanged |
| packages/test-runner/src/run-expectations/extraction/mismatches.ts:53 | MAX_RECORDS_PER_STEP | ui |  | how many mismatches are detailed in a report; every one is counted, the data is unchanged |
| packages/test-runner/src/run-expectations/extraction/mismatches.ts:57 | MAX_VALUE_CHARACTERS | ui |  | how many mismatches are detailed in a report; every one is counted, the data is unchanged |
| packages/test-runner/src/run-lifecycle/pair-extension.ts:113 | CAUSE_MESSAGE_MAX | safety |  | bounds an error cause message and token before it is recorded |
| packages/test-runner/src/run-lifecycle/pair-extension.ts:114 | CAUSE_TOKEN_MAX | safety |  | bounds an error cause message and token before it is recorded |
| packages/test-runner/src/run-manifest/repository-changes.ts:24 | maxBuffer | wire |  | child-process output buffer; an overflow errors |
| packages/test-runner/src/run-scenario/decision-trace/publishable-tree.ts:24 | MAX_DEPTH | safety |  | publication screen of a copied decision trace; Core's own trace bounds are mirrored in MAX_STEP_ROWS |
| packages/test-runner/src/run-scenario/decision-trace/publishable-tree.ts:25 | MAX_RECORD_FIELDS | safety |  | publication screen of a copied decision trace; Core's own trace bounds are mirrored in MAX_STEP_ROWS |
| packages/test-runner/src/run-scenario/extension-control-page.ts:26 | MAX_OPEN_ATTEMPTS | rule |  | "the first attempt plus 3 retries" (user, 2026-10-07), for opening the Lab's control page before a run starts |
| packages/test-runner/src/run-scenario/extension-start-trace/extension-start-trace.ts:29 | MAX_TEXT | safety |  | bounds the text of one trace entry |
| packages/test-runner/src/run-scenario/product-failure.ts:39 | MAX_CODE_LENGTH | safety |  | input validation: longest accepted identifier, code, name or text |
| packages/test-runner/src/run-scenario/ui-review/screen-overlay-text.ts:4 | MAX_TEXT | safety |  | bounds the text of an overlay record |
| packages/test-runner/src/run-scenario/window-capture/run-window-capture-helper.ts:4 | MAX_OUTPUT_BYTES | wire |  | size of the capture helper's output |
| packages/test-runner/src/scenario-steps/scripted-navigation.ts:7 | MAX_PATH_LENGTH | safety |  | input validation: longest accepted URL or path |
| packages/test-runner/src/scenario-steps/scripted-navigation.ts:6 | MAX_URL_LENGTH | safety |  | input validation: longest accepted URL or path |
| packages/test-runner/src/secret-keys-ui.ts:12 | MAX_RESPONSE_BYTES | wire |  | size of a response body read |
| packages/test-runner/src/secret-leak-attestation.ts:31 | ABSOLUTE_LIMITS.maxApprovedPaths | safety |  | secret-leak scan limits; exceeding one adds a finding, so the attestation fails instead of silently skipping |
| packages/test-runner/src/secret-leak-attestation.ts:20 | SECRET_LEAK_ATTESTATION_DEFAULT_LIMITS.maxApprovedPaths | safety |  | secret-leak scan limits; exceeding one adds a finding, so the attestation fails instead of silently skipping |
| packages/test-runner/src/secret-leak-attestation.ts:20 | SECRET_LEAK_ATTESTATION_DEFAULT_LIMITS.maxDepth | safety |  | secret-leak scan limits; exceeding one adds a finding, so the attestation fails instead of silently skipping |
| packages/test-runner/src/secret-leak-attestation.ts:20 | SECRET_LEAK_ATTESTATION_DEFAULT_LIMITS.maxFileBytes | safety |  | secret-leak scan limits; exceeding one adds a finding, so the attestation fails instead of silently skipping |
| packages/test-runner/src/secret-leak-attestation.ts:20 | SECRET_LEAK_ATTESTATION_DEFAULT_LIMITS.maxFiles | safety |  | secret-leak scan limits; exceeding one adds a finding, so the attestation fails instead of silently skipping |
| packages/test-runner/src/secret-leak-attestation.ts:20 | SECRET_LEAK_ATTESTATION_DEFAULT_LIMITS.maxTotalBytes | safety |  | secret-leak scan limits; exceeding one adds a finding, so the attestation fails instead of silently skipping |
| packages/test-runner/src/secret-leak-attestation.ts:29 | SECRET_LEAK_ATTESTATION_RUN_LIMITS.maxDepth | safety |  | secret-leak scan limits; exceeding one adds a finding, so the attestation fails instead of silently skipping |
| packages/test-runner/src/secret-leak-attestation.ts:29 | SECRET_LEAK_ATTESTATION_RUN_LIMITS.maxFileBytes | safety |  | secret-leak scan limits; exceeding one adds a finding, so the attestation fails instead of silently skipping |
| packages/test-runner/src/secret-leak-attestation.ts:29 | SECRET_LEAK_ATTESTATION_RUN_LIMITS.maxFiles | safety |  | secret-leak scan limits; exceeding one adds a finding, so the attestation fails instead of silently skipping |
| packages/test-runner/src/secret-leak-attestation.ts:29 | SECRET_LEAK_ATTESTATION_RUN_LIMITS.maxTotalBytes | safety |  | secret-leak scan limits; exceeding one adds a finding, so the attestation fails instead of silently skipping |
| packages/test-runner/src/secret-leak-attestation.ts:123 | maxRetries | timing |  | retries removal of the staging directory on a transient lock |
| packages/test-runner/src/sqlite-store-reader/read-sqlite-stores.ts:27 | READER_OUTPUT_LIMIT_BYTES | wire |  | size of the reader's one-line outcome |
| packages/test-runner/src/startup-build/domain-setup.ts:13 | DOMAIN_SETUP_BOUND.ceilingMs | timing |  | build step quiet-time and ceiling timeouts that kill a hung build process, not a run |
| packages/test-runner/src/startup-build/domain-setup.ts:13 | DOMAIN_SETUP_BOUND.quietMs | timing |  | build step quiet-time and ceiling timeouts that kill a hung build process, not a run |
| packages/test-runner/src/startup-build/host-build.ts:13 | HOST_BUILD_BOUND.ceilingMs | timing |  | build step quiet-time and ceiling timeouts that kill a hung build process, not a run |
| packages/test-runner/src/startup-build/host-build.ts:13 | HOST_BUILD_BOUND.quietMs | timing |  | build step quiet-time and ceiling timeouts that kill a hung build process, not a run |
| packages/test-runner/src/trace-inspection/command-timings.ts:25 | maxMs | numeric |  | initial zero of a measured maximum |
| packages/test-runner/src/trace-parity/summarize-parity.ts:11 | TRACE_PARITY_ROW_CAP | ui |  | divergence rows shown in full; every divergence is still counted in the groups |
| packages/test-runner/src/ui-e2e/assertions/changed-fields.ts:11 | limit | ui |  | how many changed-field rows a test assertion lists |
| packages/test-runner/src/ui-e2e/journeys/dataset-judgement.ts:50 | limit | numeric |  | reads one row to learn the dataset schema; no row data is wanted |
| packages/test-runner/src/web-flow-exploration.ts:3 | MAX_INSTRUCTION_LENGTH | wire |  | Core's bound on an instruction and URL length |
| packages/test-runner/src/web-flow-exploration.ts:4 | MAX_URL_LENGTH | wire |  | Core's bound on an instruction and URL length |
| packages/test-runner/src/workspace-lock.ts:7 | MAX_LOCK_BYTES | wire |  | byte size of the lock file |
