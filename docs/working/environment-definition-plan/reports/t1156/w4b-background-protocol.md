# Step 4b Report: Background Command Channel, Environment Views, Action Runner & Protocol (`t1156-w4b`)

## Outcome
Done. All Step 4b requirements and the Step 4a sync (recorded `environmentNode` forwarding + `"person_needed"` + pre-act `effect: "unacted"`) are implemented across `domain/src/client/**`, `apps/extension/src/shared/protocol.ts`, `apps/extension/src/background/**`, and `apps/extension/src/runtime/{action-runner.ts,look-reuse/**,command-options.ts,command-router.ts,action-results.ts}`, with 106/106 domain client tests passing, 125/125 and 83/83 targeted extension unit tests passing, and 0 structure-audit violations in owned paths.

## What Changed and Why

### 1. Shared Protocol (`apps/extension/src/shared/protocol.ts`)
- Re-exported `EnvironmentView`, `EnvironmentNode`, `EnvironmentDataResult` from `@fluxiq/contracts/environment-nodes` and `ClientGatewayReportedActionResult` from `@fluxiq/contracts/client-gateway`.
- Widened `BrowserActionStatus` to include `"person_needed"`, `BrowserActionCommand` to support `"web-automation.<action>"`, `target?: { ref?: string }`, and `parameters?: JsonObject`, and `BrowserActionResult` to support `view?: EnvironmentView`, `data?: EnvironmentDataResult | JsonValue`, `datasetCaptures?: readonly JsonObject[]`, and `personNeeded?: true`, while keeping `BrowserActionType = WebAutomationActionType` so existing panel consumers (`panel/copy/step-copy.ts`) remain compiling until Step 5.
- Added optional `environmentNode?: EnvironmentNode` to `RecordingEventPayload`.

### 2. Domain Client Wire Mapping & Capabilities (`domain/src/client/**`)
- Created `domain/src/client/environment/` (`ref.ts`, `types.ts`, `view-update.ts`, `map-command.ts`, `index.ts`):
  - `parseEnvironmentRef(ref)` parses `"<frameId>:<token>"` into `{ frameId, token }` and rejects malformed refs.
  - `createWebAutomationEnvironmentViewUpdate(view)` builds `client.state_update` with `metadata: { domainId: "web-automation", inputId: "web-automation.view" }` and `state: { view }` with secret attribute values stripped via `environmentViewWithoutSecrets`.
  - `mapWebAutomationEnvironmentActionCommand(command)` maps all 17 `web-automation.<action>` commands from `webEnvironment.actions`, parsing refs to route DOM actions (and `download` press) to the target frame, lifting `navigate` (`url`, `new_tab`), `tab` (`open`, `switch` path/pattern, `close`), `dialog`, `select`, `check`, `scroll`, `type`, `keypress`, `wait_for_text`, and refusing malformed refs/parameters or unresolved secrets before acting with `effect: "unacted"`.
- `domain/src/client/capabilities.ts`: declared `WEB_AUTOMATION_ENVIRONMENT_ACTIONS_CAPABILITY` (`id: "web-automation.actions"`, all 17 `web-automation.<action>` types, `answersReconcile: true`) in `webAutomationClientCapabilities` (included in `browserExtensionCapabilities` on `client.hello`).
- `domain/src/client/lasting-missing.ts`: added `effect: "unacted"` to `webAutomationLastingMissingRejection`'s failure record.
- `domain/src/client/gateway-mapping.ts`:
  - Dispatched `web-automation.<action>` commands to `mapWebAutomationEnvironmentActionCommand` (with TypeScript overload preserving legacy caller compatibility until Step 5).
  - Added `effect: "unacted"` on all pre-dispatch rejections (`UNSUPPORTED_ACTION_TYPE_FAILURE`, `unsuppliedValueFailure`, `unreadableFieldFailure`, `webAutomationSelectOptionIssue`, `encryptedFieldFailure`).
  - Forwarded `payload.view` (secrets stripped via `environmentViewWithoutSecrets`), `payload.data` (preserved alongside streamed `datasetCaptures`), and `payload.datasetCaptures` (opaque `datasetId` receipts via `webAutomationCaptureReceipts`).
  - Forwarded sanitized `environmentNode` on `createWebAutomationRecordingEvent` (`target` or `target.environmentNode`, secrets stripped via `withoutEnvironmentSecretValues`).
