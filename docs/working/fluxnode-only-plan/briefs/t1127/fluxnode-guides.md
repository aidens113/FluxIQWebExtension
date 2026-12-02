# Brief t1127/fluxnode-guides (worker)

Read first: `briefs/t1127/common.md` (same folder). It is binding. Then the inventory's "docs/fluxnodes/**" entries (`reports/docs-inventory.md`).

**Goal.** Make Core's FluxNode guides and examples environment-neutral, true to the built API and checked, and add the missing guide on defining an environment.

**You own (Core tree):**
- `docs/fluxnodes/guides/`: `authenticating.md`, `chat-runs.md`, `choosing-models.md`, `customizing-prompts.md`, `judging-results.md`, `pinning.md`, `retries-and-deadlines.md`, `runs-and-people.md`, `safety.md`
- `docs/fluxnodes/examples/`: `android-environment.md`, `custom-prompts-and-criteria.md`, `per-run-overrides-http.md`, `pipeline.md`, `scraping-with-check.md`
- new `docs/fluxnodes/guides/defining-an-environment.md` (exact name; the root README links it)

**What to do:**
- `defining-an-environment.md`: for a developer adding a new environment: `defineEnvironment` (nodes, attributes with `weight` and opt-in `showToModel`/`modelFormat`, `idFrom`, `compare`, actions per node; check `packages/contracts/src/environment-nodes/definition/`), what the model sees (ids, shown attributes, actions) and never sees; registering it (`registerEnvironment` in `fluxiq`, or a host module's default export); connecting a device with `createEnvironmentClient`; testing with no device and no model calls with `createTestEnvironmentClient`; that the offline engine comes with no extra code. Small complete typechecked examples, not web. Link `../examples/android-environment.md` as the worked example. Read `docs/architecture/environments.md` (read only) for facts, then confirm them in code.
- Make sure these example topics are complete and checked somewhere you own: inputs, outputs and a check (`scraping-with-check.md`); permissions with `acts` (`safety.md`); learning and pinning a Flow (`pinning.md`); testing with no device and no model calls (`android-environment.md` section 6).
- Environment-neutral wording where text is about Core in general; web examples stay but are labelled as the web environment, and at least the guides' first example is not web-only where it can be neutral. Check spec fields in `packages/contracts/src/fluxnode/`.
- Chat: `chat-runs.md` must say the chat is a wrapper over FluxNode runs; check `packages/ui-components/src/` for what is built.
- Fix every TypeScript block to typecheck (today `pipeline.md`, `choosing-models.md`, `customizing-prompts.md`, `retries-and-deadlines.md` fail).

**Must not touch:** `docs/fluxnodes/README.md`, `docs/fluxnodes/reference/**`, `guides/replay-and-offline-building.md`, `examples/connecting-to-servers.md` (other workers own them; you may link them), and common.md's list.

**Acceptance:**
- the harness prints `typecheck: PASS` over your fifteen files;
- no em dashes, no task ids, every relative link and anchor resolves;
- report at `docs/working/fluxnode-only-plan/reports/t1127/fluxnode-guides.md`.
