# Brief t1127/core-packages (worker)

Read first: `briefs/t1127/common.md` (same folder). It is binding. Then the inventory's entries for the files you own (`reports/docs-inventory.md`, Part A).

**Goal.** Each Core package README says what the package is for and how to use it, consistent with the one story; Core's top-level side docs agree.

**You own (Core tree):**
- `packages/sdk/README.md`: the one client library: Node and browser entries, connect to any server, define, run, stream, pipeline, the `fluxiq` CLI (check `packages/sdk/src/cli/`); environment-neutral example; link the replay page and `docs/fluxnodes/examples/connecting-to-servers.md` (written in parallel).
- `packages/fluxiq/README.md`: the engine, started with `fluxiq dev` and used only through FluxNodes; environments through `registerEnvironment`; no `FluxIQ.create` as a way in for clients (check what the package really exports before you say what it is for).
- `packages/contracts/README.md`: headline `@fluxiq/contracts/fluxnode`, `/connection`, `/environment-nodes`.
- `packages/client-gateway-websocket/README.md`: the transport under the SDK and environment clients; `createEnvironmentClient` and `createTestEnvironmentClient` with `allowUnencryptedConnection` exactly as common.md states; drop any recording facade the code no longer has (check `src/index.ts`).
- `packages/ui-components/README.md`: the chat as a FluxNode-run wrapper and its ports as built (check `src/`); fix its failing TypeScript blocks.
- `packages/cloud/README.md`, `apps/web/e2e/README.md`, `deploy/cloud/README.md`, `patches/README.md`, `CONTRIBUTING.md`, `SECURITY.md`: sweep; change only what contradicts the story or the code.

**Rules.** Package READMEs ship to npm, so link other docs by `https://github.com/aidens113/FluxIQ/blob/main/...` URLs, not relative paths. Keep each README short: purpose, install, a small checked example, links.

**Must not touch:** any other doc, and common.md's list.

**Acceptance:**
- the harness prints `typecheck: PASS` over your files;
- no em dashes, no task ids, every link resolves;
- report at `docs/working/fluxnode-only-plan/reports/t1127/core-packages.md`.
