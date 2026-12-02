# Brief t1127/root-readmes (worker-heavy)

Read first: `briefs/t1127/common.md` (same folder). It is binding. Then the plan's "Phase D" section in `docs/working/fluxnode-only-plan.md` (downstream tree), and the inventory's entries for the files you own (`reports/docs-inventory.md`).

**Goal.** Rewrite both root READMEs so a developer meeting FluxIQ for the first time can follow them top to bottom, and make the replay and offline engine page the headline it should be.

**You own:**
- Core `README.md`
- Core `docs/README.md` (the docs index: FluxNodes first; panel, Studio and gateway docs marked as panel and transport internals; no links to working documents)
- Core `docs/fluxnodes/guides/replay-and-offline-building.md` (review, tighten, make its worked example typecheck; keep its measured counts exact)
- downstream `README.md`

**Each root README must, in this order:**
1. Say in two or three sentences what FluxIQ (or, downstream, this repository) is, in the one story's terms.
2. A quick start: install; start a local engine (`fluxiq init`, `fluxiq dev`, check the CLI in `packages/sdk/src/cli/`) or point at a hosted one; add a model key in the panel; write a first FluxNode with `defineFluxNode`; run it with `fluxiq.run`; read the result (status, outputs, cost, path: check `run-types.ts`).
3. Replay and the offline engine, near the top: the four stages and a worked example where the model-call count falls to zero, using only the counts in the replay page (Core) and, downstream, the web job-board fixture's measured counts (exploration 4, offline engine 0, replays 0). Link the replay page.
4. Core README: small, complete, typechecked examples of: inputs, outputs and a check; permissions (`acts`); connecting to each server kind with each credential (link `docs/fluxnodes/examples/connecting-to-servers.md`, being written in parallel); learning and pinning a Flow; testing with no device and no model calls (`createTestEnvironmentClient`); defining an environment with weights and `showToModel` (link `docs/fluxnodes/guides/defining-an-environment.md`, being written in parallel, and `docs/fluxnodes/examples/android-environment.md`). Then repository shape (include `packages/sdk`; the gateway client as the transport under the SDK and environment clients), development commands, licence.
5. Downstream README: the extension is a FluxNode client: its chat is Core's chat wrapper reaching Core only through `@fluxiq/sdk`, and it hosts the web environment. Check `apps/extension/src/background/panel/fluxnode-run/` and `apps/extension/src/panel/chat/` for how it actually connects. The web environment has not yet moved onto `defineEnvironment` (that migration is planned); say what is true today in plain words. Show a FluxNode program that runs on the web environment through the extension. Keep development commands accurate (`docs/architecture/repository-layout.md`, read only). Cut the long Lab mode detail to a short section linking `docs/architecture/testing-facility.md`; before cutting, confirm the detail is already there (you may not edit it), and keep anything that has no other home. Link Core docs by `https://github.com/aidens113/FluxIQ/blob/main/...` URLs.

**Must not touch:** everything in common.md's list, every other doc in both trees (other workers own them).

**Acceptance:**
- the typecheck harness prints `typecheck: PASS` over your four files;
- no em dashes, no task ids, every relative link resolves (the two parallel files above are the only allowed not-yet-existing targets; list them in your report);
- report at `docs/working/fluxnode-only-plan/reports/t1127/root-readmes.md`, as common.md says.
