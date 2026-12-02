# FluxIQ Extension App

This is the browser client for FluxIQ web automation. It is a FluxNode client:
it shows what is happening, it carries out the browser actions a run asks for,
and it hosts the web environment (the page, its tabs and its controls). It does
not build or run automations by any other route.

What it does:

- shows the chat, which is the `@fluxiq/ui-components` chat mounted over the
  extension's background, so every client shares one chat;
- starts, follows, answers and stops FluxNode runs through `@fluxiq/sdk`,
  using the token it got when it paired;
- connects to a FluxIQ gateway over WebSocket and pairs with the FluxIQ panel
  you choose, local or hosted;
- reads the active page and carries out the browser actions FluxIQ sends;
- lets you show FluxIQ a task once ("Show me how") and attaches the recording
  to your next message;
- keeps only lightweight local settings and queued events.

Keys, settings and projects belong to the FluxIQ panel. The extension shows
every project and the Flow being worked on, and links into the panel to add a
model key or manage projects. It has no key entry of its own.

Durable projects, recordings, policies and generated artifacts live in FluxIQ
Core. The web environment contract (state, actions, recording events) lives in
the workspace `domain/` package. The web environment does not yet plug in
through `defineEnvironment`; that move is planned, and the package README says
what it registers today.

## How it reaches FluxIQ

There are two connections, and the background script holds both:

- the gateway socket, which carries page state, recording events and the
  actions FluxIQ asks the browser to carry out;
- an SDK client, `FluxIQ.connect` from `@fluxiq/sdk/client` with the
  paired-client credential, which carries every run call (start, follow,
  answer, stop, take over).

The pairing token stays in the background. The panel never holds it: it sends
messages, and the background relays each one to the SDK with only the fields
that call needs. The SDK sends a token only over `https://`, or over `http://`
on this computer, so a hosted or cloud server needs an `https://` address.

When a Flow the extension has already learned runs again, it replays with no
model calls. See
[replay and offline building](https://github.com/aidens113/FluxIQ/blob/main/docs/fluxnodes/guides/replay-and-offline-building.md)
in the Core repository.

## Panel layout

Chrome and Edge are side-panel-first. Clicking the extension action opens the
FluxIQ side panel. Firefox keeps the popup as a fallback.

The panel is laid out like a chat app:

- a header with the project switcher, the Chat and Automations tabs, the
  connection dot, Settings and Open FluxIQ;
- Chat, the main screen, with a "Show me how" control beside the message box;
- Automations, the person's saved automations and the data-extraction entry;
- a recording bar, shown only while a recording runs;
- Settings, with the connection, the AI key card (it reads the key and links to
  the panel to change it), links into the panel for projects and humanness, the
  on-page status choice, capture switches, appearance and a problem report;
- a "Get started with FluxIQ" screen in place of the chat until the browser is
  connected and approved.

The default development endpoints are:

```text
Gateway: ws://127.0.0.1:4777/client
Core API: http://127.0.0.1:3000
```

When FluxIQ requires pairing, the extension shows a blocking approval panel
with a reference code. Compare that code with the web panel approval modal,
then approve or reject pairing in FluxIQ. The extension does not accept or send
user-entered pairing codes.

## Recording

Recording is available only after the gateway sends `server.session_ready`.
Starting a recording resets local counters, enables content-script capture and
sends `client.start_recording` with a compact initial `StateSnapshot`, the
environment descriptor, sources and action channels. The initial state comes
from the active tab snapshot when possible and falls back to browser tab state
if content scripts are unavailable.

DOM snapshots become factual `web` namespace state values. The extension keeps
visible, useful targets and public facts instead of every DOM node.

Your clicks, typing and navigation are sent as `client.recording_event`
messages. Passive evidence, snapshots and presence updates are kept as compact
state updates. Stopping sends `client.stop_recording` immediately and leaves
the local event log visible.

A recording is evidence beside the written task. It does not replace the task.

The extension lists saved recording summaries from FluxIQ Core:

```text
GET /api/recordings?page=1&pageSize=10
```

When the extension has a paired gateway token, it sends it as a bearer token for
that request.
