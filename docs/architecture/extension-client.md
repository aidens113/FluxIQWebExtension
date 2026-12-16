# Extension Client Architecture

The FluxIQ web extension is a client for FluxIQ's generic WebSocket gateway.
The gateway should accept many client kinds; this extension identifies itself
as:

```json
{
  "clientType": "extension",
  "metadata": {
    "domainId": "web-automation"
  }
}
```

The extension is intentionally not the framework runtime. FluxIQ owns durable
projects, Automation Studio, recordings, normalization, policy generation,
authorization, and long-running work. The extension owns browser presence.

## Hosted Connection Foundations

Approved client authentication does not require a second default key unlock.
Core evaluates current user, workspace, sharing and IAM authority on use; a
missing model configuration is reported as configuration, not a locked client.
Normal panel logout does not revoke an independently authenticated client.

`background/credentials` owns private IndexedDB credentials, installation
identity, revision/lineage changes and revocation intentions. Its transport
adapter persists server-ready credential changes before acknowledging them.
Tokens do not belong in content-script-readable local or sync storage.

`background/connect/pkce` implements fixed-client, same-origin hosted sign-in
through injected ports. A blank tab must be durably claimed before navigation.
Discovery, exact callback/state, current selection and tab ownership are checked
around asynchronous work. State and verifier are removed from the persisted
attempt before the single token exchange; an ambiguous or interrupted exchange
is never automatically replayed. A usable result follows durable credential
adoption and final currentness checks.

`background/authentication-attempts` provides private browser-session storage.
It uses the authentication-tab registry's session identity, a closed state
parser and a shared per-area queue. Compare-and-swap matches session and revision,
persists the increment before success and checks identity around storage awaits.
This serializes one background runtime, not distributed or browser-native storage
transactions. Corrupt state and unavailable storage fail explicitly; there is
no local/sync or memory fallback. Valid previous-session state is durably cleared.

These foundations are not activated in the main background connection yet.
Activation requires recording/content/capture exclusion before acquiring login
page data, safe authentication-tab recovery, binding-scoped outboxes and guarded
revocation dispatch. The protocol journals cleanup but performs no revocation
HTTP; reading current trust and then queueing an unadopted proof is not an atomic
credential transaction. The isolated native-auth probe showed native UI alone
does not prevent injection or capture, so integration uses a preclaimed tab.

When the extension may touch a tab, and when its content script is inert or
revoked, is described in [browser content admission](browser-content-admission.md).

## Responsibilities

Cross-document action transport belongs to Next page. The focused
`runtime/next-page-continuation.ts` receives a validated movement mark before
the page presses, then hands it to a replacement document to check the landing
without another press. Matching tab, frame and token, refusal counts, the
original deadline, document readiness and listener cleanup remain enforced.
List reads use ordinary delivery for the current page, without a checkpoint
token or a row-carrying worker listener. Legacy content-reader checkpoint
contracts remain temporarily for its later cleanup; production dispatch still
refuses stored multipage read requests with an explicit migration path.

The extension:

- connects to a local or hosted FluxIQ gateway URL;
- stores that URL in the panel's settings (the gear);
- displays the server-provided reference code while the user approves pairing
  in the FluxIQ web panel;
