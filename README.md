# FluxIQ Web Extension

This repository is FluxIQ's web client: a browser extension for Chrome and Edge (116+) and Firefox (128+), and
the web environment it hosts. Like every FluxIQ client, it is a wrapper around FluxNodes. Its chat is Core's shared
chat, it reaches FluxIQ Core only through `@fluxiq/sdk`, and it carries out the steps of every web FluxNode in
your browser.

FluxIQ Core, the SDK and the developer docs live in the
[FluxIQ repository](https://github.com/aidens113/FluxIQ). Start with its
[FluxNodes docs](https://github.com/aidens113/FluxIQ/blob/main/docs/fluxnodes/README.md).

## For users

FluxIQ uses a model to work out a task once, then replays what it learned, so routine runs need no model at
all. You need a FluxIQ server (on your computer, or a hosted one) and this extension.

- [Install](docs/user/install.md): the server, the extension, updating, and where to find diagnostics.
- [Quickstart](docs/user/quickstart.md): start FluxIQ, pair your browser, add a model key, and build a first
  automation.
- [Permissions](docs/user/permissions.md) and [privacy policy](docs/user/privacy-policy.md): what the extension
  can see, and where that data goes. The short version: only to the server you pair it with.

Maintainers releasing a version: see [store listing and submission](docs/user/store-listing.md) and
[release packaging](docs/architecture/release-packaging.md).

## How the extension fits in

- **It is a FluxNode client.** Every build and run is a FluxNode run. The extension's background pairs with a
  FluxIQ server, then holds an `@fluxiq/sdk/client` connection that uses the pairing's `paired-client`
  credential. It has no other way into Core's build or run engine.
- **Its chat is Core's.** The side panel mounts Core's chat (`@fluxiq/ui-components`), a wrapper over FluxNode
  runs. The panel never holds the pairing token: it asks the background, which makes the SDK call
  (`apps/extension/src/background/panel/fluxnode-run/`). `apps/extension/src/panel/chat/` is a thin adapter that
  keeps approvals, routing, extension storage and browser APIs on this side.
- **It hosts the web environment.** While paired, the extension keeps a session open with the server's client
  gateway, through Core's `@fluxiq/client-gateway-websocket` transport. Core sends each web step over it, and the
  extension sends back what the page shows.
- **The panel owns configuration.** Model keys, settings and projects live in the FluxIQ panel. The extension
  shows the work: your projects and the Flow being worked on.

**Settings.** Behaviour and access settings resolve through FluxIQ Core's seven layers — Core's default, a self-host
`fluxiq.settings.json` file (`--settings` / `FLUXIQ_SETTINGS_FILE`), panel workspace and project settings,
`FluxIQ.connect({ settings })`, FluxNode `options`/`overrides`, and per-run `overrides` — with every run recording
its effective values and provenance in `result.settings` (readable via `fluxiq inspect` and `fluxiq runs --settings`).
Access settings remain restricted to defaults, the server file and the panel. See Core's
[Settings guide](https://github.com/aidens113/FluxIQ/blob/main/docs/fluxnodes/guides/settings.md) for the complete
schema, layer examples and IAM rules.

**What is true today about the web environment.** It does not yet plug in through Core's `defineEnvironment`.
The `domain/` package registers it as the `web-automation` domain, with its own inputs, outputs and recording
contract, and it still builds its own element handles and scores its own matches. Moving it onto
`defineEnvironment` is planned. Then this repository will declare each web node attribute, its matching weight
and whether the model sees it, and Core will score matches and make the node ids. See
[domain/README.md](domain/README.md).

## Quick start for developers

### 1. Install and start a FluxIQ server

This repository links FluxIQ Core from a sibling checkout named `!FluxIQ`. Clone both side by side, then:

```bash
pnpm install
pnpm dev
```

`pnpm dev` builds the web environment's host module, prepares local FluxIQ state under this repository, and
starts the FluxIQ panel on `http://127.0.0.1:3000` with the web environment registered. To use a hosted,
self-hosted or cloud server instead, skip this step and give the extension that server's address.

### 2. Build and load the extension, then pair it

```bash
pnpm --filter @fluxiq-web-extension/extension build
```

Load `apps/extension/dist/chrome` (or `dist/firefox`) as an unpacked extension. Open it and pair it with the
server; a person approves the pairing in the panel. The extension's defaults are:

```text
Server:          http://127.0.0.1:3000
Client gateway:  ws://127.0.0.1:4777/client
```

You can change both in the extension's settings. A server on another machine should use `https://` and
`wss://`; the SDK refuses a plain `http://` address that is not on this computer.

### 3. Add a model key in the panel

Add an Anthropic (Claude) or DeepSeek key in the panel's Secret Keys settings. The first run of a task explores,
and exploring calls a model. A run that only replays needs no key.

### 4. Run a FluxNode on the web

A program on your computer can run web FluxNodes too. It connects to the same server with `@fluxiq/sdk`; the
server sends each step to the browser you paired, so keep it open.

```ts
import { FluxIQ, defineFluxNode, z } from "@fluxiq/sdk";

const newestJobs = defineFluxNode({
  name: "jobs.newest",
  runtime: "web",
  goal: "List the {count} newest {query} jobs, with the company for each.",
  start: "https://jobs.example/",
  inputs: z.object({ query: z.string(), count: z.number().int().max(20) }),
  outputs: z.object({ jobs: z.array(z.object({ title: z.string(), company: z.string() })) }),
  scope: { sites: ["jobs.example"], acts: [] }, // read only
  check: ({ outputs, inputs }) => outputs.jobs.length === inputs.count || `expected ${inputs.count} jobs`
});

// The panel from `pnpm dev`. In Node the SDK finds your FluxIQ key itself (FLUXIQ_KEY, a key file or a profile).
const fluxiq = await FluxIQ.connect({ url: "http://127.0.0.1:3000" });
const run = await fluxiq.run(newestJobs, { query: "data analyst", count: 5 });

console.log(run.status, run.path, run.cost); // e.g. "achieved" "explored" { calls, tokens, usd }
if (run.status === "achieved") console.log(run.outputs.jobs);
```

A web FluxNode's `start` is an `http` or `https` address inside `scope.sites`. Keep tokens out of it. Run it
again and `run.path` is `replayed`, with `run.cost.calls` at 0. Every server kind and credential is covered in
[connecting to servers](https://github.com/aidens113/FluxIQ/blob/main/docs/fluxnodes/examples/connecting-to-servers.md).

## Replay and the offline engine on the web

FluxIQ's core feature works the same on the web as anywhere else:

1. **Explore.** The first run works the task out live on the page with a model, saves what worked as a Flow,
   and records what the model saw at each step.
2. **Test offline.** The build plays the Flow back against every recording, with no live actions and no model
   calls of its own. The model fixes what fails, and the engine runs again.
3. **Replay.** Later runs replay the saved Flow with zero model calls.
4. **Repair.** When a site changes and a step breaks, the run repairs the Flow, saves the repair, and adds its
   recording to the Flow's offline tests.

Recordings and the offline engine are on by default. A person can turn either off in the panel, and a FluxNode
can set them in its `options`.

**Measured on the web.** This repository's job-board fixture proves it with a scripted model standing in for the
real one, counting every call (`domain/src/runtime/offline-reads/state-domain/tests/ten-scenario-offline-proof.test.ts`):
a web FluxNode searches the job board and saves the first job listed.

| Stage | Model calls |
| --- | --- |
| Exploring run | 4 |
| Offline engine, between its start and end | 0 |
| The next run, replayed | 0 |

Read [replay and offline building](https://github.com/aidens113/FluxIQ/blob/main/docs/fluxnodes/guides/replay-and-offline-building.md)
for the whole story.

## Repository shape

```text
apps/
  extension/
    src/background/   Pairing, the SDK connection, the client gateway session, tab routing
    src/content/      Page capture, the recorder and the action executor
    src/popup/        Connection controls
    src/sidepanel/    Compact live status
    src/panel/chat/   Thin adapter over Core's chat (@fluxiq/ui-components)
    src/shared/       Protocol, constants, browser-facing helpers
domain/
  src/                The web environment: the web-automation domain, its actions and page views
docs/
  user/               Install, quickstart, permissions and privacy for people using the extension
  architecture/       How the extension, the web environment and the testing facility are built
```

## Development

```bash
pnpm install
pnpm dev                 # build the host, prepare local FluxIQ state, start the panel
pnpm dev -- --dev        # the panel's hot-reloading server instead, for work on the panel itself
pnpm fluxiq:setup        # prepare local FluxIQ state without starting the panel
```

Checks for each package:

```bash
pnpm --filter @fluxiq-web-extension/domain check
pnpm --filter @fluxiq-web-extension/domain test
pnpm --filter @fluxiq-web-extension/extension check
pnpm --filter @fluxiq-web-extension/extension test
pnpm --filter @fluxiq-web-extension/extension build
```

The full suites are `pnpm check`, `pnpm test` and `pnpm build`. The build writes:

```text
apps/extension/dist/chrome
apps/extension/dist/firefox
apps/extension/dist/e2e-chromium   test build, loopback hosts only
```

The build checks every target the way a browser checks it at install time, and fails if a target would not
load. To produce the store ZIPs from a build:

```bash
node apps/extension/scripts/release/package-extension.mjs
```

Package layout, generated files and every command are in
[repository layout and commands](docs/architecture/repository-layout.md).

## Inputs and outputs

The web environment keeps two kinds of input apart. Browser and tab state and what a page shows are state
inputs only. Recorded clicks, text entry, clears, selections, key presses, scrolls and navigations are action
inputs, each mapped one to one to a registered browser output. A mapped action input is never used as state,
and an input with no mapping can never become an executable step.

## Testing facility

This repository holds the Testing Lab: scenario fixtures, a Playwright suite that loads the real extension,
isolated and persistent FluxIQ installations, evidence and review tooling, and the safety checks around them.
The Lab wraps FluxNode runs like any other client.

```bash
pnpm lab run <scenario>          # one finite run; see the facility docs for targets and flags
pnpm boundary:audit
pnpm real-site:policy
```

The [testing facility](docs/architecture/testing-facility.md) covers every target mode (existing, clone and
persistent isolated), the demo scripts, evidence and security boundaries, and its limits. The provider-free
FluxNode host proof (`pnpm lab fluxnode-host`) is in
[repository layout and commands](docs/architecture/repository-layout.md).
