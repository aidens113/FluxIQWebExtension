# Report: root-readmes

## Outcome

Done. Both root READMEs are rewritten in the order the brief sets. The Core docs index puts FluxNodes first and marks the internals. The replay page's examples now typecheck. The harness prints `typecheck: PASS` over all four files.

## What changed and why

- **Core `README.md`**
  - Opens with what FluxIQ is, in three sentences, and the one story (SDK, environments, chat, panel) as four bullets.
  - Quick start: install `@fluxiq/sdk` and `fluxiq`; `fluxiq init` and `fluxiq dev` (with the ports, `--data-dir` and `FLUXIQ_HOST_MODULE`), or a hosted server; a model key in the panel; a first `defineFluxNode` run with `fluxiq.run`; reading `status`, `path`, `cost` and `outputs`.
  - Replay and the offline engine: the four stages, then the job-board count table (4, 0, 0, 0) copied exactly from the replay page, with a link to it.
  - Examples, each a complete program: inputs, outputs and a check; `acts`; connecting to each kind of server with each credential (Node and browser); `learn` plus `exportFlow({ pin: true })`; `defineEnvironment` with weights and `showToModel`; `createTestEnvironmentClient` with `node:assert`.
  - Closes with the repository shape (now with `packages/sdk`, and the gateway client described as the transport under the SDK and environment clients), development commands and the licence.
  - I put "Defining an environment" before "Testing with no device", because the test needs the definition.
- **Core `docs/README.md`**: the index now opens with FluxNodes: the overview, the replay page, guides, examples and reference. "Running FluxIQ" and "How FluxIQ is built" follow. Studio, client gateway and importer docs sit under "Panel and transport internals", with one sentence saying a FluxNode developer does not need them. The working-document link is gone.
- **Core `docs/fluxnodes/guides/replay-and-offline-building.md`**
  - The settings and stream examples now use a self-contained Android `tasks.read-open` node instead of the web `cheapestListings`. The stream block failed the typecheck before because it used a name it never defined.
  - "Repair" is now named as the fourth stage, and section 3 is retitled to match.
  - "Without touching the real site" became "takes no live action".
  - `clientSettings` is now tied to `FluxIQ.connect({ settings })`, which matches `connection/connect-options.ts`.
  - "The run fails" became "The attempt fails", which matches `offline-engine/after-draft.ts` (`failure` on the attempt).
  - Added a "Defining an environment" link under See also. Every measured count is unchanged.
- **Downstream `README.md`**
  - Says what the repository is (the web client and its environment) and links Core's docs by `github.com/aidens113/FluxIQ/blob/main` URLs. The user links are kept.
  - "How the extension fits in" follows the code:
    - The background pairs, then holds an `@fluxiq/sdk/client` connection with the `paired-client` credential (`background/panel/fluxnode-run/connect-paired-client.ts`).
    - The panel's chat is Core's `@fluxiq/ui-components`, and it reaches the SDK only through background messages (`panel/chat/transport/ports/fluxnodes/sdk-client-over-messages.ts`).
    - Web steps arrive over the client gateway session (`@fluxiq/client-gateway-websocket`, `background/connection/gateway-session.ts`).
  - Says plainly that the web environment is still the `web-automation` domain and not yet on `defineEnvironment`, which matches `domain/README.md`.
  - Developer quick start: `pnpm install` and `pnpm dev`; build, load and pair the extension; a model key in the panel; a web FluxNode program run through the SDK against the panel.
  - Replay section: the four stages and the job-board table (exploration 4, offline engine 0, replay 0), with the test's path.
  - Also kept: repository shape, development commands (from `repository-layout.md`), build outputs, store ZIPs, and the input/output separation rule in plain words.
  - The Lab section is cut to a few lines linking `testing-facility.md` (and `repository-layout.md` for `pnpm lab fluxnode-host`).

