# Brief t1127/core-integrations-ops (worker)

Read first: `briefs/t1127/common.md` (same folder). It is binding. Then the inventory's entries for the files you own (`reports/docs-inventory.md`, Part A).

**Goal.** Core's integration, operations and programs docs agree with the one story and the code: no doc presents a way into the engine other than FluxNode runs, and self-hosters learn how SDK clients reach their server.

**You own (Core tree):**
- `docs/integrations/automation-studio-importing-repos.md`: the importer and recording-domain door that `defineEnvironment` replaces. Check whether its APIs still exist (`registerRecordingDomain` and the rest; today its examples fail the typecheck with 29 errors). If they are gone, rewrite it as a short page that says so and sends the reader to `../fluxnodes/guides/defining-an-environment.md` (written in parallel; exact name). If some still exist, keep only what is true, framed as what it is, with checked examples. Do not delete the file: other docs link it.
- `docs/integrations/client-gateway-websocket.md`: reframe as the transport the SDK and environment clients use; a client never speaks it directly. Keep transport facts that are true; remove client setup steps that bypass the SDK; `allowUnencryptedConnection` exactly as common.md states.
- `docs/operations/self-hosting.md`: add how an SDK program or any client points at a self-hosted server (`url`, credential, Node key chain), link `../fluxnodes/examples/connecting-to-servers.md` (parallel); the extension is one client, not the only one; keys and settings live in the panel.
- `docs/operations/data-and-state.md`, `automation-studio-legacy-retirement.md`, `automation-studio-scale-certification.md`, `automation-studio-adaptive-release-checklist.md`, `cloud-portability.md`, `quality-and-security.md`, and `docs/programs/global-programs.md`: sweep. Remove or reframe authoring modes, candidate/project/legacy build paths, project agents and chat-only build endpoints that no longer exist (check the code before saying anything is gone); web words only where the text is about the web environment. Keep operational facts that are true.

**Must not touch:** any other doc, and common.md's list. Where a doc links into `docs/architecture/**`, keep the link working; do not edit the target.

**Acceptance:**
- the harness prints `typecheck: PASS` over your files;
- no em dashes, no task ids, every relative link and anchor resolves;
- report at `docs/working/fluxnode-only-plan/reports/t1127/core-integrations-ops.md`, including each claim of "removed" with the code check that proves it.
