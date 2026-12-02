# t1127 docs pass (phase D): sub-supervisor report

## Outcome

Done. Both repositories' root READMEs, package READMEs and non-architecture docs now tell the same story: FluxNodes are the only way in, the SDK reaches any server, environments plug in through `defineEnvironment`, the chat is a FluxNode wrapper, and the panel owns configuration. Replay and the offline engine are the headline, and the only counts used are the ones measured in phase C. Every TypeScript example in the changed docs typechecks against the built Core packages, and both structure audits pass. Nothing is committed: the lead commits.

## How the examples are typechecked

The harness lives in the scratchpad: `C:\Users\osrs_\AppData\Local\Temp\claude\bc302d3e1bd85154\43a5d5e1-fd52-4040-88b3-9ccf6139a0ca\scratchpad\doc-examples\`.

- **Setup.** `node_modules/` holds junctions to the t1127 Core tree's built packages: `@fluxiq/sdk`, `@fluxiq/contracts`, `@fluxiq/client-gateway-websocket`, `@fluxiq/ui-components` and `fluxiq`. It also links zod 3.25.76, `@types/node` 22 and TypeScript 5.9.3. `tsconfig.base.json` sets strict, ES2022, Bundler resolution, DOM and node types, and skipLibCheck.
- **`check-docs.mjs <label> <md...>`.** Each fenced `ts`, `typescript` or `tsx` block becomes its own module under `out/<label>/`. The script runs `tsc -p` and maps every error back to the doc and line. A block whose info string contains `nocheck` is skipped and listed.
- **`check-links.mjs <md...>`.** Checks that relative links and `#anchors` resolve. I wrote it because the audit's docs-links rule covers only `docs/`, not the READMEs.
- **Re-running it.** Rebuild the junctions if the scratchpad is cleared: `New-Item -ItemType Junction` to `packages/<name>` and to the `.pnpm` paths named above.

## Per-worker summary

All workers were dispatched in parallel and partitioned by file. Each brief is in `briefs/t1127/` and shares the rules in `briefs/t1127/common.md`.

| Worker | Tier | Owned | Outcome | What I verified |
| --- | --- | --- | --- | --- |
| root-readmes | worker-heavy (Opus) | Core `README.md`, `docs/README.md`, replay page; downstream `README.md` | Done | Typecheck in the combined run; links; read the Core README's quick start and replay section, and the downstream README's opening, against the code. The `fluxiq dev` engine hint in `packages/sdk/src/cli/dev-command.ts` literally says `pnpm add -D fluxiq`. |
| fluxnode-reference | worker (Sonnet) | `docs/fluxnodes/README.md`, `reference/{spec,errors,limits,overrides,sdk-connect,http-api}.md`, new `examples/connecting-to-servers.md` | Done | Typecheck; links; checked its finding that the SDK has no `allowUnencryptedConnection` against `packages/sdk/src/connection/connect-options.ts` and `packages/contracts/src/connection/server-connection.ts`. |
| fluxnode-guides | worker (Sonnet) | 9 guides, 4 examples changed (2 unchanged), new `guides/defining-an-environment.md` | Done | Typecheck (its `android-environment.md` import of `z`, which the core-packages worker flagged, now passes); links; confirmed `fluxNodes` is a real `ChatTransport` field (`packages/ui-components/src/chat/ports/transport.ts:196`). |
| core-packages | worker (Sonnet) | Core package READMEs, `CONTRIBUTING.md`, `apps/web/e2e`, `patches`, `deploy/cloud`, `SECURITY.md` | Done | Typecheck; that every `github.com/aidens113/FluxIQ/blob/main/...` link points at a file in the tree; the `fluxiq` bin delegation. |
| core-integrations-ops | worker (Sonnet) | `docs/integrations/*`, `docs/operations/*`, `docs/programs/global-programs.md` | Done | Typecheck; links; audit encoding check. It used one `sed -i` on `self-hosting.md` (four ASCII word swaps), against the file-tools-only rule. The encoding audit passes on that file. |
| downstream-docs | worker (Sonnet) | downstream `apps/*`, `domain/`, `packages/*` READMEs, `docs/user/*` | Done | Links. I checked its legal-facing claims in code: the whole-page request exists (`domain/src/runtime/llm-evidence/full-page/full-page.ts`). The panel's Adaptation switch is read by no FluxNode or Answer First code, so dropping the "adaptation off never calls the provider" promise is right. |