- `domain/src/client/browser-result-mapping.ts`:
  - Mapped `personNeeded: true` / `status: "person_needed"` to wire `status: "person_needed"` (`ClientGatewayReportedActionResult`, overloaded to keep `ClientGatewayActionResult` for legacy `WebAutomationActionResult` callers).
  - Normalized `failure.effect = "unacted"` on all pre-act refusals (`stage === "dispatch"`, `ACTION_REJECTED`, `TARGET_NOT_ACTIONABLE`, `BLOCKED_BY_DIALOG`, `BROWSER_PERMISSION_DENIED`, `INVALID_PARAMETER`, `UNSUPPORTED_TYPE`, `NOT_IMPLEMENTED`) and target failures (`stage === "target_resolution"`, `target_not_found`, `target_ambiguous`, `TARGET_NOT_SHOWN`, `OPTION_NOT_CHOSEN`), leaving post-act / uncertain failures omitted or `"ambiguous"`.
- `domain/src/client/execute-action-message.ts`: widened to accept `WebAutomationEnvironmentActionCommand` and derive `frameId` from `target.ref` when explicit `frameId` is omitted.

### 3. Background Command Channel, Environment Views & Recording (`apps/extension/src/background/**`)
- Created `apps/extension/src/background/connection/environment-view/` (`merge.ts`, `capture.ts`, `index.ts`):
  - `mergeFrameEnvironmentViews(topView, childViews)` merges nodes in frame order, requires all frames `settled`, keeps top-frame `context`, and strips secrets.
  - `captureMergedEnvironmentView(transport, tabId, options)` queries each frame via `{ type: "captureEnvironmentView", frameId, includeHidden? }` and merges answered views.
- `apps/extension/src/background/connection/active-page.ts` & `connection.ts`: `sendBrowserState()` captures and merges the active tab's `EnvironmentView` (skipping FluxIQ's own pages and unsupported pages) and sends `client.state_update` on `{ domainId: "web-automation", inputId: "web-automation.view" }`.
- `apps/extension/src/background/connection/server-command-channel.ts`: wired `captureEnvironmentView` into `ExtensionRuntimeCommandRouter`, sent `ClientGatewayReportedActionResult` (including `"person_needed"`) on `client.action_result`, and confirmed `server.reconcile_command` forwards the full question payload (`sessionId`, `lasting` if present, etc.) to `reconciliation.reconcile`.
- `apps/extension/src/background/connection/gateway-payloads.ts` & `recorded-event.ts`: forwarded sanitized `payload.environmentNode` on `client.recording_event` with `domainId: "web-automation"`, with non-secret fallbacks in `activityDetail` and `clickEventSignature`.
- `apps/extension/src/background/connection/runtime-status.ts`: added human labels and navigate target lookup for `web-automation.*` actions.
- `apps/extension/src/background/trace-capture/with-trace-metadata.ts`: widened generically to preserve `ClientGatewayReportedActionResult`.
- `apps/extension/src/background/connection/dom-snapshot.ts`: exported `FRAME_SNAPSHOT_WAIT_MS` for reuse without introducing unregistered numeric bounds.

