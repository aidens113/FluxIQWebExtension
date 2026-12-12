# t1196 w3 — Extension Heavy-Page Lag & `captureEnvironmentView` Bloat (PANEL-008 #1)

## Outcome

Done.

## What changed and why

### 1. Eliminated background `captureEnvironmentView` / `client.state_update` spam

- **`apps/extension/src/background/index.ts`**:
  - Coalesced rapid `tabs.onUpdated` bursts on the active tab per-tab (`LOADING_TAB_UPDATE_COALESCE_MS = 350`, `ACTIVE_TAB_UPDATE_COALESCE_MS = 150`), clearing pending timers on `tabs.onActivated` and `tabs.onRemoved`.
  - Dropped non-`complete`, non-URL flutters (e.g. title/loading churn) on non-active background tabs before waking `handleTabUpdated`.
- **`apps/extension/src/background/connection/active-page.ts`**:
  - In `handleTabUpdate`, never trigger `sendBrowserState()` or `captureEnvironmentView()` for non-active background tabs (`!tab.active`); non-active tabs still record visited URLs, notify `TabRecorder`, and resolve explicitly armed `settledViewWatches` on `status === "complete"`.
  - Coalesced rapid `handleTabUpdate` bursts on the active tab: while `tab.status === "loading"`, send lightweight tab state (`skipViewCapture: true`) and schedule a single debounced view capture (`DEFAULT_LOADING_VIEW_DEBOUNCE_MS = 500`) instead of synchronous multi-MB DOM captures on every status/title/url flutter; repeated updates on an already-active tab coalesce via `DEFAULT_TAB_UPDATE_DEBOUNCE_MS = 250`.
  - Added `SendBrowserStateOptions` (`reason?: "heartbeat" | "tab-update" | "session-ready"`, `skipViewCapture?: boolean`). On `reason === "heartbeat"`, skip `captureEnvironmentView` completely when a settled view for that tab & URL was already sent (still sending lightweight tab presence via `browserStateFromTabs`).
  - Added zero-stringify dual-lane FNV-1a content digest deduplication (`environmentViewDigest`) across `sendBrowserState`, `noteObservedEnvironmentView`, and `checkSettledView` so identical `EnvironmentView` payloads are never re-sent over WebSocket. Also recorded settled action-result views in `noteObservedEnvironmentView` so subsequent heartbeats stay quiet, and added `resetSentViews()` for fresh gateway sessions.
  - Added optional `isActionInFlight?: (tabId: number) => boolean` dep to skip redundant background `captureEnvironmentView` pushes (and defer `checkSettledView`) while a runtime action command is already running on that tab.
- **`apps/extension/src/background/connection.ts`**:
  - Passed `{ reason: "heartbeat" }` from `onHeartbeat` to `this.page.sendBrowserState`.
  - Reset per-tab sent view digests on `onSessionReady` (`this.page.resetSentViews()`).
  - Wired `isActionInFlight` to `this.runtimeStatus.current()` without modifying `server-command-channel.ts` or adding methods to `FluxIQConnection`.

### 2. Trimmed non-identity attribute bloat in `captureEnvironmentView` and descriptors

- **`apps/extension/src/content/descriptor-attributes.ts`**:
  - Added `sanitizeDescriptorAttribute(name, value)` and applied it inside `elementAttributes(element)`.
  - Excluded pure styling (`style`), responsive media lists (`srcset`, `imagesrcset`, `sizes`), inline `data:` / `blob:` media URIs (`src`, `poster`, `xlink:href`, `background`), telemetry/tracking/security noise (`ping`, `attributionsrc`, `integrity`, `nonce`, `data-csa-*`, `data-cel-*`, `data-a-state`, `data-a-dynamic-image`, `data-a-popover`, `data-a-declarative`, `data-component-props`, `data-gtm-*`, `data-ga-*`, `data-analytics*`, `data-track*`, `data-v-*`, etc.), and any oversized serialized `data-*` JSON object/array blob (`> 64` chars).
  - Clipped excessively long non-text attribute values to `256` chars while preserving all `showToModel` attributes, test IDs (`data-testid`, `data-test-id`, `data-test`, `data-cy`, `data-qa`), semantic text attributes (`aria-label`, `aria-description`, `aria-valuetext`, `alt`, `title`, `placeholder`, `label`, `value`), and short semantic/identity attributes (`aria-*`, `href`, `id`, `name`, `role`, `data-state`, `data-asin`, etc.).
- **`apps/extension/src/content/environment-view/identity-readers.ts`**:
  - Added `data-test-id` to `TEST_ID_ATTRIBUTES`.
  - In `formattedRecordKey`, ignored excluded telemetry attributes (e.g. Amazon's volatile `data-csa-c-id`, which matched `data-*-id`) rather than emitting them as `recordKey`.
- **`apps/extension/src/content/environment-view/snapshot-attributes.ts`**:
  - Reused `sanitizeDescriptorAttribute` in `matchedFromDescriptor` so snapshot-derived views match live `captureEnvironmentView` sanitization.

### 3. Unit tests

- **`apps/extension/src/background/connection/tests/active-page.test.ts`**:
  - Updated own-panel-focus test to confirm non-active `handleTabUpdate` does not spam captures while `sendBrowserState()` still captures the tracked automation tab.
  - Added tests for active-tab burst coalescing + non-active tab suppression, heartbeat skip + digest deduplication + `resetSentViews`, and `isActionInFlight` suppression.
- **`apps/extension/src/content/tests/descriptor-attributes.test.ts`**:
  - Updated test coverage for exclusion of styling/telemetry/JSON blobs, non-text clipping at 256 chars, and preservation of semantic text and test-id attributes.
- **`apps/extension/src/content/environment-view/tests/attribute-trimming.test.ts`**:
  - Added tests covering Amazon-style search cards in both `captureEnvironmentView` and `buildEnvironmentViewFromSnapshot`.

## Commands run and observed results

1. `Set-Location 'C:\Users\osrs_\FluxStuff\fxwork\t1196\!FluxIQWebExtension\apps\extension'; $env:EXTENSION_TEST_BUILD_LABEL='t1196-w3'; node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1196-w3 -- node scripts/test-extension.mjs background/connection/tests content/environment-view/tests content/tests`
   - Observed: exit code `0`, `tests 427`, `pass 427`, `fail 0` (`duration_ms 17695.6764`).
2. `node C:/Users/osrs_/FluxStuff/fxwork/t1196/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1196/!FluxIQWebExtension`
   - Observed: exit code `0`, `typecheck-changed: 17 file(s) in 1 project(s), 0 error(s), 8.7 s`.
3. `Set-Location 'C:\Users\osrs_\FluxStuff\fxwork\t1196\!FluxIQWebExtension'; node scripts/structure-audit.mjs`
   - Observed: exit code `0`, `structure-audit: passed (194 warning(s), 482 baselined).`

## Not verified

- Live Chrome browser / Playwright content-harness or live Amazon search page profiling (unit tests and static checks only).
- Full extension bundle build (`pnpm --filter @fluxiq-web-extension/extension build`) and domain test suite were not run (outside brief's listed checks).

## Open questions or contradictions found

- None. Note: `content/identity/record.ts` (outside owned paths) matches `data-*-id` attributes such as `data-csa-c-id`; `identity-readers.ts` now screens excluded telemetry keys out of `recordKey`, so `EnvironmentView` is protected without touching `content/identity/record.ts`.