There were no escalations and no retries.

## Integration changes I made

- **The inventory.** I added "Part D. Update after the docs pass" to `reports/docs-inventory.md`, listing where today's code differs from what the inventory assumed.
- **No doc edits were needed.** Workers resolved the one cross-file conflict themselves (the `z` import in `android-environment.md`). The two new files whose names were fixed in the briefs (`examples/connecting-to-servers.md`, `guides/defining-an-environment.md`) exist and are linked.

## Files changed, and what each now says

**Core (`fxwork/t1127/!FluxIQ`)**

Root and index:
- `README.md`: what FluxIQ is in the one story, then a quick start: install, `fluxiq init`/`fluxiq dev` or a hosted server, a key in the panel, a first FluxNode, reading the result. Then replay and the offline engine, with the job-board counts 4/0/0/0. Six complete Android examples: inputs/outputs/check, `acts`, every server and credential, learn and pin, `defineEnvironment` with weights and `showToModel`, and `createTestEnvironmentClient`. Then repository shape (with the SDK), development and licence.
- `docs/README.md`: the docs index, FluxNodes first. Studio, gateway and importer docs are grouped as panel and transport internals. The working-document link is gone.

FluxNode docs:
- `docs/fluxnodes/README.md`: FluxNodes are the only door; web is one environment. Adds an Android spec example and "What the model sees".
- `docs/fluxnodes/guides/replay-and-offline-building.md`: the headline page. Four stages (repair named), self-contained Android examples (the stream example failed before), measured counts unchanged.
- `docs/fluxnodes/guides/defining-an-environment.md` (new): `defineEnvironment` covering attributes, `weight`, `compare`, `showToModel`, `modelFormat`, `idFrom` and actions. Also what the model sees and never sees, `registerEnvironment`, `createEnvironmentClient`, testing with no device and no model calls, and getting the offline engine for free.
- `docs/fluxnodes/examples/connecting-to-servers.md` (new): each server kind with each credential, for Node and browser; the Node key chain; what is refused; `allowUnencryptedConnection` (environment clients only).
- `docs/fluxnodes/guides/chat-runs.md`: the chat is a wrapper over FluxNode runs (`createChatWidget`, the `fluxNodes` port via `fluxNodeRunPortOverSdk`).
- `docs/fluxnodes/guides/{choosing-models,retries-and-deadlines,customizing-prompts,judging-results}.md`: complete Android examples; neutral wording.
- `docs/fluxnodes/guides/safety.md`: a checked `acts` permission example; neutral wording.
- `docs/fluxnodes/guides/pinning.md`: a checked learn-then-pin program.
- `docs/fluxnodes/guides/runs-and-people.md`: small wording fixes.
- `docs/fluxnodes/examples/android-environment.md`: `z` from zod; self-contained, checked registration and no-device test (`node:test`); an offline-engine paragraph.
- `docs/fluxnodes/examples/{pipeline,custom-prompts-and-criteria,scraping-with-check}.md`: labelled as the web environment; complete programs.
- `docs/fluxnodes/reference/spec.md`: `runtime` is the environment's `runtime`; `start` and `scope` are given in the environment's terms, with the one check Core makes today (web start inside `scope.sites`).
- `docs/fluxnodes/reference/errors.md`: web-only start codes labelled; `run_request.context_on_resume` added; connection and environment-client codes added.
- `docs/fluxnodes/reference/limits.md`: scope fields labelled by environment; a connections table.
- `docs/fluxnodes/reference/overrides.md`: Android example; three partial fragments marked `nocheck`.
- `docs/fluxnodes/reference/sdk-connect.md`: FluxNodes-only framing; the SDK has no plain-address option; tokens out of addresses; the Node key chain.
- `docs/fluxnodes/reference/http-api.md`: Android spec example; "Calling any other server".

Integrations, operations and programs:
- `docs/integrations/automation-studio-importing-repos.md`: a short page. Environments plug in through `defineEnvironment`; the recording-domain registration is the internal one `registerEnvironment` makes.
- `docs/integrations/client-gateway-websocket.md`: the transport behind the SDK and environment clients; one checked environment-client example.
- `docs/operations/self-hosting.md`: a new "Connect A Client" section (SDK `url` and credential, key chain, browser entry, paired and environment clients); the extension is one client of many.
- `docs/operations/data-and-state.md`: em dashes removed; "element" becomes "node" in the state-rendering text.
- `docs/operations/automation-studio-legacy-retirement.md`: Flows run only through FluxNode runs.
- `docs/operations/cloud-portability.md`: environment clients instead of "browser product".
- `docs/operations/automation-studio-adaptive-release-checklist.md`: "panel workbench".
- `docs/programs/global-programs.md`: task ids removed. Automation Studio is described as the panel program that shows and manages, and never starts builds or runs.

