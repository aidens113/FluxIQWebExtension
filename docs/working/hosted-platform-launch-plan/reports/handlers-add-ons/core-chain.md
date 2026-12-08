# Brief: core-chain (worker-heavy), workstream handlers-add-ons, tree C:/Users/osrs_/FluxStuff/fxwork/t1190
Goal: Core's person-needed handler chain (I4): a decorator on `AutomationStudioParkingPort` that offers a need to
registered handlers while the person is asked, with exactly today's behaviour when none are registered.
Owns (Core `C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQ` only): contracts `packages/contracts/src/fluxnode/overrides/handlers/**` (its `types.ts`
is the stable interface: keep names; add a field only if unavoidable, and say so), the handlers part of
`fluxnode/overrides/{shape,refusals,resolve,resolved,schema}.ts` and tests, new `settings/registry/entries/handlers.ts`
plus one line each in `entries/index.ts` and `registry/behaviour-registry.ts`; Core `packages/fluxiq/src/runtime/handlers/**`
except `http/**`, `types.ts` and `default-factories.ts` (supervisor's); `runtime/parking/**`; `runtime/automation-parking/**`;
`docs/fluxnodes/reference/*` only by regenerating with `pnpm docs:reference`.
Must not touch: `runtime/handlers/http/**` (a parallel worker), `runtime/conversations/**`, `runtime/llm/step-log/**`,
`framework/automation-service/service/**` (hosted-runs, t1182), contracts `fluxnode/{run,spec}/**`, `client-gateway.ts`,
apps/web, ui-components. Needed edits there: exact diffs in your report. No mutating git, no version bumps.
Read: `C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/briefs/common.md` (binding); prior design
`git -C C:/Users/osrs_/FluxStuff/!FluxIQ show task/t902-handlers-add-ons:docs/working/handlers-and-add-ons-plan.md`
sections 1-5 and 7, and that branch's `packages/fluxiq/src/runtime/handlers/**` (salvage; it predates dev);
`runtime/parking/*`, `runtime/automation-parking/conversation-port.ts`, `runtime/run-settings/read-only/*`,
contracts `settings/{definition,resolved}.ts`, `runtime/llm/step-log/event-step.ts`.
Binding decisions:
1. `automationStudioNeedHandlerPort(inner, options)` exported from `runtime/handlers`, installed inside
   `automationStudioConversationParkingPort`. No handlers => identical calls, order and results.
2. Handlers per need: the `handlers` setting via `automationStudioSettingEntry("handlers")` (order: layer most specific
   first by `entries[id].setBy`, then `order`, then id), then in-process handlers from a registry in `runtime/handlers`
   (self-hosted plugin form). Registrations become handlers through factories by `use`; the defaults come from
   `../default-factories.ts`; tests inject fakes.
3. The ask opens to the person first; the person's answer wins at any moment; the person is always last.
4. `person_check` asks -> `handle`; `resolved` settles the ask as the person-done choice, actorId `handler:<id>`, through
   an optional `answerAsk?` on the parking host type (the conversations collaborator has `answerAsk` and passes `host: this`).
5. `permission` asks -> `relay` only; a resolved becomes declined `refused_by_guard`; nothing builds a grant; when a
   permission ask is raised does not change (never a new mid-Flow ask).
6. `handed_off`: await `final` until min(untilMs, deadline); then `cancel(id,"deadline")` and the next handler. A
   plain wait, never a failure or a new ending. declined, throw or lost reply -> next handler.
7. Every other ask passes straight through, and so does a takeover (common.md I-HOLD: hosted-runs parks a run as a
   person-needed ask while the person holds the cloud browser): give `runtime/parking` a marker for that ask (keep
   control.kind `person_check`) so no handler is offered it; report the exact call hosted-runs should make.
8. One `automationStudioLlmStepLogEvent("need", ...)` per settled need: needKind, needId, handlers tried
   `{id, level, outcome, reason, ms}`, resolvedBy (`handler:<id>`, `person` or null), status. No ask text.
9. Setting `handlers`: carrier overrides, all seven layers, kind behaviour, merge `entries`; value per `types.ts`
   (http: https url, http only for loopback; secretRef; kinds; bounded deadlineMs; order) or `{use:"off"}`.
Acceptance (vitest through the heavy gate per common.md; read every output):
- New tests: resolved; handed off then resolved; handed off past deadline -> next handler; declined falls through;
  throw -> next; person beats a handler; permission resolved refused; no handlers = unchanged port behaviour.
- `fluxNodeOverridesSchema` accepts `handlers`, `resolveFluxNodeOverrides` carries it, the shape test passes.
- Unchanged and passing: `runtime/automation-parking/tests/**`, the engine person-needed/person-cleared tests and the
  permission-ask tests (find by grep); no edit to any existing person or permission test.
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQ` and
  `node scripts/structure-audit.mjs` (in `C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQ`) clean; `pnpm docs:check` clean.
Report: `C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/handlers-add-ons/core-chain.md`;
short, commands with observed output, diffs needed elsewhere. End with the return contract.

---

# Report: core-chain (worker-heavy)

## Outcome

Done. The chain, the `handlers` setting, the takeover marker and the conversation-port wiring are in place. Every check the brief names was run, and all are clean in my files. Three results need someone else to act:
- One existing contracts test that lists every merge-entries setting now fails, because it has to name `handlers`. It is outside my paths; the exact diff is below.
- The 8 structure-audit violations that remain are all in the http worker's `runtime/handlers/http/**`.
- `DEFAULT_FACTORIES` waits for the supervisor's `default-factories.ts`.

## What changed and why

All paths are in the Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQ`.

**Contracts: the `handlers` setting (decision 9).**
- `packages/contracts/src/fluxnode/overrides/handlers/schema.ts` (new) exports `needHandlersSchema`. It is a record keyed by handler id (`^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`, and `person` is refused). Each value is a strict union on `use`:
  - `http`: `kinds` is a unique, non-empty list of `NeedKind`. `url` is at most 2048 characters and must be https, or http only on localhost, 127.0.0.1 or [::1], with no user or password. `secretRef` follows a name pattern. `deadlineMs` is bounded. `order` is an optional integer from 0 to 1,000,000.
  - `{ use: "off" }`.
- `handlers/deadline-ms-schema.ts` (new) bounds `deadlineMs` to between 1 s and 7 days. Both the setting and the in-process registry use it.
- `handlers/index.ts` exports these alongside `types.ts`, which is unchanged: no names or fields were added.
- `overrides/index.ts`: one export line.
- `settings/registry/entries/handlers.ts` (new) defines `handlersSetting`: kind `behaviour`, all seven layers, merge `entries`, carrier `overrides`, default `{}`. There is one line each in `entries/index.ts` and `behaviour-registry.ts`.
- `overrides/shape.ts` adds `handlers: handlersSetting.schema`.
- `overrides/refusals.ts` scans each `handlers.<id>` entry's keys for safety words, so `grant` names `overrides.safety_not_overridable`.
- `overrides/resolve.ts` merges the declared value, then the run's value, by id, and drops `{use:"off"}`.
- `overrides/resolved.ts`: `handlers?` is set only when an entry survives. Overrides that name no handler therefore keep their existing digest, and the judge digest never includes handlers.
- `overrides/schema.ts`: one doc bullet.

**Core runtime: the chain (decisions 1 to 8).** These files are in `packages/fluxiq/src/runtime/handlers/`. I did not touch `http/**`, `types.ts`, or `default-factories.ts`.
- `registry/` holds `automationStudioNeedHandlerRegistry()`, the in-process plugin form. It validates the id, refuses duplicates, and bounds `deadlineMs`. `automationStudioProcessNeedHandlers()` is the process-wide registry.
- `chain/port.ts` holds `automationStudioNeedHandlerPort(inner, { factories?, registry?, setting?, settle?, context?, log?, now? })`.
  - With no entries, `open` and `awaitAnswer` call the inner port with the same arguments and return its results unchanged.
  - A port without `awaitAnswer` keeps none.
  - Only `person_check` asks (see `chain/need/kind.ts`) and `permission` asks are offered to handlers. Every other ask, including the takeover hold ask, passes straight through.
- `chain/entries.ts` builds the order:
  1. Setting entries, most specific layer first (by `entries[id].setBy`), then `order` (none counts as 0), then id.
  2. In-process plugins, in registration order, except one whose id a setting entry names (`{use:"off"}` included).
  3. The person is not an entry and is always last.
  Factories are matched by `use`: the first factory that returns a handler wins. An entry that no factory serves is recorded as `unavailable`.
- `chain/solve.ts` handles `person_check`. The person's wait starts first, with the raiser's `expiresAtMs` unchanged, and runs alongside every turn. Turns run in order through `chain/turn.ts`:
  - `resolved` settles the ask through the host's `answerAsk` as the person-done choice with actorId `handler:<id>`.
  - `handed_off` waits for `final` until min(`untilMs`, the handler's deadline), then calls `cancel(id,"deadline")` and moves to the next handler.
  - A decline, a throw, or a lost reply moves to the next handler.
  - When the person answers first, the current handler gets `cancel(id,"answered_elsewhere")` and the person's answer is kept.
- `chain/relay.ts` handles `permission`. Handlers are offered the need through `relay` only. A `resolved` is recorded as declined `refused_by_guard`, and nothing builds or writes a grant. The raiser's wait runs unchanged, and when the ask is raised does not change.
- `chain/need/log.ts` writes one `automationStudioLlmStepLogEvent("need", …)` per settled need. It records `needKind`, `needId`, `handlers[{id, level, outcome, reason, ms}]`, `resolvedBy` (`handler:<id>`, `person` or null) and `status` (`answered|expired|cancelled|unreachable|not_waited`). It never records ask text.
- `chain/port.ts` has `DEFAULT_FACTORIES = []` with a TODO that names `../default-factories.ts` (the supervisor's).
- `runtime/automation-parking/conversation-port.ts`: the host type gains an optional `answerAsk?`, and the returned port is wrapped by `automationStudioNeedHandlerPort`. It passes `settle` through `host.answerAsk` and uses the run id from the subject.
- `runtime/parking/person-hold-ask.ts` (new) is the takeover marker:
  - `automationStudioPersonHoldAskDraft({ holdId, text?, controlName? })` builds the person-needed draft with `askId = "person_hold:" + holdId`. It keeps control.kind `person_check`.
  - `automationStudioAskIsPersonHold(ask)` recognises that ask.
  - Both are re-exported from `runtime/automation-parking`.

**Tests (new).**
- `contracts/src/fluxnode/overrides/tests/handlers.test.ts` covers registry properties, what the setting accepts and refuses, the safety-word refusal, carrying through `resolveFluxNodeOverrides`, and unchanged digests.
- `fluxiq/src/runtime/handlers/chain/tests/port.test.ts` covers:
  - resolved
  - handed off then resolved
  - handed off past `untilMs`, and past the deadline, moving to the next handler with `cancel "deadline"`
  - declined falls through
  - a throw or a lost reply moves to the next handler
  - the person beats a handler, and an answer that already landed is kept
  - the person is last
  - a run cancel
  - a hold ask passes through
  - a permission `resolved` is refused
  - a permission relay stops at `relayed`
  - no handlers leaves calls, arguments and results identical
  - ordering, registry validation
- `fluxiq/src/runtime/automation-parking/tests/conversation-port-handlers.test.ts` uses the real conversation port. It checks that a handler's answer is written through `answerAsk` and that a hold ask is never offered.

**Generated.** `pnpm docs:reference` (`node scripts/docs-reference.mjs`) rewrote `docs/reference/framework-reference.md` and `packages/fluxiq/docs/reference/framework-reference.md`. The diff in both is drift that was already on the branch (for example `SettingsBound`), and nothing in it comes from this change. `docs/fluxnodes/reference/overrides.md` is authored, not generated, so I left it alone (see below).

## Commands run and observed results

- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQ` printed `typecheck-changed: 77 file(s) in 2 project(s), 0 error(s), 80.9 s`. I have made no edits since.
- `node scripts/structure-audit.mjs` (Core tree) printed `structure-audit: 8 violation(s) across 2 rule(s)`. All 8 are in `runtime/handlers/http/**` (listed below). An earlier run also flagged my files (as-never, bounds-register, failure-as-empty, naming, statement-packing, swallowed-failure); I fixed each one.
- `pnpm docs:check`, i.e. `node scripts/structure-audit.mjs --rule docs-links` then `node scripts/docs-reference.mjs --check`, printed `structure-audit: passed (0 warning(s), 0 baselined).` and `Deterministic framework reference is current.`
- Contracts, through the gate (`heavy-slot.mjs run t1190-core-chain-contracts -- npx vitest run src/fluxnode/overrides/tests src/settings/tests`): `Test Files 1 failed | 7 passed (8)`, `Tests 1 failed | 85 passed (86)`.
  - `handlers.test.ts` (6) and `shape.test.ts` (2) passed.
  - The one failure is `settings/tests/registry.test.ts` > "merges by id only maps…": `expected [ 'handlers', 'prompts', 'tools' ] to deeply equal [ 'prompts', 'tools' ]`. This is expected, and the diff is below.
- fluxiq, through the gate (`heavy-slot.mjs run t1190-core-chain-runtime -- node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <files>`): `parallel: Test Files 30 passed (30), Tests 239 passed (239)`, `real-sql: Test Files 8 passed (8), Tests 78 passed (78)`, `all groups passed`. exit 0. The files run were:
  - `runtime/handlers/chain/tests` (`port.test.ts`, 17 tests)
  - `runtime/automation-parking/tests/**` (`conversation-port-handlers.test.ts` 2, `conversation-port.test.ts` 8, and the rest unchanged)
  - `runtime/automation-activity/ask/tests`, `runtime/conversations/tests`, `runtime/run-settings/tests`
  - engine `person-needed.test.ts` (20), `person-cleared.test.ts` (7) and `resume.test.ts`
  - `person-wait.test.ts` (6), `caller-seams.test.ts`, `person-check-port.test.ts` (12)
  - `runtime-session` `parked-wait` and `parked-expiry`
  - `action-permissions.test.ts` (20) and `action-permissions-task-start.test.ts` (11)

  No existing person or permission test was edited.
- **Gate trouble, recorded for whoever owns `fxwork/.heavy-slots`:**
  - The first fluxiq attempt crashed in the gate after about 2.5 hours in the queue. The error was `[heavy-slot] EPERM: operation not permitted, rename 'C:\Users\osrs_\FluxStuff\fxwork\.heavy-slots\v2\holders\22e255d8….json.<pid>.<uuid>.tmp' -> '…\holders\22e255d8….json'`, and the file belongs to another team's holder (identity-enterprise-w3). A waiter that fails while rewriting another holder's record dies and loses its place in the queue.
  - My second attempt was refused by fluxiq's `vitest.config.ts`, because one plain vitest run may not mix real-SQL and other tests. That was my error. The third attempt used `vitest-groups.mjs` as the refusal directs.

## Not verified

- I made no live or browser run. No paid calls were made, and none were needed.
- The real http handler is untested through the chain. `DEFAULT_FACTORIES` is empty until the supervisor's `default-factories.ts` lands, so a `use: "http"` setting entry is recorded as `unavailable` today.
- The hosted-runs takeover call below is a proposal; nothing calls it yet.
- I did not run the full package suites, by rule. Consumers outside the listed test files were not run, beyond what the changed-files typecheck covers.

## Open questions or contradictions found

- **Edits needed outside my paths (exact):**
  1. `packages/contracts/src/settings/tests/registry.test.ts`: the merge-entries key list now includes `handlers`:
     ```diff
     -    ).toEqual(["prompts", "tools"]);
     +    ).toEqual(["handlers", "prompts", "tools"]);
     ```
     This is the line at `registry.test.ts:73`. It is the only failure in the contracts run.
  2. The SDK and server sample tables enumerate every behaviour setting, so each needs a `handlers` sample value, for example
     `handlers: { pager: { use: "http", kinds: ["person_check"], url: "https://hooks.example.org/need", secretRef: "handlers.pager", deadlineMs: 60_000 } },`. The tables are:
     - `packages/sdk/src/client/tests/run-overrides.test.ts` (`SAMPLE_BEHAVIOUR_VALUES`)
     - `packages/sdk/src/define/tests/define-fluxnode.test.ts` (its sample)
     - `packages/sdk/src/connection/tests/checked-client-settings.test.ts` (`SAMPLE_BY_KEY`)
     - `packages/fluxiq/src/platform/server-settings/registry/tests/file-settings.test.ts` (`VALUES`)
  3. apps/web `src/features/settings-page/engine-settings/control-spec.ts`: add `"handlers"` to `JSON_KEYS`, so the panel edits it as JSON.
  4. `docs/fluxnodes/reference/overrides.md` is authored and needs a `handlers` section. It should cover the value shape above, `{use:"off"}`, the order rule, the person always last, and that a permission is only relayed, never granted.
  5. **Supervisor wiring:** in `runtime/handlers/chain/port.ts`, replace `const DEFAULT_FACTORIES: readonly AutomationStudioNeedHandlerFactory[] = [];` with an import from `../default-factories.ts`, for example `automationStudioDefaultNeedHandlerFactories()` returning `[automationStudioHttpNeedHandlerFactory(deps)]`. Also add `export * from "./http/index.ts";` to `runtime/handlers/index.ts`.
  6. **hosted-runs (t1182, `framework/automation-service/service/**`): the takeover call.** Park the run with the marked ask, so no handler is ever offered it:
     ```ts
     import { automationStudioAskedPersonNeeded, automationStudioPersonHoldAskDraft, automationStudioPersonNeededAsk } from "../../../runtime/automation-parking/index.ts";
     const raised = automationStudioPersonNeededAsk(
       automationStudioPersonHoldAskDraft({ holdId: hold.holdId, text: "<hosted-runs' own words>" }),
       { stage: "execution" }
     );
     const outcome = await automationStudioAskedPersonNeeded({ port, signal }, raised);
     ```
     When the person hands control back, answer that ask with the person-done choice: `answerAsk({ projectId, askId: "person_hold:" + holdId, kind: "choice", value: AUTOMATION_STUDIO_PERSON_NEEDED_DONE_OPTION, actorId })`.
- **The http worker's structure-audit failures.** All the remaining violations are in `runtime/handlers/http/**`:
  - `automation-address-parsing`: `URL` used in `http/address`.
  - `bounds-register`: `NOTE_CHARACTER_LIMIT`, `CALLBACK_BODY_BYTE_LIMIT`, `MAX_TIMER_DELAY_MS` (×2), `HAND_OFF_RETRIES`, `HAND_OFF_REPLY_BYTE_LIMIT`.
- **Interpretations to confirm:**
  - A `declined` with reason `relayed` ends the handler chain: the handler has told the person, so the wait goes to the person. This follows the comment in `types.ts`.
  - Permission relays run one after another in chain order, while the raiser's own wait runs unchanged. The need record is written after both finish. If the raiser never waits, the status is `not_waited`.
  - In-process plugins are recorded at level `"plugin"`. A setting entry `{use:"off"}` also turns off a plugin with the same id.
  - A permission need's `consequences` come from the ask's `consequences`, and its sentence comes from `permissionRequest.sentence`, falling back to the ask text.
  - `sign_in` and the other `NeedKind`s have no raiser in Core today, so only `person_check` and `permission` are offered.
