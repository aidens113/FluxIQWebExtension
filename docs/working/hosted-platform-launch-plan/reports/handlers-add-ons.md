# Report: handlers-add-ons (sub-supervisor), task t1190

Worktrees: `C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQ` and `.../!FluxIQWebExtension`, branch
`task/t1190-handlers-add-ons` in both. Nothing committed (the lead commits).

## Outcome

Partial, paused at the lead's request (2026-12-08, usage). All four briefs are built and every light check
passes on the integrated tree. The tests after integration have not been re-run: the one gated batch
(`t1190-handlers-checks`) waited about two hours in the heavy-gate queue and I withdrew it when the lead paused
the workstream. The workers' own gated runs passed before integration (below), except the http fix and the
add-ons tests, which never ran.

**Next, on resume:** run the gated batch (script below), read each log, fix what fails; then the lead applies
the wiring in "Wiring the lead needs to apply".

## What was built

**Core: the person-needed handler chain (I4).**
- `runtime/handlers/`: `automationStudioNeedHandlerPort(inner, options)`, a decorator on the parking port,
  installed inside `automationStudioConversationParkingPort` (so every chat, build and repair ask is covered).
  With no handler registered it calls the inner port exactly as before.
- The person is asked first and can answer at any moment; handlers are offered the need in order while the
  person waits; the person is always last. A handler answer is written through the conversation's own
  `answerAsk` as the person-done choice with `actorId: "handler:<id>"`.
- A handed-off need waits until the earlier of the handler's `untilMs` and its deadline, then the handler is
  cancelled and the next one gets it: a plain wait, never a failure. Declines, throws and lost replies also move on.
- Permission questions are only relayed (told, never answered): a `resolved` is refused as `refused_by_guard`, no
  code builds a grant, and when a permission ask is raised is unchanged (no new mid-Flow ask).
- A takeover (I-HOLD) has its own ask marker (`runtime/parking/person-hold-ask.ts`) and is never offered to a handler.
- Step log: one `NNNN-need` folder per settled need (kind, id, handlers tried with outcome and time, who resolved
  it), no ask text.