- presents one panel UI, mounted by the Chrome/Edge side panel and the Firefox
  popup alike (see [Panel UI](#panel-ui));
- tracks local recording timer, event count, queued messages, and recent
  activity summaries;
- warns when the active page cannot be recorded by content scripts. One rule,
  `unsupportedAutomationPageReason`
  ([`runtime/unsupported-page.ts`](../../apps/extension/src/runtime/unsupported-page.ts)),
  now answers that question for recording and for automation alike; the
  recording path only restates its reason in the panel's wording
  (`background/connection/browser-state.ts`). The recording side previously
  kept a second pattern that required `://`, so eight URL classes it let
  through are now refused: `about:`, `view-source:`, `data:`, `devtools:`, and
  `javascript:` pages, and the Chrome, Edge, and Firefox extension galleries;
- reports browser, tab, and DOM state as FluxIQ `StateSnapshot` values;
- captures compact recording evidence from pages;
- lets the user pick one example item on a page and records an extraction of
  the list it belongs to;
- executes browser actions requested by FluxIQ;
- returns action results with evidence and timing;
- stores only lightweight settings, pairing/session data, and unsent events.

FluxIQ:

- pairs and authorizes clients;
- owns the generic WebSocket gateway;
- stores recordings and generated artifacts;
- maps domain-tagged client events into Automation Studio documents;
- chooses which actions to send to browser clients.

The top-level `domain/` package owns the FluxIQ-specific web automation
manifest, accepted recording event definitions, reducers, observation
extractors, and action interfaces. The extension imports those domain contracts
but the generic websocket package remains domain-neutral.

## Panel UI

Core requires active, nonempty Flow-owned task instructions before every saved
automation run or resume, including deterministic runs. The panel preserves a
closed missing-instruction refusal and opens the owning Flow to enter its task.
Names, recording descriptions, notes and inferred trace goals do not satisfy
this requirement. Valid instructions allow ordinary reuse with no new model
call. Chrome/Edge and Firefox use the same task and description controls.

The recording description is an explicit start input sent through the gateway
to Core's durable recording service. Existing undescribed recordings remain
accessible and can be edited without changing their captured timeline. A
description is required before attaching them as supplemental build evidence.

The popup and the side panel are one UI. Both `popup/index.html` and
`sidepanel/index.html` are the same stub -- a `<div id="app">`, a link to
`index.css`, and `index.js` -- and each entry calls `mountPanel(root, surface)`
from [`panel/`](../../apps/extension/src/panel/index.ts). The surface name only
sets `data-surface` on the page, which sizes the popup to 380 by 580 px and lets
the side panel fill its column; nothing else differs, so a change to the panel
lands in both browsers at once.

There are no modes. The panel is laid out like a chat app: a slim top bar
(FluxIQ, the Chat and Automations tabs, the connection dot, the gear and Open
FluxIQ) and, under it, exactly one screen (`panel/shell/screen-state.ts`).
Recording is not in the top bar: "Show me how" sits in the chat's composer
(below).

- **Chat**, the default, with the whole panel. While it shows one automation's
  thread, a slim strip above it gives that automation's last run, Run, Stop,
  the run's data to export and Open in FluxIQ. When a run of the chosen
  project starts, the panel switches to Chat (`panel/shell/run-follow.ts`):
  once per run, on its first event, never on its final event, never for a
  run that starts while a recording runs or is paused, and not while the
  person types in a field the switch would hide (it waits for a later event
  of the same run). Builds do not switch the panel. The chat then retargets
  to a thread that shows the run (`ChatPanel.followRun`, below). Above the
  chat, once the browser is connected, optional model configuration or
  unavailable key custody can show a dismissible setup card (below).
- **Automations**, the person's saved automations, newest first, under
  "Your automations", with a "New automation" section below the list.
  Choosing one calls `chat.open({ kind: "automation", flowId, name })` and
  shows the chat. New automation starts with explicit written task
  instructions, from the Chat tab, or with "Show FluxIQ how" and "Extract
  Data From This Page". Recording and extraction offer supporting evidence
  with a required description of what it demonstrates. A completed recording
  remains reviewable and attachable to an instructed draft; it cannot
  independently generate, test or approve an executable automation. Review
  preserves the person's focus and existing data. The tab also gains a search
  box ("Search tasks, automations and subflows") when the panel has a tasks
  port or a library port, and "Tasks" and "Library" segments (the Library one
  with a count of matches while a search is typed) when it has a library port.
  The extension fills the library port (`extensionLibraryPort`, over the panel
  messages for saved parts), so the search box and both segments show.
  `extensionTasksPort` answers `undefined` today, so no tasks screen shows yet.
  With a tasks port the package's tasks screen (`createTasksScreen`) shows
  above the list, and with a library port its library screen
  (`createLibraryScreen`) shows under the Library segment; both live in
  `@fluxiq/ui-components` and are described in Core's
  package boundaries (`docs/architecture/package-boundaries.md`).
- **Settings**, opened by the gear in place of everything else, in this order:
  Connection (the connection in a sentence and whether this browser is
  approved), Project, Model key (a sentence and Open FluxIQ, which opens
  FluxIQ's keys page), Status on the page (Full, Small, Off), Report a
  problem, and Advanced. Advanced is closed until a person opens it (their
  choice is remembered in `chrome.storage.local`; a failed Save and unsaved
  changes open it by themselves) and holds the two addresses, the
  switches, Save, Disconnect and Forget this pairing. Picking a tab or
  "Close settings" goes back. The Project line reads "This browser works in
  the project you chose in FluxIQ. Change it there." (or says none is chosen
  yet, or asks to connect): the panel is given the project's id only, so no
  name is shown. With none named by Core and none stored, the background asks
  Core for this person's first project (`askCoreForFirstProject`, which Core may
  refuse, and then none is still chosen).
- **Getting started** (headed "Get started with FluxIQ"), which replaces the
  chat and the automations tab while the browser is not connected -- never
  connected, connecting, waiting for approval, lost, or unable to reach FluxIQ
  -- or when the background does not answer: numbered steps, in order, each
  marked done, under way, needs attention or to do, with their buttons and the
  approval code: 1 Start FluxIQ, 2 Sign in to FluxIQ, 3 Connect this browser,
  4 Approve this browser in FluxIQ, 5 optional model configuration for AI work.
  Step 1 requires FluxIQ to be running; step 2 describes ordinary first sign-in.
  A step is marked done only for what was detected: FluxIQ reached, the
  browser paired, compatible model configuration available. A failed
  connection says so in words with "Try again", and "Check the connection
  address" opens Settings, because that address is there. Once the browser is
  connected the chat comes back. Missing model configuration and unavailable
  key custody do not gate connection, the composer or saved Flows that need no
  model. The card offers "Open FluxIQ" and "Not now" and disappears after a
  fresh available reading. There is no sixth browser-unlock step or second
  password prompt. Recovery guidance distinguishes an old server requiring an
  update, legacy key recovery, unavailable host protection and invalid saved
  ciphertext. A failed read claims neither configured nor missing; Settings
  reports that it could not check the key.

  The safe readiness relay carries each key's kind, provider, enabled flag,
  optional boolean ownership marker (`heldByYou`) and checked `availability`.
  Administrator-visible foreign keys (`heldByYou:false`), custom secrets and
  unsupported providers do not establish personal model readiness. Missing
  provider metadata retains the legacy DeepSeek default; Anthropic aliases
  normalize consistently with shared chat. Absent availability retains prior
  enabled-key compatibility, while an explicit old `unlocked:false` requires
  an update and never becomes another unlock action. Malformed explicit
  availability remains unknown. Configured status does not attest provider
  authentication, balance or connectivity.

While a recording runs, a bar under the top bar on every screen shows its step
count, "Extract data from this page" and "Stop recording". It also holds a
recording refusal (with OK) and any failed recording request. Nothing in the
panel lists the steps of a run; what FluxIQ decides and does is the chat's to
show, and internal page reads are never shown as steps. Flow editing, run logs
and everything richer are in FluxIQ, one Open FluxIQ away.

The selected automation's Open in FluxIQ button carries its Flow ID to the
background. The background takes the project from the paired browser's
session and opens `/programs/automation-studio?project=...&flow=...` on the
configured HTTP(S) Core address, with both IDs encoded as query parameters.
It ignores a panel-supplied project or token and refuses an automation link
when the session has no project. `panelOpenFluxIQ` may also carry `conversationId` and `projectId` (both or
neither), which open `/chats/<conversationId>?project=<projectId>` on the panel
origin, both encoded. Generic Open FluxIQ buttons still open the
configured panel address. Only the side panel and popup may request either
kind of link; content pages are refused before settings or session context
are read. Opening a link makes no authenticated program call and places no
pairing token in the URL.

| Directory under `apps/extension/src/panel/` | Owns |
| --- | --- |
| `shell/` | `mountPanel`, the top bar, the one `PanelStore`, and which screen shows (`screen-state.ts`, pure). |
| `state/` | The one `PanelStore`: a single `getStatus` on mount plus the `statusChanged` subscription, and `request`, which never throws. Every failure comes back as a `PanelResult` sentence, including a service worker that did not answer. Also the sticky error every screen uses. |
| `getting-started/` | The numbered steps as data (`startGuide`, pure) and their screen, the setup card above the chat, and the model key's reader (`model/`). `extensionSetupPort` is the one seam the key is read through (`SetupPort`, over `fluxiq.panel.modelReadiness`). |
| `settings/` | The settings screen, the connection form, its unsaved draft (`fluxiq.ui.connectionDraft`), Save's plan, Report a problem and Forget this pairing. The on-page status choice is the adapter's (`chat/settings/`), mounted here. |
| `automations/` | The automations tab (its search box and Tasks / Library segments), the open automation's strip, and the controller and readers behind them. |
| `tasks/` | The package's tasks screen as the shell mounts it (`createTasksPanel`), over `extensionTasksPort` (the one named seam, empty today) and the open task's memory in `chrome.storage.local` (`extensionTasksMemory`). |
| `library/` | The package's library screen as the shell mounts it (`createExtensionLibrary`), over `extensionLibraryPort` and `createPartsLibraryPort`, its panel messages (list, read, run), which the background sends Core field by field (`background/automation-relay/parts-relay.ts`). |
| `recording/` | "Show me how" for the composer, the description dialog, the recording bar, the "New automation" section, the pending recording's memory and the finish that attaches it to the next message. |
| `open-fluxiq/` | The Open FluxIQ button and its failure line. |
| `chat/` | A thin adapter over the shared chat package: `chat-panel.ts` (`createChatPanel`), the extension's `transport/` (the background messages behind the package's `ChatTransport`), the live-activity `feed/`, the owner context, the on-page status setting and host status. The chat itself is `@fluxiq/ui-components` ([Live Activity](#live-activity)). |
| `copy/` | Every sentence about the connection, a step and an error, as pure functions of the status. The panel shows no selectors, ids or URLs other than a hostname. |
| `dom/`, `icons/` | Re-exports of the package's `createElement` and `lucideIcon`. Screens build their own DOM through `textContent`; nothing parses HTML. |
| `theme/tokens.css` | The light and dark colour tokens. Every stylesheet reads colours from them. |
| `extraction/` | The extraction sheet ([Defining An Extraction](#defining-an-extraction)). `mountExtractionPanel(host)` builds the entry button and the sheet into a host, keeping every `#extraction*` id the Lab drives. |

Each screen imports its own stylesheet, and the build emits one `index.css`
per page entry beside its `index.js` (`scripts/build-extension.mjs`, which
fails if a page's stylesheet is missing).

`mountPanel(root, surface, ports)` takes `PanelPorts`
(`panel/shell/contracts.ts`), each field optional: `setup` (the model key's
reader, default `extensionSetupPort`), `tasks` (`{ port, results }`, so a
tasks port cannot be given without the results port behind its Add budget,
Run again and export; default `extensionTasksPort`), `library` (default
`extensionLibraryPort`) and `taskMemory` (default `extensionTasksMemory`). A
screen whose port is absent shows nothing of itself, so no dead control
appears; a spec passes fakes. The tasks and library seams are where the
background's task and part messages are wired when they exist.

**Showing FluxIQ how.** "Show me how" sits in the chat composer beside "+",
visible while the browser is connected and no recording runs (hidden when it
is not connected), and disabled with its reason as the tooltip while FluxIQ
works or the page cannot be recorded. It keeps the accessible name
"Start recording" the Lab presses (`#recordButton`). The Automations tab's
"New automation" section has the same action as "Show FluxIQ how". Pressing
either opens a dialog titled "What should FluxIQ learn from this?"
(a "Recording description" box, "Start described recording" and "Cancel";
Firefox's popup adds a note that clicking the page closes it while recording
goes on) and, once a sentence is given, records the current tab. The chat
stays on screen: the panel does not move to another tab. The red recording
bar then holds the step count, "Extract data from this page" and "Stop
recording". When a recording ends, the panel waits for FluxIQ to save it
("Saving your recording so it can go with your next message...", read at most
40 times, one second apart), attaches it to the next message as a chip with
a remove button, and puts the caret in the message box. If it never shows up,
a line says the recording is saved but did not attach and to press "+" beside
the box, with OK. What was asked is kept in `chrome.storage.local`
(`fluxiq.ui.pendingRecording`, dropped after 12 hours) so a Firefox popup
that closed in between attaches it on reopening. The description dialog
stays because the Lab fills "Recording description" and then finds the
recording by those words.

In the Lab, Settings' Advanced starts closed, so the Lab opens it first
through `packages/test-runner/src/extension-settings/` (`openSettingsAdvanced`,
used by the demo-workspace browser session and the ui-e2e extension-project
journey) before it fills an address or switch.

The strip's Stop shows while a Run from this panel is in flight or the
automation's newest known run reads as running, so a run started from the
chat can be stopped there too. It sends `panelStopRun` with the run id: the
run on screen if it is running, otherwise this Flow's newest running run from
one fresh `listAutomations` read. With no id it sends `{}`, the background's
stop of every active run of the project. A second press does nothing; the
status line says "Stop requested. Waiting for the run to finish." or
"Couldn't stop the run. Try again.". A cancelled run then reads "Stopped".

The names the Lab presses are kept: the gear's "Settings", the settings labels,
"Save" and "Saved.", "Forget this pairing" and "Forget", the getting-started
"Connect" / "Try again" / "Try now" (`#connectButton`) and the approval code
(`#pairingReferenceCode`), the composer's "Start recording"
(`#recordButton`, "Show me how"), the recording bar's "Stop recording" (`#stopRecordingButton`), and "Extract
Data From This Page". The old way back from settings, the "Simple" radio, is
gone with the modes.
Paused recording remains an active recording lifecycle: Start recording stays
hidden and disabled, including during connection, page and workload changes.
Getting Started keeps Connect and Cancel locked through acknowledgement. A
late failure is reconciled with the latest rendered connection state so it
cannot contradict an already confirmed goal; unmet-goal failures retain retry
feedback. Unexpected rejection releases both controls without exposing its text.

Pending chat sends and connection-settings saves preserve edits made after the
request began. Completion clears or refills a draft only when its edit revision
still matches the submitted revision. A successful earlier settings save reports
that newer changes remain unsaved; reconnect uses the saved settings. Typing or
filling an example while a chat send is pending never sends that newer draft.
Connection settings share one pending mutation owner across Save/reconnect,
Disconnect and Forget. Status pushes cannot enable another mutation during that
sequence; form inputs remain editable. Failed Forget retains confirmation and
offers retry. Successful asynchronous dismissal restores opener focus only while
the initiating control still owns focus in a visible active document; explicit
opening focuses Cancel when the opener owns focus.

The Automations list reconciles rows by flow id. Refreshing status or changing
workload state retains mounted rows, their controls and current activation data.
Reordering preserves row focus; removing a focused row selects a surviving
neighbour or a visible named fallback. Background refresh does not claim focus
from other controls, hidden panels or a hidden document.

Automation completion copy uses the run's authoritative durable-behavior
flag: kept, not kept, or unknown. Current adaptation statuses cannot override
that historical result, including after reopening detail. Positive exact
learning counts and page-variation kinds are omitted because those current
records do not establish same-run attribution. An ended unknown run is not
described as still checking a change.

A failed request's sentence stays where it was sent until the person acts
again; a status update never wipes it. Earlier, a refused command's error was
hidden in the same tick it was shown, because the re-render after every command
ended by drawing `lastError`, which the background had usually not set.

## Staying Connected

**One connection request at a time** (t968, `background/connect/pending/`). A `fluxiq.connect` that arrives
while a connection to the same web and connection addresses is still connecting or waiting on its
approval joins that attempt: its settings are saved and it is answered with the attempt's status, whose
approval code is the one to approve. Until t968 every request opened a fresh socket and dropped the
pending pairing. The side panel sends the request by itself once it finds FluxIQ, so any second request
(a person's, the popup's, a host's or the Lab's) threw away the code on screen, and Core answered the
approval 409. A different address, an enrolment ticket, or a request after the attempt has ended still
starts over.

A browser FluxIQ has paired reconnects without anyone pressing Connect, as long
as "Reconnect automatically" is on and the person has not pressed Disconnect
since they last pressed Connect (remembered in `chrome.storage.session`).

The socket itself is Core's: `GatewaySession`
(`background/connection/gateway-session.ts`) is a subclass of
`FluxIQClientGatewayConnection` from `@fluxiq/client-gateway-websocket`, which
owns the socket, its state, the reconnect backoff, the heartbeat and keep-alive
ticks, the offline queue's lineage and flush, and the wording of a socket that
never opened. The extension's half is only what Core cannot know: the hello
(browser descriptor, capabilities, the web domain, the capture settings), where
the token is kept (the session record, through `persistSession`), the timing
constants, and how a gateway command becomes a command `ServerCommandChannel`
runs. Nothing a client sends crosses the socket before `server.session_ready`:
while it pairs, or while FluxIQ checks its token, a message is queued.

- **Worker start.** `background/index.ts` reconnects on every start of the
  Manifest V3 worker, not only on `runtime.onStartup`: a browser start, an
  extension reload or update, and a worker Chrome stopped for idleness and an
  event woke all start the worker with a token in storage and no socket. Building
  the connection and reconnecting are each single-flight, so start-up, a panel
  opening and an alarm arriving together make one socket.
- **Dropped socket.** The connection retries with a backoff of 1 s doubling to
  30 s. `retryNow()` starts the backoff over and tries at once; the worker calls
  it when the browser reports it is back `online` and when the reconnect alarm
  fires.
- **Reconnect alarm.** The backoff timer dies with a stopped worker, so while a
  paired, auto-reconnecting browser is neither connected nor waiting on a pairing
  approval, `reconnect-watchdog.ts` holds a `chrome.alarms` alarm
  (`fluxiq.reconnect`, every 30 s) that wakes the worker; it is cleared once the
  connection is back. This is why the manifests ask for `alarms`.
- **Waiting on an approval.** While the socket is open but not yet connected
  (`pairing`, `connecting`), nothing crosses it, so Chrome would stop the worker
  about 30 s in, long before a person has approved. Each heartbeat tick then
  calls the session's `keepAlive` handler, a cheap extension API call
  (`runtime.getPlatformInfo`) that resets the idle timer; it is not a gateway
  message, since an unpaired session may not send client data (t706).
- **A panel opening** still reconnects too (`getStatus` from a control page).
- **A browser relaunch resumes.** The credential lives in `chrome.storage.local`,
  so the worker that starts with the browser says hello with it, and Core
  rotates it and answers `server.session_ready`, with no new approval.
  Verified live on a relaunched profile (t929).
- **Enterprise managed policy auto-enrolment and stealth page-world control.** Chrome builds declare
  `storage.managed_schema` (`managed_schema.json`) for `gatewayUrl`,
  `coreApiUrl`, `enrolmentTicket`, optional `clientId`, optional
  `autoReconnect` (default `true`), and optional `disablePageWorldHooks`
  (default `false`). On service-worker boot and on `chrome.storage.onChanged`
  (`areaName === "managed"`), `background/managed-policy/` defensively reads
  `chrome.storage.managed`, validates the addresses (`ws:`/`wss:` and
  `http:`/`https:`) and non-empty ticket, compares the ticket's SHA-256 hex
  digest against `fluxiq.managedTicketDigest` in `chrome.storage.local` so a
  one-time ticket is never stored in plaintext and never retried across worker
  restarts once consumed, persists the validated settings and optional
  `clientId`, and enrols through `GatewaySession.prepareConnect(ticket)` and
  connection open. Chromium builds omit static `world: "MAIN"` injection from
  `manifest.chrome.json` / `manifest.e2e.json` and instead synchronize
  `page-world/index.js` dynamically via `chrome.scripting.registerContentScripts`
  (`background/tab-gate/main-world-scripts.ts`), skipping registration (and
  unregistering any active registration) whenever `disablePageWorldHooks` is
  `true` so page prototypes (`SendBeacon`, `fetch`, `addEventListener`, native
  dialogs) remain untouched in hardened/anti-bot environments. `manifest.chrome.json`
  also declares `externally_connectable` (`https://*/*`, `http://*/*`) so
  Chromium exposes native `window.chrome.runtime` on ordinary pages.
  Environments without `chrome.storage.managed` (such as Firefox) keep static
  page-world injection and are a clean no-op for managed policy.

### When the approval ends

Every reconnect above needs a credential in storage (`paired`), so a browser
whose approval ended must drop its credential, or it would present a dead one
on every start and raise a new pairing request each time. `GatewaySession`
(`background/connection/gateway-session.ts`) does that, and keeps how the
approval ended in `background/connection/pairing-ended/` (`chrome.storage.local`
key `fluxiq.pairingEnded`), so a restarted worker still knows (t929).

- **Revoked.** Core sends `server.revoked { reason, message }`, then
  `server.disconnect`, and closes the socket. The session stops reconnecting,
  closes the socket, drops the credential and marks the connection
  `disconnected`. The status then reads `paired: false`, `pairingEnded: {
  state: "revoked", reason, at }` and a `lastError` saying FluxIQ revoked the
  approval. Nothing reconnects or asks to pair until the person presses
  Connect: auto-connect needs `paired`, and Core answers a hello that still
  carries the revoked credential with the same notice instead of a pairing
  request. If the close beats the notice, the next reconnect is told again
  and stops there. The trailing `server.disconnect` is for builds that predate
  `server.revoked`: they stop on it instead of reconnecting every second.
- **Expired or refused.** Core asks for a new approval (`server.pairing_required`
  with `credential: "expired" | "refused"`). The session drops the dead
  credential and records the state. The connection is `pairing` with a
  reference code, as for any approval.
- **Cleared** by Connect (the person asking to pair again), Forget, or a ready
  session.

The status field is `ExtensionStatus.pairingEnded` (`shared/protocol.ts`).
`connectionState` keeps its six values.

`e2e/reconnect.spec.ts` covers a restarted worker reconnecting, a dropped socket
reconnecting, and the alarm being set and firing.
`e2e/gateway-session/tests/queue-across-reconnects.spec.ts` drives the built
extension on the everything-store scenario against a stand-in gateway: events
queued while the socket is down arrive in order after a reconnect by token, none
arrive after a reconnect that had to pair, and a higher lease epoch takes over
while the old holder's late command is refused.

**The offline queue** (boundary audit finding 2). A message sent while the
socket is down -- a recorded event, a DOM snapshot, an action result, a state
update -- is queued by Core's `ClientGatewayOutbox`
(`@fluxiq/client-gateway-websocket`), stored in `chrome.storage.session`
(`background/connection/outbox/store.ts`; worker memory in a browser without
it): a small head under `fluxiq.outbox` (the lineage, the loss record and the
count of what is held) and each entry under its own key,
`fluxiq.outbox.entry.<number>`. Queueing a message reads the head and writes
the head and that one entry, so it costs the same however much is already
queued; only a flush reads every entry. It survives a worker restart and is forgotten
when the browser closes, so queued page data never outlives the browser session
that recorded it. Older builds kept it in `chrome.storage.local` under
`fluxiq.queuedEvents`; the background removes that key at every start, which
every upgrade does, and never reads it.

The queue is bounded by storage only, never by a count of entries: a byte budget of four
fifths of `chrome.storage.session.QUOTA_BYTES` (10 MB since Chrome 112; 10 MB
assumed where the browser names none), measured as each entry's UTF-8 JSON
plus what its own key and size field take
(`background/connection/outbox/byte-budget.ts`), so a run of large snapshots can
never fill the area the in-flight records and leases share. Past that budget
the oldest entries are dropped; an entry alone over the budget is never stored;
and a storage write the browser refuses never throws out of a send: the oldest
half of the queue is dropped and the write tried again. Every drop is counted in
the queue's loss record, by a closed set of reasons (`count_limit`,
`byte_budget`, `write_failed`). The next flush sends FluxIQ that loss first, as
one `client.error` with code `client.outbox.entries_lost` and the counts alone
(Core files it in its audit log and as a marker in the active recording), and
the panel's activity log says "Some offline messages were lost". A loss is never
silent.

Each entry is bound to three things when it is queued: the client's **trust
lineage**, its current project, and the recording the payload names (else the
recording in progress, else none). The lineage is not the wire `sessionId`,
which Core mints per socket: it is one id kept while every new socket resumes
the trusted client by token, and replaced when a socket had to pair or said
hello without a token -- the same unit Core files a client's recording under.
It is decided on `server.session_ready`, before the rest of the extension hears
of it. The flush after `session_ready` delivers, in queue order, only the
entries whose lineage and project are the current ones and whose recording is
none, the current one, or one whose own `client.stop_recording` is queued (it
ended while the socket was down); every other entry is dropped, never sent to a
trust, project or recording it was not captured for. A send that fails mid-flush
keeps the undelivered tail. `queuedActionResult` answers only from the current
lineage.

**A command in flight** (state-aware recovery plan, B3). An action's promise
dies with the worker that ran it, so before the background sends a Flow action
toward a page it writes a record to `chrome.storage.session` --
`{ commandId, actionType, committing, startedAt, place: { tabId, documentId } }`,
one key per command, never a value the action carries -- and clears it once the
result is sent or queued. The bookkeeping is Core's
`ClientGatewayCommandReconciliation` (`@fluxiq/client-gateway-websocket`), the
client half of Core's C8; `background/connection/in-flight/web-reconciliation.ts`
hands it the session area and this domain's facts. `committing` is whether the
act can last, as the command said it: every `server.execute_action` carries
`lasting` (`ClientGatewayActionCommand.lasting`), `GatewaySession` hands it to
the channel beside the mapped action, and the extension decides nothing about it
from a rule of its own. A command without a boolean `lasting` is answered
`failed` with `web.action.invalid_parameter` before it is recorded or reaches a
page (`webAutomationLastingMissingRejection`). The domain's dispatcher sends it
on every command from its effect floor (`webAutomationCommandLasting`,
`domain/src/actions/action-effect/`): a press, a key press, a dialog answer,
typing that submits, a download, a tab or a Next page can last; anything else
cannot. The record names its tab when the command is
accepted and is refined with the tab and Chrome's `documentId` just before
`executeAction` reaches the page (`noteDispatch`, `runtime/action-runner.ts`).

- **Worker start.** After the next `session_ready`, once the offline queue has
  been flushed, every record no running command of this worker owns is a
  command an earlier worker lost. It is sent as `client.action_result` built by
  `webAutomationInterruptedActionResult`: its payload says
  `status: "interrupted", effect: "unknown"`, and its wire status is `unknown`
  with a `web.action.unknown`, `ambiguous`, not retryable record, whether the
  act can last or not. A missing acknowledgement is never "did not happen", and
  that an act cannot last says what a second one would cost, never what the
  first one did: Core settles it by looking at the page after it and makes it
  again only when the look shows it did nothing. The domain's output dispatcher
  restates an `interrupted` payload the same way
  (`webAutomationInterruptedDispatchReading`); it settles nothing itself. The
  record is then cleared.
- **A repeated command id.** An `execute_action` whose id this worker already
  has an answer for is answered with it and never reaches the page: nothing
  while the command is still running (its own result answers), the result
  just sent (kept until Core retires the command), the interrupted result for a record
  an earlier worker left, or the result still waiting in the offline queue
  (`GatewaySession.queuedActionResult`).
- **A dropped socket without a restart** leaves the running command's record
  alone: the command is still running in this worker, its result is queued
  offline, and the queue is flushed on the next `session_ready`.

An id answered `not_seen` is refused from then on with the domain's
`webAutomationNotSeenActionResult`. Core's question may carry the session the command was sent
on, its action type and its parameters (`ServerCommandChannel` passes them to `reconcile` and
notes each session from `session_ready` and from every message's envelope, and tags each command
it begins with the session it came on). Core tells the extension a command is settled with
`server.retire_commands`, which the channel hands to `reconciliation.retire`; Core sends it only
to a session that is live and ready, and keeps nothing for a browser that is away. Instead, when
a session becomes ready and before any command on it, Core sends `server.outstanding_commands`:
every earlier command it may still ask about, with the session each was sent on. The channel reads
it with `clientGatewayReadDeclaration` and hands it to `reconciliation.declared`, which forgets
what the browser kept from before that session and the declaration does not name (kept answers,
received marks, session records), and never anything received on a session still open or a
command still running. A payload that cannot be read is ignored, so nothing Core may still ask
about is let go. Until one of these arrives the extension keeps its answer and received mark for
a command, with no count limit.

How far the browser vouches. Each session the channel holds is recorded in the same storage
area as the received marks, one key per session, and the browser answers `not_seen` only for a
command sent on a session that area recorded. `chrome.storage.session` is emptied when the
browser closes, so after a restart the area vouches for nothing it did not record itself: a
question about an earlier session is answered `unknown`. A session on which a command could not be recorded before it was carried out is
no longer vouched for, in memory at once and in storage by removing its record. The channel ends
a session when its socket stops being connected or another session replaces it; the record stays
until a declaration lets it go. A browser without session storage (Firefox before 115) keeps all
of this in Core's memory area: a repeated id is still answered, but a worker that stops takes its
records with it, and the next worker vouches only for the sessions it holds itself
(`in-flight/record-area.ts`). Core asks by the command id and the session alone, and an `unknown`
answer is `unknown` to Core whether the act can last or not: Core never makes it again blindly and
settles it by looking at the page after it. The client declares the behaviour as
`web.actions.reconcile` version 1 (`domain/src/runtime/capabilities.ts`).

The record comes first. The channel carries out a command only once `reconciliation.begin` has
kept the received mark and the in-flight record. When `begin` fails, an act that cannot last
(`clientGatewayMayActUnrecorded`) still runs and the failure is reported in the activity log; an
act that can last is not carried out. It is answered `failed`, retryable, with effect `unacted`,
by `webAutomationRecordNotKeptActionResult` (`domain/src/client/reconcile/`), whose payload says
`status: "record_not_kept"` and names nothing about the page, so Core may make the act again and
nothing is done twice. Each command is tagged with the session of the envelope it arrived on:
`GatewaySession` hands that session to the channel with the command, and the channel never reads
the held session later, since a reconnect may replace it while the command waits. A
`server.outstanding_commands` is applied only when its payload names the session its own envelope
came on; any other is ignored whole. Each retirement and declaration that is applied is
acknowledged with `client.commands_forgotten`, naming the commands still running here and every
command whose result the offline queue still holds. The acknowledgement goes through the offline
queue too (`sendAfterQueued`), after every result queued before it, so it never overtakes a result
still being flushed after a reconnect. A failed send is reported in the activity log and never
escapes as an unhandled rejection.

**A command under a host lease** (automation-project-agents plan). Core grants
one builder at a time the browser through the web domain's host-resource port
(capacity 1, `domain/src/runtime/host-resources/`), and its gateway stamps each
command the builder issues with `lease: { resourceKey, epoch, holder }`. The
action mapping keeps only the fields it knows, so `gateway-session.ts` carries
the lease beside the mapped action or fact check on `ServerCommandPayload`.
`ServerCommandChannel` judges it after a repeated id is answered and before the
in-flight record is begun, with Core's `ClientGatewayHostLeaseLedger`
(`background/connection/host-lease/session-ledger.ts` gives it the session
area), against the highest lease kept per resource key in `chrome.storage.session`
(`fluxiq.hostLease.<resourceKey>`, so a restarted worker still knows it):

- a higher epoch is adopted, and the same epoch and holder is current: the
  command runs;
- a lower epoch is refused as `host_lease.stale`, the same epoch with another
  holder as `host_lease.holder_mismatch`, and a lease that cannot be read as
  `host_lease.missing`.

A refusal is a `client.action_result` with status `failed` and failure
`{ category: "blocked_by_capability_or_policy", code, retryable: false, stage:
"dispatch", effect: "unacted" }` (Core's `clientGatewayHostLeaseRefusal`). It is sent
directly, opening no runtime status and recording no event, and settled in
reconciliation, so a repeat of the id is answered with the refusal and Core
asking about it hears `landed` with it, never `not_seen`. A command with no
lease runs as it always has: a saved Flow's playback and a candidate build
issue none. A leased command that names no tab runs on the automation tab
(`latestOpenAutomationTab`), not the tab in front; a named `browserTabId` still
wins, and with no automation tab open yet it runs where an unleased one would
(`runtime/action-runner.ts`).

**Saved state of the wrong shape** is repaired, not thrown. Settings, the
session, the client id and the offline queue (in session storage) are read through
`background/saved-state.ts`: each well-formed field is kept, each malformed one
is replaced by its default (a malformed token is dropped, and the browser pairs
again), the repair is written back and noted, by field name only, in the problem
log.

**A panel relay that runs out of time** answers `timed_out`, "FluxIQ may still
be working on this", rather than `unreachable`, so the panel does not invite a
retry that does it twice (`background/connection/core-api.ts`). A program call
waits two minutes, except the person's message (`append-turn`), which waits
40 s (t613). Core reads a message with the model for at most 24 s, then answers
from the words alone, and the 40 s also covers storing the answer and starting
what it chose. The limit is the call's own timer and ends the body read as
well. When it runs out, the chat stops showing "Sending your message", and the
person's turn says "FluxIQ did not answer your message within 40 seconds. It
may still be working on it, so wait for its answer here before sending it
again." in place of "Couldn't send that. Try again." The thread is then read,
and once Core's own record of the message shows, it replaces the panel's turn
and the sentence goes with it (`ui-components/src/chat/conversation/controller.ts`). Before
t613 the send waited the full two minutes, so a Core waiting on a stalled
model left the chat on "Sending your message" past the Lab's 60 s.

## Problem Reports

`fluxiq.panel.reportProblem` (`RUNTIME_MESSAGES.panelReportProblem`, control
pages only) answers `{ ok: true, report }` with a `ProblemReport`
(`shared/protocol.ts`) built by allowlist in `background/diagnostics/`. It is
made even when FluxIQ cannot be reached, and then says why its recent-runs part
is missing. The panel's settings show it as "Report a problem":
it copies the report and offers it as a file. What it holds and withholds is in
[sensitive values](sensitive-values.md#problem-reports).

`fluxiq.connect` and `fluxiq.resetSession` are control-page-only too
(`refusedOutsideControlPage` in `background/control-page.ts`): the first can send the
stored credential to a new gateway address, and the second ends the trust on Core.
The background also sets `chrome.storage.local` to trusted contexts at start, so a
content script cannot read the credential; Firefox has no such setting, and the same
gates are what stand there. The overlay's last place, the one value a content script
keeps, goes through the background instead (`background/overlay-placement.ts`), which
reads and writes only that key and only a value small enough to be a placement.

**Open FluxIQ for a model key** opens `/programs/secret-keys` directly on the
configured HTTP(S) address. It clears the query and fragment and makes no
preliminary snapshot or custody request. Ordinary sign-in and key-management
authorization still apply on that page. Current authenticated approval gives
the client access to its authorized available keys without a separate unlock;
ending the approving panel session does not revoke that independent client.
Explicit client revocation and current account/workspace permissions remain
authoritative for every request.

**A browser's name** in its hello is what its person reads when choosing among theirs:
"Chrome on Windows" (`browserClientLabel`).

**Forget without a socket.** Forget tells Core over a live socket. With none it posts the
credential to `/api/client-gateway/forget-pairing`. If that fails too, the credential
stays in `chrome.storage.local` as `fluxiq.pendingForget`, long enough to tell Core
(`background/forget-delivery/`), which is tried at each worker start and each connect,
and the settings screen says plainly that FluxIQ still trusts this browser and where to
revoke it now. It is the same credential pairing already held, protected the same way;
it is dropped as soon as Core has answered, or unsent after 60 days, when it has ended
on Core by itself.

The internal `fluxiq.buildIdentity` diagnostic is also control-page-only. A
numeric tab id addresses frame zero, which responds only from the active content
instance. The reply contains immutable build identities for background/content,
without connecting to Core or reading settings, pairing tokens or page data.
The build embeds the exact input digest, target, version and protocol marker into
each bundle and writes the same identity into `build-info.json`; runtime fetches
of that file would conceal stale workers and are deliberately avoided. The Lab
uses this handshake before model work. Core/domain input digests cover only
browser-reached contracts, not the running server.

## Panel Relays

The panel's automation and recording requests (`AUTOMATION_PANEL_MESSAGES` in `shared/protocol.ts`, the
strings in `RUNTIME_MESSAGES`) are relayed by `background/automation-relay/` with
the pairing token, and each sends Core only the fields named here, never the
panel's message:

| Message | Core endpoint and request |
| --- | --- |
| `listAutomations` | `list-flow-summaries` `{ projectId }`, then `list-flow-runs` `{ projectId, onePerFlow: true, sort: "updated", direction: "desc", limit: 100, offset }`, which answers the newest run of each automation, page by page up to Core's `page.total`; answers `{ flows, runs }` |
| `runAutomation` | `run-runtime-session` `{ projectId, flowId, runIntent: "explore_and_adapt" }`: a saved automation the person runs may be repaired with their own model key when the page changed |
| `testGeneratedAutomation` | `run-runtime-session` `{ projectId, flowId }`: a test of a Flow just generated from a recording runs as generated, since repairing it would hide what the recording got wrong |
| `runDetail` | `get-flow-run-detail` `{ projectId, runId, compact: true }`, then `list-flow-adaptations` for its Flow; answers `{ runDetail, adaptations }` |
| `exportDataset` | `export-run-dataset` `{ projectId, runId, datasetId, format }` |
| `taskOutcomes` | exactly one of: `list-conversation-task-attempts` `{ projectId, conversationId }`, answering `{ outcomes }` oldest first, or `get-task-attempt` `{ projectId, attemptId }`, answering `{ outcome }` |
| `runTaskAgain` | `run-task-again` `{ projectId, taskId }` and nothing else: a person's Run again on a task's answer. Core starts a new attempt with an empty act record, which is what that press means, and answers `{ attemptId }` at once; a refusal is Core's own sentence |
| `carryOnTaskAttempt` | `carry-on-task-attempt` `{ projectId, attemptId, addUsd }` and nothing else: `addUsd` is above zero for an attempt that ran out of budget and zero for one a Core restart cut off. Core answers `{ attemptId, budgetUsd }` at once and the same attempt goes on after the answer; a refusal is Core's own sentence |
| `modelReadiness` | `secret-keys` `snapshot` `{}`; answers `{ keys }`, each key's `kind`, `provider` and `enabled` only |
| `generateFromRecording` | `generate-recording-proposal` `{ projectId, recordingId, mode: "direct" }` for the recording this browser stopped last |
| `saveGeneratedAutomation` | `review-recording-flow-proposal` `{ projectId, proposalId, decision: "approved" }` |
| `removeRecordingStep` | by `entryId`, the `ActivityEntry.id` the recording log showed: removed from the offline queue if it was never sent, otherwise `remove-recording-entry` `{ projectId, recordingId, eventId }` |

The chat's answer turn reads `taskOutcomes` on each of its reads
(`panel/chat/transport/ports/results/`) and runs every record through
`@fluxiq/contracts/automation`'s parsers: a record that fails fails the read, so nothing is
guessed. Runs the panel saw finish are told beside Core's attempts, unless an attempt
already tells that run. An attempt's spend is real, and a run's outcome has none to tell,
so it carries `spendUnknown`. An attempt may carry `provenance` (which way it went, what it started from, and where each of its steps came from): the
port checks it field by field, since the contract's parsers do not know it, and one that is not exactly that shape fails the read. A result is Core's, kept
per task, and every read asks Core, so a task that finished while no panel was open is told by the first read of the next one. The port's
`addBudgetAndCarryOn` sends `carryOnTaskAttempt` and answers at once, without waiting for the attempt to go on; the chat's Keep going on an attempt
its Core cut off is this call with nothing added. Run again on an attempt's answer starts the task's FluxNode, by the `fluxNodeName` Core's `list-project-tasks` row for the task carries (a chat task's FluxNode is `chat.<hex>`, never the task's id; the panel derives nothing), and the tasks screen follows the run under that name; the same words typed again
carry what landed and press nothing twice, so the button is what says do it again. Only a run the panel read from a dataset, with
no attempt behind it, runs its Flow again as a run. These are program calls over the pairing token, so they have no
gateway message, domain mapping or capability. They run the same in the side panel and
the Firefox popup.

Core accepts the token on these endpoints only with the same narrowed requests
(Core's `docs/architecture/automation-studio/client-gateway.md`), so a run from
the panel never carries an inline Flow, run inputs or external side effects, and
its only run intent is `explore_and_adapt` on `runAutomation`. The step index and the last stopped recording live in the worker,
so neither survives a worker restart; the relay then says the step can no longer
be removed.

## Wire Shape

Every message is a versioned JSON envelope:

```json
{
  "protocolVersion": 1,
  "id": "extension-client:timestamp:nonce",
  "type": "client.hello",
  "timestampMs": 1785600000000,
  "clientId": "extension-uuid",
  "sessionId": "optional-session-id",
  "tabId": 123,
  "frameId": 0,
  "payload": {}
}
```

Client messages this extension sends:

- `client.hello`
- `client.state_update`
- `client.start_recording`
- `client.stop_recording`
- `client.recording_event`
- `client.snapshot`
- `client.action_result`
- `client.action_progress` (see [Command Progress](#command-progress))
- `client.focus_project` (see [Project Focus](#project-focus))

The gateway protocol also defines `client.recording_entry` and
`client.error`, and FluxIQ's gateway client package can send both, but this
extension sends neither. An operator action travels as a
`client.recording_event` (see [Recording Evidence](#recording-evidence)), and
a gateway error is kept as local connection state.

Current server message groups:

- `server.pairing_required`
- `server.session_ready`
- `server.start_recording`
- `server.stop_recording`
- `server.capture_snapshot`
- `server.set_active_tab`
- `server.execute_action`
- `server.disconnect`
- `server.revoked` (see [When the approval ends](#when-the-approval-ends))
- `server.command` as a compatibility envelope
- `server.error`
- `server.ping`
- `server.ack`
- `server.activity`, only to a session that declared the `fluxiq.activity`
  capability
- `server.project_focused`, Core's answer to `client.focus_project`
- `server.project_access_ended`, Core saying the person lost the session's
  project (see [Project Focus](#project-focus))

### Command Progress

While a `server.execute_action` command runs, the extension tells Core what it
is waiting on with `client.action_progress { commandId, kind, reason?, seconds? }`
(Core's contract, `packages/contracts/src/client-gateway/action/progress.ts`,
t1099). Core words it as the live status of the unit of work that sent the
command; an older Core ignores it. Only Core's closed words travel: a `kind`
(`humanness`, `page_loading`, `site_pace`, `retrying`, `acting`), a `reason`
from its closed set, and the wait's length in whole seconds when it is known.
Never anything read off a page.

| Wait | Where | Told as |
| --- | --- | --- |
| Page readiness before an in-page action; a navigate's page loading | `runtime/action-runner.ts`, `runtime/automation-tab.ts` | `page_loading` / `loading` |
| A tab opened (by a navigate, a tab action, or a press) or switched to while it opens | `runtime/automation-tab.ts`, `runtime/browser-tab.ts`, `runtime/click-landing.ts` | `page_loading` / `new_tab` |
| A press's navigation committing; a Next step's new document settling; a read re-sent across a navigation | `runtime/click-landing.ts`, `runtime/next-page-continuation.ts`, `runtime/action-runner.ts` | `page_loading` / `navigation` |
| A control still working on a press past its window; a page that says it is busy | `content/action-runtime/rate-limit-notice.ts` | `page_loading` / `page_busy` |
| A navigation's or a Next step's paced page load | `background/page-pace/` | `site_pace` / `loads_spaced`, or `rate_limited` while a refusal's hold lasts, with seconds |
| A going-too-fast notice seen before its countdown could be read | `content/action-runtime/rate-limit-notice.ts` | `site_pace` / `rate_limited` |
| The recovery loop's back-off | `content/action-runtime/recovery/attempt.ts` | `retrying` / `target_missing`, `in_the_way`, `control_disabled` or `page_changed` by the absorbed fault, with seconds |
| A press made once more after a press the page ignored | `content/actions/click.ts` | `retrying` / `ignored_press` |
| A typed text's gaps, a scroll's dwell | `content/actions/type.ts`, `content/actions/scroll.ts` | `humanness`, once per command, only when the plan totals 400 ms or more |

The rules live in one debounce shared by the worker and the page
(`shared/action-progress/action-progress-waits.ts`): a wait is told only once it
has lasted 400 ms, or at once with its seconds when it is known to last that
long; a told wait that ends while the command goes on is followed by `acting`;
and nothing is told after the command's result, which ends every wait. The
worker opens an entry per running command and closes it just before its
`client.action_result` (`background/connection/action-progress/`). A page's
waits are debounced in the page (`content/action-runtime/progress/`) and reach
the worker as a `fluxiq.action.progress` runtime message carrying the command id
the page was sent; the worker forwards one only from its own scripts, only for a
command still running, and only when its kind and reason are words of the closed
sets. Progress goes out on the live socket only: nothing is queued for a wait
while the socket is down, and a failed send is a wait untold, never the
command's failure.

### Project Focus

**The current project is Core's (t1095, I5).** When the person switches project, `relayProjects`
(`panelSelectProject`) first POSTs `{ activeProjectId }` to `/api/client-gateway/automation-studio-context`
(`writeCoreActiveProject`, `background/connection/core-api.ts`) with the client's own token, so the panel and every
client read the same per-person value from the snapshot. A refusal (403: a client bound to another project) is
returned as Core's sentence and the choice is not made; an unreachable Core leaves the browser's copy
(`choice-storage.ts`) as the offline fallback. Core's value is adopted from the snapshot as before. There is no
`panelCreateProject` message: projects are made in the FluxIQ panel, or by the first message (`first-project`), and
the `no_project` failure says so. The all-chats list reads project conversations only (`list-conversations`);
the per-person assistant threads (`list-panel-threads`) are not asked for.

Core pushes `server.activity` to a session only for the session's own project,
which pairing set (and a reconnect leaves unset, when the session hears every
project its person may read). The person's project choice is
kept here (`ProjectContext`, `background/projects/choice-storage.ts`), so without
telling Core, a chosen project's work never reached the chat as it happened and
the chat fell back to its slow read. `ProjectFocus` (`background/projects/project-focus.ts`)
sends `client.focus_project` with the chosen project when the person chooses one
(`projectChoice().choose`, which the panel's project messages use), with `null`
when the choice is cleared (Core returns the session to its pairing's project),
and again after every `server.session_ready` while a choice is held, since each
new session starts at its pairing's project (`ServerCommandChannel.handleSessionReady`
calls it right after the session is marked ready, before anything else is sent).
A choice read from storage after the session became ready is sent then. It is
sent only over a ready session, never put in the offline queue: a focus queued
while offline would reach a later session than the one it was meant for.

Core checks that the person who paired this browser may read the project in this
browser's domain, as it checks the person's own paired program calls, then moves
the session and answers `server.project_focused`. A refusal is a `server.error`
with a `project_focus.*` code (`invalid`, `not_paired`, `refused`, `unavailable`)
that leaves the session on its earlier project. It is about the project, not the
connection: `ServerCommandChannel` hands it to the activity log as a warning
(`background/projects/focus-refusal.ts`) and never marks the connection failed or
sets its error, and the choice is kept. An older Core ignores the message. The
moved project is also the one a token call naming no project reaches on Core,
which the extension already names explicitly on every panel call.

A focus is decided once, but Core does not assume the access behind it later:
before each `server.activity` of a project reaches this browser, Core asks again
whether the person may still read that project, and a browser bound to no
project hears only the projects its person may read. When the person loses the
session's own project (their access, membership or sharing was removed, they
were disabled, or the project was deleted), Core stops that project's activity,
moves the session where a cleared choice would (its pairing's project, or
none), and sends `server.project_access_ended` with the project, the session's
new project and a reason. `ServerCommandChannel` reads it
(`background/projects/access-ended.ts`) and hands it on without touching the
connection; `ProjectContext.accessEnded` drops a choice of that project exactly
as clearing it would (the stored choice too), makes the session's project the
one Core moved it to (or removes it when Core moved it to none), and follows
Core again from there; and the activity log shows Core's reason as a warning.
Nothing is sent back: Core has already moved the session.

### Live Activity

`server.activity` carries a `ClientGatewayActivity`: what FluxIQ is doing now
in one unit of work (a build or a run), as a phase, Core's one-line status
sentence, an optional step count, and an optional detail row for the chat.
Every value comes from a real Core event. Core sends it only to ready sessions
that declared `{ id: "fluxiq.activity", kind: "custom" }`, which the extension
always declares (`domain/src/runtime/capabilities.ts`). The capability names no
action type, input or output, so it makes nothing executable. Core sends it
straight to the socket, bypassing the session's outbound queue, and drops it
when the socket is closed, so it is never replayed.

It is a status display, not a command. `ServerCommandChannel` hands the payload
to `ActivityRelay` (`background/activity/`) and does nothing else: no runtime
status opens, no reply is sent, and the connection's error is untouched.

**Who owns what.** FluxIQ Core owns every pure reading of the activity stream
that this section describes: the paced display and its pacer, the headline,
the unit readers, the wording and the clock. They live in Core's
`packages/fluxiq/src/ui/activity-status/` (and its `project/`) and are
imported from `fluxiq/ui`: `ActivityPacer`, `ACTIVITY_DETAIL_INTERVAL_MS`,
`activityHeadline`, `endingKindOf`, `SupervisorEnding`, `RunRetry`,
`CandidateTrial`, `UnitSituation`, `UnitHistory`, `FanOutGate`, `ACTIVITY_FAN_OUT_INTERVAL_MS`, `systemActivityClock`,
`activityWording`, `cutAtWord`, `longestWordCut`, `isHeadlineEcho`,
`isModelThought`, `isInternalStep`, `notTriedOutcome`, `declinedSubmission`,
`stepRecovery`, `stepSkip`, `activityAgent`, `projectCard` and the
`ActivityDisplay` type. Core's web panel runs the same pacer, so its live line
and the extension's overlay say the same thing at the same pace. The
extension's two activity barrels (`background/activity/index.ts`,
`shared/activity/index.ts`) re-export those names for their importers. What
stays in the extension is browser plumbing: the relay itself
(`activity-relay.ts`), the starting status (`send-start.ts`), answers
(`send-answer.ts`), the overlay target and preference, the content-script
overlay (`content/activity-overlay/`), and the extension-only message and
state types (`ACTIVITY_MESSAGES`, `ACTIVITY_DONE_VISIBLE_MS`,
`ACTIVITY_RECENT_LIMIT`, `ExtensionActivityState`). The relay:

A recovery row of kind `reacquire` (the item a step worked on was looked for
again after the page changed) is its own chat message: "Found it again after
the page changed" with a "Found again" card, or, when the item is gone, "It is
no longer on the page" with a "Not done" card, never "Didn't work".

- drops a malformed event and any event whose `sequence` is not greater than
  the last kept one, so a late event never overwrites a newer status. A new
  gateway session resets that mark, because Core counts per process;
- keeps `current` and the last `ACTIVITY_RECENT_LIMIT` (60) events in memory
  only, so a worker restart forgets them. The conversation thread stays the
  durable record;
- keeps, beside them, the whole story of the work each thread shows
  (`WorkStory` over Core's `UnitHistory`): every decision Core explained (a
  `thought` with text), every check and repair, every action's start and end,
  every run step and the unit's final event, in arrival order. A decision still
  being made ("Deciding the next step", no text), a pure status change and
  Core's bookkeeping (`isInternalStep`) are left out. No count trims it: a unit
  owns its story, and it is released once the unit is finished (Core's
  conversation holds it) and newer work begins in a thread where none goes on.
  Units that work together, a build's supervisor, builders, validator and
  repair, release none of each other. The story is told in parts, never whole
  (`ActivityStoryPart`): a read answers its start, each broadcast only what was
  not told yet, and what one part cannot carry goes out in the next. The
  panel's activity port (`panel/chat/transport/ports/activity.ts`,
  `story-hold.ts`) puts the parts together into the chat's `history`, reads
  again when it missed one, and keeps a conversation's earlier work for as long
  as the page is open. The pacer and the overlay are untouched by it;
- folds the events into one paced **display** (`ActivityPacer`, below), which
  is what the overlay and the chat's live line draw;
- puts up a **starting status** the moment the person sends a message
  (`ActivityRelay.sending`, `background/activity/send-start.ts`; D14 of the
  `run-musp4h2f-72e8ed99` UI review, where the overlay was off the page for
  the second between the send and Core's first activity, in 7 of 16 samples
  at the first build moment). Every `panelConversationSend` that carries a
  message, not one with `kind: "open"`, runs through it
  (`background/panel/panel-control.ts`). While a gateway session is live, and
  unless work is already running or waiting on the person, the display
  becomes "Starting…" (working, no detail, `kind: "starting"`) on the page and
  in the panels as the send leaves, after the stored overlay preference is
  read. Core's first activity replaces it, whether it comes before or after
  Core's answer. It is taken down, leaving no display, when the send fails or
  throws, when Core's answer does not say `response.execution.status:
  "started"` (`sendStartedWork`: Core answered in words, or the command
  finished or failed inside the answer), or when no activity followed within
  `STARTING_HOLD_MS` (20 s). A send made while the session is still
  connecting puts the starting status up when the session becomes ready
  (`noteSessionReady`), within `STARTING_HOLD_MS` of the send and unless Core
  already spoke or answered without starting work: lanes A and B of round 3
  sent before the session was live and showed "Sending your message" with no
  overlay until Core's first activity (R2-U-5 of `run-mux6n7m4-8273e7a0` and
  `run-mux6pndp-16feb842`; the cause is not established from their evidence).
  A send that shows no starting status logs why in the worker's console ("FluxIQ
  starting status not shown at send": no live session yet, or the id and phase
  of work already running or waiting), which the Lab keeps in
  `extension-start.local.json`. The answer is handed back to the panel
  unchanged. The content script has no timer for it;
- broadcasts `{ type: "fluxiq.activity.changed", state }` to the extension's
  pages when the event list, the display or the overlay preference changed,
  with the part of the story told since the one before as `state.story`;
- sends `{ type: "fluxiq.activity.overlay", activity, display, overlay,
  topFrameOnly: true }` to the top frame of the automation's tab
  (`OverlayTarget`, below) through `ensureContentScript` then `sendToTab`, when
  the display or the preference changed. Sends go one at a time, and changes
  that arrive during a send collapse into one send of the latest state. A send
  that has not settled after `PAGE_SEND_TIMEOUT_MS` (3 s) -- a document torn
  down mid-send -- is given up, so it cannot hold back the next one. When the
  target moves to another tab, the tab it left is sent `display: null`, so no
  stale status stays up there;
- answers `contentReady` from that tab's top frame at once with the current
  display, because a navigation replaced the document the overlay was drawn in:
  outside the rate gate and outside the one-at-a-time queue, whose send in
  flight is to the document that went away. A "done" display older than
  `ACTIVITY_DONE_VISIBLE_MS` (6 s) is not re-drawn, since the person already
  saw it fade; a failure is re-drawn on every page. The content script ignores
  a display older than the one it drew for the same unit of work, so the two
  sends cannot cross. What is left is the browser's own load: the new
  document has no overlay until its content script has announced itself and
  the answer has come back. In the `run-muwansvz-a2b4a987` and
  `run-muw60j7c-bb7c9a62` reviews every first sample of a new document taken
  59 ms or more after its time origin had the overlay; the absent ones were
  taken 7, 23 and -2 ms in (R2-U-11). The answer goes through
  `deliverToTab`, which pings the frame (`ensureContentScript`) before
  sending; a frame that has just announced itself needs no ping, so answering
  it with `sendToTab` alone (`background/connection.ts`) would save one round
  trip.

Each audience has its own rate gate (`FanOutGate`): at most one send per
250 ms, the first change after a quiet interval at once and the last change of
a burst at the interval's end. The panels' traffic therefore never delays the
page. Every delivery is best-effort and the two are independent: a closed panel
(the broadcast rejects), a panel send that never settles, a page that refuses
the content script, or a tab that closed mid-send is absorbed and holds nothing
else back.

**The paced display** (`ActivityDisplay`, Core's `ui/activity-status/activity-display.ts`)
exists because Core reports every seam of a build -- ask the model, run a tool,
read its result, ask again -- often inside one second. Drawn as they came, the
t185 overlay's heading changed 103 times and its sentence 188 times over t174's
200-second crossborder-marketplace build, up to 4 times in one second. The
pacer keeps what Core says and changes how often it is said:

- `headline` names the unit of work and changes only when the work, its
  situation or its outcome does (`activityHeadline`, Core's
  `ui/activity-status/headline.ts`): "Building
  your Flow" or "Running your Flow" while it works; "Fixing your Flow" from
  Core's first repair (for a run, until it reports its next step; for a
  build, until it settles) and, for a run only, "Couldn't fix your Flow"
  if it then fails (a build that fails while repairing reads "Build failed":
  its repair re-authors the Flow it is making, so there was no Flow to fix;
  t195 run `run-musp474o-e0ed7432`). The kind that picks a settled headline
  is the settling row's own name for the work it ends when it gives one --
  "Build failed", "Build stopped: ...", "Not doable: ...", "Build finished"
  end a build; "Run failed", "Run cancelled", "Run finished" a run -- and
  the event's subject otherwise (`endingKindOf`, Core's
  `ui/activity-status/ending-kind.ts`): live
  round 1's run A still ended a creation build on "Couldn't fix your Flow ·
  Build stopped: the Flow is not finished yet", and why that row read as a
  run's is not established (t276). A unit keeps the kind its settling row
  named for every row after it in the same unit: a model's thought after a
  build's ending took the run's headline again, "Couldn't fix your Flow ·
  Build stopped: a budget ran out" (`run-mux74k5q-1c3c2127`). Core's activity does not say whether a
  build creates a Flow or extends one, so a creation build re-authoring its
  first Flow after its test was refuted also reads "Fixing your Flow".
  A project build its supervisor ended says why (`SupervisorEnding`, Core's
  `ui/activity-status/supervisor-ending.ts`, t649); the toast said it ended and never why. Core's last row says it
  itself: the failure carries the supervisor's screened reason
  (`endedBecause`, set in Core's `framework/automation-service/service/project-build/run.ts`), and Core's
  `progress.ts` says it after the ending ("Build failed: the supervisor ended
  it because it could not finish the Flow: the item can't be had this way").
  That row's title is cut at 160 characters, so its text, Core's whole
  sentence, is said where it says more. From an older Core whose last row
  has no why, the ending gets the words of Core's row saying the supervisor's
  ending (its screened reason and what is left), else the reason the
  supervisor gave as it decided to finish. An ending with its own why (a time
  limit, a budget) is said as Core said it.
  Every `repairing` event of a build is a repair. A run's is one only once Core works out a fix ("Working out what
  went wrong", "Deciding how to repair the step"): its recovery ladder
  ("Recovering from a failed step", then "Trying the step again" and the
  like) presses the same step again and changes no Flow, so the headline
  stays "Running your Flow", the detail says why it tries again ("The page
  was busy, trying again") through the recovery choice that follows, and a
  run that only retried and then failed reads "Run failed"
  (`RunRetry`, Core's `ui/activity-status/run-retry.ts`; D12 of the t174 UI review of
  `run-musp8nz1-dbd3905a`, where the overlay said "Fixing your Flow" while
  the chat said "Trying the step again");
  "Waiting for you: finish the check on the page, then press Continue" while a page action's result
  is `web.intervention.required` (a robot check or code prompt only a person
  can answer), until a later page action succeeds; "Waiting for you: a
  question in the FluxIQ panel" for Core's `waiting_permission` and any other
  question (both sentences are the extension's own words, passed to Core's
  pacer as `EXTENSION_ACTIVITY_HOST_WORDS` in
  `src/background/activity/host-words.ts`); then "Flow ready", "Build
  failed", "Run finished" or "Run failed". Every headline change shows at once,
  however recently the detail changed. The repair and check situations span
  many events, so `UnitSituation` folds every event in, shown or not. Core
  sends no event of its own for a robot check: the result code on the build's
  tool event is the only signal, and a run's step that meets one reports only
  a failed step;
- `detail` is Core's latest sentence in a person's words
  (`activityWording`, Core's `ui/activity-status/wording.ts`), changed at most once per 1.6 s
  (`ACTIVITY_DETAIL_INTERVAL_MS`, more than half of three seconds, so any
  three seconds show at most two), and at most 160 characters, cut where a
  word ends (`cutAtWord`, Core's `ui/activity-status/cut-at-word.ts`). The first change after a quiet interval
  shows at once; later ones wait for the interval's end, where only the newest
  shows, so no stale sentence is left up. A step that starts while the status
  is still a decision being made ("Deciding the next step") shows at once, so
  the status never says "Deciding" beside that step's working card.
  A sentence that only repeats the headline ("Run finished" under "Run
  finished", "Building the Flow" under "Building your Flow") is null instead
  (`isHeadlineEcho`); a run its result check failed ends on Core's "Run
  failed: <what came back, why that failed it, and how the repair ended>",
  which is not an echo and stays up. A test step that did not do the same
  again is said with Core's reason for its replay code
  (`activityActionFailureReason` from `fluxiq/ui`: "the page wasn't in the
  same state when the test got there", "it did nothing this time, where it did
  something before"), else "it didn't work the same way again". A call
  FluxIQ declined to send (`web.action.rejected.*`) is "not tried", never a
  page miss, with why when the row carries the caller's reason (`Reason:` in
  its record): Core's words for it less their "FluxIQ didn't send it, as", a
  list read naming a list ("not tried: the step didn't name its list the way
  FluxIQ needs"), or the code's own last words when they are not a page miss ("not
  tried: a popup or banner on the page was covering it")
  (`notTriedOutcome`, Core's `ui/activity-status/not-tried.ts`; R2-U-6 of `run-muwansvz-a2b4a987`, where
  "couldn't find it on the page" was said of a list in plain sight);
- `phase` and `step` belong to the event the detail came from, so they change
  no faster than it does. A run's step is kept between its step events and
  cleared when it settles. A repair of the Flow itself ("Result repair
  started", "Repairing the Flow…") is on no step of the run, so the count is
  dropped until the re-run reports its own steps (`UnitSituation`, Core's
  `ui/activity-status/unit-situation.ts`; U2 of
  t194, "Step 5 of 5" for a four-minute re-author);
- the model's words are never the detail (`isModelThought`,
  Core's `ui/activity-status/model-thought.ts`): a `thought` row with text -- the
  model's reason for its next step, said as what was tried, or a recovery
  choice -- keeps the unit's last action line,
  phase and step, and marks the display `kind: "thought"`. Such an event
  neither starts the interval nor takes the place of an action still waiting
  for it, so the action after a thought shows on time. A run's retry line is
  FluxIQ's own status, not the model's words: a recovery choice keeps it up,
  and a thought that changes it is paced like an action. Core's own deciding
  row ("Deciding the next step") is status, and so is the row Core sends when
  the model's answer could not be used or its provider did not answer
  (the same title, failed, with Core's sentence; since t378), whose
  sentence is shown; but a decision being made does not
  replace a meaningful line: the step it ran or the stage it is in is held
  through the decision, and "Deciding the next step" shows only when nothing
  meaningful is up (U9 of the `run-musp39u8-9ac026ab` UI review, where each
  decision's opening row flashed the status about once a second through a
  re-author). The chat tells the thoughts as
  messages. D6 and D13 of the `run-musp4h2f-72e8ed99` UI review: the overlay
  showed "That step has no such value to make vary; … so this was not done:
  adding the pape…", and a thought held the next action back by up to 1.2 s;
- `kind` says what the newest event folded in was: `action`, `thought`, or
  `starting` for the starting status; absent reads as `action`. Readers key on
  it, never on the raw event that rides beside the display, because the
  page's rate gate can carry a newer event than the one the display was built
  from;
- a `final`, `failed` or `waiting_permission` event, a new unit of work, a
  repair or check beginning or ending, and work resuming after a wait change
  the headline or the outcome, so they skip the interval.

Replayed at its real timing, the same t174 build gives 2 headline changes and
108 detail changes, at most two in any second, and never two paced working
sentences closer than the interval less the relay's 250 ms fan-out gate
(shortest seen 1,357 ms; the steps shown at once after a decision are the
exception) (`background/activity/tests/activity-replay.test.ts`, whose fixture
holds the run's 259 trace lines).

**Which tab** (`OverlayTarget`): the first ordinary web page (`http:`, `https:`
or `file:`) not on one of FluxIQ's own origins -- `coreApiUrl`, the gateway's
host -- among, in order, the tab the last runtime command ran in (remembered
after the runtime status moves on), the tab the extension holds as active, and
the active tab of each window, the focused window's first. The t185 relay used
only the extension's active tab, which depends on which of an extension page,
FluxIQ's web panel and the scenario page was activated last; the driven tab
comes first now and FluxIQ's own pages are refused outright.

The overlay preference (`expanded` by default, `collapsed` or `hidden`) is
kept in `chrome.storage.local` under `fluxiq.activity.overlay`. The panel reads
the state with `fluxiq.panel.activityRead` and sets the preference with
`fluxiq.panel.activityOverlay` (`{ overlay }`). Both answer `{ ok: true,
state }`, and both are accepted only from the side panel or the popup
(`background/panel/panel-control.ts`), so the page under test cannot change
what is drawn on it. An unknown preference is refused as `invalid_request`.

**The on-page overlay** (`content/activity-overlay/`) draws the paced display
in the top frame of that tab, never the raw event. It says the unit of work
and the current action only: a display marked `kind: "thought"` keeps the
action line already up for that unit (`model-prose.ts`), so the model's words
never reach the page whatever the background sent, and the starting status is
drawn like any other display. It is on the page whenever FluxIQ works, from
the person's send to the work settling. It is a `<fluxiq-activity-overlay>`
host on `document.documentElement` with a closed shadow root styled through the
CSSOM and no `innerHTML`. `expanded` is a 384 by 84 pixel card: a mark, a
14-pixel headline, "Step N of M" (just "Step N" when N passes M) while a run
works, and the detail in 13-pixel type on up to two lines; the text is white and near-white
(`#d8dde6`) on a near-black card of its own, with a light hairline inside for
dark pages and a dark ring outside for light ones. `collapsed` is a 300 by 36
pixel pill with the mark and the headline; `hidden` removes the host. The mark
and its colour follow the unit of work (amber for a build, blue for a run) and
its outcome (a check, a cross, or an attention mark), not Core's phase of the
moment. It is built once and updated in place: the same host and nodes, only
their text and attributes changing, a fixed box per shape so nothing shifts,
and a 220 ms fade-in when the detail changes. It has no entry animation, so a
page loaded mid-work gets it back at full strength.

**Where it sits** (`content/activity-overlay/placement/`): the chooser samples
corners and offsets inside the top or bottom 40% of the viewport, including
positions just beyond fixed bands. The coarse grid uses at most 36px gaps. A candidate that looks completely clear
is confirmed with vertical gaps of at most 12px, catching thin readable lines
without refining already occupied candidates or docking scans. Each check
memoizes point results across both passes. It ranks the share covered by fixed or
sticky elements first, then controls and readable content, then full width,
distance from the edge and corner order. It never uses a side midpoint or a
textless dot. A held place stays unless another clearly improves coverage.
`PlacementKeeper` checks after resize and page changes, at most every 800 ms,
and moves only when a better place persists for two seconds. Scrolling resets
that timer; checks resume after 600 ms of quiet. The last corner, width and
offset are remembered in extension-local storage across documents. The host
waits at most 150 ms for this read before appearing, avoiding a corner flash.

The headline is measured in its own font and cut at a whole word (`fit/line.ts`,
`text-measure.ts`). Details use two lines (`fit/lines.ts`); whole sentences
are preferred, then whole words. Measurement reserves 2% of the line width
(or at least 2 px) before the CSS clamp. Headline echoes are removed before
rendering. Sending the same view again neither rewrites its text nor restarts
its fade. If page code removes a working overlay, the host is reattached at
most five times in ten seconds. The background relay retains the last target
tabs through an empty or failed lookup while work continues, so navigation
can receive the current display without waiting for another status change.

The overlay never takes input: every element is `pointer-events: none`,
`inert` and `aria-hidden`, so hit-testing and the automation's own clicks
reach the page. Its `data-fluxiq-activity` marker keeps it out of the recorder,
DOM snapshots, evidence blockers and the interference checks
(`isExtensionUiNode`). Only "done" fades, after `ACTIVITY_DONE_VISIBLE_MS`
(6 s): a failure stays until new work starts or the person hides the overlay,
and waiting for the person never fades. The overlay holds no words back of
its own: it draws each display as it arrives, so it and the chat's live line
show the same words at the same moment. Readability comes from the one pace
in the background (`ACTIVITY_DETAIL_INTERVAL_MS`, 1.6 s), which keeps any
three seconds to at most two changes of words, the bound the Lab's UI review
reads as stable. (A separate 1.6 s overlay dwell over a 1.2 s pace was
removed in t174-w109: it put the overlay behind the panel's status row.) The
done timer changes nothing but the display.

Measured in a headed Chromium on company-website (t191-overlay2 probe, fake
gateway, no Core): after the automation navigated, the new document's overlay
host was in the page 65 ms after the old page hid and before the new page's
first paint (104 ms), and a 200 ms sampler across the navigation saw 16 of 16
samples present. An earlier run of the same probe saw 1 absent sample of 16
in a 121 ms gap, again ending before first paint.

**Waiting for the person.** Core's asks arrive as a `waiting_permission`
event whose label is the ask's text. At a robot check that text is "FluxIQ
needs you: complete the check on this page, then press Continue." (Core's
person-needed ask, `control.kind: "person_check"`). The pacer shows it at once
as the detail under "Waiting for you". The expanded overlay draws it whole,
because it fits the line, and does not fade. The collapsed pill shows only the
headline.

**Paused for the person.** When a person takes over a run, Core sends one
`phase: "paused"` event ("Paused: you have the page", or "Paused" for a plain
pause) naming the held step, and one `running` event ("Continuing from step
N") when the run continues. The pacer shows "Paused: your turn on the page"
at once as a wait (outcome `waiting`, no detail, no timer, no fade) and keeps
the held step. The overlay draws it with the "Paused" appearance and the
detail "Open FluxIQ and press Hand back". A stopped run that was held ends
through the normal final event.

**Stopped endings.** Core sets `stopped: true` only on the final event of work
a person or caller cancelled. The pacer reads "Run stopped" or "Build stopped"
from that field, never from the label text.

**The toolbar badge** (`toolbar-badge.ts`) shows "!" (colour `#b26a00`) while
the display's outcome is `waiting`: a paused run, a question, or a check on
the page. REC wins over "!", and "!" wins over "...". `ActivityRelay`'s
`onDisplay` hook re-evaluates it when waiting starts or stops.

**The panel's chat** fills the panel and has no header. It is
`@fluxiq/ui-components`, Core's chat package: plain DOM and CSS behind ports, so
the extension and Core's web panel draw one chat and it is updated in one place.
The extension's `panel/chat/` supplies what only it can: a `ChatTransport` over
the background messages (`transport/`), the live-activity feed and the
`chrome.runtime` listener (`feed/`), the owner context, the on-page status
setting and its Open FluxIQ control; `createChatPanel` is the panel's one call.
Paths beginning `ui-components/` in this section are in Core's
`packages/ui-components`. The chat shows Core's thread (the latest, one automation's, or the thread a build or a
run asked its question in) and FluxIQ's work in one stream, like a chat app:

- The person's turns are bubbles on the right; FluxIQ's answers are
  full-width formatted text, never showing a bracket that holds only Core's
  codes ("(flow_bootstrap.blank_target_required)": `ui-components/src/chat/format/raw-codes.ts`, U1
  of `run-muw60unq-591e23bd`). A question's turn carries its choices as buttons
  (`ui-components/src/chat/conversation/ask-copy.ts`): the person-needed ask shows "Continue" and
  "Stop", which send `choice` with `person_done` or `person_stop`.
- **What the person asked a build is their message** (`ui-components/src/chat/stream/stream-items.ts`),
  however the build was started. A build says the person's own words on its
  activity once it has read its instructions (`ClientGatewayActivity.request`,
  Core's `activity/build.ts`), and the chat shows them as the person's bubble
  where the build said them, unless the thread already holds those words from
  the person (a request typed into this chat is not shown twice). Live runs 34
  and 35 were built from an instruction no chat showed.
- **Every step is its own FluxIQ message**, in order, with its reason
  (`ui-components/src/chat/stream/step/messages.ts`, `ui-components/src/chat/view/step-message-view.ts`): each explained
  decision reads "**Clicking “Get a free quote”** — The quote form is behind
  this button, so I'm opening it.", and each repair gives its diagnosis. A
  note is words only, and a note with no words is no message: Core's own look
  before the first decision and a dry run's reset are said by the live line
  while they run, never as a bare heading (live runs 34 and 35 showed "Looking
  at the page" twice that way). Core's failed deciding row with a sentence (the
  model's answer could not be used, or its provider did not answer) is a
  note with Core's sentence, headed in the present tense, never a decision of the model's, and the actions
  after it start their own message (since t378, `isModelThought`). There are no folds, disclosures or step counts,
  and no raw tool or node id is shown (`ui-components/src/chat/stream/step/words.ts`).
- **A build with several agents** (automation-project-agents-plan, since
  t539). Core stamps each event of a build with a project supervisor with its
  author, `agent: { role, briefId?, subflowName? }` (`supervisor`, `builder`,
  `repair`, `validator`; absent on a build with one agent), and carries each
  card of the supervisor's work on a `note` row as `detail.project` (`plan`,
  `brief`, `return`, `receipt`). Core's `activityAgent` and `projectCard`
  (`fluxiq/ui`, Core's `ui/activity-status/project/`) read both in the
  contract's shape only. Each card is a
  `project` message of its own (`ui-components/src/chat/stream/step/project-message.ts`, words in
  `project-words.ts`): the plan as "Planned 2 subflows" with a card
  "Plan · 3 parts, 2 subflows / Budget $0.18, $0.07 kept back" and its parts
  and each subflow with its purpose, allowance and starting cases listed
  under it; a brief as "Building Search: Find the kettle" (or "Surveying",
  "Repairing", "Resetting the site") with a card "Build · Search / Allowance
  $0.06" that works until that brief's return arrives and then shows how the
  builder came back. A brief dispatched while a part it starts after is still
  out waits until its own builder's first event (`brief-wait.ts`, t649):
  "Cart waits for Search: Add it to the cart" with a neutral card "Build ·
  Cart / Waits for Search", never an allowance being spent, and one that
  comes back still waiting reads "Not started". The parts it starts after are
  the brief card's `after` (the plan's names, empty for none; Core's
  `runtime/activity/project/brief-card.ts`), so a brief beside one it does
  not start after builds at once; from an older Core with no `after`, a brief
  dispatched while another is out waits for that one ("Waits for its turn"
  when several are out). The return reads "Built Search" (or "Partly built",
  "Couldn't build") with the builder's reason, which Core says in a person's
  words (`runtime/automation-activity/project/return-words.ts`): "It starts after
  Search, which couldn't be built, so it was never started", "The builder
  couldn't finish: it kept trying without getting any further, so it was
  stopped", the builder's own words kept. The extension says an older Core's
  supervisor-facing reason the same way (`return-reason.ts`), and leaves out
  any sentence still naming a code, a key or a brief's id. Its card
  reads "Return · Search / Spent $0.04 · 12 calls · 3 trials", or "Not
  started" for a brief that spent and tried nothing; each receipt as "Tested Search" or
  "Tested the whole Flow" with "Passed", "Didn't pass" or "Not confirmed".
  Names come from the cards before (a brief's subflow, the plan's), never an
  id. Each card's icon is one Core already pins for an action kind (plan
  `git-branch`, build `pencil`, survey `scan-search`, repair `wrench`, reset
  `repeat`, return `git-merge`, receipt `flask-conical`), so the panel draws
  no icon Core does not pin. What a unit of work remembers for its next
  action (its open decision, run step and asks) is kept per brief,
  `activityId#briefId`, so a builder's action is a card of its own decision
  even when another lane spoke between. Every other message keeps its
  author; a step of an agent working on a brief sits indented under that
  brief (`data-brief`), and a message whose lane is not the one before it in
  its unit names it ("Builder · Search", "Validator · Search",
  "Supervisor"), except right after a brief, which just did. The project
  cards carry no `actions`, so no repeat, retry or done-again fold ever
  merges two of them.
- **Every action is a card** (`ui-components/src/chat/stream/step/action-card.ts`,
  `ui-components/src/chat/view/action-card-view.ts`). The actions Core took for a decision (the
  `tool` events after its `thought`, until something else opens a message)
  are that message's cards, in order. An action with no decision before it, a
  result check, a question to the person and a run's step are each a message
  that is only its card. Core's shared classifier reads each event
  (`activityActionOf`, `ACTIVITY_ACTION_ICONS` and `ACTIVITY_ACTION_NAMES` from
  `fluxiq/ui`), so the extension and Core's web panel draw the same card:
  - **Mark.** The icon Core pins for the kind, drawn from lucide's node data
    by the package's icons (`lucideIcon`, inline SVG in the current colour), in a
    28 px round mark. The mark is tinted by the outcome: accent while
    working, success when done, danger when failed, warning while waiting,
    and neutral once settled.
  - **Head line.** The act's name and what it acted on: "Click · Get a free
    quote". The name is the act itself where it is narrower than its kind
    (since t378; Core's `ACTIVITY_ACTION_VERB_NAMES`, carried as the card's
    `name`): "Choose", "Tick", "Press key", "Search", "Clear field", "Next
    page" and the like beside "Click" and "Type"; the kind still picks the
    icon. A Click or Type card names its control from the name the evidence
    the model was shown printed for the handle (Core's
    `runtime/activity/call-context.ts`) when Core's domain words name none. A
    step a list loop's pass ran also names its row, once, from Core's
    `step.row` ("Confirm · Jonas Weber"). A target that only repeats the
    name is dropped ("Next page", not "Next page · Next page"). An action on
    the page that named no control says "the page"; a
    test run, an edit to the Flow, a wait, a robot check or a permission
    names no target. A long target is cut from the middle where words end,
    never inside one; a path is cut where one of its parts ends
    ("…napkins-250"), and one word with nowhere to cut is left to the view
    (U-13 of `run-muw60j7c-bb7c9a62`). A list Core names as "name, price,
    rating and 3 more" is shown as Core gave it, never cut or renamed, so the
    card, the test card and the overlay name it alike (R2-U-8 of
    `run-muwansvz-a2b4a987`: renamed to fit, one list had three names); when
    it is longer than the head holds, the card marks it `data-whole="true"`
    and the stylesheet wraps it at its spaces.
  - **Outcome line** (`ui-components/src/chat/stream/step/card-words.ts`). "Done", or "Done: 13 rows
    from 5 pages" when the card carries what the action came to (`result`,
    Core's `ActivityAction.result`; a test step shows its own words, a dash,
    then the result); "Didn't work: it
    wasn't on the page" (Core's reason, else its sentence in words); a check
    reads "Passed" or "Didn't pass" with its verdict. A wait on the person
    that Core settled reads its sentence: "Done. You pressed Continue.",
    "Didn't work: you pressed Stop". A step of a build's test that was not
    simply done again reads Core's words for what it did ("Checked, not
    pressed", "Already done on the site", "Skipped: not there, optional"). A
    decision Core declined before doing it -- a refused edit to the Flow, a
    call refused as a repeat -- is its own card under that decision, never
    words added to the model's sentence: "Not done: <Core's reason>", or
    "Only partly done: ..." for an edit some of which landed, with a neutral
    mark, never "Didn't work", since nothing was tried and failed, and never
    "Done" or "Working on it" whatever outcome the card carries. A
    submission of steps Core refused (`core.submit_*` answered with a result
    code, and no words of Core's on how it went) is "Not done: some steps
    weren't written in a way the Flow can run", on the card and the status
    line alike (`declinedSubmission`, Core's
    `ui/activity-status/declined-submission.ts`, t649): a project
    builder's refusal under a code with no failing word read a green "Done".
    Core now reads every `core.submit_*` and `core.test_*` answer itself and
    says it in words ("Not done: some steps point at things that weren't seen
    on the page"; `runtime/activity/candidate/result.ts`), so the extension's
    reading is a safety net for a row with no such account.
    An edit done
    in part says what landed first, then what did not and why: "Only partly
    done: added "Read list"; not done: that step is already in the Flow" (the
    refusal alone read as the work, `run-mux6naez-6c20f26e`). A step written
    into the Flow without running it reads "Added to the Flow, not run yet",
    never "Done" (Core's `activityActionTested`, `core.run_node.written`;
    U-B3-1 of `run-mux6pndp-16feb842`), and a build's own list read says its
    count, "Done: 20 rows from 1 page", from the read's own extraction count
    when it sends no rows (F2). A card that
    did nothing -- a decision declined in whole, an action that didn't work --
    and repeats one shown since anything new happened (same unit, kind,
    target, test mark and words) is folded into that card, which says how many
    times: "Not done (3 times): ...", "Didn't work (3 times): ..."
    (`ui-components/src/chat/stream/step/card-repeats.ts`). Words of FluxIQ's or a card that did
    anything are new and start the count afresh, as does a card new to the
    stretch after one of its cards repeated, so A B A B A B reads A (3 times)
    and B (3 times), and A B A C A reads A (2 times), B, C, A (U-8 of
    `run-muw60j7c-bb7c9a62`, three identical refusal cards in a row; R2-U-7 of
    `run-muwansvz-a2b4a987`, a refused rerun and a rerun Core did not send
    alternating, one pair per attempt). A card that did its work folds only
    into the card shown just before it, when that one says the same, result
    and all, and says "Done (5 times)": five reruns of one list read stacked
    five identical "Read list · ... / Done" cards (R3-U-5 of
    `run-mux6naez-6c20f26e`); another row count is another result, and done,
    failed, done stays three cards. A step tried again and then done reads
    as one card (since t378, `ui-components/src/chat/stream/step/retried.ts`): a done card takes in
    the failed card just before it in its unit of work when both are the
    same act (kind, name, target with its row, test mark) on a named target,
    both are steps a run or a test of the Flow ran, and only the run's own
    notes or repairs came between; it reads "Done on the 2nd try. The first
    try didn't work: the site asked FluxIQ to slow down". A decision,
    another card, a refusal, a check or a test run between them keeps them
    apart. A read card's target is Core's name for
    its list whatever its shape, so it is never cut ("name and mutualFriends",
    U-R3-1 of `run-mux6nxst-c9bca37c`). Core's completion check reads whether
    a proposed Flow is finished, never a result: "Checking the Flow is
    finished", "The Flow isn't finished yet" when it is sent back. The
    reasons are Core's (`ACTIVITY_ACTION_REFUSAL_WORDS` in `fluxiq/ui`), at
    most two, never a code (Core's
    `docs/architecture/automation-studio/client-gateway.md`, "Per-step
    activity and resolved asks"). "Working on it" shows only on the
    action of the moment, the newest card of the unit of work that is running
    or waiting on the person; "Waiting for you" shows on every card of that
    unit still waiting on the person. An action that never said it ended
    shows no outcome once the work moved on. A wait Core never settled keeps
    "Waiting for you", even after its unit of work ends.
  - **Questions to the person** (`ui-components/src/chat/stream/step/messages.ts`). A robot-check or
    permission card is over only when Core says so: the ask row that settles
    the wait carries the same ask id (`activityActionKey` from `fluxiq/ui`,
    `ask:<ref>`) and a `detail.resolution`, and the card is marked from it in
    place, the same element in the same place. Its outcome comes only from
    `activityActionOf`; the chat never enumerates resolutions, so a new one
    needs no change here. Nothing later in the work (a note, another action,
    the work moving on or failing) settles a wait. One check is one card: a
    tool whose result says the page needs a person (Core reads it as a robot
    check, waiting) and the robot-check ask of the same unit of work share a
    card, whichever came first. An ask row with no ask id while another ask's
    card waits only restates that wait (a parked run's "Run is waiting for an
    answer") and adds nothing. These are the Core panel's rules.
    Core's closed resolutions are `waited_out` (the check cleared itself),
    `answered` (the person continued), `allowed` (permission granted),
    `declined`, `timed_out` and `cancelled`. The first three settle successfully;
    the last three settle as failed. A later action cannot imply any of them.
  - **Accessibility.** The card is a labelled group ("Click, Get a free
    quote: Done"), and its icon is `aria-hidden`.
  - **Styling.** The panel's tokens only, so light and dark follow them: the
    getting-started step's mark and body in `.card`'s chrome (`chat.css`).
- Messages are keyed by the event that opened them (`step:activityId#sequence`)
  and cards by theirs (`action:activityId#sequence`). Both are updated in
  place, never remounted. A new card goes after the others, and each message
  keeps the time of its event, so nothing reorders. They come from the relay's
  `history`, so a whole build stays in the chat after it settles, placed by
  time among the thread's turns (timed by Core's own `createdAt`), before the
  answer it led to.
- The live line is always last. It shows the paced display only: the
  headline, the step, and Core's latest sentence ("Thinking about the next
  step" while Core decides, which adds no message), never the model's words,
  which are the stream's messages. From a send until Core's first activity it
  reads "Starting…", the background's starting status, or "Sending your
  message" when no session is live to carry activity. The starting status is
  no event of Core's, so it shows in every chat, a project's and an
  automation's too (`ui-components/src/chat/stream/target-activity.ts`): a project's chat, which
  shows only a display some event of its project carries, said "Sending your
  message" while the overlay said "Starting…" (R2-U-5 of
  `run-muwansvz-a2b4a987`). While the work waits for
  the person it says what Core asked, and "Show the question" opens the thread
  holding the question when it is not on screen.
- New content is followed only while the person is at the bottom of the
  stream; scrolled up, it stays put and "Jump to latest" shows. Only the
  person ends following (`ui-components/src/chat/view/scroll-follower.ts`): a scroll that leaves the
  bottom while they turn the wheel, touch, press a scroll key or drag the
  scroll bar. A scroll the browser makes on its own goes back to the bottom:
  Chrome's scroll anchoring moves the view up when a card above the view
  shrinks while the newest grows (the content's height unchanged, so no
  ResizeObserver fires), and before t174-w117 that parked the chat above the
  hand-off question and the build's ending with nobody touching it (D16).

**The empty latest chat is the onboarding** (`ui-components/src/chat/view/empty-state-model.ts`):
the title "What can FluxIQ do for you?", a concept paragraph that ends "You
can stop it, or take over the page, at any time.", two starts and the
fill-only examples. Describe focuses the composer and sends nothing; Extract
switches to Automations and presses "Extract data from this page" (or
focuses it beside the line saying why it is unavailable). Model readiness is
read once each time the connected, empty latest chat appears
(`ui-components/src/chat/onboarding/model-readiness.ts`, through `modelReadiness`); only when no key
is enabled does a key line show, with Open FluxIQ. A failed read shows no key
line. Automation, question and project chats have no starts.

The composer sends typed instructions through `panelConversationSend`. The
box and its kept draft empty the moment the message is sent
(`ui-components/src/chat/conversation/composer.ts`), and the message shows at once in the
stream as the person's turn, a local one the controller adds
(`ui-components/src/chat/conversation/controller.ts`), so a first message never shows the welcome
screen. If the send fails, that turn stays in the thread with the error under
it ("Couldn't send that. Try again."; the composer shows no error of its own),
and the words come back to the box only when nothing has touched it since:
the same owner, still current, no edit, the box still empty; newer words, an
example filled in, or another chat's owner always win, and the two are never
merged. A send that ends in a fallback card drops the local turn, since the
card says why. Once Core takes the send, the local turn gives way to Core's
own: at the first good read that holds a person turn not there at the send,
and in any case at the first good read started after Core accepted it, so it
never lingers or doubles. While the send is on its way the background shows
the starting status on the page and in the live line (Live Activity, above).
The thread is re-read 300 ms after an event that names a conversation or ends
the work. The chat runs no poll: its changes port is `complete`. Core pushes
`server.conversation_changed` (`{ conversationId, projectId | null }`, no content) for
every change to a chat the person may read, wherever it was made; the background
(`ServerCommandChannel` -> `conversationChangedFor`) forwards it as a
`fluxiq.panel.changes` message naming the conversation, the same message
`server.activity` produces, so Chrome's side panel and Firefox's popup hear it alike.
Core replays nothing after a reconnect, so each `server.session_ready` sends one
`panelChanges` naming no conversation (`resyncChange`), which the port tells as `{}`:
a full re-read of the thread, the list and the model readiness.

**A described recording can ride with a message** (`ui-components/src/chat/attachment/`). "Attach a recording" beside Send lists the chat's project's finished recordings that have a description (newest first, at most 10; the list is `listRecordings`, Core's `description` kept apart from `title`, filtered by project in the panel). The pick shows as a "Recording: <description>" chip with "Remove attached recording"; one per message. Send adds `onScreen.recordingId` beside any `flowId` or `runId`, the chip clears once the send went and stays when it failed, and it is not kept in the draft. The review after a stop offers "Attach to my next message", which attaches the newest finished, described recording of the project. Core links the recording to the Flow the chat creates.

Chat can also hold an explicit project scope, independently of the browser recording session. Its list/get/send/answer requests use that project through the existing authenticated conversation relay. Switching projects clears the displayed thread and ignores late reads for the old target; an empty authorized thread list is ready for the first message. Send stays disabled while that scope loads or fails. Question/back navigation preserves the selected project, and activity from another project is excluded. An unsent draft from another project remains behind the existing adoption controls.

**The conversation list** (t900, interface I3). The chat shows every thread the
paired person can see in a drawer ("Chats" over the thread), with New chat,
search, and per-thread rename and delete; the component is Core's
(`ui-components/src/chat/view/thread-list/`, README "Conversation list"), and
the extension supplies its four optional ports
(`panel/chat/transport/ports/conversation.ts`). Each is one relayed Core call,
fields written by name and Core's payload returned as sent:

| Panel message | Core endpoint and body |
| --- | --- |
| `panelConversationRead`, `kind: "list-all"` | `list-conversations` `{ projectId ?? null, limit }` (every permitted project when absent) |
| `panelConversationSend`, `kind: "open"`, `fresh: true` (New chat) | `open-conversation` with `fresh: true`; never shown as "sending" |

Rename and delete are accepted only from the side panel or popup, like every
panel message. Core refuses a delete while a run still uses the thread
(`conversation_run_active`) and answers a thread the caller may not change as
not found; the panel shows Core's own sentence
(`transport/reply/thread-change-of.ts`). The thread on screen is remembered per
window in `chrome.storage.session` (`fluxiq.chatThread.<windowId>`). The
extension gives the list no `unavailableReason`: its relays name the session's
project for a message that names none, so the latest chat takes a first message
before the status names a project. The
message shapes are `PanelConversation*Request` in `shared/panel/conversation.ts`,
re-exported from `shared/protocol.ts`.

**Humanness per Flow and per task** (t900; user, 2026-11-11: "humanness slider
should be for each individual fluxnode/task/flow"). The level is 0-100; a run
uses its run option, else the task's level, else the Flow's, else the person's
starting value (Settings, "Starting humanness for new Flows and tasks",
`FluxIQSettings.humanness`), else 0. Core's `createHumannessControl` draws every
slider: on a task's answer card in the chat (through the transport's
`taskSettings` port) and in the open automation's strip, each behind a
"Humanness · N" disclosure that reads "Uses your starting value (N)" when the
Flow or task has no level of its own. The relays, panel-only like every panel
message, one Core call each:

| Panel message | Core endpoint and body |
| --- | --- |
| `flowHumannessSet` `{ projectId?, flowId, humanness: number \| null }` | `update-flow-settings` `{ projectId, flowId, flow: { flowId, metadata: { humanness } } }`; `null` clears |
| `taskHumannessSet` `{ projectId?, taskId, humanness: number \| null }` | `update-task-settings` `{ projectId, taskId, humanness }` |

A task's level is read from its `list-project-tasks` row. Core refuses an
out-of-range level by name; the panel shows Core's sentence and carries its code
as `coreCode` (`background/connection/core-api.ts`, `panel/state/request.ts`).
The shapes are in `shared/panel/humanness.ts`, re-exported from `shared/protocol.ts`.

The mounted extension view accepts the bounded project-only navigation event fluxiq:chat-project with exactly { projectId }. It opens the ordinary chat tab and exposes data-fluxiq-chat-project plus data-fluxiq-chat-scope-state (loading, ready, error) for setup validation. Ready follows a successful authorized thread read; the event itself grants no permissions and executes no model capability. The Lab uses this same view and the ordinary composer.

**The chat builds and runs automations** (t198). The background relay
(`background/panel/conversation-relay.ts`) adds two things to every message:

- The capability ids Core executes server-side (`chat-capabilities.ts`):
  `flow.createHere`, `flow.describe`, `flow.explore`, `flow.improve`,
  `run.execute` and `ask.answer`. They are ids only, because Core supplies
  their descriptors.
- `onScreen.pageUrl`: the active tab's address (`chrome.tabs.query`, last
  focused window), and only an http(s) address of at most 2048 characters
  (`page-url.ts`). Core builds from that page. If the browser cannot say which
  tab is active, nothing is sent, and the panel is told why.

Core runs a chosen capability for the paired person's authorized project and,
when a model is needed, their authorized configured model key, and answers
`response.execution`. Model-free deterministic execution needs no model key.
For a build or a run
that is `started`. The result arrives later as a thread turn, and progress
arrives as activity stamped with the thread's id. Every word of those turns is
Core's: its first reply says in plain words what will happen and names the
page by its site ("I'll make you a new automation for this, working out its
steps by trying them on <site>. ..."); a build that does not finish ends with
one of Core's endings, in plain words with no "decision" or "round" in it, then a
line saying what the Flow keeps (such as `The Flow "<name>" keeps your
instruction.`). The chat shows them as they come (Core's `client-gateway.md`
and `llm-flow-bootstrap.md`, "The words of every unfinished ending"). An automation's own chat is
`panelConversationSend` with `kind: "open"`, `subjectKind: "flow"` and the
Flow's id. There, "run it" means that Flow. Core's side is described in
FluxIQ Core's `docs/architecture/automation-studio/client-gateway.md`
("The chat runs capabilities in Core").

## Action Surface

The browser action set is `WEB_AUTOMATION_ACTION_TYPES`
([`domain/src/actions/types.ts`](../../domain/src/actions/types.ts)), which is
the one list every schema, output node, manifest output, and registered output
derives from:

- `web.browser.navigate`
- `web.dom.click`
- `web.dom.type`
- `web.dom.clear`
- `web.dom.select`
- `web.dom.scroll`
- `web.dom.keypress`
- `web.dom.wait_for_selector`
- `web.dom.wait_for_text`
- `web.dom.extract`
- `web.dom.capture_snapshot`
- `web.dom.check`
- `web.dom.assert`
- `web.dom.extract_list`
- `web.dom.next_page`
- `web.dom.upload`
- `web.dom.dialog`
- `web.browser.tab`
- `web.browser.download`

`web.browser.navigate`, `web.browser.tab`, and `web.browser.download` run in
the background worker; every other action runs in the tab's content script.

One gateway command type travels the same `execute_action` channel without
being an action: `web.page.facts`, the batched, zero-wait fact check (plan B1).
`gateway-session.ts` splits it off before the action path, the command router
answers it through `runtime/fact-check-runner.ts` and the content script's
`content/facts/`, and it opens no runtime status, chat card or recorded event
([Fact checks](web-capabilities.md#fact-checks-webpagefacts)).

Server action commands use the current gateway shape:

```json
{
  "actionType": "web.dom.click",
  "parameters": {},
  "target": { "selector": "button[type=submit]", "label": "Submit" },
  "timeoutMs": 10000
}
```

The extension maps those commands into browser operations and returns
`client.action_result` with status, message, target evidence, payload evidence,
and start/completion timestamps.

A command can name a tab or a child frame by its path, because an id does not
survive to a replay, an origin differs from run to run, and a query may carry a
token. Two fields carry a path:

- **`tab.urlPath`**, on a `web.browser.tab` switch. It is the exact pathname of
  the tab to switch to, as `WebAutomationTabRequest`
  ([`domain/src/actions/types.ts`](../../domain/src/actions/types.ts)) and the
  `tab` parameter schema declare it. A malformed one refuses the whole tab
  request, so the command fails as `INVALID_PARAMETER`. Dropping only the path
  would send the switch to whichever tab the request's other fields name.
- **`frameUrlPath`**, the pathname of the child-frame document the action was
  recorded in. The parameter reader
  ([`domain/src/client/gateway-action-parameters.ts`](../../domain/src/client/gateway-action-parameters.ts))
  lifts it only from the node parameter `browserFrameUrlPath`. It is optional,
  so a malformed one is left off and the action is addressed by its frame id
  alone.

Both are held to one rule, `webAutomationUrlPath`
(`domain/src/output-nodes/url-path.ts` (retired in environment cutover)),
which the extension imports from `@fluxiq-web-extension/domain/client` rather
than copies. A path starts with `/`, its second character is not `/` or `\`,
and it holds no `?` or `#`, so a full URL, a protocol-relative host, a query and
a fragment are each refused. How a switch finds its tab is in the switch row of
the [capability matrix](web-capabilities.md#capability-matrix), and how a
command finds its frame is under
[child frames](web-capabilities.md#child-frames).

The domain resolves a command's action type once, in
`normalizeWebAutomationActionType`
([`domain/src/client/gateway-mapping.ts`](../../domain/src/client/gateway-mapping.ts)):
a canonical type passes, a legacy dotted alias such as `dom.click` becomes its
canonical type, and any other type is rejected instead of being rewritten into
another action. The extension answers that rejection itself, without
dispatching anything to the page: a `failed` `client.action_result` whose
`failure` is Core's structured record — `category:
"blocked_by_capability_or_policy"`, `code: "web.action.unsupported_type"`,
`retryable: false`, `stage: "dispatch"` — with the requested type in
`metadata`. The current state of every capability, and whether its outcome is
validated, is in [web capabilities](web-capabilities.md); the closed set that
`code` is drawn from is in [the failure taxonomy](failure-taxonomy.md), and
how a command's target becomes an element is in
[element identity](element-identity.md).

An in-page action goes to its frame's content script as one `executeAction`
message, built once in `runActionInFrame`
([`runtime/action-runner.ts`](../../apps/extension/src/runtime/action-runner.ts))
by the domain's `executeActionMessage`
([`domain/src/client/execute-action-message.ts`](../../domain/src/client/execute-action-message.ts),
which the offline snapshot page also uses) and sent by `sendAction`. When the command also names its child frame by path,
`runActionInFrame` first chooses the frame now at that path
([`runtime/frame-address.ts`](../../apps/extension/src/runtime/frame-address.ts)),
and the message goes to that frame. The message is sent once, with one exception, a
`web.dom.assert` whose send Chrome refuses as a navigating page would: no
receiving end, or a message port or channel that closed before a response.
That assert waits for the tab to settle (`waitForTabReady`) and is sent to the
same frame exactly once more. A navigation that a click started late can take
the old document away under the assert after it. The assert only reads, so a
second send cannot act twice. Every other verb is sent once, because a click or
a type may already have acted before the channel closed. A refusal that is not
retried, the assert's second one included, is thrown, and
`runtime/command-router.ts` answers it as a `failed` result with
`web.action.failed`. The result does not say whether a second send happened.

Every in-page result passes one hook that can name its failure from the page
rather than from the verb. `authGateFailure`
([`content/action-runtime/results.ts`](../../apps/extension/src/content/action-runtime/results.ts))
reports `auth_required` (`web.auth.required`) when both of these hold:
- the document is a sign-in gate, meaning a rendered password control inside a
  form;
- the action's target matched nothing, or a `web.dom.assert` URL claim that
  names a URL did not hold.

The URL case is how a replayed click fails when an expired session leaves it on
the gate instead of the page it recorded landing on. The domain's expectation
evaluator sends that claim as a `web.dom.assert`. It keeps the record the
client reported, not a state mismatch of its own
(`domain/src/runtime/expectation/evaluate.ts` (retired in environment cutover)).
The record's `expected` is the Flow's claim and its `actual` is fixed words;
neither holds the address the page is at. A URL claim that names no URL is a
malformed Flow and still fails as `web.validation.state_mismatch`, as does a
failed URL claim on a page with no gate. Every producer is listed in
[the failure taxonomy](failure-taxonomy.md#who-produces-what).

**A read target's words are its value, not its identity (t743).** A step that
reads an element's text -- `web.dom.extract` in text, value or html mode, or a
`web.dom.assert` with `kind: "text"` -- keeps that element's words in its saved
identity, marked `readsWords: true`
(`domain/src/runtime/llm-evidence/plan-resolution/read-identity.ts`); an
attribute read, an `exists` assertion and a press are never marked. The
save-time fingerprint guard counts the words as a signal as before, so a bare
paragraph read still has the two signals it needs. The mark travels on
`WebAutomationElementFingerprint` (`domain/src/actions/types.ts`), copied only
when `true` by `elementFingerprint`
(`domain/src/output-nodes/targets/targets.ts`); because Core's target
normalizer has no field for it, `targets.ts` (`withRecordedReadMark`) and
`domain/src/client/gateway-mapping.ts` (`withReadMark`) carry it from the
recording onto the wire target whichever source won the identity, as they do
`record` and `dialog`. On the page the words are never a reason to refuse or
to prefer: `content/identity/read-words.ts` (`readWordsOf`) splits a marked
target into its identity without the words (and without an accessible name
that only repeats them or arrives alone) and the words themselves. The veto
(`content/identity/veto.ts`) judges the identity without the words, so a read
whose text changed is not vetoed for it; record and dialog gates, label, ids, a
distinct name, kind and selector still decide. The scorer
(`content/identity/score.ts`) ranks a marked target without its words, lets
the words settle only an exact tie among the top candidates, and takes a
scoring with words only when it picks the element the wordless ranking put
first, so old words never choose a different element. Once a marked target's
selector misses, `content/action-runtime/resolve-target.ts` never looks it up
by its recorded words: its fingerprint lookup (`content/action-runtime/read-lookup/`)
uses only stable signals inside the recorded landmark, the stable-name rescue
is skipped, and Level 2 adds the recorded tag's elements to the candidate pool
(capped at 60 candidates and 2,000 elements scanned). An unmarked target takes
exactly the path it took before. **Cross-repository contract (t748):** Core's
trial feedback reads the mark too. A marked step is named to the model and the
judge by the words it read in that trial (its `value` output), or by nothing,
never by the saved words (Core `framework/automation-service/service/candidate-trial/step-control.ts`).
Renaming `readsWords` here silently names read steps by their old words again.

**A press the page answers only with a notice is pressed once more (t743, t898).** The click's
settled look (`content/action-runtime/ignored-press/settled-look.ts`) leaves
the page's own notice regions out of its comparison
(`ignored-press/live-region.ts`: `role="alert"`, `role="status"` or
`aria-live="assertive"`, never a bare `aria-live="polite"`) and is asked on
any control, not only command controls. When nothing else answered the first press
and a notice region holds words it did not hold before, that press is certain to have done
nothing (no request, navigation, focus move or change outside the control's section, its
markup and field values unchanged once settled), so `content/actions/click.ts` presses it once
more inside the same command, the same in-command second press a silently ignored press gets
(t896), with the same aim and watch windows. A second press that lands succeeds. A second
press answered again only by a notice, or leaving the page exactly as before, fails with
`web.action.page_reported_failure` (retryable, `effect: "unacted"`, `certainNoEffect`),
and the in-page recovery loop leaves it to Core (`recovery/fault.ts`), which presses again
under its first attempt plus three retries. A second press showing no sign at all ends as not
observed, as t896's path does. A step whose every attempt ends this way is never a landed act.
Before t898 the notice-only first press failed at once, so a page that swallows the first
press after each load (company-website's "Show more people") cost every replay one failed
step and a Core retry. The words are compared, never read or sent; the rule and its limits
are in [the failure taxonomy](failure-taxonomy.md).

**A looped pass's spot follows its row (t743).** Core hands the host's state
diff the attempt's inputs, and the domain places a looped step's control in
the record that holds that pass's row (`item`) on the page before the press
(`domain/src/runtime/state-diff/places/diff.ts`, scoped by
`webNodeScopedToPassRow` with `webAutomationScopedToRow`, the function a pass's
dispatch uses). `state-diff/places/pass-row/` reproduces the extension's
`content/action-runtime/pass-row/` rule over capture elements, without
importing the extension: a control in no record is the same control on every
pass; a template whose own record holds every value is used as it is;
otherwise exactly one other record must hold every value, and the control is
the element at the template's place in it, passing the same copy check. In
every other case the diff gives no spot. So each pass's lasting act carries its
own row's control, state and subject, and a diff with no item is unchanged.

### Learned Interruption Handlers

A layer that the interference defence closes can become a guarded handler of
the saved Flow. The action result's `clearedLayers` keeps the layer kind and
allow-listed dismissal, plus the accessible layer `name` and `controlName`
when present (whitespace collapsed, at most 120 characters each). A text-only
dismissal uses its sensitivity-filtered visible text when it has no accessible
name. The browser
also reports the pressed control's descriptor as `wayOut`; that descriptor
stays in the domain, which passes Core an opaque reference and
`wayOutDefinitionId: "web.output.dom-click"`.

On the wire a cleared layer's kind is one of `overlay` (a consent wall),
`rate_limit`, `notice`, `assistant` or `other` (a layer no classifier names);
the extension produces `overlay`, `rate_limit` and `other`. The older words
(`consent`, `promotion`, `dialog`) are still read and mapped, never sent. A
layer also carries `id` (`layer:` and 8 hex digits of a hash over its role, tag,
accessible name with digits removed, and the digit-free names of its controls,
so the same layer keeps its id across visits;
`interference/obstruction/stable-id.ts`) and `controlRef`, a durable target for
the pressed way out beside `wayOutDefinitionId`: the parameters a click node runs with, as the domain resolves them,
`{ selector, element }`, not wrapped in a `target`, where `element` holds identity signals
only (tag, text, accessible name, role, id, test id, href, and the recorded
dialog/record context), at most 200 characters per string and 8 KB in all; a
sensitive control gives none. Resolving it on a later visit goes through the
ordinary target resolver, which finds the control by selector, vetoes or scores
it by fingerprint and checks the layer's recorded name, so another layer's
identical button is not pressed.

**Obstruction.** An action refused as `covered` or `hidden` reports
`obstruction` on its result: the layer in the way (`id`, `name`, `kind`) and up
to six ways out, each painted pressable control with an `intent`. `dismiss` is a
control the press guard's own allow-list would press and that may be pressed (a
close glyph, a consent decline on a consent layer, OK on a rate-limit notice);
`accept` is anything that commits on press (submits, toggles, retries, confirms,
accepts, goes on), which Core never presses; `neutral` is the rest. Disabled
controls and links leaving the document are omitted, and a layer only a person
can answer (robot check, credential, payment) lists none. Each way out with a
`controlRef` gets `definitionId` of the click node. A `web.action.rate_limited`
failure reports `obstruction: { kind: "rate_limit", retryAfterMs?, dismiss }`,
the wait only when the notice stated one; a list read that stopped on a rate
limit reports the same. The dispatcher lifts `obstruction` to the dispatch
payload, as it does `clearedLayers`. Core's `clear_interference` rung presses a
`dismiss` way out (else `neutral`) through the same press guard, which still
refuses anything committing.

After a successful step, Core learns a `before` handler scoped to that step:
dialog visible by name, press the resolved dismissal, check the dialog is
absent, resume. It adds no leading wait. The domain reconstructs a partial
view from the recorded dismissal and resolves its handle through view history,
including during saved-Flow playback with no prior model look. The saved
handler contains resolved target parameters, never an ephemeral handle.
Learning is enabled when the run keeps adaptations, including model-free
runs; diagnose-only, proposal-only and dry-run lanes do not learn.

The deterministic diagnosis and runtime-patch intervention report successful
resolution and structural preflight, not an observed execution of the new
handler. The adaptation remains held until the run succeeds and its result is
judged to answer. A failed, refuted or unjudged run leaves it unapplied and
reviewable. Each layer cleared by the same attempt has distinct repair,
adaptation and proposal identities.

### Robot Checks

FluxIQ never presses, types into, solves or reloads a robot check. What it
does next depends on who clears the check, which
[`content/action-runtime/challenge-evidence.ts`](../../apps/extension/src/content/action-runtime/challenge-evidence.ts)
reads from wording and structure a visitor sees, never from a site's name
(`robotCheckIn`):

- **Self-clearing.** The page says it is checking and will let the visitor on
  by itself. Examples: "Checking your browser before you continue",
  "Checking you are human…", "we'll check your browser again automatically
  in 8 seconds", or a disabled "Checking…" button on a page about robots,
  humans or the browser. Such a check is waited out in place, untouched, for
  at most 15 s. The wait is held within the command's own `timeoutMs`, less
  1 s for the reply.
- **Person-only.** The page asks the visitor to prove something: an "I'm not
  a robot" box, "Confirm you are human", a press-and-hold with no countdown,
  or characters in a picture. The result is `USER_INTERVENTION_REQUIRED`
  (`web.intervention.required`), and Core asks the person to complete the
  check and press Continue.

Characters in a picture are always person-only. Otherwise, a check that says
it clears by itself counts as self-clearing even if it also offers a box or a
hold. A self-clearing check that does not clear in time is handed to the
person like a person-only one. A page is read in its headings, in full when
it is small enough to be an interstitial (1,000 characters), and in the
regions a page draws a check into over its own content: a dialog, an alert or
status region, a live region. In a dialog, every robot check is `captcha` to
`challengeIn`, so the interference defence never presses a self-clearing
check's Continue. On a page, only a person-only check is `captcha`. The page
reading feeds `challengeGateFailure`, which hands a missing target to the
person, and a self-clearing check is waited out instead: by the navigation or
click that met it, or by the retry a missing target is given.

Where checks are met:

- **A navigation** asks the landed page's top frame (`fluxiq.pageChallenge`,
  [`shared/page-challenge-message.ts`](../../apps/extension/src/shared/page-challenge-message.ts)).
  The answer is `{ challenge: "captcha", robotCheck: "self_clearing" |
  "person_only" }`; a content script from before `robotCheck` existed
  answers `captcha` alone, which is read as person-only. A self-clearing check
  is polled every 500 ms
  ([`runtime/landed-check-wait.ts`](../../apps/extension/src/runtime/landed-check-wait.ts)).
  When it reads as no check, the tab is let settle and asked once more. The
  landing is then judged as usual, and the validation says the check was
  waited out.
- **A navigation to the address the tab already shows** is normally a reload
  ([`runtime/automation-tab.ts`](../../apps/extension/src/runtime/automation-tab.ts)).
  If the tab is showing a check, it is not reloaded: a reload asks the check
  again and restarts its countdown. The drive record says `heldForCheck`,
  which `judgeTabMovement` does not treat as a no-op, and the check is waited
  out or handed over as above.
- **A click whose navigation commits onto a check**
  ([`runtime/click-landing.ts`](../../apps/extension/src/runtime/click-landing.ts)):
  the landed top frame is asked the same question, again for up to 2.5 s while
  the new document is not yet listening. A check decides the landing before
  the HTTP status does, so a check served 403 is still the person's. The
  failure says the click was made and names the landed path without its
  query.
- **A press that puts a check up in place**, with no navigation
  ([`content/action-runtime/robot-check/`](../../apps/extension/src/content/action-runtime/robot-check/robot-check-watch.ts)).
  The click verb watches the page's reading beside the rate-limit watch,
  within the same 500 ms window and ending on the same signals, so an
  ordinary press waits no longer. Only a check that appeared after the press,
  or one that turned from self-clearing into person-only, is the press's
  answer. A self-clearing one is followed for up to 15 s; company-website's
  "Checking you are human…" becoming "Confirm you are human" ends as
  person-only. The failure (`actionNeedsPerson` in `results.ts`) says the
  press was made.
- **A Next page move that lands on a check**
  ([`content/extraction/page-advance/person-check.ts`](../../apps/extension/src/content/extraction/page-advance/person-check.ts)):
  a marked new-document arrival and an in-document pager press inspect the
  landing before treating its absent list as a retryable server refusal.
  Person-only checks use the same typed `actionNeedsPerson` result as a click;
  a self-clearing check is waited for up to 15 seconds within the command's
  deadline before it needs a person. No fallback navigation or reload answers
  a check. The move was already dispatched, so Continue advances to the Flow's
  next one-page read at that landing, without pressing Next again. A replay
  of the same movement mark likewise checks arrival without another press.
  Multi-page `extract_list` remains retired: the supported page loop is a
  one-page read followed by Next page, with Core collecting each read's rows.

A navigation or a click whose landed check cleared by itself says so twice:
in its validation's prose, and as a fact, `checkWait: { waitedMs }` on the
action result (`clearedCheckWait` in `runtime/landed-check-wait.ts`). Only that
outcome carries it; a check that needed a person, or did not clear in time,
fails the action instead. `webAutomationActionResultPayload` copies it onto the
gateway payload through
[`domain/src/actions/cleared-check-wait.ts`](../../domain/src/actions/cleared-check-wait.ts),
which keeps `waitedMs` alone as whole milliseconds within ten minutes and drops
anything else. Core reads it in two places. In a Flow run the client's payload
reaches Core whole under the dispatch result's `payload.result`, so it is
`payload.result.checkWait`. In a build's evidence loop the node run's tool
execution carries it beside `resultCode` as `clearedWait: { waitedMs }`
(`domain/src/runtime/llm-evidence/node-run/cleared-wait.ts`, and listed in
`WEB_LLM_EVIDENCE_RESULT_KEYS_CORE_READS`), on a node run that succeeded. The
chat's robot-check card reads it to close as cleared on its own.

Every failure record leads its `actual` with the closed word `captcha:` and
never quotes the check.

Action commands, recorded action events, and action results may also carry a
`visualTarget` object. This object is the editor-facing reference to the state
entity acted on, separate from the raw `element` fingerprint:

```json
{
  "visualTarget": {
    "namespace": "web",
    "statePath": "web.elements.button.save",
    "selector": "button.save",
    "frameId": "screen",
    "layerId": "element.button.save",
    "documentLayerId": "document.element.button.save",
    "bounds": { "x": 20, "y": 30, "width": 80, "height": 32 },
    "documentBounds": { "x": 20, "y": 55, "width": 80, "height": 32 },
    "anchor": {
      "type": "bounds",
      "bounds": { "x": 20, "y": 55, "width": 80, "height": 32 }
    },
    "confidence": 0.98
  }
}
```

`statePath` is the primary key for editor highlighting. It points at the
`web.elements.*` state value generated from DOM snapshots; visual frames expose
matching region layers with the same `statePath`. Consumers should prefer
`statePath`, then `layerId`/`documentLayerId`, then selector and bounds as
fallbacks.

## Declared Inputs And Outputs

The domain registers browser state and passive recording evidence as unmapped
inputs. They can be used as observations and policy conditions only. The
extension classifies an operator navigation, click, text entry, clear, select,
check, key press, scroll, file choice, tab switch, tab close, or extraction
defined with the picker into a distinct action input. Each action input carries
`metadata.inputId` and has exactly one registered output binding. FluxIQ uses that binding to persist the output ID
and mapped payload in a policy action.

Three of the twelve action inputs come from a file choice or a tab change:

| Input | Output | Mapped from |
| --- | --- | --- |
| `web.user.files_chosen` | `web.dom.upload` | an `input` or `change` on a file input |
| `web.user.tab_switched` | `web.browser.tab` | a `browser.tab` event whose `tab.operation` is `switch` |
| `web.user.tab_closed` | `web.browser.tab` | a `browser.tab` event whose `tab.operation` is `close` |

The two tab inputs share one output, so an input is never derived from
`web.browser.tab` alone: it comes from the event's `tab.operation`. All twelve
inputs and their outputs are listed in
[web capabilities](web-capabilities.md#recorded-actions).

One more comes from the extraction picker: `web.user.data_extraction_defined`,
which maps to `web.dom.extract_list`. A single-value definition has no input,
because nothing can record one — see
[Defining An Extraction](#defining-an-extraction).

The extension never sends a generic executable action entry. Inputs without an
output mapping remain non-executable even when they were captured during a
recording. Registered input adapters also subscribe to the live gateway stream
so runtime consumers can wait for browser confirmation events after dispatch.
One domain function, `webAutomationRecordedAction`
([`domain/src/io/input-model.ts`](../../domain/src/client/input-model/input-model.ts)), maps a
recorded event to its action input for both the live path and the
recording-to-Subflow proposal mapper, and an event whose output would lack a
required parameter stays evidence.

## Recording Evidence

The content script and the background worker emit browser evidence:

- content ready, from the content script;
- tab switches, tab closes and navigation changes, from the background worker;
- click, input, change, and submit;
- keydown and scroll;
- batched DOM mutation counts, sent ahead of the next action;
- DOM snapshots.

No focus or blur evidence is emitted. The shared protocol still declares
`dom.focus` and `dom.blur` kinds and the domain still maps them to event
types, but the recorder
([`content/dom-events.ts`](../../apps/extension/src/content/dom-events.ts))
registers no focus or blur listener. The recorder ignores untrusted pointer,
click, input, change, key, and wheel events. A click the page dispatches is
therefore not recorded as the user's, and a replayed `type`, `clear`, or
`select` is recorded once, as its runtime confirmation, not a second time from
the synthetic `input` and `change` events it dispatches. Submit and window
scroll are recorded without a trust check.

A click is recorded from its `pointerdown`. The `click` that the press produces is
the same action, so it is dropped when it lands on the pressed control in the
same tab and frame. Every `click` ends that pairing, and no time window applies.
So a second press on the same control is a second action, however soon it
follows. A `click` with no press before it, such as a keyboard activation, is
recorded on its own
([`background/connection/pointer-click-filter.ts`](../../apps/extension/src/background/connection/pointer-click-filter.ts)).

Typed text is debounced into one pending input event. Three things send it
first, so no action is recorded ahead of the text typed just before it:
- a pointer press;
- a text field's `change`;
- a key that acts on the text rather than typing it: Enter, Tab, Escape, or an
  arrow.

A character, a deletion, a bare modifier, or a key an input method reports while
composing does not send it, so one run of typing stays one event.

The page's own DOM changes are counted, not described. While mutation capture is
on, the content script
([`content/recorder.ts`](../../apps/extension/src/content/recorder.ts)) adds them
up into one pending `dom.mutation` batch: nodes added, nodes removed, attribute
changes and text changes. The batch is sent once the page has been quiet for
500 ms. A DOM change made before an action is never recorded after it:
- **An action sends the batch first.** A batch still pending goes out ahead of
  any event of a kind that can become an action: `dom.click`, `dom.input`,
  `dom.change`, `dom.submit`, `dom.keydown` or `data.extract`.
- **Undelivered changes count.** That early send also counts the changes the
  page's observer has queued but not yet delivered, so a change made in the same
  task as the action is not left behind.
- **Other kinds wait.** A scroll or a navigation leaves the batch to its quiet
  period.
- **The extension's own overlay is not a page change.** A node carrying
  `data-fluxiq-picker`, and anything inside it, is skipped
  ([`content/picker-host.ts`](../../apps/extension/src/content/picker-host.ts)),
  so raising the element picker's highlight mid-recording counts nothing. Left
  in, the recording would hold a `dom.mutation` no page behaviour produced, and
  a replay would wait for it ([Defining An Extraction](#defining-an-extraction)).

A batch is evidence only. It carries no DOM snapshot, so the background worker
sends it as a `client.state_update` under the `web.recording.evidence` input,
with its counts and page URL in `latestEvidence`. A
[wait before a late target](#a-wait-before-a-late-target) is proposed from it.

The background process maps this raw evidence into `web-automation` domain
events such as `web.element.clicked`, `web.element.input_changed`,
`web.page.navigated`, and `web.action.executed` before sending
`client.recording_event`. FluxIQ validates those events against the registered
`RecordingDomainDefinition` before deriving normalized timelines, signal
registries, task models, or policies.

The background worker decides which committed navigations become events
([`background/connection/navigation-recorder.ts`](../../apps/extension/src/background/connection/navigation-recorder.ts),
fed by `recorded-event-intake.ts`). The general rules are these:
- Only the top frame's commits count, and a reload is never recorded.
- Commits are debounced per tab for 250 ms, so a fast client redirect records
  only where the page settled.
- A navigation committed before the recording started belongs to setup and is
  dropped, as is a return to the tab's starting URL within the first 10 s.
- A typed navigation is recorded unless it repeats the tab's last recorded URL.
- Any other navigation, a history-state update included, is dropped when a
  click or submit in the same tab preceded it within 5 s.

A target captured inside an open shadow root keeps its **host chain**
(`context.shadowHosts`, outermost first): each host's selector, so replay
resolves the element inside the same root rather than the light DOM. Replay
walks the chain, widening the scope only when a positional host selector
misses; the element's own selector, the recorded fingerprint veto and the
ambiguity rule then decide, and more than one equal match is refused with a
closed `web.target.ambiguous` result rather than guessed. Closed shadow roots
are not reachable.

A navigation the page made itself is different. That is a Chrome transition of
`link` or `form_submit`, script navigation such as `location.assign` included.
It is recorded only as the **landing** of the executable click that caused it,
in the same tab, within 5 s after that click, and before any later recorded
action other than a scroll: a key press, typed text or a change ends the
click's window. A navigation is judged by the action in force when it
committed, so a step's expected post-state never comes from a later step's
page. A form submit extends the
window and keeps the click it follows, provided that click was inside the
submit's own window; a submit never names a click of its own. A click nothing
can replay names nothing, and a new recording forgets the previous one's
clicks. The landing is sent as a non-executable `client.recording_event`,
`web.page.navigated`, carrying:
- `metadata.transition: "explained"`;
- `metadata.explainedByEventId`, the gateway event id the click was itself sent
  under (`web.<sequence>.<timestamp>`). It is read off the event the domain's
  builder, `createWebAutomationRecordingEvent`, makes for that click, and it
  names exactly one click in the recording;
- `metadata.explainedBy`, the click's `sequence`. The content script restarts
  that counter in every document, so two clicks in one recording can share it;
- a URL cut to origin and path. The query and fragment, where a session token
  or a one-time code would ride, are dropped, and a URL with no origin is not
  recorded.

The landing carries no input id. The domain maps it to no input, so it never
executes, and it is not counted as a recorded action. It is also sent as
evidence. Core stores it as a domain event on the recording's timeline, where
the recording mapper finds it beside the click it names
([A Click's Landing](#a-clicks-landing)).

Stop is one synchronous, single-flight lifecycle boundary. The first Stop
caller installs the shared operation and decides whether Core is notified;
crossing callers receive that same promise and teardown runs once. From that
boundary, ordinary content, tab, command-confirmation, and fresh-navigation
events are no longer admitted.

Before the recorder becomes idle or sends `client.stop_recording`, it drains
the current navigation generation: pending 250 ms callbacks run immediately,
callbacks already sending are awaited, and same-generation work exposed while
they settle is drained too. Only callbacks admitted before Stop may use the
internal navigation-admission path. A send failure remains the primary error,
but does not prevent the matching Stop attempt. A later recording advances
the generation only after this drain, so old callbacks cannot enter or fail
the new recording.

When Stop crosses a start Core has already accepted, ordinary events remain
fenced, but that start's one initial `browser.tab` marker is admitted and
awaited before teardown. Its Stop timestamp is then taken after the marker,
so Core sees one ordered start marker followed by one close.

The background worker also records a tab change as an action
([`background/connection/tab-recorder.ts`](../../apps/extension/src/background/connection/tab-recorder.ts)).
`active-page.ts` hands it each tab Chrome activates or updates, and each tab
Chrome removes. The rules are these:
- **A switch** is recorded when a page a recording can see comes to the front
  and is not the page the recording is already in. The first page a recording
  sees in front is where it already is, so it is no switch. The `browser.tab`
  event carries:
  - `tab: { operation: "switch", urlPath }`, the pathname alone;
  - a `url` cut to origin and path;
  - the page's title;
  - the id of the tab switched to, so evidence is read from that page.
- **A new tab with no page yet**, whose URL is empty or `about:blank`, is
  waited for. The switch is recorded when the tab's first URL commits, if that
  happens within 10 s. A later commit records no switch, but the recorder
  follows the tab.
- **A close** is recorded only for the tab the recording is in, because replay
  closes the tab it is driving. Its event carries `tab: { operation: "close" }`
  and the tab's last origin and path. It carries no tab id, since no page is
  left to snapshot.
- **Never recorded:** passing through a page a recording cannot see, such as a
  browser page, the extension's own control page or a web store; and a tab
  change made while FluxIQ is running a command. That change enters the
  recording once, as the command's runtime confirmation.

A tab event goes through the same intake as a click, so it is sent once with its
input id and counted once. The recording-start marker is a `browser.tab` event
too. It carries no `tab`, which is what keeps it evidence.

A recording begins with a handshake
([`background/connection/recording-start/handshake.ts`](../../apps/extension/src/background/connection/recording-start/handshake.ts)).
A `client.start_recording` waits 750 ms for FluxIQ to answer, and FluxIQ accepts
with `server.start_recording`. On silence the recorder starts locally, so no user
action is lost, but never before that attempt's send has settled:
- **The window measures the user's wait.** It opens before the send, not after
  it. The send first looks the project up from FluxIQ over HTTP, for at most
  1,500 ms (`RECORDING_START_PROJECT_LOOKUP_BOUND_MS`), then goes on without one.
- **An elapsed window waits for the send.** An event recorded while the start is
  unsent would reach FluxIQ ahead of it, and nothing on FluxIQ's side could put
  it back. So nothing recorded reaches FluxIQ ahead of its start.
- **A late answer still counts.** One that arrives after the window has elapsed,
  but before the send has settled, still decides the start.
- **Each retry waits for its own send,** not an earlier attempt's, and gets a
  fresh window.
- **A send that never settles never falls back.** The start stays pending until
  it is cancelled, and pressing Record again only says it is starting.
  Disconnecting cancels it.

Stop owns starts which have not reached the public `recording` state too. A UI
preflight that has not claimed the handshake is cancelled locally after each
await and sends neither a false Start nor a false Stop. Once a handshake
identity exists, Stop synchronously cancels its timers and fallback, drains
the current send — including a detached retry — and then sends at most one
matching `client.stop_recording` when notification was requested. A send
rejection belongs to the cancelled start and does not strand or reject local
teardown. A late acceptance of that stopped identity is ignored.

If a server acceptance or local fallback already owns `starting`, Stop waits
for that exact start to finish its sole initial marker and then tears it down
once. Stop does not resolve while any pre-boundary continuation can later
activate the recorder.

A recording starts once
([`background/connection/active-recording/active-recording.ts`](../../apps/extension/src/background/connection/active-recording/active-recording.ts)).
Every way into one, a local start or a `server.start_recording`, goes through
`beginOnce`. A start is marked the moment it is decided, and another that arrives
meanwhile waits for it. `beginAccepted` first reads which recording a
`server.start_recording` names:
- **The pending start.** The handshake is cancelled, so the window never fires
  and the recording starts once.
- **A local start still under way.** It waits for that start, then only links
  the project FluxIQ named. The local start's missing project never overwrites
  it.
- **The recording already running,** whether the acknowledgement is late or
  repeated. It only links the project.
- **Another recording,** while a start is pending or under way, or a recording
  is running. It is ignored.
- **The recording this client last stopped.** It is ignored: it crossed that
  Stop on the wire, and restarting would record into a recording FluxIQ has
  closed.
- **Nothing of this client's own,** with no start pending or under way and no
  recording running. It is FluxIQ's own start, asked for from the web panel,
  and it begins.

A Start arriving after Stop's boundary captures that Stop and waits for its
teardown, whether the Stop fulfills or rejects, before rechecking lifecycle
owners. When Stop cancels an older UI preparation A, it detaches A from the
public UI single-flight slot while retaining A's promise for its own drain. A
later press B therefore owns a distinct request and waits one-way behind Stop;
A's identity-checked settlement cannot clear B. After Stop settles, UI and
server starts arbitrate at one final no-await gate: the first pending handshake
or `starting` owner wins, and the loser sends no competing Start.

FluxIQ Core keeps the same order on its side, in its Automation Studio client
gateway bridge (Core's
`packages/fluxiq/src/runtime/recording/client-gateway/bridge.ts`):
- a client's later messages wait for its start to settle, so they meet the
  recording it opens, or its refusal;
- a message the client sent before the start never lands in that recording;
- the acknowledgement is sent only once the recording is open, and never to a
  client that has already sent Stop for it.

A refusal is an answer, so it cancels the acceptance window — and it is
classified rather than treated as a connection failure. `classifyRecordingStartRefusal`
([`background/connection/recording-start/refusal.ts`](../../apps/extension/src/background/connection/recording-start/refusal.ts))
reads Core's `server.error` and separates three cases that arrive under two
wire codes:

- `recording.project_required` **with** an `activeProjectId` in the metadata —
  a project is open and its Automation Studio context has merely gone stale.
  Transient, so the handshake re-sends the same start after 400 ms, 1.2 s and
  2.4 s before giving up.
- `recording.project_required` with no active project — nobody has chosen one.
  Persistent; retrying would only hide the message that asks the operator to.
- `recording.project_context_mismatch` — Core has a fresh project and it is
  not the one that was asked for. Persistent for the same reason.

A refusal the handshake has stopped fighting becomes a `recordingBlock` on the
status: a title, what to do about it, and how many retries were spent. The
socket is left alone throughout, because a refused recording is scoped to the
recording and not to a session that is working.

Recording sessions start with a FluxIQ `StateSnapshot` rather than an empty
state object. DOM snapshots are converted into compact, factual state paths
under the `web` namespace, including page URL/title, viewport bounds, scroll
position, focused target, selected text, and a capped set of interactive
elements.

The browser capture lists every rendered element in composed document order,
across open shadow roots and every responding frame, with no count cap,
ranking, text cut or attribute allowlist (`content/rendered-elements.ts`,
`dom-snapshot.ts`, `describe-element.ts`). Nameless, transparent, small and
`aria-hidden` elements remain represented when rendered. Repetition,
front-layer and lead-statement facts annotate elements rather than reorder
them. Each described element carries `nodeToken`, a serial its content script
gives the element the first time a snapshot describes it and keeps for the
document's life (a `WeakMap`, `dom-snapshot.ts`): a counter, never page
content, meaningless across documents and frames. The domain reads it so a
layer's handle names only the layer it was given to within one document
(`domain/.../stable-handles.ts`, t897). Hidden/non-rendered subtrees and the extension's own UI are excluded.
The separate stored-state projection still selects at most 1,500 useful
elements for recording state paths; it does not bound the model's packet.
Its omission flags are in [page evidence](page-evidence.md#the-four-caps).
The model receives the complete screened packet, bounded only by Core's
1,000,000-token request window; an oversized request is refused before sending.

Beside the elements, a snapshot carries page-level evidence: the dialogs in
front of the page, what is painted over its controls, whether it is still
loading, its landmarks, its repeating structures, its forms, and how it was
navigated to. The wire contract for all of it is
[`domain/src/page-evidence/`](../../domain/src/page-evidence/types.ts), and
the background worker merges one capture per frame into a single tab snapshot
— see [page evidence](page-evidence.md).

Sensitive values are withheld at capture, unconditionally. A password input,
a one-time code, a card field, or anything marked `data-sensitive` yields no
value to an element descriptor, to a recorded event, to the page selection, or
to a runtime confirmation; only value *presence* travels, as the descriptor's
`hasValue`. The `captureInputValues` setting
([`shared/browser.ts`](../../apps/extension/src/shared/browser.ts)), which
defaults to on and reaches the content script with every recording message
after Core's recording-capture policy has clamped it (see
[recording-capture policy](#recording-capture-policy)), is
a preference about ordinary controls — turning it on cannot re-enable a
sensitive value, and turning it off is not what protects one. The rule is one
function in `domain/src/sensitivity/`, re-exported for the extension by
[`shared/sensitive-field.ts`](../../apps/extension/src/shared/sensitive-field.ts)
and asked again by every domain reader. Where it is asked, what the wire
guards cover, and what they are not a boundary against are in
[sensitive values](sensitive-values.md).

A file input yields no value either, sensitive or not, and whatever
`captureInputValues` says, because its value is the chosen file's local name.
`readElementValue`
([`content/describe-element.ts`](../../apps/extension/src/content/describe-element.ts))
returns nothing for one. Its descriptor carries `inputType: "file"` and
`hasValue`, and its `input` and `change` events carry no `inputValue`. The
domain replays the choice as an upload that asks for its files at run time
([web capabilities](web-capabilities.md#recorded-actions)).

Primary user actions are not sent as a separate message type. Each one that
maps to a registered action input goes out as a `client.recording_event`
whose `metadata.inputId` names that input, and FluxIQ's gateway bridge
records an event carrying a registered input ID as that input. That is how
Automation Studio timelines distinguish operator actions from passive state
observations. Raw snapshots and state updates remain available as recording
observations through the client gateway bridge.

A recorded event's payload is `RecordingEventPayload`
([`shared/protocol.ts`](../../apps/extension/src/shared/protocol.ts)), which the
domain's `createWebAutomationRecordingEvent`
([`domain/src/client/gateway-mapping.ts`](../../domain/src/client/gateway-mapping.ts))
turns into the gateway event. A tab switch or close carries one field more,
`tab`. Reduced to the two fields that decide it, a switch reads:

```json
{ "kind": "browser.tab", "tab": { "operation": "switch", "urlPath": "/orders/details" } }
```

`tab` is the domain's `WebAutomationRecordedTab`,
`{ operation: "switch" | "close"; urlPath?: string }`, which the extension
imports rather than copies. A close carries no `urlPath`. A `browser.tab` event
is stored as `web.tab.state_changed`. The builder copies only `operation` and
`urlPath` into the stored `tab`, so a tab id or a full URL a caller adds to `tab`
never reaches the recording. The event's own `url` is a separate field: a tab
event the recorder sends cuts it to origin and path, and a runtime confirmation
sets it from the action result as it is.

A succeeded runtime action is confirmed on the same message: a
`client.recording_event` carrying `metadata.inputId` and
`metadata.runtimeConfirmation: true`, sent after its `client.action_result`. A
tab confirmation carries `tab` in the shape above. Which verbs confirm, and what
each carries, is in
[web capabilities](web-capabilities.md#recorder-trust-and-runtime-confirmations).

When a recorded action has an element, the background process derives
`visualTarget` with the same state ID algorithm used by snapshot conversion.
Executed action results do the same using the element actually resolved in the
page, so editor playback can highlight what the browser interacted with.

The side panel recordings tab reads saved summaries from FluxIQ Core:

```text
GET /api/recordings?page=1&pageSize=10
```

The extension includes the paired client token as a bearer token when one is
available.

The extension keeps only transient recorder UI state for the active browser
session. It does not persist canonical recordings locally.

## Defining An Extraction

Link fields return their resolved raw href unless explicitly marked
`identity: "tracking-free"`. That identity mode removes only recognized
tracking query keys, preserving unknown and meaningful parameters, their
remaining bytes and order, and fragments. A Flow dispatch adds the mode only
to a link helper that its authored schema excludes, its explicit dedupe uses,
and its displayed columns omit. Requested URL columns and raw `href`
attribute reads retain their values; excluding a field from the read itself
still prevents reading it.

Field discovery samples a bounded set of items, then compares candidate paths
against the complete observed run. A narrower path that adds ancestor classes
is omitted only when a shared path retains a common ancestor class, has the
same leaf and reading semantics, resolves to the identical element on every
overlapping item, and covers additional items. Selection styling therefore
cannot add a redundant partial copy of a shared column. Distinct subtype
leaves, optional marks, ambiguous resolutions, sensitive exclusions and
accessible-name behavior remain separate; no class names or text values are
interpreted as selection state (`content/extraction/path-equivalence/`).

A list extraction's text or table-column field containing a visible unexpanded
text-disclosure button would refuse the read with `incomplete_text`, so the
reader presses each such row's own disclosure control itself, by default; a read
that says `discloseText: false` inside `extractList` presses nothing and is
refused as every read was before t752. The reader presses on exactly the rows the
check below would refuse -- every row the read keeps, and a rejected row only
where a condition that rejected it judged collapsed text, which is then judged
again on the whole text -- and reads the row again
(`content/extraction/text-disclosure/read-disclosing.ts`). Only the control the
refusal found inside the field it read is pressed, once, and never one outside
the row, a link with a target (or anything inside one), or a form's submit
button (`text-disclosure/press-disclosure.ts`). A press is given up to 2 s, or
less where the read's deadline is nearer, to open the text: the control leaves
the row, says it is expanded, hides, or stops reading as a disclosure. A kept row
still cut after its press, or whose control is one never pressed, refuses the
read with `incomplete_text`; its repair is to leave that field out, or narrow the
conditions so that row is not kept, never a click step or repeat
(`incompleteTextNext`, `domain/src/runtime/llm-evidence/rejection-next/next-sentence.ts`;
Core's builder note on a judge's add-this-field advice says the same,
`flow-bootstrap/subflow-candidate/disclosure-advice.ts`). The read's outcome counts
the rows it pressed as `disclosedRows`, sent once it pressed any, a count the
domain's summary declares and copies (`domain/src/actions/extraction/summary.ts`).
The catalog grammar says the read opens each kept row's own collapsed text itself
and that `discloseText: false` stops it, and its example declares the default
`true` (`output-nodes/extract-list/catalog-text.ts`). `discloseText` stays on a Flow's
one-page request (`output-nodes/extract-list/one-page-read.ts`), since it is
about this read's rows rather than the collection. Until t752 (2026-10-20) the
repair was a second Flow shape around the read -- a row-context read, an
optional row-bound press repeated over it, then the full read -- which failed in
three social reruns in three ways, the last because its context read had no
conditions and pressed every row a model step at a time. t752's unit C made the
press the opt-in `discloseText: true`; its unit C2 made it the default, because a
kept collapsed row always failed, so no read that passed before reads differently,
and the refused read and its retries (about 48 s each, 4.8 minutes of one round-5
build) are gone. The domain recognizes
only the closed `incomplete_text:` prefix on OUTPUT_NOT_OBSERVED and returns a
closed incomplete-text reason with generic recovery. Arbitrary failure
text, field names and page values are not forwarded in that detail.
Passive discovery, and a list read with `discloseText: false`, never press the control.
Plain
prose, unrelated controls, and expanded or hidden controls do not establish an
incomplete field. A typed refusal propagates through the whole list, so the
runtime cannot store a partial field while reporting complete extraction.
Executable list filters request the same completeness check, on the rows
described below. Passive field
sampling and inference retain visible previews, allowing discovery of the
list and its expansion controls. Scalar extraction uses its separate reader;
this list-specific guard does not establish completeness for scalar reads.

**Disclosure is checked only on rows the read keeps (t743).** With a `where`,
`content/extraction/list-reader.ts` reads each item's text as `"visible"`,
judges the conditions, and only then asserts disclosure (`assertDisclosed`,
re-reading only the text and column fields as `"complete"`): on a kept item for
every such field, and on a rejected item only for the fields its rejecting
conditions name, refusing it only when that rejection was judged on partial
text. Conditions that read their own value judge visible text the same way
(`content/extraction/item-filter.ts`): a kept item checks every such
read-condition, a rejected one only those that rejected it. So one collapsed
item that a different condition drops no longer refuses the whole read. With no
`where`, items are still read `"complete"` in one pass, and attribute reads are
never re-read. A scroll-mode read's has-unread-item key uses `"visible"`, since
it only compares content.

While a recording is running, the user picks one example item on the page — a
product card, a table row — and FluxIQ records an extraction of the whole list it
belongs to. Three parts share the work, and one file,
[`shared/extraction-messages.ts`](../../apps/extension/src/shared/extraction-messages.ts),
is the message contract between them:

- **the page** ([`content/picker/`](../../apps/extension/src/content/picker/index.ts)):
  the overlay, the pick, the confirmation preview, and the `data.extract` event
  the recorder emits;
- **the worker** ([`background/extraction/`](../../apps/extension/src/background/extraction/index.ts)):
  the session, who may drive it, the confirm path, and the one read;
- **the panel** ([`panel/extraction/`](../../apps/extension/src/panel/extraction/index.ts)):
  where columns are renamed, removed or excluded. The Chrome side panel and the
  Firefox popup are the same module, so this is one flow in both browsers.

The entry point is enabled only while the extension is connected and a recording
is running on a page it can drive, because an extraction is recorded into a
recording. The feature needed no new manifest permission: the picker runs in the
content script the recorder is already in.

### The Pick Is Not An Action

The picker's listeners are on `window` in the capture phase. The recorder's are
on `document` in the capture phase
([`content/dom-events.ts`](../../apps/extension/src/content/dom-events.ts)), and
the DOM's capture path runs window first, so the picker's
`stopImmediatePropagation()` runs before the recorder's listener does and the
press that chose the list is not also recorded as a click on it.
`preventDefault()` is the other half: without it the press activates what it
landed on, so picking a product name follows its link and leaves the page the
proposal describes. Both are needed, and neither substitutes for the other.

The whole press sequence is swallowed, not just its first event
([`content/picker/session.ts`](../../apps/extension/src/content/picker/session.ts)).
A browser sends `pointerdown`, `mousedown`, `pointerup`, `mouseup` and `click`
for one press, and `contextmenu` or `auxclick` for the other buttons. The pick is
taken on `pointerdown`, and the listeners stay up draining the rest until the
sequence ends at `click` or `auxclick`, with a 10 s backstop so a sequence that
never ends cannot leave the page unable to be clicked. Tearing them down on the
press would let the tail of that same press through to the recorder, which is the
bug the arrangement exists to prevent. Escape cancels the pick and is swallowed
likewise, so it is not recorded as a key the page was sent.

**That ordering is observed, not assumed.** It is a claim about the DOM's capture
path, and a claim of that kind is exactly what stops being true without anything
failing.
`apps/extension/e2e/content/tests/extraction/tests/extraction-picker.spec.ts`
runs the picker in real Chromium: a trusted click on a product link must leave
the recording holding no `dom.click`, the page must not navigate, and the overlay
going up and coming down must produce no `dom.mutation`, and a second row proves
that Escape hands the page back, since the same click then follows the link. The
two rules those rows rest on were each proved by mutating the source and watching
the row fail: registering the listeners on `document` records the pick as a
second `dom.click`, and removing the recorder's overlay filter counts the
highlight as a page change. Both mutations were reverted and the suite re-run
green.

The overlay is extension UI inside someone else's page, and three properties keep
it out of the page's way
([`content/picker/overlay.ts`](../../apps/extension/src/content/picker/overlay.ts)):

- **it takes no pointer event.** The host is `pointer-events: none`, so every
  press and move reaches the page element underneath and the picker reads the
  real target rather than its own highlight;
- **it is not part of the page.** Everything visible lives in a shadow root, so
  no page stylesheet reaches it and it adds no class or id a page could collide
  with. Styles are set through the CSSOM, because a page with a `style-src`
  policy blocks an inline `style` attribute and a `<style>` element alike, and
  nothing uses `innerHTML`, which a page requiring Trusted Types makes throw;
- **it is not a page change.** The host carries `data-fluxiq-picker`, which
  `isExtensionUiNode`
  ([`content/picker-host.ts`](../../apps/extension/src/content/picker-host.ts))
  tests for, together with the activity overlay's `data-fluxiq-activity`, and
  the recorder's mutation counter skips — the host arriving and
  leaving, and anything the overlay does inside itself.

### What Crosses The Channel

**A proposal carries selectors, names and counts only**, never a value read from
the page. It crosses a message channel and is shown before the user has decided
anything, including which columns hold something private, so it has to be safe to
show whatever the page happens to hold. That is why a proposed field's spec
cannot carry an element fingerprint at all
([`domain/src/extraction/proposal.ts`](../../domain/src/extraction/proposal.ts)):
the one fingerprint normalizer records an element's text, value and link target.
A *recorded* definition may carry one, because by then the user has seen the
columns and chosen which to exclude. A label is a test id, a column header, an
attribute name, or the item's own tag and position; text read inside an item is
never a label.

**A refusal names a reason from a fixed vocabulary** rather than quoting page
content. A pick is refused as `target_not_found` or `no_repeating_run`, a content
message as `not_picking`, `unreadable_request`, `not_recording` or
`invalid_definition`, and a `value` pick as `value_form_unsupported`, which is the
one word here about FluxIQ rather than about the page. `unreadable_request` is
what the worker is told when a field resolved to a sensitive control — not which
field, and not what it held.

**The confirmation preview is the one extraction payload that carries page
values.** At most 20 rows are read for the panel to show while the user chooses
columns. They travel from the frame to the extension's own UI and nowhere else:
never recorded, never stored, never exported, and never written to
`chrome.storage`. The read is of the page as it stands, with no pagination, so
the user confirms against the page they picked on, and its minimum is 0 because
an empty preview is a fact to show rather than a failure.

### An Excluded Column Is Never Read

Excluding a column is not masking it afterwards. The column is absent from the
request, so no value of it is ever read: none reaches the preview, the records,
the dataset, an export, or Core's saved run trace. The rule is enforced at three
points rather than one, because a single point is one refactor away from becoming
a filter over rows already read:

- **inference pre-selects it.** A field whose element is, or sits inside, a
  sensitive control is proposed `handling: "exclude"` and can be proposed nothing
  else (`content/extraction/infer-fields.ts`). The user may change it in the
  picker, which is where that decision belongs;
- **the preview is re-read, not filtered.** An edit changes which columns the
  panel may show; the panel sends that set with `fluxiq.getExtractionSession`,
  the worker's stored rows no longer match it, and the page is asked for a fresh
  read that does not name the excluded column
  (`background/extraction/control.ts`). The panel drops the values from its own
  copy in the same turn, so neither half is left holding them, and un-excluding
  brings nothing back, because there is nothing left to bring;
- **the page drops it before reading.** `normalizeExtractField`
  (`content/extraction/field-spec.ts`) answers `undefined` for an excluded field,
  so nothing on the page is read for it.

The background store erases earlier rows as soon as a narrower or empty preview
selection arrives. Empty selection sends no page read. Only the current session,
proposal and preview operation may commit rows or clear a failed read; identical
pending selections share one read. Replies copy at most twenty rows and retain
only the proposal keys their caller requested. Deleted or replaced sessions do
not publish captured replies. These are preview lifecycle safeguards; session
binding and receiver mutation ownership are separate contracts.

What *is* recorded is the exclusion itself: the field stays in the recorded
request as `handling: "exclude"`, and Core's record schema declares it the same
way. That is the record of a decision the user made — drop it, and the next field
detection proposes the column again and the user excludes their card-number
column a second time. Core then copies captured rows by allowlist, so an excluded
field's value reaches neither the values map, nor a later node's inputs, nor the
saved trace. What the guarantee covers, and what it does not, is in
[sensitive values](sensitive-values.md).

### Who May Drive It

Every message in `EXTRACTION_RUNTIME_MESSAGES` is accepted from the extension's
own side panel or popup and from nothing else. `isControlPage`
([`background/control-page.ts`](../../apps/extension/src/background/control-page.ts))
asks three things, and all three matter: the sender is this extension, because
another extension may send to this one and its messages arrive the same way; the
sender has a URL at all, because `undefined === undefined` would otherwise pass
an absent one as a match; and the URL is **exactly** `sidepanel/index.html` or
`popup/index.html` as `chrome.runtime.getURL` spells it. Not a prefix and not an
origin: every page this extension serves shares one origin, so an origin test
would accept any of them, and a prefix test would accept `popup/index.html.evil`.
The same predicate gates scripted navigation, and it lives in one file because it
was briefly written twice — two copies of a check like this is how a hole appears
later, when someone tightens one of them and nothing fails.

`fluxiq.test.defineExtraction`, the seam the Testing Lab drives a read through
without a human pick, is the sharpest case: it runs an extraction and answers
with the records, so a page under test that could send it would be able to drive
FluxIQ's own reader and read the page back out of it. It is refused like the
rest, and `background/tests/extraction-control.test.ts` proves the refusal — from
a page sender, from another extension, and from an extension URL that is not one
of the two control pages.

The pick itself is the one message that comes from a content script by
definition, and it is checked no less strictly: it is accepted only from frame 0
of the very tab the session was opened against, so neither another page nor a
child frame of the page under test can fill a session the user opened elsewhere.

### The Session

A session lives in the worker's memory and nowhere else
([`background/extraction/session-store.ts`](../../apps/extension/src/background/extraction/session-store.ts)):
one per tab, replaced by the next pick on that tab, and dropped when the tab
closes or its top frame navigates away, since both leave the page the proposal's
selectors were written against. Nothing is written to `chrome.storage`, because a
session holds a preview, and a durable preview is exactly the artefact an
excluded column must never reach. A service worker torn down loses the session
and the panel starts the pick again; that is the intended trade.

The panel owns no truth about the pick. It reads the session back on mount and on
a timer while the user is still choosing an item, because in Firefox the popup is
destroyed the moment the user clicks the page, so a panel that remembered its own
pick would have nothing to remember. The Chrome side panel, which is never
destroyed, takes the same path.

A pick that proposed nothing leaves the session open carrying the word that says
why, and the worker puts the overlay back up. The frame closes its own overlay on
every press and forgets its own session when the press finishes, so without that
re-arm the panel would say "pick another item" over a page that could no longer
be picked in, and the only way out would be Cancel.

### Confirm: Record First, Then Read

Confirm is refused outside a recording, because a definition nothing keeps is a
silent no-op to the person who just confirmed it. Then the recording comes first
and the read second
([`background/extraction/confirm.ts`](../../apps/extension/src/background/extraction/confirm.ts)).
The recorded `data.extract` is what a Flow is later built from and it must land
whether or not the read succeeds: a list that came up short of its minimum is a
failed read of an extraction the user really did define, and recording after the
read would lose the definition every such time.

Nothing the read returns is stored. The records go back to the caller in the
reply and are held nowhere else — not in the session, which drops its preview
when the extraction is recorded, not in `chrome.storage`, and not in the recorded
event, which carries the definition and counts alone.

Two rules keep the worker honest about what it runs:

- **the definition is the domain's, rebuilt.** `runnableExtractListRequest`
  (`background/extraction/definition.ts`) puts the finished definition through
  `webAutomationRecordedAction`, the one reader that decides whether a recorded
  extraction becomes an executable node, and runs the request that reader
  rebuilt. A definition the domain refuses is neither recorded nor run, so the
  worker cannot run a read the replayed Flow would not;
- **the timeout is the domain's number.** The budget is
  `webAutomationExtractListTimeoutMs`
  ([`domain/src/actions/extraction/request.ts`](../../domain/src/actions/extraction/request.ts)),
  imported rather than restated, so the worker's budget and the recorded node's
  declared budget are one number. It is the per-page wait times the pages the
  request may follow, and a picked definition follows none: the read covers the
  current page only.

**The pick records one page.** The panel offers no switch for reading every
page. Where the proposal found a pager it says "Current page only. The list goes
on: a Next page step after this one reads the pages that follow", and otherwise
that FluxIQ found no link to more pages
([`panel/extraction/panel.ts`](../../apps/extension/src/panel/extraction/panel.ts)).
The confirm payload carries no `paginate` member
([`panel/extraction/confirm-payload.ts`](../../apps/extension/src/panel/extraction/confirm-payload.ts)).
A Flow reaches a later page with a Next page step (`web.dom.next_page`) and a
repeat on the read; recording that loop from a person's own Next press is not
built, and the recorder records such a press as an ordinary click. A recorded
definition that still carries a multi-page `paginate` is refused at dispatch
with `web.extract_list.paginate_retired`; a one-page one is dropped.

### What The Recording Holds

The frame records the extraction, not the worker, because the frame is where the
recording is sequenced: `data.extract` is an executable kind, so a pending
mutation batch is flushed ahead of it and the event lands after the changes that
preceded it and before whatever follows, exactly as a click does. An event
injected from the worker would have no place in that order.

The event carries the definition and nothing else. No element descriptor is
attached, although the recorder's other kinds carry one: a descriptor holds the
element's text, and the element a list extraction was defined on is the list, so
its text is the records. The definition is checked for shape in the frame and
then rebuilt field by field by `webAutomationRecordedExtraction`
([`domain/src/actions/extraction/recorded-definition.ts`](../../domain/src/actions/extraction/recorded-definition.ts))
when the gateway event is built, so what is stored is selectors, field keys,
labels, counts, and the dataset's own id and name. An unknown key a producer put
beside the definition is never copied — refusing it would make a stray key break
recording, while copying it would be the leak. Every field key is checked against
the domain's key rule and the dataset id against Core's, so a definition that is
recorded cannot make Core refuse the whole candidate at approval. The activity
log is told the form, the number of columns and the item count, and no more.

A recorded extraction maps to one input, and only a list definition does:

| Input | Output |
| --- | --- |
| `web.user.data_extraction_defined` | `web.dom.extract_list` |

A single value has no input. The worker refuses to start a `value` pick and
refuses one that arrives anyway, because a value extraction needs an element
target that the picker's recorded event deliberately does not attach; accepted,
it would be stored as passive evidence and never become the `web.dom.extract`
node the user thinks they defined, and refusing at the pick is the only way they
find that out. An input was registered for it once, mapping to `web.dom.extract`.
Nothing could reach it, so it named a capability the product does not have, and
it was removed; the domain still reads a value definition, which stays evidence,
and registering the input again is one row when the picker can record one. A
definition `webAutomationRecordedExtraction` refuses stays evidence too, rather
than becoming an extraction that reads something other than what was picked.

Every extraction reads one document: the frame the action is delivered to. The
request names no frame — a frame is addressed on the command, exactly as it is
for a click, and `browserFrameId` and `browserFrameUrlPath` travel on a recorded
node's parameters — and a request that names one is refused rather than read
against another document. The picker takes a pick from the top frame alone, and
the confirm path dispatches with `frameId: 0`, so no extraction defined today
names a child frame.

## Recording Proposals

When Core turns a recording into a proposal, it shows the web recording mapper,
`mapWebRecordingObservation`
([`domain/src/web-panel-host.ts`](../../domain/src/web-panel-host.ts)), each
timeline entry together with every entry after it (`following`). Besides
the node each recorded action maps to, the mapper reads `following` for two
things: the page a click landed on, and a page change just before a click.

Core hands the mapper the same entries through the whole recording, and each
call's `following` is the rest of the one list. So the mapper reads the list
once, at its first call, and each later call finds its entry's place in that
reading
(`domain/src/recording/proposals/mapper-timeline.ts` (retired in environment cutover)):
each entry is converted once, every click's landing is found in one walk of the
entries, and every late-target wait in another. A recording of any length is
read once. A call whose `following` is not the rest of an earlier reading (an
observation mapped by itself, a caller's own list) is read from its own
observation on.

### A Click's Landing

A recorded click proposes the page it landed on as its expected state, built in
`domain/src/runtime/expectation/click-landing.ts` (retired in environment cutover).
The mapper looks in `following` for explained landings that name the click, and
takes the **last** one, since a client redirect can commit twice. The claim it
adds is exactly:

```json
{ "conditions": [{ "assert": { "kind": "url", "expected": "/the/landing/path" } }], "mode": "all", "timeoutMs": 5000 }
```

It holds a path only, never an origin, query, fragment, selector, text or
value. The URL assert judges it as a substring of the page's address, so it
still holds when a run serves the same pages from another origin. How a
landing names its click depends on how the click was recorded:

- **As Core's `action` entry.** This is how a live click is recorded, because
  the extension sends a click with its action input id. Core's IO recorder
  keeps the recording event's own id on that entry as `metadata.eventId`. A
  landing names the entry only when its `explainedByEventId` equals that stored
  id, verbatim and non-blank. The entry holds neither the click's sequence nor
  its page URL, so it is never named by sequence. For a linked entry, the
  mapper returns the candidate Core's own fallback
  (`recordingActionEntryCandidate`) would propose, with the claim added. The
  output, parameters, source input, confirmation, confidence `0.95` and label
  `Web Dom Click` are all the fallback's.
- **As a click domain event** (`web.element.clicked`). A landing names the
  click when its `explainedByEventId` equals the id the domain's builder
  rebuilds from the click's `payload.sequence` and timestamp. A landing with no
  event id names the nearest preceding click in the same tab whose sequence
  equals `explainedBy`. That rule reads each side's tab from
  `metadata.sourceId`. Core keeps a domain-event entry's `sourceId` as a
  top-level field, which a recording mapper is not shown, and every landing this
  extension sends carries the event id, so the rule serves only a client that
  puts `sourceId` in both events' metadata. The claim is added to the mapper's
  own click candidate,
  and none is made when the landing's path is the click page's own path.

Every click that no landing names keeps the candidate it had without this
feature:
- an `action` entry that no landing names maps to `null`, and so does one
  that is not a click or that Core marks `policyEligible: false`, so Core's
  own fallback candidate stands for each;
- a click domain event that no landing names gets the mapper's click candidate
  with no expected state.

No claim is made for a landing on `/`, or for one whose URL has no readable
path. The landing itself proposes nothing.

When a proposal is appended to a Flow, the claim becomes the recorded node's
`parameterValues.expectedState`. After that node's action succeeds, Core asks
the host to evaluate it. The domain's expectation evaluator then sends it to
the page as a `web.dom.assert`. So a replayed click that lands anywhere else
fails, instead of passing because nothing threw. [Action Surface](#action-surface)
describes how that failure is named on a sign-in gate.

### A Wait Before A Late Target

A recording that saw the page add something just before a click proposes waiting
for that click's target first. A replay that reaches the click before the page
has added its target then waits for it, rather than failing to find it. The rule
is `webAutomationLateTargetWaits`
(`domain/src/recording/proposals/late-target-wait.ts` (retired in environment cutover)).

It starts from a `dom.mutation` batch that added at least one node. Core hands the
mapper that batch as an `input.event` observation whose payload is
`{ latestEvidence }`. The batch's document is its URL without the fragment. A
batch that only removed nodes, or changed attributes or text, proposes nothing.

The first executable entry in `following` decides. A Core `action` entry is read
by its output id, and any other entry through `webAutomationRecordedAction`.
Evidence before it is skipped. A wait is proposed only when all of these hold:
- the entry is a `web.dom.click` with a non-empty selector;
- the click is in the top document. The wait names no frame, so it would run
  there, and a click recorded in a child frame proposes nothing;
- the click's own URL, when it carries one, is the batch's document apart from
  the fragment. An `action` entry carries no URL;
- no evidence skipped on the way names another URL, which would mean the page
  changed between the addition and the click.

Nothing is proposed when the next executable entry is anything else, even if a
click comes after it, or when no executable entry follows within `following`.

The proposal is a `web.dom.wait_for_selector` for the click's selector, with the
condition `present`, confidence `0.9` and label `Wait for element`. It carries no
`sourceInputIds` and no `expectedConfirmation`: Core refuses a source input that
is not action-role, and a wait has no echo to confirm. The rule does not check
that the added node is the click's target, so any addition before the click
proposes the wait.

The wait comes from the batch's own entry, never the click's. In
`mapWebRecordingObservation` it is tried only for an observation that no action
maps from. A candidate returned for a click's `action` entry would replace Core's
fallback click. So the click keeps the candidate it has without this rule, and
the proposal reads wait, then click.

The rule depends on the order the two entries are stored in:
- the recorder sends a pending batch before any executable event
  ([Recording Evidence](#recording-evidence));
- Core stores one client's recording messages in the order it received them,
  although its WebSocket host handles one socket's frames concurrently (Core's
  `packages/fluxiq/src/runtime/recording/client-gateway/client-recording-write-order.ts`).

Without both, the click could be stored before the addition that revealed it, and
no wait would be proposed. `domain/src/tests/core-gateway-recording-order.test.ts`
pins this end to end. It sends the eight messages of a live `delayed-ui`
recording through Core's own client gateway, concurrently, and requires the
proposal click, wait, click. The rule's own cases are in
`domain/src/recording/proposals/tests/late-target-wait.test.ts`.

### An Extraction's Dataset And Budget

A recorded extraction's candidate (`extractionCandidate` in
[`domain/src/web-panel-host.ts`](../../domain/src/web-panel-host.ts)) differs
from every other action's in three ways:

- **it carries no `expectedConfirmation`.** Core waits for the confirmation input
  whenever one is set, and the extension confirms no extract action, so a
  confirmation would fail every replay after five seconds. The late-target wait
  omits it for the same reason;
- **a list carries a `recordOutput`**, which is what makes the approved node save
  its rows as a dataset: the dataset's id and name, a schema over every field the
  request declares — the excluded ones included, carrying their `handling` — and
  `writeMode: "append"`, so each pass of a Flow's page loop adds to the rows
  the earlier passes stored
  (`domain/src/recording/proposals/record-output.ts` (retired in environment cutover)).
  At run end Core processes the collected rows into the dataset's answer (each
  row kept once, then the read's declared `dedupe`, `sort` and limit), and the
  readers and exports read that answer.
  The single-value form carries none: one value is not a list of records;
- **a list carries a `timeoutMs`**, the same
  `webAutomationExtractListTimeoutMs` the picker's own run uses: one page's
  wait, since a picked read covers one page. Core otherwise sends the node's
  5,000 ms default as the command timeout, which is shorter than the page's own
  wait for a list to render.

### Stable navigation controls

Automation export controls retain their identity across status updates for the
same flow, run, dataset and format. Notice openers retain pending/error state.
When a focused control is removed, the strip selects a visible enabled neighbor
or fallback only while the extension document owns focus. Refresh never pulls
focus back from the browser page. Tab arrows and Home/End retain native roving
navigation; modified and composing key events remain unconsumed.

Explicit activation of a focused automation row opens its target, shows Chat,
then hands keyboard focus to the visible enabled composer or selected Chat tab.
Latest Back similarly chooses the composer or the labelled Chat container. These
handoffs require the activating control to own focus in the visible active
extension document. Passive status updates, reconnects and late replies do not
claim focus. Local DOM/event tests cover the ownership rules; live browser and
assistive-technology behavior remain unverified.

Names from the refreshed automation list synchronize the open same-flow Chat
context, placeholder and strip labels through a metadata update. This preserves
conversation generation, history, draft selection and reading position, and does
not request detail or claim focus. A flow absent from a confirmed current list
keeps its conversation and remembered name with disabled Run and current-list
unavailability feedback. Loading, offline and failed reads do not imply deletion.

### Page readiness and the kept look

Two clocks used to sit inside every browser step (task speed lane 1, t888). Both now follow what the
page did instead of a fixed wait.

**Readiness from navigation events**
(`apps/extension/src/runtime/navigation-events/`, `automation-tab.ts` `readyFromSnapshot`,
`action-runner.ts`). The worker counts each tab's top-frame navigation events: `webNavigation`
before-navigate, committed, history-state and fragment updates, and a tab replaced. A look's readiness
proof records that count, and the proof now stands across the act until the page moves, with no age
limit. A navigation event that replaces the document means a wait (`waitForTabReady`, below). Since
t893 the proof follows its document across an address the page rewrites in place (`history.pushState`,
a fragment): it records a second count, of the events that replace the top document only, and moves to
the new address when only the first count moved. The wait such a move still needs is made in the page
(`content/action-runtime/page-work/`, under "Acting without fixed waits"). `tabs.onUpdated` is not used,
because its `loading` also reports child frames. A proof left by a worker before a restart keeps the
old rule: used once, and only within 10 seconds. Firefox reports no `documentId`, so it keeps no proof
and waits as before.

**The page-change counter** (`content/page-changes/`, `shared/page-changes-message.ts`). Each frame
counts what could change a look: DOM mutations (open shadow roots included); `input`, `change`,
`scroll`, `focusin`/`focusout`, `toggle`, `load`, `error`, the end of a transition or animation and
fonts loading; and on the window `resize`, `pagehide`, `beforeunload`, `pageshow`, `popstate` and
`hashchange`. FluxIQ's own closed UI host is excluded. A frame answers the page-changes message with
its content-script copy and its count.

**The kept look** (`runtime/look-reuse/`). The worker keeps the last plain whole-tab look of each tab.
It reuses that look for the next look only when every frame answers the same script copy and count, the
navigation count is the same, and only reads were sent since. Any other action forgets the kept look, so
the look after an act is always a fresh capture, and a look the page changed under while it was being
taken is not kept. The Lab's speed section (`docs/architecture/testing-facility.md`) shows the time
the looks take in each attempt.

### Acting without fixed waits

Task speed S10 (t890, t891) replaced each fixed wait left in a step with the event that ends it.
Retries, permission gates and fingerprint matching are unchanged.

**A page is ready when it has finished moving and finished drawing itself**
(`runtime/automation-tab.ts` `waitForTabReady`, `runtime/navigation-events/`, `page-world/page-work/`,
`shared/scheduled-work-event.ts`). Two kinds of evidence decide it, and both must hold.

The browser's events say the tab has finished moving: the tab reads `complete` with no `pendingUrl`;
no top-frame navigation is in flight (it begins at `onBeforeNavigate` and ends at `onCompleted` or
`onErrorOccurred`); and, for a navigation FluxIQ drove (`updateTabUrl`, a new tab), the drive has been
heard beginning.

The page says it has finished drawing itself: its document has not changed for the quiet window
(`PAGE_QUIET_WINDOW_MS`, 100 ms), and no work is out that can still be drawing it. The page world
counts the work the page schedules for itself:
- a timer due within `PAGE_WORK_HORIZON_MS` (1 s);
- an animation frame;
- a `fetch`, until its resource-timing entry;
- an XHR, until its `loadend`.

Recurring work is never counted: a callback scheduled again once it has run, an interval once it has
fired, and whatever such a callback begins.

**Which counted work holds the page (t1094).** Readiness is what the next step needs: the document it
will act on, drawn and no longer changing.
- A timer or frame that begins new work holds the page until it has run; the horizon bounds it.
- A request, and a timer or frame that continues a chain, holds it until it is done or until the
  document has gone the horizon unchanged since the request or the chain began.
- A chain is the same source again within a horizon of the last piece ending, or while one is still
  out. A timer's or frame's source is its callback's text, so a loop of fresh closures is one chain. A
  fetch's source is its address without the query, so a beacon sent again and again is one chain. An
  XHR's address is not read, so each XHR is its own.

Work that changes the document keeps holding, because each change starts the horizon again: a list
fetched and then drawn, or a chain that draws as it goes, is waited for until the drawing stops. Work
that changes nothing stops holding a horizon after it began, and never holds again: a change the page
makes later, for other work, does not wake it, so it adds no horizon to the steps after it. That covers a long poll, a stream, an
analytics beacon, a request a blocker swallowed (no resource entry ever comes), and an animation loop
that moves nothing in the document (`page-world/page-work/tracker.ts`, `document-changes.ts`,
`callback-source.ts`).

Before t1094 every counted request and every fresh timer held the page until it finished. A real
site's network never finishes, so on the user's eldorado.gg run every open-page step and nearly every
look ran to the 20 s deadline (`page.navigate` 20,155 ms, `send.capture_snapshot` 20,558 ms). A wait
that ends on its deadline proves nothing, so the next action waited again. The deadline is kept only to
bound a page that never stops changing, such as a carousel moved by script every frame. Lowering it
was never the fix.

The worker injects a function that asks the page world (`shared/scheduled-work-settled.ts`). The page
is settled at once when the page world says it is not busy. Otherwise the function asks again a task
after the count drains (`fluxiq:page-work-drained`), and every 50 ms in between, because work that
changes nothing stops holding with time rather than with an event. The question is bounded by what is
left of the worker's wait, so a page that never settles keeps nothing still asking. The page world
watches its document from `document_start` with one `MutationObserver`, so a question asked at any
moment knows how long the page has been still. A page world that cannot observe its document says it
is not counting.

This is what the realistic sites need. local-classifieds draws a listing's panel from a 500-1000 ms
timer and then a request, and draws its sorted results after rewriting the address in place, a short
delay and a request. The load event alone said neither was there (`run-mwaliwap-12e3ad05`,
`run-mwalxlxu-efd58e23`). Since t1094 its pages also make background traffic, an analytics beacon every
0.6-0.9 s and a long poll, and both waits still hold while that traffic is left alone
(`e2e/content/tests/page-readiness/`).

Until 2026-11-11 the wait needed the address to stand still for one second instead. That second is
kept only where nothing can speak for the page:
- a drive the browser ignored, which begins nothing;
- a page with no page world counting;
- a page that declares a `<meta http-equiv="refresh">` due within it
  (`navigation-events/declared-refresh.ts`).

A move the page makes by itself afterwards is a navigation event, and the next action waits it out. A
wait that finds the tab settled leaves the same readiness proof a look does (t890), so the next action
on that document starts at once.

**A move within the document is waited out in the page** (t893, `content/action-runtime/page-work/`,
`shared/scheduled-work-settled.ts`). An address the page rewrote in place used to drop the proof, and
the next action waited in the worker: an injected question and 80-200 ms before replayed presses on
local-classifieds after its radius and sort rewrote the address (`run-mwaqjkxp-ae3d862c`). The proof
now follows the document, and each content script remembers the address it last found the page settled
at. An action that finds the address moved since asks the page world the same question the worker
asked, through the same function, before the action's own clock starts. An idle page answers at
once. A page still drawing what the new address says (local-classifieds clears its results, rewrites
the address and requests the new ones) is waited for. Where no page world counts, the address must
stand still the old second. The wait is bounded by the worker's 20 s readiness deadline, and a wait
that ran out proves nothing. A child frame's content script sees only its own address, so an action
addressed to a child frame does not wait for a move of the top document.

**A one-page list read's growth windows end on the page's word** (t893, `content/extraction/list-wait.ts`,
`content/extraction/page-render.ts`). The read gave its list 900 ms to hold still, and 900 ms more after
scrolling the list's end into view. On a list already at its end, both were waited out in full, most
of a replayed read's 2.3 s on local-classifieds. Both now also ask the page world, after two animation
frames so the page's `scroll` handlers and `IntersectionObserver` callbacks have run. A reveal that set
a load going is counted work, so its growth is seen first. When the work is done and the document held
still for the quiet window, the window closes. A page that cannot say keeps the window: no page world, or a hidden
tab, which draws no frames. Work the page world does not count is the remaining gap, chiefly a list
fed over a WebSocket.

**A press reports what its own document saw** (`content/action-runtime/navigation-watch/`,
`shared/protocol.ts` `ActionNavigationSeen`). From the start of each action to its reply, the content
script watches its document:
- the Navigation API's `navigate` event, when the navigation leaves the document;
- `beforeunload` and `pagehide`;
- the page world's `fluxiq:window-open` (`page-world/window-opens.ts`).

The result carries `navigation: { began, opened }` to the worker, and is never sent on to Core. A
reply that saw nothing begin, with no navigation reported by the browser, needs no 300 ms start grace
(`runtime/click-landing.ts`). A page that called `window.open` is given the grace for its tab, which
ends when the tab appears. A page with no Navigation API, or a control whose page opens in another
browsing context (`target`, `formtarget`, `<base target>`), keeps the grace.

**A press's windows end when its server has answered** (`page-world/request-starts.ts`,
`content/action-runtime/ignored-press/request-answers.ts`, `shared/request-start-event.ts`). The page
world counts each request it sees and when each one answers:
- a `fetch` answers when its resource-timing entry arrives;
- an XHR answers at its own `loadend`;
- a beacon is never awaited;
- a WebSocket message is never told answered.

The page world announces each answer as `fluxiq:request-answered` on `window`. The rate-limit notice
window (500 ms) and the robot-check window after a press close one task after every request the press
began has answered. A refusal or a check is the server's answer to one of those requests, so it is on
the page by then. A notice still missing its wait keeps the window.

A press that began no request is complete once its own causal work has run, as
`page-world/press-work/` follows it (t892): a handler that opened a dialog or a list and was done.
Then the windows close, and the settled look (`ignored-press/settled-look.ts`) reads the press's
section as it stands, with no `QUIET_MS` or `HELD_MS` to wait. Before this, local-classifieds'
location chip and its sort box each spent 0.8-1.2 s in the content script after the press. Work still
running, and work the page world cannot follow (an `async` handler), keep the waits they had.

**Only the press's own requests answer for it** (t1094, `page-world/request-starts.ts`,
`page-world/work-cause/`, `page-world/press-work/later-listeners.ts`). Until t1094 any request the page
began after a press counted as that press reaching the server. A real site's beacon lands in most
800 ms press windows, so a press the page had ignored was not pressed again. local-classifieds'
radius Apply, which ignores its first press, failed a saved Flow that way (`run-mwznq45m-4adad633`,
attempt 3). Each request is now recorded with what caused it, and a press is answered only by a
request it may have caused:
- **Caused by the press.** A request begun in the press's own work: its click handlers, and the
  timers, frames, microtasks and `then` callbacks they chain into, as `press-work/` follows them.
- **Not the press's.** A request begun in another armed press's work.
- **Not the press's.** A request begun in a timer, interval or frame lineage started before the
  press. Every timer, interval and frame carries the origin it was scheduled with
  (`work-cause/work-origins.ts`): the origin of the callback that scheduled it, or a fresh one. So
  a beacon loop keeps the origin of whatever started it, however many fresh closures it schedules.
- **Unsure, so the press's.** Any other request (from an event, a promise continuation, a message)
  is counted as the press's, so a press that may have landed is never pressed again.
- **The one exception.** A `GET` or `HEAD` fetch to an address the page's own background already
  asked for before the press is not counted, when the press's work was wholly followed. That is a
  beacon whose next timer was set by the last beacon's answer. A request that can change anything
  is never excused this way: any other method, an XHR, a `sendBeacon`, a socket message.

**When a press counts as wholly followed.** Its click was seen, its handlers ran synchronously, and
every hook is intact. A listener for another event that the press's work registers used to end that
at once. Now it ends only when that event reaches a target the window hears. Targets the window
cannot hear end it at once, as before: a target outside the document, a closed shadow root,
`unload`, `beforeunload`. Where the page world says its hooks hold, the press no longer reads the
resource timeline, which cannot tell one request's cause from another's.

**The press moment** (`content/action-runtime/acted-at/`). Each action records when it first acted on
the page (the press, the key, the value set) as `actedAt`. The domain's payload carries it
(`domain/src/client/gateway-mapping.ts`), and the step log records it as a `pressed` point
(`domain/src/runtime/llm-evidence/node-run/timing/`). Its offset in the step is the step's
decision-to-press.

**The act mark** (t968, `shared/act-mark-message.ts`, `content/action-runtime/act-mark/`,
`runtime/act-mark/`). A press judged by its landing (a click, a typed entry sent with Enter, Enter
itself) carries a token beside its `executeAction` message (`actMark`). The content script sends it back
to the worker, once, from the acted clock's first note, which every act primitive makes just before it
dispatches. A reply lost to its page unloading is a press made only if the mark arrived
(`runtime/click-landing.ts`). Without it, the page went by itself while the command was still looking
for its target, and the click fails `web.page.changed`, retryable and `unacted`; a robot check that page
went to and that only a person can answer is handed over as such, unacted. Until t968 delivery alone
counted, and a click sent to auction-marketplace's "Checking your browser" page, which lets the visitor
on after five seconds, read as a click that navigated (`run-mwohvt8n-a57cad8a`).

**The page pace is set by evidence** (`background/page-pace/origin-pace.ts`). An origin that has
never refused a load is not paced. A 429 or 503, whether to a read's page load or to a navigation's
landing (`runtime/rate-limited-landing.ts`), holds the origin's next load for 8.5 s. It then spaces
the origin's loads at 5 s, twice the 2.5 s base, and each later refusal doubles that up to 8 s for
the worker's life. Until 2026-11-10 every origin was paced at 2.5 s from its first load (t194). On a
limiter like the everything store's (six loads in eight seconds refused, the session flagged at the
third refusal), the paced reads are refused at most twice and never flagged
(`background/page-pace/tests/store-limiter-reads.test.ts`).

**A saved Flow's run is timed per step.** Core writes each pass of its step loop as an
`NNNN-flow-<definitionId>` step (Core `runtime/llm/step-log/flow-step.ts`). The domain's runtime
adapter and host runtime record their commands into it as `send.<action>`, `page.<action>` and
`pressed`, the way a node run's are.

### Extraction dialog lifecycle

The Open FluxIQ utility serializes pending requests and scopes refusal feedback
to its initiating Core address. An already observed address change prevents a
late refusal from installing stale feedback; same-address errors retain retry.

Report a problem holds one lock through report generation, file preparation and
clipboard acknowledgement. A new request hides the previous download until a
current report is prepared. Copy failure retains the current file; file creation
failure still attempts copying. Fixed recovery feedback handles unavailable
browser delivery APIs. Report generation/redaction remains background-owned.

The shared Activity feed orders read replies and observed pushes independently.
An overlay acknowledgement cannot replace newer observed activity. Stopping the
feed invalidates old listeners and local completions; a later direct read remains
legal without starting a subscription. This fences presentation without claiming
to cancel an already issued background mutation.

Panel status reads publish only while they remain the latest requested read and
no newer push or command acknowledgement has been observed. This prevents slow
startup reads from rolling the displayed connection/recording state backwards;
request results and command acknowledgement publication retain their contracts.

Conversation reads invalidate old publications on thread or connection changes.
Answers dispatch only for a pending ask in the confirmed current thread; each
operation owns its completion and lock, so an old same-ID answer cannot release
the new thread's pending answer. Injected request throws/rejections use fixed
recoverable feedback and retain ordinary fulfilled relay failure behavior.
Accepted sends retain their original destination across thread changes. A late
refusal cannot place the newly opened thread into fallback; disconnected state
takes precedence over fallback. Mounted Chat also observes gateway/Core address,
client, project and pairing context. Owner replacement retires old thread/feed
instances, history, subject callbacks and timers before announcing the latest
target. Same-owner reconnect and passive names retain draft and reading state.
After explicit inactivity, fresh reads wait for activation; the historical first
initialization read remains supported. Unsupported relay capability stays tied
to the mounted lifetime.

The composer keeps a single versioned local UI draft with nonsecret owner
metadata. Foreign or unowned legacy text remains visible and requires explicit
Use draft here or Clear draft; typing and examples never silently adopt it.
Matching owned text restores without repeated review. Writes install the atomic
versioned record before removing the literal legacy key, and an empty record
prevents legacy resurrection. A send empties the box and the draft at once;
owner/edit leases prevent a failed old send from restoring its words over newer
or adopted text, or into another owner's box. This convenience owns no durable
project data.

Automation metadata and controls use a local owner revision for confirmed
gateway/Core address, client, project and pairing context. Missing optional
settings retain the confirmed Core address; volatile runtime/session evidence
does not reset an owner. Replacements retire foreign rows, details, notices and
rendered callbacks. Connection epochs retire pending operations while retaining
same-owner confirmed metadata. Current run/export operations verify their known
flow/run/dataset tuple and own acknowledgement, delivery and lock release. A
parsed detail summary that explicitly names another run or flow is withheld;
legacy omitted summaries remain supported. Offline controls dispatch nothing,
and a new active owner can recover from an old unsupported-list fallback using
the existing cadence. These are frontend publication/activation guards and do
not cancel or authorize commands already accepted by the background.

The shell's separate working feed uses the same confirmed remote owner tuple.
Owner changes retire its read/push instance before Record/Extract/Run consume
activity, reset the prior raw/held state, then use current runtime fallback and
current paced activity. Timer epochs reject canceled callbacks. Same-owner
reconnect and existing tab/pagehide subscription behavior retain400ms-on and
1200ms-off holding; unsupported capability stays tied to the mounted shell.

Dataset export retains its operation lock through browser delivery. Preparation
or click failure shows local Retry/Open FluxIQ feedback and releases the lock.
Temporary download links and owned URLs are cleaned up on success and failure,
with delayed URL revocation retained after the click. Issued exports are never
automatically replayed and a click is not claimed to prove file persistence.

The extraction sheet temporarily mounts at the extension document root while
open, isolating other extension controls and preserving their prior inert state.
It restores its current host and a visible extension control on close. Focus
handling stays inside the active extension document; selecting the browser page
does not cancel a pick or pull focus back. Field redraws preserve the logical
control and text selection where possible.

Column-name inputs retain raw typing independently of redraw, including spaces
and temporary blanks. Explicit change or Confirm applies the existing trimmed,
nonempty label policy. Current row callbacks belong to their draft and render
generation; detached rows cannot edit a replacement draft or captured receipt.
Column groups and name/read-kind/remove controls identify their current column
through text-only accessible names. Preview privacy narrowing stays unchanged.

Session, preview and pick-start failures expose explicit current-stage recovery.
A hidden initial restore failure offers recovery near the entry without opening
a sheet automatically. Reading retries preserve the existing session and do not
prepare or start another pick; uncertain start retries first inspect that session
and retain a successful preparation milestone. Preview operations and Retry
controls own their selection/generation, so obsolete failures cannot replace a
newer preview or clear mutation feedback. Background refusal provenance retains
authored refusal text; unexpected read errors use fixed local feedback. Picker
polling remains600ms and stops on failure until explicit recovery.

Confirmation freezes editing until acknowledgement. Cancellation immediately
clears preview values from memory and rendered cells, retaining a visible pending
or retryable failure sheet until the background acknowledges it. Per-operation
epochs reject obsolete mount, polling, preview and command completions. The
background remains the session owner across Firefox popup recreation; polling
and column privacy rules remain unchanged. Controlled DOM tests verify these
transitions; live browser focus and assistive-technology behavior remain unverified.

## Default Endpoint

Extraction binds each draft to its actual backend session ID, tab and form.
Initial discovery selects the automation tab; subsequent reads, preview,
Confirm and cancellation name the selected ID and do not follow a replacement.
Missing selected sessions retire the draft; malformed or mismatching replies
cannot publish executable controls. Recovery tickets and polling share that
binding. Cancellation erases draft values immediately while retaining the ID
for an explicit failed-cancellation retry. Receipt Close cleans local UI.
Older optional low-level callers retain omitted-ID compatibility and its risk.
IDs provide correlation, not authorization or ordering of content commands.
The content receiver retains its accepted pick lease after the physical press
and overlay drain, so a successful choice can still be confirmed. Start,
cancel and record compare local ownership before releasing listeners or emitting
an extraction. Known retired IDs remain fenced for the content-document lifetime;
unseen opaque starts may replace ownership and do not establish chronology.
Listener closures and drain timers check their exact operation, including
same-ID rearming. Matching cancellation is idempotent; an unknown cancellation
fences its later matching delivery. Explicit administrative stopPick resets this
local memory. Idle never-retired DefineExtraction remains supported through the
existing recording/definition gates. Each accepted Confirm invokes that gate;
no cross-command confirmation idempotence is promised. Receiver tests and a
headed Chromium company-website two-pick/cancel/confirm native proof cover this
boundary; full paired scraping/export/restart and Firefox live remain separate.

Chat question inputs submit on plain, unhandled Enter. Composing events,
legacy IME key code229 and modified Enter leave the native event untouched;
answer buttons retain their existing behavior. Conversation ownership and
submission coordination remain in the existing Chat controller.

List extraction observes queued page work once before declaring an unchanged
growth window complete. It then rereads the item count and absolute command
deadline. This observation grants no extra growth window; an elapsed deadline
returns a timeout. Existing reveal limits and polling intervals remain intact.

The default development endpoints are:

```text
Gateway: ws://127.0.0.1:4777/client
Core API: http://127.0.0.1:3000
```

### Cleared checks and later action failures

Navigation and click landing results retain a self-clearing check's elapsed milliseconds even when the destination or subsequent navigation verdict fails. The gateway payload keeps the domain's `checkWait`; the outer gateway result also carries the screened generic `clearedWait` for Core's transport runtime path. Direct domain dispatch and runtime adapters preserve the same fact independently of success. Core resolves the check card as `waited_out` while the action keeps its own failure.

Core also settles durably parked run asks as `timed_out` at their deadline and as `cancelled` before project deletion. A service restart detects overdue sessions when they are read; indefinite waits keep waiting.

### Stop, take over and hand back from the extension chat

The chat dock is the run controls (the hold control, then Stop) above the
composer. The chat composer dock exposes Stop build or Stop run while the raw activity
subject is active, including waits for a person. It targets the subject's project
and Flow for a build, or its run ID for execution. Settled events remove the
control. Stop requests stay visibly pending until final activity; a relay failure
allows retry. Disconnected/stale-owner controls cannot send requests.

The existing panelStopRun relay accepts an optional Flow ID for a build and
calls Core's `cancel-flow-bootstrap`; a run still uses `cancel-runtime-session`.
Supplying both target IDs is refused. No target retains the legacy active-run
scan. Cancellation does not promise rollback of actions already sent to a page.

While a run works, the hold control (`ui-components/src/chat/controls/hold-control.ts`) shows
**Take over**. While the run is paused it says "You have the page. FluxIQ
continues from step N when you hand back." and shows **Hand back**, with Stop
beside it. Builds never show it. A press reads "Taking over…" or "Handing
back…" and stays disabled until Core's activity moves into or out of
`paused`; a failure says "Couldn't take over. Try again." or "Couldn't hand
back. Try again.". A reply for an older run or owner changes nothing.

| Panel message | Core endpoint and request |
| --- | --- |
| `fluxiq.panel.stopRun` (`panelStopRun`) | `{ runId }`: `cancel-runtime-session`; `{ flowId }`: `cancel-flow-bootstrap`; `{}`: every active run of the project |
| `fluxiq.panel.takeOverRun` (`panelTakeOverRun`) | `pause-runtime-session` `{ projectId, runId, takeControl: true }` |
| `fluxiq.panel.handBackRun` (`panelHandBackRun`) | `resume-runtime-session` `{ projectId, runId, afterManualAction: true }` |

Take over and hand back take `{ projectId?, runId }`; `projectId` defaults to
the paired project. Only the named fields are sent. A missing or blank
`runId` is refused with `invalid_request` and a missing project with
`no_project`, before Core is called. Only control pages may send them
(`PANEL_MESSAGES`). The reply is Core's run-control answer, unchanged. Core
accepts the pairing token on `pause-runtime-session`,
`resume-runtime-session` and `get-runtime-run-control`.

When the panel follows a run (`ui-components/src/chat/stream/run-target.ts`), the chat keeps the
thread on screen if it already shows the run; otherwise it opens the Flow's
automation thread, then the latest chat, when that shows the run, and
otherwise the run's own thread ("Run of <name>"). It waits while the person
types or the thread is loading, and drops the run if it ends, a recording
runs, or the chat loses its owner. The draft is kept.

### Native structured field typing

Text and autocomplete fields keep per-character synthetic keyboard/input events. Native number, date, time, datetime-local, month and week fields admit the exact requested string through a detached same-type native control before committing one replacement input/change sequence; incomplete prefixes otherwise sanitize to empty. Invalid format, readonly/disabled controls or cancelled keyboard/beforeinput events do not partially clear the field. Production type action still reads the actual value after application handlers and applies existing sensitive-value redaction and submit consequence rules. The original resolved control must remain connected: a detached old value cannot pass readback or authorize a following Enter, and replacements are not silently selected. This is synthetic DOM input, not trusted browser keyboard input; readback follows a bounded 50ms timer observation of queued page handlers and does not certify arbitrary later asynchronous application changes. A requested Enter rechecks actionability after that observation; a field newly covered or disabled is refused without claiming that no typing was dispatched.

## Trace page capture

When Core asks for a command to be traced (a trace request in the command's
`metadata`, noted by `background/trace-capture/traced-commands.ts` before the
command runs), the background captures the page once the command's result is
about to go out. `TracePageCapturer` (`background/trace-capture/page-capturer.ts`)
sends the tab's top frame `TRACE_PAGE_CAPTURE_MESSAGE`
(`shared/trace-page-capture.ts`), and the content script answers with
`captureTracePage` (`content/trace-capture/capture-page.ts`): a DOM
serialization with live form state, open shadow roots as declarative
templates, styles inlined, scripts and inline handlers stripped and sensitive
values withheld, plus the same-origin resources it refers to as their
original bytes, keyed by the address the browser requests for each. The
background hashes each part, uploads the digests not yet stored for the
trace's scope to Core's trace store over HTTP (never the socket), and sets
only the references on the result's `metadata.trace`
(`withTraceMetadata`): each artifact's digest, media type, size, role
(`primary` or `resource`) and source address, and a count of parts it could
not carry. A capture or upload that fails never fails the command; it is
counted unavailable. None of it reaches a run, a recording or a model.

### Offline reads over a captured page (tier 2)

Core's trace matcher may ask a reevaluator to answer a changed command from
what the trace recorded (Core's `docs/architecture/automation-studio/client-gateway.md`,
"Gateway traces and offline trials"). The web domain's reevaluator is
`createWebOfflineReadReevaluator(page)`
(`domain/src/runtime/offline-reads/` (retired in environment cutover)),
which returns Core's `ClientGatewayTraceReevaluator`:

- **Eligibility** (`read-eligibility.ts`): only an action `safe` in the
  domain's `WEB_AUTOMATION_ACTION_SAFETY` table, and only when every
  differing field lies under `parameters` or `target`. Anything else, an act
  included, is `declined` and stays the matcher's gap.
- **The snapshot** (`recorded-snapshot.ts`): the page captured with the
  replaced read's own result, read from the references on that recorded
  result's `metadata.trace`, among the artifacts the request lists. No
  readable references, not exactly one primary, a primary with no address,
  or primary bytes the store does not hold is a `snapshot_unavailable` gap.
  A recorded command that cannot be read back as the same action is an
  `incomplete_capture` gap.
- **The control** (D37, `control-reproduced.ts`, `dynamic-content.ts`): the
  recorded command is replayed over the same snapshot beside the changed
  read. The changed read is answered only when the control reproduces the
  recorded result (status, failure code, values or records read, extraction
  summary counts; never timings, addresses or ids) and the changed read asked
  the page for no more than the control did (held navigations, scrolls past
  the end), unless the recorded read proves its list ended there
  (`recorded-list-ended.ts`). A sandbox breach, an unresolved target, a wait
  that ran out or a list that never appeared is a `dynamic_content` gap.
  An `extract_list` control or changed read that reports `incomplete_text`
  with `OUTPUT_NOT_OBSERVED` under automatic disclosure is also a gap: the
  inert snapshot could not reveal required text. Automatic disclosure includes
  the default when `discloseText` is omitted. Explicit `discloseText: false`
  preserves its deliberate refusal; complete captured text and unrelated
  validation failures retain the ordinary differential rules. This never
  falls back to pressing a control in a live tab.
  The answer is built by `gatewayActionResultFromBrowserResult`
  (`domain/src/client/browser-result-mapping.ts`), the same builder a live
  answer uses.

The browser half is the `WebSnapshotPage` port
(`domain/src/runtime/offline-reads/snapshot-page.ts` (retired in environment cutover)):
`evaluate(snapshot, action)` answers the content code's own result with the
sandbox's observations (`scriptsRan`, `requestsLeaked`, `navigationsHeld`,
`requestsRefused`, `scrollsPastEnd`), or why it could not run. Its Playwright
implementation is `openWebSnapshotPage`
([`packages/test-runner/src/offline-snapshot-page/`](../../packages/test-runner/src/offline-snapshot-page/index.ts)),
Chrome by default or Edge by `channel: "msedge"`: each evaluation opens a fresh
offline browser context, serves the primary at its own address and each
resource at the address it was carried from with `script-src 'none'`, holds a
navigation the snapshot cannot answer with `204 No Content`, answers any other
request with nothing, runs the extension's content code in an isolated world,
and counts what it saw. `loadExtensionContentCode` reads the extension's
production bundles from `apps/extension/dist/<target>/` and refuses one older
than the extension's source. The headed spec is
`apps/extension/e2e/content/tests/offline-reads/`. Where production hosts the
sandbox is the trace plan's P6 decision; today only the test runner does.

## Recording-capture policy

FluxIQ Core owns the policy that decides which recording-capture switches a
person may turn on and whether direct requests are allowed at all. The
policy, its default and the clamp are browser-safe and imported from
`fluxiq/automation/nodes` (never the `fluxiq/automation`
barrel, which pulls in `node:crypto`):
`AUTOMATION_STUDIO_DEFAULT_RECORDING_CAPTURE_POLICY`,
`clampAutomationStudioRecordingCaptureSettings` and the types
`AutomationStudioRecordingCapturePolicy`,
`AutomationStudioRecordingCaptureSettings`,
`AutomationStudioRecordingCaptureSwitchPolicy` and
`AutomationStudioRequestedRecordingCaptureSettings`. Each capture switch
(`captureInputValues`, `captureSnapshots`, `captureMutations`) is
`{ allowed, default }`; `directRequests` is `{ allowed }`. Core's default
allows every capture switch, on by default, and forbids direct requests. A
forbidden switch always clamps to off; an allowed one takes the person's
boolean, or the policy default. Core serves the live policy from the read
endpoint `get-recording-capture-policy` (`{ projectId? }` →
`{ policy }`, permission `programs.read`, on the paired-client allowlist).

The extension enforces Core's policy; it does not define one.
`background/capture-policy/` holds the reader (`readCapturePolicy`, a strict
shape check), `effectiveSettings` (the person's settings with Core's clamp
applied, `requestsEnabled` becoming the clamp's `directRequests`) and
`CapturePolicySource`, which reads the endpoint through `callCoreProgram` with
the active recording's or the session's project. It refreshes on session ready
and at every recording start, keeps the last policy Core gave (Core's default
until Core has answered; an unreachable Core, a refusal, a 404 from an older
Core or a malformed answer changes nothing), and, when a refresh changes the
policy mid-recording, resends the recording state to the recorded tab. The
person's stored preference is never rewritten: `currentSettings()` still
returns it for the panel and status, while `ContentAttachment` and
`ActiveRecording` read `effectiveSettings()`. The `recording` message carries
the clamped flags and the policy, and `content/message-handler.ts` clamps
them again with Core's clamp as a second fence; a missing or malformed part
of a carried policy counts as forbidden, so the fence fails closed.

Known gaps: the panel (`panel/settings/form-fields.ts`, `draft-store.ts`)
and the `readSavedSettings` / `mergeSettings` callers decide from Core's
default policy, not the live one, so a stricter live policy is enforced in
the background and content script but not shown as disabled switches. The
gateway hello still sends the person's raw capture flags.

## Direct-request policy foundation

The domain host accepts an optional request policy as the second argument to `createWebAutomationFluxIQ` or `registerWebAutomationDomain`. The domain validates, clones and freezes it before registration, and rejects a conflicting policy for the same FluxIQ instance. Defaults are OFF, no origins, omitted credentials, rejected redirects, a10000ms timeout and262144response bytes; admitted limits are1000..30000ms and1024..1048576bytes, with at most32 unique canonical exact HTTPS origins. An enabled policy requires an origin but supplies no execution grant or executable request capability. The input is still validated whole, but the stored `enabled` is Core's clamp of it (`clampAutomationStudioRecordingCaptureSettings({ directRequests: enabled }, capturePolicy)`, `domain/src/requests/policy/validation.ts`); `register` takes the capture policy as an optional third argument and uses Core's default otherwise, so under the default every domain request policy comes out `enabled: false`.

The extension's `requestsEnabled` preference is on only when Core's recording-capture policy allows direct requests and the value is exactly `true`: the default settings, saved-state reading (`readSavedSettings`), Save (`mergeSettings`) and the settings draft all go through Core's clamp. Under Core's default policy it is therefore false. `background/storage.ts` additionally still forces `requestsEnabled: false` on every settings read and write (lane G owns that file), so even a policy that allowed direct requests would not keep a stored `true` until that write path also goes through the clamp. Settings shows a disabled unchecked Allow direct requests control with Unavailable in this version, disabled because Core's default policy forbids it. Existing browser host permissions do not authorize optional requests. No request executor, passive network capture, debugger permission or script action is enabled by this foundation. A later executable unit must bind explicit preexecution approval to the exact trusted command/session/request/origin policy, enforce unknown/no-retry receipt handling, and keep authenticated site sessions and redirects unsupported until separately designed. Arbitrary DOM-script network confinement, hard interruption and rollback remain unproved.

Required command execution carries an authentic Core context through registered domain IO/Runtime handlers outside action payload and browser wire metadata. The server commits the parsed receipt before returning the live result; receipt-only replay or unknown cannot authorize continued execution. Required mode refuses adapters without the registered trusted handler callback and preserves normal action/permission mappings. This does not enable arbitrary native web nodes or candidate acceptance; browser protocol/result payloads remain the existing contract.

### Plan-step reset witnesses and page order

The domain's plan resolution declares a target's opaque control spot from the
view that issued its handle. `target-packets.ts` retains the spot with the
handle, and `step-permission.ts` hands the same item, dialog, subject, page,
scope, resource, place and state tokens exploration uses to Core's permission
check. A handle resolved from view history keeps its original view's tokens.
Core derives the plan step's reset witness; a model cannot supply one. This
lets every project trial refuse an unwitnessed lasting step before it prepares
the site, including predecessor steps.

Web list extraction declares `answersRows: "page_order"`. A bounded read in a
loop can retain the first N rows in page order without inventing a sort when
the loop also declares `repeat most: N`. Explicit sort still determines order
when supplied. The domain reports rule errors at the written extraction key,
and contract tests apply Core's suggested corrections to real resolved plans.

### Build chat wording and endings

Project cards name task parts and pieces, with part tests and whole-Flow tests;
the framework's routing piece is hidden. The build ending event owns the reason,
observed test record and remaining site changes. The following chat answer says
what was kept and what the person can do next. Notes and endings render their
body as paragraphs. Identical refused cards within the same work and reason
fold together, while actions actually repeated remain distinct. The Stop label
stays stable; the composer remains available after a failed or partial build.
Missing model readiness is refreshed when the composer receives focus or input;
an absent snapshot list means unknown readiness rather than no configured key.
The Core person-facing text guard also checks extension project-card and overlay
rendering so internal terminology and generated control names fail narrow tests.