### 4. Runtime Runner, Options, Results & Look Reuse (`apps/extension/src/runtime/**`)
- `apps/extension/src/runtime/action-results.ts`: added `effect: "unacted"` to `workerBlockedFailure` and `workerTargetNotFoundFailure`, and added `view` and `personNeeded` support to `workerActionResult`.
- `apps/extension/src/runtime/command-options.ts`: parsed `frameId` from `action.target?.ref`, supported `new_tab` in `opensNewTab`, and mapped `url` on `switch` to `urlPath` (when valid pathname) or `urlPattern`.
- `apps/extension/src/runtime/command-router.ts`: threaded `captureEnvironmentView` into `runBrowserActionCommand`.
- `apps/extension/src/runtime/action-runner.ts`:
  - Supported `web-automation.navigate`, `web-automation.tab`, and `web-automation.download` (pressing `target.ref` first when present after checking downloads permission) and attached a fresh merged `EnvironmentView` onto `result.view`.
  - Marked robot-check landing on `web-automation.navigate` with `personNeeded: true`.
  - Handled `web-automation.next_page` via `sendNextPageAcrossDocuments`, treated `web-automation.read`, `web-automation.read_list`, `web-automation.wait_for_text` as non-mutating, and attached a merged tab `EnvironmentView` after child-frame or view-less view-returning `web-automation.*` actions.
- `apps/extension/src/runtime/look-reuse/kept-look.ts`: added `web-automation.read`, `web-automation.read_list`, and `web-automation.wait_for_text` to `READS` so read-only environment actions preserve kept looks while mutating `web-automation.*` actions invalidate them.

### 5. Command Protocol (a)-(f) Verification & Core Inspection for Step 5b
- **(a)** Confirmed `gateway-session.ts` refuses any `server.execute_action` lacking boolean `lasting` via `webAutomationLastingMissingRejection` (now with `effect: "unacted"`) before recording or dispatch, and `server-command-channel.ts` passes `lasting` to `reconciliation.begin` (stored with received mark & in-flight record).
- **(b)** Confirmed `web-reconciliation.ts` commits by `lasting` (`ClientGatewayCommandReconciliation.begin` writes `committing: command.lasting`); 0 occurrences of `webAutomationActionCommits` or legacy commits remain in `domain/src/client/interrupted-action/**` or anywhere in the repository.
- **(c)** Preserved `interrupted` payload marker (`webAutomationInterruptedActionResult`), Core `answer_not_kept` compatibility (`dispatch-reading.test.ts`), and record-before-acting order (`reconciliation.begin` -> `webAutomationRecordNotKeptActionResult` with `effect: "unacted"` when `!clientGatewayMayActUnrecorded(error)`).
- **(d)** Ensured `effect: "unacted"` on all pre-act refusals and target failures across `lasting-missing.ts`, `gateway-mapping.ts`, `browser-result-mapping.ts`, `action-results.ts`, and `action-runner.ts`; left post-act / uncertain failures omitted or `"ambiguous"`.
- **(e)** Confirmed `server-command-channel.ts:215-218` spreads `{ commandId, ...question }` and hands the full reconcile payload (`sessionId`, `lasting` if present, etc.) to `reconciliation.reconcile` (pinned by new unit test).
- **(f) Core inspection for Step 5b (read-only; Core files untouched):**
  - Already strict (no `lasting === undefined` fallback):
    - `packages/contracts/src/client-gateway/action/command.ts:22` (`lasting: boolean` required)
    - `packages/fluxiq/src/client-gateway/service/commands.ts:149` (throws `client_gateway.lasting_missing` if `typeof input.lasting !== "boolean"`)
    - `packages/fluxiq/src/client-gateway/service/command-ledger/dispatch.ts:328` (rejects with `durable_command.invalid_command` if `typeof command.lasting !== "boolean"`)
    - `packages/fluxiq/src/client-gateway/service/action-result-reading.ts` (no `lasting === undefined` branch)
    - `packages/fluxiq/src/client-gateway/service/command-reconcile/reconciled-result.ts` (no `lasting === undefined` branch)
  - Remaining optional `lasting` / `typeof ... !== "boolean"` sites in Core for Step 5b to review:
    - `packages/fluxiq/src/runtime/contracts.ts:81` (`FluxIQRuntimeCommand.lasting?: boolean` optional; guarded at `packages/fluxiq/src/runtime/client-gateway-transport.ts:94`)
    - `packages/fluxiq/src/client-gateway/trace-matcher/types.ts:102` and `packages/fluxiq/src/client-gateway/trace-matcher/operation/read.ts:15` (`readonly lasting?: boolean` on traced operations)
    - `packages/client-gateway-websocket/src/environment-client/create-environment-client.ts:31,263` (defensive wire boundary check `lasting: boolean | undefined` -> `environmentLastingMissingResult`)
    - `packages/client-gateway-websocket/src/environment-test-client/create-test-environment-client.ts:55,99` (defensive wire boundary check `lasting?: unknown`)
    - `packages/contracts/src/client-gateway/reconcile/request.ts:9-12` (`ClientGatewayReconcileRequest` declares `{ commandId: string; sessionId?: string }` with no `lasting` field)