Before cutting the Lab detail, I checked that `testing-facility.md` holds every command and mode the old README described: `lab auth status`, `--fresh-login`, `clone-cache`, `persistent-isolated --workspace`, `FLUXIQ_TEST_PERSISTENT_WORKSPACE`, `demo:llm:prepare`, `demo:record`, `demo:run`, `demo:setup-local`, `FLUXIQ_DEMO_HEADLESS`, `latest-evidence.json`, `boundary:audit`, `real-site:policy` and "No LLM intervention". Each one is found at least once there. The old `visualTarget` paragraph lives in `extension-client.md`, `build-loop.md` and `web-capabilities.md`.

## Commands run and observed results

- Typecheck, run from the scratchpad `doc-examples` folder:
  `node check-docs.mjs root-readmes "<Core>/README.md" "<Core>/docs/README.md" "<Core>/docs/fluxnodes/guides/replay-and-offline-building.md" "<downstream>/README.md"`
  Its last two lines:
  ```
  blocks checked: 11; skipped (nocheck): 0
  typecheck: PASS
  ```
  Before my edits, the replay page alone failed: `replay-and-offline-building.md:98:41 error TS2304: Cannot find name 'cheapestListings'`.
- Runtime probe (my own scratch script `doc-examples/out/root-readmes-rt/probe.mjs`, against the built packages). It builds every `defineFluxNode` spec in the four files and both kiosk `defineEnvironment` definitions, and runs the test-client flow. Output: `specs ok: 6`, `full kiosk ok: kiosk`, `test client ok; sent: client.hello, client.action_result`.
- Link, em-dash, task-id and working-link check (`doc-examples/out/root-readmes-rt/links.mjs`) over the four files: `links: OK`. No em dashes, no task ids, no working-document links, and every relative link and `#anchor` resolves. A separate grep found no non-ASCII characters in the four files.

## nocheck blocks

None.

## Places that describe the two things now changing

- **A run's ending status** (described as the four statuses in the code today: `achieved`, `budget_out`, `stopped`, `waiting_for_person`):
  - Core `README.md`, quick start step 4, the `run.status` comment;
  - Core `README.md`, "5. Read the result", the `status` bullet;
  - downstream `README.md`, step 4, the `run.status` comment line;
  - `replay-and-offline-building.md` section 4, "The attempt fails, and the failure names the cause". This is the offline engine's attempt failure, not a run status.
- **How the starting screen is recorded**: `replay-and-offline-building.md` section 3, "Each act your client receives carries the screen its targets were found in, so a recording holds the starting screen the engine needs." I left this sentence unchanged.

## Where the code differs from the inventory

- The inventory suggests `FluxIQ.connect({ url, apiKey })` for hosted servers. In the code, `apiKey` is a Node-only option for a private key. The shared shape is `credential: { kind: "api-key", key }`, so that is what the READMEs use.
- The inventory says the extension should host the web environment through `defineEnvironment`. Today it does not; the downstream README says so plainly.
- The inventory says to rewrite `pnpm dev` as starting the engine (`fluxiq dev`). In the code, `pnpm dev` still starts the panel with the web host module, and that is what the README says.
- `fluxiq dev` serves an environment only from `FLUXIQ_HOST_MODULE` (`server/cli/dev-arguments.ts`). So a Core-only quick start has no environment until one is loaded. The Core README says this and uses the web environment as the ready-made one.

## Not verified

- No live run. I did not check that an SDK run with a key against the `pnpm dev` panel sends its web steps to the paired extension. The README's claim rests on `runs-and-people.md` ("for a person's run, only to sessions that person paired").
- I did not check that the panel accepts the owner key `fluxiq init` creates. The downstream example relies on the Node key chain finding an enrolled key.
- The `blob/main` links in the downstream README point at Core files that exist on this task branch. `connecting-to-servers.md` is not on Core's `main` until it is promoted.
- `defining-an-environment.md` and `connecting-to-servers.md` (the two parallel files) existed when I checked links. I did not review what they say.

## Open questions

- How does a developer enrol a FluxIQ key for a panel or hosted workspace? Nothing I read says, and both READMEs need it for the hosted and panel paths.
- Should Core ship a small sample environment (for example the kiosk), so Core's quick start can run without the web extension?
- Core `docs/fluxnodes/README.md` (another worker's file) still explains adding a model key for the local engine by serving the data directory from the panel while `fluxiq dev` is stopped. I linked that page without an anchor, so a heading change there cannot break the link.
