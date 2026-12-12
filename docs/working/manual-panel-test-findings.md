# Manual Panel Test Findings

Status: Active
Status detail: PANEL-008 (heavy-page lag, 35s read_list chunk-upload timeout, duplicate failed/Done chat cards) fixed in paired task t1196 and ready for live browser retest.
Created: 2026-09-20
Last updated: 2026-12-12
Owner: User for submission; senior supervisor agent for triage and closure
Scope: Capture manual panel, extension, recording, Flow creation, execution, repair, reuse, and performance findings so isolated workers can reproduce and fix them.
Paired document: none
Related: [Concurrent live-testing plan](./mvp-week2-automation-loop-plan/reports/w2-concurrent-live-testing-plan.md), [Week 2 automation-loop plan](./mvp-week2-automation-loop-plan.md)

---

## Current State

This is the durable inbox for anything the user notices while manually testing
the FluxIQ web panel or extension. The user may add a polished finding using
the template below or simply paste rough notes into **Quick Drop**. The senior
supervisor converts rough notes into numbered findings, assigns isolated
workers, verifies fixes live, and keeps the status current.

**Latest manual finding (2026-12-12, Ready for retest — PANEL-008 / t1196):** All three PANEL-008 root causes are fixed in paired task `t1196` (Core `fluxiq@0.93.0`, `@fluxiq/ui-components@0.23.2`, and extension `dev`), verified by 487/487 extension tests, 594 `fluxiq` tests, 117 `ui-components` tests, `typecheck-changed`, `structure-audit`, and Chrome/Firefox/e2e extension builds. Ready for live retest on a heavy real retail page.

**Done:** the intake format, triage states, worker handoff, and retest loop are
defined and linked to the concurrent live-testing campaign. PANEL-001 traced a
login HTTP 500 to a missing importer-root launch setting; the panel was
restarted with the t027 downstream checkout as owner.

**Current manual host:** `http://127.0.0.1:3000` now uses a separate fresh v2
root and the real downstream domain; gateway `ws://127.0.0.1:4711/client` is
listening. The prior marker-less root is preserved untouched. New credentials,
projects, model keys, pairings, recordings, and Flows in this host are isolated
test data and will not appear in the prior root.

**Next:** retest PANEL-003 and continue ordinary panel/extension journeys on
the isolated host. Apply PANEL-002 to the preserved prior root only after
explicit approval, an approved panel stop, and verified private backup.
Findings must not include secrets or private recorded-page content.

**Blockers:** none.

---

## Quick Drop

Paste unstructured observations below this line if filling out the complete
template would interrupt testing. Include approximately what you clicked,
what you expected, what happened, and when. The supervisor will structure it.

<!-- Add quick notes here. Do not include passwords, tokens, cookies, or private page data. -->
-Got Program document transactions require FluxIQ storage layout v2: F:\fxwork\t027\!FluxIQWebExtension\.fluxiq\artifacts\automation-studio\projects\index.json when trying to create new automation studio project
-Every form seems to make my browser think its a login form, which causes an autofill user and password which we do NOT want

---

## Findings Queue

Use one heading per issue: `### PANEL-### — short title`. Copy the template for
new findings. It is fine to leave unknown fields blank.

### PANEL-001 — Login returned HTTP 500 when panel lacked importer root

- Status: Closed
- Reported: 2026-09-20, America/Los_Angeles
- Build or branch shown in panel: paired t027 candidate
- Browser and version: user browser, version not reported
- Panel URL or test instance: `http://127.0.0.1:3000`
- Starting state: sign-in screen
- What I did: entered the bootstrap login and submitted Sign in
- Expected: authenticate or show an ordinary credential response
- Actual: browser reported a resource HTTP 500
- Frequency: every attempt before restart
- Visible error text or code: HTTP 500
- Severity: blocking
- Assigned worker: supervisor (launch configuration)
- Worker report: server trace showed `resolveFluxIQWebHostRoot` refused the
  framework checkout because no importing repository root was configured
- Supervisor verification: panel restarted with
  `FLUXIQ_IMPORTER_ROOT=F:\fxwork\t027\!FluxIQWebExtension`; server recorded a
  successful login, forced password replacement, and authenticated panel load
- Retest requested: completed

### PANEL-002 — Creating an Automation Studio project requires storage layout v2