Package READMEs and side docs:
- `packages/sdk/README.md`: the one client library for any server, Node and browser entries, Android examples, replay headline, a "Building a client" pointer.
- `packages/fluxiq/README.md`: the engine started with `fluxiq dev`, used only through FluxNodes; environments through `defineEnvironment` and `registerEnvironment`.
- `packages/contracts/README.md`: headlines `/fluxnode`, `/connection` and `/environment-nodes`.
- `packages/client-gateway-websocket/README.md`: the transport under the SDK; `createEnvironmentClient` and `createTestEnvironmentClient` examples; `allowUnencryptedConnection` and its limits.
- `packages/ui-components/README.md`: the chat as a FluxNode-run wrapper; the port table as built; examples fixed.
- `CONTRIBUTING.md`: FluxNodes are the only way in; environments through `defineEnvironment`.
- `apps/web/e2e/README.md`: a task id removed; "panel projects".
- `patches/README.md`: a working-document link removed.

**Downstream (`fxwork/t1127/!FluxIQWebExtension`)**
- `README.md`: the extension is a FluxNode client. It pairs, then uses `@fluxiq/sdk/client` with a paired-client credential; its chat is Core's; it hosts the web environment over the gateway transport. It says plainly the web environment is not yet on `defineEnvironment`. Includes a developer quick start with a web FluxNode, the job-board counts, and the Lab cut to a link (the worker first checked every command it cut is already in `testing-facility.md`).
- `apps/extension/README.md`: what the extension does today as a FluxNode client; its connection, chat and recording as built.
- `apps/scenario-lab/README.md`: the Lab drives FluxNode runs.
- `domain/README.md`: the web environment as it stands (the `web-automation` domain), and the planned move to `defineEnvironment`.
- `docs/user/README.md`, `docs/user/quickstart.md`: keys are added in the panel (the extension has no key entry); project creation is the panel's; a learned task replays with no AI calls.
- `docs/user/privacy-policy.md` (legal-facing): providers are Anthropic and DeepSeek. The model gets the current page in full, not a "bounded sample", with hidden elements on a whole-page request and secrets replaced. The adaptation-off promise is replaced by "a replay makes no AI calls". The effective date is unchanged.
- `docs/user/store-listing.md` (store-facing): Anthropic or DeepSeek key added in the panel; replay wording; screenshot 4 is now a finished run, since the adaptation proposal UI does not exist.

Unchanged after a sweep: `packages/cloud/README.md`, `deploy/cloud/README.md`, `SECURITY.md`, `docs/operations/{automation-studio-scale-certification,quality-and-security}.md`, `docs/fluxnodes/guides/authenticating.md`, `docs/fluxnodes/examples/per-run-overrides-http.md`. Downstream: `docs/user/{install,permissions}.md`, `packages/{boundary-audit,real-site-policy,test-evidence}/README.md`.

## Commands run and observed results

- **Combined typecheck** over every changed Markdown file in both trees:
  - Command: `node <harness>/check-docs.mjs changed <all changed .md in both trees>`
  - Output: `blocks checked: 85; skipped (nocheck): 5` and `typecheck: PASS`.
  - The five `nocheck` blocks: `android-environment.md:120` (imports a sibling file and a driver the reader writes; the same shape is checked in the new guide), `overrides.md:58,123,155` (partial override fragments), `spec.md:94` (a check-signature sketch).
- **Typecheck over every in-scope doc, changed or not:**
  - Output: `blocks checked: 86` and `typecheck: FAIL (3 errors)`.
  - All three errors are in `docs/fluxnodes/reference/options.md:6,12`, a fragment using `defineFluxNode`, `fluxiq` and `inputs` with no imports. That file is excluded from this pass; another task owns it.