- Registration: the `handlers` setting (settings registry entry, all seven layers, merged by id, `{use:"off"}`
  drops a lower layer's entry), so a workspace, project, client, FluxNode (`overrides.handlers`) or run registers
  handlers; plus an in-process registry for self-hosted plugins. Contract shapes in
  `packages/contracts/src/fluxnode/overrides/handlers/`.
- `runtime/handlers/default-factories.ts` (mine): the engine binds its handler factories once at start
  (`automationStudioNeedHandlerFactories.bind([...])`); until it does, an http entry is recorded unavailable and
  the person is asked as today.
- `needContext` on the conversation port input (mine): lets a caller give `where` and `liveView`, so a handed-off
  moment on a cloud run points at `/cloud/browsers/<environmentId>`.

**Core: the HTTP hand-off handler** (`runtime/handlers/http/`, its own Node-only barrel, not re-exported from
`runtime/handlers` so that barrel stays safe for every host of the conversation port): signed POST
(`FluxIQ-Signature` HMAC-SHA256), resolved / handed_off / declined answers, first attempt plus 3 retries on
5xx, redirects refused, 64 KiB reply bound, an address guard (https only; loopback http only on a local engine;
private, link-local, metadata, CGNAT and similar refused on a hosted engine; the checked address pinned), and the
callback (`POST /api/handlers/v1/hand-offs/{id}/outcome`, single-use Bearer token stored hashed plus HMAC, 200 /
already_settled / 409 / 410 / 401 / 400), with a framework-free `settle` and a thin Node listener.

**Extension: add-ons** (`apps/extension/src/background/add-ons/`): an `onMessageExternal` handler with its own
closed message set (never reaches the internal router), refusing other senders' tabs, this extension itself,
unknown types and anything without consent; consent records in `chrome.storage.local` (`fluxiq.addOns`), decided
only from a control page (`decideAddOn`); capabilities `needs.person_check`, `needs.sign_in`,
`needs.permission_notify`; `resolved` refused on a permission notification; failed sends become `lost_reply`;
versioned (`apiVersion: 1`); revoke cancels in-flight offers. A first-party sample notifier add-on in
`add-ons/sample/` (notifications only, replies `declined: relayed`, solves nothing). Doc: `docs/architecture/add-ons.md`.

**Docs:** Core `docs/fluxnodes/handlers.md` (new), a link in `docs/fluxnodes/README.md`, a `## Handlers` section
in `docs/fluxnodes/reference/overrides.md`.

## Workers

| Worker | Tier | Brief | Outcome | What I verified |
| --- | --- | --- | --- | --- |
| core-chain | worker-heavy | `handlers-add-ons/core-chain.md` | Done | typecheck, audit, docs:check re-run by me; its tests not re-run after integration (paused) |
| http-hand-off | worker-heavy | `handlers-add-ons/http-hand-off.md` | Partial (fix untested) | applied its audit config entries, audit passes; tests not re-run (paused) |
| add-ons | worker | `handlers-add-ons/add-ons.md` | Partial (tests never admitted) | read the gate, consent and outcome code; typecheck and audit re-run; tests not run (paused) |
| core-docs | worker | `handlers-add-ons/core-docs.md` | Done | docs:check and audit re-run by me |

No escalations. The heavy gate queue (hours long today) was the main delay; it is not a worker failure.

## Integration changes I made

- `runtime/handlers/default-factories.ts` (new) and its use in `chain/port.ts`; `runtime/handlers/index.ts` barrel.
- `runtime/handlers/chain/index.ts`: removed a duplicated export line.
- `runtime/automation-parking/conversation-port.ts`: optional `needContext` input.
- **Outside my owned paths, as direct consequences of the new `handlers` setting (please accept or move):**
  - contracts `settings/registry/entries/handlers.ts` (new), one line each in `entries/index.ts` and
    `registry/behaviour-registry.ts` (core-chain worker, under its brief);
  - `packages/contracts/src/settings/tests/registry.test.ts` (the `entries` merge list gains `handlers`);
  - a `handlers` sample value in the every-setting tables of `packages/sdk/src/client/tests/run-overrides.test.ts`,
    `packages/sdk/src/connection/tests/checked-client-settings.test.ts`, `packages/sdk/src/define/tests/define-fluxnode.test.ts`
    and `packages/fluxiq/src/platform/server-settings/registry/tests/file-settings.test.ts`;
  - `scripts/structure-audit/config.mjs`: one `automationAddressExceptions` entry for the hand-off endpoint check
    (`runtime/handlers/http/address/check-url.ts`);
  - `scripts/structure-audit/bounds-register.json`: six reviewed bounds for the http handler.
- Restored the two generated `framework-reference.md` files to their committed content (a worker had regenerated
  them); `docs:check` reports the reference current. Git may still list them as modified for line endings only.

## Commands run and observed results

Run by me on the integrated tree (2026-12-07/08):
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQ`
  -> `typecheck-changed: 83 file(s) in 3 project(s), 0 error(s)`.
- `node scripts/structure-audit.mjs` (Core tree) -> `structure-audit: passed (478 warning(s), 1134 baselined).`
- `pnpm docs:check` (Core tree) -> `structure-audit: passed (0 warning(s), 0 baselined).` and
  `Deterministic framework reference is current.`
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQWebExtension`
  -> 3 errors, all in `add-ons/tests/add-ons.test.ts` (`node:test`, `node:assert/strict`, `setImmediate` types). The
  extension tsconfig excludes `src/**/tests/**` and existing background tests use the same imports, so this is the
  tool checking an excluded test file; no error in source files.
- `node scripts/structure-audit.mjs` (extension tree) -> 1 violation: `[working-docs] docs/working/README.md is out
  of date` (not this workstream's files; `pnpm structure:baseline` regenerates it).

Reported by workers before integration (gated, not re-run by me):
- core-chain: contracts `vitest run` -> 85 passed, 1 failed (`settings/tests/registry.test.ts:73`, now fixed by me,
  not re-run); fluxiq `vitest-groups --groups=parallel,real-sql` -> 239 + 78 passed, covering the new chain tests
  (17 + 2) and the unchanged automation-parking, engine person-needed/person-cleared, person-wait,
  person-check-port and action-permission tests.
- http-hand-off: `vitest run src/runtime/handlers/http` -> 65 passed, 1 failed (reply-too-large reported as a
  retryable failure); fixed, typechecked, not re-run.
- add-ons: tests written, never admitted by the gate.

Not run (withdrawn from the gate queue at the pause): the batch script
`handlers-add-ons/run-checks.sh` beside this report (its logs go to the scratchpad path named inside it; change `O=` if that is gone), run as
`node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1190-handlers-checks -- bash <script>`. It runs in turn:
contracts `pnpm exec vitest run src/settings src/fluxnode/overrides`; fluxiq
`node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/handlers src/runtime/automation-parking src/runtime/parking src/platform/server-settings/registry`;
sdk `pnpm exec vitest run` on the three edited test files (they may need the contracts build first, through the
build cache); extension `node scripts/test-extension.mjs background/add-ons` in `apps/extension`.

## Wiring the lead needs to apply (exact text in the worker reports)

1. **Manifest (hosted-sign-in):** Chrome only: `"externally_connectable": { "ids": ["*"] }` (no `matches`, so no
   web page can connect; consent per add-on is the gate). Firefox needs a real gecko id before add-ons can address it.
2. **Extension `background/index.ts`:** register `chrome.runtime.onMessageExternal` to `handleAddOnMessage`
   (diff in `handlers-add-ons/add-ons.md`), and a control-page-only background route to `decideAddOn` for the
   panel's Add-ons page (panel-product; uses the page kit).
3. **Engine composition (Core server and apps/web):** create one `AutomationStudioHandOffs`, bind
   `automationStudioNeedHandlerFactories.bind([automationStudioHttpNeedHandlerFactory({ resolveSecret, handOffs, callbackBase })])`
   and mount `automationStudioHandOffOutcomeListener(handOffs)` (diff for `server/headless/program-api-listener.ts`
   and an apps/web route sketch in `handlers-add-ons/http-hand-off.md`). The route is token+HMAC authenticated, not IAM.
4. **FluxNode runs (t1182 owns answer-first):** in `answer-first/caller/applied.ts`, wrap the sink port:
   `automationStudioNeedHandlerPort(automationStudioAnswerFirstPersonSinkPort(caller.personAsk), { context: { fluxNodeRunId } })`.
   Until then `overrides.handlers` validates, resolves and is carried in the run's settings, but a FluxNode run's
   own person-sink asks do not reach handlers (chat, build and repair asks do).
5. **hosted-runs takeover (I-HOLD):** call in `handlers-add-ons/core-chain.md` ("hosted-runs takeover call");
   and pass `needContext: { liveView: () => <publicOrigin>/cloud/browsers/<environmentId> }` where a cloud run's
   conversation port is made.
6. **Panel (panel-product):** add `"handlers"` to `JSON_KEYS` in `apps/web/src/features/settings-page/engine-settings/control-spec.ts`
   so the workspace settings page edits it as JSON.
7. **Extension working-docs index:** `docs/working/README.md` is stale on this branch (not from this workstream's
   files); `pnpm structure:baseline` regenerates it.

## Open questions for the lead

- **Where handler signing secrets live.** No Core store opens a named secret for an engine without a person's
  password (the http worker checked `programs/secret-keys` and `runtime/run-secrets`). Recommendation: a
  workspace-scoped "handler secret" kind in the panel's key management, resolved by the engine for
  `secretRef`. Until it exists the engine must bind `resolveSecret` itself.
- **The client level** (Core offering a need to the extension's add-ons over the gateway) needs new client-gateway
  messages (`fluxiq.needs` capability, need offer, need outcome); not built, `offerNeed` is ready on the extension side.
- The release permission review in `apps/extension/scripts/release/` does not yet check `externally_connectable`.
- The http handler answers 410 for an unknown or closed hand-off before authentication, and sends no cancel notice
  to the endpoint when a need ends elsewhere.

## Not verified

- Every vitest run after integration (see Commands); the http fix and the add-on tests have never passed a run.

- No browser run: add-on messaging between two real extensions, MV3 worker wake on an external message.
- The HTTP handler against a real TLS endpoint and real DNS (tests use loopback HTTP and fake lookups).
- The handler chain through a real engine with bound factories, end to end.