- Status: In progress
- Reported: 2026-09-20, America/Los_Angeles
- Build or branch shown in panel: paired t027 candidate
- Browser and version: user browser, version not reported
- Panel URL or test instance: `http://127.0.0.1:3000`
- Starting state: authenticated Automation Studio, creating a new project
- Expected: new project is created or a supported migration prompt is shown
- Actual: creation fails because the project index requires FluxIQ storage
  layout v2
- Frequency: observed once; blocks project creation
- Visible error text or code: `Program document transactions require FluxIQ
  storage layout v2`
- Severity: blocking
- Assigned worker: supervisor for protected application; implementation complete
- Worker report: `mvp-week2-automation-loop-plan/reports/w2-panel-storage-layout.md`
- Supervisor verification: isolated live matrix passed fresh initialization,
  login/PIN, project creation, reload/restart, and non-mutating refusal of
  legacy/incomplete roots; integrated focused test passed 16/16. The user's
  marker-less existing root now has an explicit offline adoption command on
  both pushed `dev` branches, proven with byte-identical database hashes and
  non-mutating negative cases. It still requires an approved panel stop,
  verified private backup, adoption, hash check, and restart.
- Retest requested: no

### PANEL-003 — Non-login forms trigger username/password autofill

- Status: Ready for retest
- Reported: 2026-09-20, America/Los_Angeles
- Build or branch shown in panel: paired t027 candidate
- Browser and version: user browser, version not reported
- Panel URL or test instance: `http://127.0.0.1:3000`
- Starting state: authenticated panel forms
- Expected: only the actual authentication form prompts credential autofill
- Actual: ordinary forms are classified by the browser as login forms and
  receive username/password autofill suggestions or values
- Frequency: appears across every form encountered
- Severity: major
- Assigned worker: `w2-panel-autofill`
- Worker report: `mvp-week2-automation-loop-plan/reports/w2-panel-autofill.md`
- Supervisor verification: scoped Core UI diff integrated on t027; isolated
  live Chromium passed Create Project/Add Flow semantics and HTTP 200 project
  creation; integrated focused positive/negative controls passed 7/7
- Retest requested: yes, in the user's saved-password browser profile

### Finding template

- Status: Submitted
- Reported: YYYY-MM-DD HH:MM and timezone
- Build or branch shown in panel: unknown
- Browser and version: unknown
- Panel URL or test instance: unknown
- Starting state: new project / existing project / recording / saved Flow
- Instruction or goal: describe without secrets or sensitive page data
- What I did: numbered UI steps
- Expected: what should have happened
- Actual: what happened instead
- Frequency: once / intermittent / every time
- Performance: approximately how long it waited and at which visible stage
- Visible error text or code: exact non-sensitive text if available
- Run ID: if the UI shows one
- Attachment paths: screenshots/video saved locally; do not paste secrets
- Severity: blocking / major / minor / cosmetic / unsure
- Notes: anything else that might help reproduce it
- Assigned worker: unassigned
- Worker report: pending
- Supervisor verification: pending
- Retest requested: no

---

### PANEL-004 — The chat window cannot operate the control panel

- Status: Assigned
- Reported: 2026-09-28, America/Los_Angeles
- Starting state: authenticated panel, chat window open
- Expected: a person can fully operate the entire control panel from the chat
  window — creating, editing and running a Flow, changing a setting, granting
  or revoking a permission, inspecting a run, rolling a version back
- Actual: the conversation reaches only a fraction of what the panel exposes;
  most capabilities exist solely as a control somewhere in the UI
- Severity: major — this is the product's stated primary interaction model
- Assigned worker: `chat-operates-panel`
- Worker report: `manual-panel-test-findings/reports/chat-operates-panel.md`
- Notes: the fix is a capability registry where a panel capability is declared
  once and is invocable from both its control and the conversation, so a new
  capability cannot ship with a button and no conversational path. The build
  must fail when one does.

### PANEL-005 — Permission gating defaults to asking for everything, and settings will not switch

- Status: Assigned
- Reported: 2026-09-28, America/Los_Angeles
- Starting state: fresh panel, default settings
- Expected: only genuinely high-risk real-world actions ask a person —
  deleting something, and completing a purchase or moving money. Everything
  else proceeds. The automation's own work (repair, re-author, rollback,
  re-run, explore, extract, retry, persist) is never gated.
- Actual: manual approval is required for effectively everything by default,
  which is the opposite of the standing rule and was explicitly instructed
  against; and when the user tried to switch the settings to what he wanted,
  the change did not take effect
