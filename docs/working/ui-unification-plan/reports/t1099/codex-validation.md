# t1099 Codex narrow validation

## Outcome

Partial: provider-free status checks pass. Fixed a repeatable test-only DOM harness defect. No live runtime status or screenshot acceptance was established; no model calls or panel server management occurred.

## Validation observed

- `pnpm.cmd exec tsc -p tsconfig.json --noEmit` in `apps/extension`: exit 0 both before and after harness edit.
- `pnpm.cmd --filter @fluxiq/contracts --filter @fluxiq/ui-components --filter fluxiq check` in sibling Core: exit 0: contracts reused its matching check stamp; fluxiq and ui-components checks compiled and passed.
- Core `pnpm.cmd exec vitest run src/ui/activity-status src/engine/automation/step-loop/tests/live-status.test.ts src/runtime/automation-activity/progress src/runtime/automation-activity/tests/live-status.test.ts src/runtime/result-verification/tests/verification-status.test.ts src/runtime/result-verification/flow-less/tests/live-status.test.ts src/runtime/adaptation/recovery/annotation/tests/live-status.test.ts src/runtime/tests/client-gateway-transport-progress.test.ts src/runtime/activity src/client-gateway/service/action-progress`: 35 files, 239 tests passed.
- UI components `pnpm.cmd exec vitest run src/chat/work-header/tests/status-line.test.ts`: 1 file, 16 tests passed.
- `node --test packages/test-runner/dist/ui-e2e/journeys/tests/status-gallery.test.js packages/test-runner/dist/ui-e2e/journeys/tests/status-shots.test.js`: 3 tests passed (existing compiled test-runner output).
- `node scripts/structure-audit.mjs`: exit 0, 262 warnings, 765 baselined. This ran before the test-only edit/report.
- Extension combined batch command below: failed twice before the fix; after the fix 289 tests passed, 0 failed. Standalone `cover-detection.test.ts` now passes 4/4.

```powershell
$env:EXTENSION_TEST_BUILD_LABEL = 't1099-codex'
node scripts/test-extension.mjs src/shared/action-progress src/background/connection/action-progress src/background/activity src/background/page-pace src/content/activity-overlay src/content/action-runtime/progress src/content/action-runtime/recovery src/content/actions/tests/humanness src/content/actions/tests/click/tests/press-again-progress.test.ts
```

- `node scripts/structure-audit.mjs`: exit 0 (before test-only harness edit); `git diff --check`: exit 0 after edit.

## Test harness defect and correction

Before: `the same check does report a page banner at that point, so the silence is the overlay marker's doing` threw `TypeError: Right-hand side of instanceof is not an object` at `content/identity/accessible-name.ts:120` (`element instanceof HTMLInputElement`). It passed by itself (3/3), exposing order-dependent globals left by another test.

`onStubPage` in `content/activity-overlay/tests/cover-detection.test.ts` installed fake constructors only when their property descriptor was absent. An existing property whose value was undefined therefore survived. The test now installs a constructor whenever the current value is not a function and restores original property descriptors afterwards. A regression explicitly starts with an own undefined constructor and checks both banner evidence and descriptor restoration. Production code and fake-dom.ts are unchanged.

`git diff dev --` for cover-detection.test.ts, fake-dom.ts and accessible-name.ts was empty before the edit: these inputs match current dev. No separate dev checkout test was run; the matching-source comparison establishes that this harness flaw was already present, rather than a status production regression.

## Real-site visual probe and remaining seam

Ran ignored script `apps/extension/.test-build-scratch/t1099-gallery.mjs` using Playwright Chromium in a new profile under `.test-build-scratch/t1099-gallery/profile`. It opened `https://example.com`, loaded the existing Chrome extension build, and invoked the existing compiled `photographStatusGallery` after broadcasting an injected connected host status from a second extension page. No real credentials, stored project data, persistent pairing, or panel server were used. The browser was closed normally.

All 10 gallery entries timed out waiting for `.chat-work-now` to become visible; each locator resolved to a hidden status paragraph. The ignored `t1099-gallery/index.json` records every skipped entry. No screenshot exists and no visual acceptance is claimed. The probe used existing compiled artifacts; it is a test-seam diagnosis, not proof of a production rendering defect.

The existing gallery assumes an already initialized extension chat and does not establish that prerequisite. Fresh unpaired profiles show getting-started (`panel/shell/mount-panel.ts:288-290`, `screen-state.ts:46-48`); injecting a display alone does not prove a feed was attached, accepted or visible. A standalone real-site visual test needs an isolated host/bootstrap seam that mounts and attaches the actual chat/feed with a stable synthetic host identity and proves readiness before calling the gallery. Alternatively use an isolated real paired host, without the legacy fixture scenarios. This seam must assert the gallery line is visible and the expected text is present, rather than treating skipped captures as success.

Still absent: real emitter-to-gateway-to-extension ordering on a real site; actual humanness/page-loading/retry waits; panel rendering; live overlay status behavior; and requested screenshots. Do not rerun legacy everything-store/Kestrel/bigbox fixture Lab workflows under the new real-site requirement.