## Commands Run and Observed Results
All checks ran through `heavy-slot.mjs run t1156-w4b --need-gb 2 --`, one at a time:
1. `DOMAIN_TEST_BUILD_LABEL=t1156w4b node domain/scripts/test-domain.mjs client/` -> **PASS** (`# tests 106, # pass 106, # fail 0`).
2. `EXTENSION_TEST_BUILD_LABEL=t1156-w4b node apps/extension/scripts/test-extension.mjs src/background/connection/tests/recording-manifest.test.ts src/background/connection/environment-view/tests/ src/background/connection/in-flight/tests/reconcile-request.test.ts src/runtime/tests/action-runner.test.ts src/runtime/tests/action-results.test.ts src/runtime/tests/result-mapping.test.ts src/runtime/tests/environment-actions.test.ts src/runtime/tests/browser-download.test.ts src/runtime/tests/browser-tab.test.ts src/runtime/look-reuse/tests/` -> **PASS** (`# tests 125, # pass 125, # fail 0`).
3. After consolidating `environment-actions.test.ts` into `action-runner.test.ts`, `command-options.test.ts`, and `kept-look.test.ts`:
   `EXTENSION_TEST_BUILD_LABEL=t1156-w4b node apps/extension/scripts/test-extension.mjs src/background/connection/environment-view/tests/ src/background/connection/in-flight/tests/reconcile-request.test.ts src/runtime/tests/action-runner.test.ts src/runtime/tests/command-options.test.ts src/runtime/look-reuse/tests/kept-look.test.ts` -> **PASS** (`# tests 83, # pass 83, # fail 0`).
4. `node scripts/structure-audit.mjs` -> **0 violations in owned paths** (exit 1 due solely to 10 non-owned violations: 8 stale `content/*` entries in `scripts/structure-audit/bounds-register.json`, 1 in `apps/extension/src/content/environment-view/identity-readers.ts`, and 1 in `docs/working/README.md`).

## Not Verified
- Full `tsc --noEmit` / `pnpm check` across `apps/extension` and `domain` (parallel workers W3/W4a are actively editing `apps/extension/src/content/**`; `test-extension.mjs` hit an unrelated missing `./store-chooser-page` in `content/action-runtime/tests/assertion-visibility.test.ts` during W4a edits).
- Live browser E2E or content-script Playwright tests (left to Step 5 integration once W3/W4a/W4b merge).

## Open Questions or Contradictions Found
- `apps/extension/src/background/connection/environment-view/merge.ts` implements its own pure `mergeFrameEnvironmentViews` rather than importing value code from `apps/extension/src/content/environment-view/index.ts`, both because W3 was building `content/environment-view/` in parallel and to keep the background bundle decoupled from `content/` runtime modules. Step 5 can optionally share one pure helper if desired.
- `domain/src/client/gateway-mapping.ts` and `browser-result-mapping.ts` use TypeScript overloads so existing non-owned callers (`domain/src/runtime/offline-reads/answered-result.ts`, `packages/test-runner/src/recorded-attempt-replay/read-oracle/snapshot-gateway.ts`) continue compiling until Step 5 deletes legacy paths.