- Severity: critical — it silently disables the features the MVP exists for,
  and the escape hatch is itself broken
- Assigned workers: `permission-defaults` (policy and defaults in Core),
  `settings-ui-broken` (the settings surface round trip)
- Worker reports: `manual-panel-test-findings/reports/permission-defaults.md`,
  `manual-panel-test-findings/reports/settings-ui-broken.md`
- Notes: this is a repeat of a rule stated more than once. The fix must be
  mechanically enforced by a test that fails the build when ordinary work is
  re-gated, not by written guidance.

### PANEL-006 — Control panel UI/UX is clunky and hard to understand

- Status: Assigned
- Reported: 2026-09-28, America/Los_Angeles
- Starting state: ordinary use of the control panel
- Expected: a person can understand and operate the panel without being
  taught it
- Actual: "extremely clunky, hard to operate/understand, and overall just
  terrible"
- Severity: major — it blocks every other capability from being used
- Assigned worker: `panel-ux-audit` (investigation), with a fix wave to be
  dispatched across disjoint file sets from its workstream partition
- Worker report: `manual-panel-test-findings/reports/panel-ux-audit.md`
- Notes: the audit covers information architecture, the first five minutes on
  a fresh project, concrete mechanical clunk, internal vocabulary leaking into
  labels, and whether the chat window is reachable without hunting. Simple
  mode is explicitly out of scope until the control panel itself is good.

### PANEL-007 — The extension UI is a mess and has no simple view

- Status: Ready for retest
- Reported: 2026-09-28, America/Los_Angeles
- Starting state: extension installed, side panel (Chrome/Edge) or popup (Firefox)
- Expected: a simple default view that shows whether FluxIQ is connected and
  what it is doing, and lets a person ask it to do something or stop it; the
  rest behind an Advanced view
- Actual: one undifferentiated surface built from a 519-line imperative
  controller and a single stylesheet, duplicated as two pages. The extension
  cannot run an automation, ask FluxIQ anything, or stop a run, because Core's
  conversation and cancel endpoints accept only the panel's login cookie and
  not the pairing token. Command errors are wiped the moment they appear,
  stale pairing errors persist, the lock dialog shows the wrong title for two
  of its three refusals, nothing reconnects after a browser restart, and there
  is no toolbar indicator while recording.