- **Baseline before the pass:** `blocks checked: 77` and `typecheck: FAIL (46 errors)`, spread over 7 docs.
- **Link check:** `node <harness>/check-links.mjs <changed .md>` gave `links checked: 223; broken: 0` (Core) and `links checked: 22; broken: 0` (downstream). Every `github.com/aidens113/FluxIQ/blob/main/...` target exists in the Core tree.
- **Em dash grep:** a literal U+2014 grep over every changed file found none in either tree. A task-id grep (`\bt1[0-9]{3}\b`) found none. The remaining non-ASCII characters are deliberate: middle dots in model-view samples, ellipses in shortened ids, and one multiplication sign.
- **Structure audit, Core:** `node scripts/structure-audit.mjs` gave `structure-audit: passed (446 warning(s), 1325 baselined).`, the same as before the pass.
- **Structure audit, downstream:** `node scripts/structure-audit.mjs` gave `structure-audit: passed (245 warning(s), 524 baselined).`, the same as before the pass.

## Described as on dev, for a touch-up after t1125 merges

**Run ending status.** Every place below describes the four statuses in `FLUXNODE_RUN_STATUSES` today: `achieved`, `budget_out`, `stopped`, `waiting_for_person`.
- Core:
  - `README.md` (quick start step 4 comment; "Read the result");
  - `docs/fluxnodes/README.md` ("How a run ends");
  - `reference/errors.md` intro;
  - `reference/http-api.md` (result and events sections);
  - `guides/chat-runs.md` ("None of the four endings is a failure");
  - `examples/scraping-with-check.md` ("Handling every ending");
  - `guides/retries-and-deadlines.md` and `guides/judging-results.md` (prose);
  - `packages/sdk/README.md` and `packages/fluxiq/README.md` examples;
  - `packages/ui-components/README.md` (achieved, waiting on setup).
- Downstream: `README.md` (step 4 comment).

**Starting screen.**
- Core `replay-and-offline-building.md` section 3: "Each act your client receives carries the screen its targets were found in, so a recording holds the starting screen the engine needs" (unchanged).
- Downstream `apps/extension/README.md` "Recording": the initial state comes from the active tab snapshot (`client.start_recording`).

## Not verified

- No example was run live. The examples are typechecked only. The root-readmes worker also ran its specs, environment definitions and test-client flow against the built packages, and reports `specs ok: 6`, `test client ok`.
- A key-authenticated program against the `pnpm dev` panel driving the paired extension is not proven; the downstream quick start relies on the runs-and-people guide for it.
- `blob/main` links resolve only once Core is promoted to `main`.
- `self-hosting.md` lines from about 210 to 620 were not read by its worker.
- The `docs/user` quickstart's `pnpm dev` first-time setup steps were not checked against the panel code.
- I spot-read the Core README opening, the downstream README opening and the legal-facing diffs. I did not read every changed doc end to end.

## Open questions for the lead

1. **`allowUnencryptedConnection` and the SDK.** The plan's phase B decision, and `docs/architecture/environments.md` ("The SDK uses the same option name"), say the SDK has it. The code gives it only to `createEnvironmentClient`. The docs follow the code. Either the SDK gains the option or the architecture doc is corrected (t1125 owns `docs/architecture/**` for now).
2. **A product defect.** The panel's Adaptation switch (`apps/web/src/features/automation-studio/settings/AiProviderSettingsSection.tsx`) appears to do nothing on FluxNode runs: no FluxNode or Answer First code reads `adaptationMode`. Either remove the switch or wire it to the run options.
3. **Code leftovers.**
   - `@fluxiq/client-gateway-websocket` still exports `FluxIQAutomationStudioWebSocketClient`, the recording facade.
   - `registerRecordingDomain` still exists.
   - A source comment says `z` is exported from `fluxiq/automation`; it is not.
4. **Spec fields.** `scope` and `start` are not environment-defined yet: the schema has `sites`, `apps` and `acts`, and Core checks `start` only for `web`. The docs say so. The environment-definition plan's later phases should change both.
5. **Key enrolment.** How a developer enrols a FluxIQ key for a panel or hosted workspace is documented nowhere the workers found, and both READMEs' hosted paths depend on it.
6. **A sample environment.** Should Core ship a small one (the kiosk)? Today `fluxiq dev` serves only `FLUXIQ_HOST_MODULE`, so Core's own quick start needs the web extension or the developer's own environment.
7. **Recordings checklist line.** `adaptive-release-checklist.md` says "recordings remain optional evidence". Recordings are now on by default; the line was left for the owner's call.
8. **Privacy policy.** It changed in substance, with its effective date left as it was. The user may want a dated change note before it is published.
9. **`options.md`.** Its fragment fails the typecheck. Fix it when its owner touches it.