- Severity: major
- Audit: `manual-panel-test-findings/reports/ext-ui-audit.md`
- Plan: four workstreams over disjoint files, in two waves. Wave 1 is A (shared
  `panel/` shell, state, copy, build, extraction moved) and D (background,
  shared protocol, the Core route allowlist, and registering Core's missing
  cancel handler, which returned 404 to Core's own UI as well). Wave 2 is B
  (the simple view) and C (the Advanced view and the Lab journeys).
- Worker reports: `ext-ws-a.md`, `ext-ws-d.md` (wave 1); `ext-ws-b.md`,
  `ext-ws-c.md` (wave 2)
- Supervisor verification: all four workstreams integrated on `dev` (d447ca70
  shell, 65168e1a relays with Core d67bdfa, 1fc6143f Advanced, 93140081 simple
  view and the entry switch). Extension check exit 0; unit tests 990 passed, 0
  failed; build exit 0; browser e2e 13 passed, including the panel spec that
  switches views and checks the new labels. Not yet exercised: a real pairing,
  a live conversation turn and a real Stop against a running Core, and the
  Firefox popup at 600px height. Those need a live session.
- Retest requested: yes -- the side panel in Chrome or Edge, and the Firefox
  popup

### PANEL-008 — Heavy pages lag/freeze during load, `read_list` times out at 35s on serial chunk uploads, and chat renders duplicate failed + false-`Done` cards

- Status: Ready for retest (fixed in `t1196`, 2026-12-12)
- Reported: 2026-12-09, America/Los_Angeles
- Build or branch: `!FluxIQWebExtension` `dev` (`f6c0758cd`, rebuilt `apps/extension/dist/chrome` 2026-12-09 19:10) + `!FluxIQ` Core `dev` (`1a33ec601`)
- Browser and version: user's real Chrome with unpacked extension
- Panel URL: `http://127.0.0.1:3000`, gateway `ws://127.0.0.1:4777/client`
- Starting state: paired unpacked extension running a live exploration task on Amazon search results (`recording.d34284ae`)
- Expected: the page stays responsive while loading, `read_list` completes well inside command timeouts, and a failed step renders one failed card in chat
- Actual:
  1. **Severe page lag / stalling during load:** `captureEnvironmentView()` on Amazon search results produced ~2.25–2.31 MB payloads, pushed via `client.state_update` 12+ times in 2 minutes (32 `state_update` events, >28 MB total) through `apps/extension/src/background/connection/active-page.ts`, blocking the page main thread during hydration/lazy load.
  2. **Every command hit Core's 30s + 5s reconcile = 35s timeout (finishing 1.6–11.8s late):** `web-automation.navigate` finished at 46.8s; both `web-automation.read_list` calls finished at 37.0s and 41.1s. `apps/extension/src/content/actions/extract/list.ts` uploads two dataset captures per read (raw hierarchy: 60 items = 3.12 MB / 70 chunks in 17.3–18.7s; logical rows: cut off after 12.3–13.5s as `state: "failed"`), and `apps/extension/src/background/connection/dataset-capture/commands.ts` strictly serializes one 64 KB chunk round-trip (`content -> background -> WS -> SQLite -> server.dataset_capture_ack`) at a time without extending command liveness while uploads make progress.
  3. **Duplicate chat cards with false green `Done`:** every failed `Read list` rendered `Read list · lists` (`Didn't work: the page took too long`) immediately followed by `Read list · Reading the lists` (`Done`). In Core `packages/ui-components/src/chat/stream/step/messages.ts`, unended step cards auto-close as `Done` when the next event arrives, and `packages/fluxiq/src/runtime/automation-activity/wording/action.ts` (`fieldsRead`) pluralizes parameter `list` into `"Reading the lists"` / `"lists"`.
- Severity: blocking (real-world heavy commercial pages)
- Why Waves 1–10 missed it: Waves 1–10 fixed the 78.7s `analyzeLists`/`detectPagination` freeze and 8.3s Wikipedia `label[for]` scan on smaller pages; Amazon stopped immediately on `/checkpoint/continue` during Wave 1, so these three large-payload / timeout / failed-step UI bugs were not exercised.
- Planned root-cause fixes:
  1. Coalesce/throttle background `captureEnvironmentView` pushes while loading or while an action is in flight, and trim bloat from the ~2.3 MB view payload.
  2. Pipeline/batch `dataset_capture` chunks (instead of 70+ lockstep 64 KB round-trips), reduce redundant raw-card bloat, and treat active `client.dataset_capture` chunk uploads as command liveness progress rather than a hung page.
  3. Correlate step and tool events so a failed/timed-out action never auto-closes a companion card as `Done`, and stop pluralizing `"list"` to `"Reading the lists"`.
- Supervisor verification (`t1196`, 2026-12-12):
  1. Extension background/view (`w3-ext-lag-and-view`): non-active tabs never trigger `sendBrowserState`/`captureEnvironmentView`, active-tab bursts coalesce, heartbeats skip settled tabs, identical views deduplicate by digest, in-flight actions suppress background view pushes, and `style`/telemetry/JSON `data-*` blobs are trimmed while preserving all `showToModel` and identity attrs.
  2. Extension chunk pipelining (`w4-ext-capture-pipeline`) + Core liveness (`w2-core-panel008`): `CaptureStream` and `createContentDatasetCaptureWriter` pipeline up to 8 chunks in flight in strict ascending order with fail-fast draining and lossless `hierarchy/graph.ts` preserved; Core `command-ledger` (`dispatch.ts`, `commands.ts`, `inbound.ts`) refreshes the idle answer timer on valid `client.dataset_capture` chunks while preserving normal stall timeout and abort cleanup.
  3. Chat cards & wording (`w2-core-panel008`): `action.ts` and `action-of.ts` treat `"list"`/`"lists"` as generic (`"Reading the list"`, target `null`), and `ui-components/.../messages.ts` suppresses duplicate inner `step` cards under an open single-action tool so failed reads never spawn a phantom green `Done` card.
  4. Lead validation: Extension 487/487 tests, 17 changed files 0 errors, Chrome/Firefox/e2e-chromium builds verified (26 files each); Core `fluxiq` 594 tests, `@fluxiq/ui-components` 117 tests, 40 changed files 0 errors, both structure audits clean.
- Retest requested: yes -- reload unpacked Chrome extension and retest on a heavy real retail search page.

## Status Meanings

- **Submitted:** captured but not yet reproduced or classified.
- **Triaged:** scope, severity, and reproduction lane are understood.
- **Assigned:** an isolated worker brief and report path exist.
- **In progress:** reproduction or repair is active.
- **Ready for retest:** supervisor verified the fix; user confirmation is useful.
- **Verified:** the user or supervisor reproduced the expected behavior.
- **Closed:** merged to `dev`, pushed when eligible, and no follow-up remains.
- **Unable to reproduce:** evidence and attempted environment are recorded;
  the finding remains searchable and can be reopened.

## Triage and Worker Handoff

The supervisor assigns one worker per independent finding or tightly related
cluster. Each worker receives the exact finding ID, frozen source provenance,
an isolated worktree/browser/profile/store/ports/run directory, a narrow live
reproduction, owned files, and a unique report path. Workers never rewrite
this inbox; the supervisor updates it after reviewing their reports and raw
evidence.

Reproduction is live first. Once a fix works through the affected panel or
extension path, narrow automated checks run. A coherent, independently useful
fix can merge promptly to `dev`; it does not wait for unrelated findings. The
entry then records the merge and asks the user to retest when human judgment
or the original environment matters.

Provider/facility noise and product defects are kept distinct. An empty
provider response or launch failure may receive one identical retry. Wrong
behavior, permission stops, bad UI state, slow stages, failed actions, and
incorrect Flows are findings, not reasons to retry until green.

## Manual Test Suggestions

These are prompts, not a required script. Test naturally and record whatever
feels confusing, incorrect, unsafe, or slow.

- Type a plain instruction and watch exploration, progress, Flow review,
  approval, execution, and the final result.
- Record a browser task and check whether the resulting Flow is understandable
  and runs correctly.
- Decline an action, grant a permission, or stop midway; confirm nothing later
  executes unexpectedly.
- Change a page or target after saving a Flow, then observe diagnosis, repair,
  approval, and rerun.
- Reload the panel or browser and run a saved Flow again; note whether reuse is
  deterministic and whether the model is unnecessarily called.
- Record where time is spent: startup, "thinking", browser action, saving,
  verification, repair, or final UI refresh.

## Work Ledger

### 2026-12-12 — Fixed PANEL-008 in paired task t1196

- Agent: supervisor (with workers `w2-core-panel008`, `w3-ext-lag-and-view`, `w4-ext-capture-pipeline`)
- Changed: throttled/deduplicated background `captureEnvironmentView` pushes and trimmed non-identity view bloat; pipelined `dataset_capture` up to 8 chunks in flight; refreshed Core command-ledger idle timer on valid `client.dataset_capture` chunks; fixed `"Reading the lists"` wording and duplicate failed + phantom-`Done` chat cards in `@fluxiq/ui-components`.
- Validation: lead ran extension tests (487/487), Core `fluxiq` tests (594), `@fluxiq/ui-components` tests (117), `typecheck-changed` (0 errors in both repos), both structure audits (passed), and unpacked Chrome/Firefox/e2e-chromium extension builds (26 files verified each).
- Outcome: Ready for retest
- Follow-up: live browser retest on a heavy retail search page after reloading unpacked extension.

### 2026-12-09 — Recorded PANEL-008 (heavy-page lag, 35s read_list chunk-upload timeout, duplicate failed/Done chat cards)

- Agent: supervisor
- Changed: added `PANEL-008` to `manual-panel-test-findings.md` and linked it as an Immediate TODO in `hosted-platform-launch-plan.md`.
- Why: user reported severe page lag, slow/timing-out steps, and duplicate chat cards during a live unpacked Chrome test on Amazon search results; trace inspection in `project.sqlite` (`recording.d34284ae`) isolated all three root causes.
- Validation: read-only trace/source verification; documentation-only update.
- Outcome: Accepted
- Follow-up: fix all three root causes in Mode 3 before the next real-browser heavy-page test.

### 2026-09-20 — Manual findings inbox created

- Agent: supervisor
- Changed: created this intake and linked it to concurrent live testing.
- Why: the user needs a direct path from hands-on panel findings to isolated
  worker reproduction, repair, supervisor verification, and retest.
- Validation: not applicable; documentation-only planning change.
- Outcome: Accepted
- Follow-up: add the first manual observation under Quick Drop or Findings Queue.

## Open Questions

- None. The user may use Quick Drop without completing the template.
