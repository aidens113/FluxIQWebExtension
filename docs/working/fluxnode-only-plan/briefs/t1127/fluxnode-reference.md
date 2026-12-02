# Brief t1127/fluxnode-reference (worker)

Read first: `briefs/t1127/common.md` (same folder). It is binding. Then the inventory's "docs/fluxnodes/**" entries (`reports/docs-inventory.md`).

**Goal.** Make Core's FluxNode index and reference pages environment-neutral, true to the built API, and checked; add one connection example page.

**You own (Core tree):**
- `docs/fluxnodes/README.md` (the FluxNodes index and its quick start; keep it consistent with the root README's: connect, define, run, read the result; link the replay page near the top as the headline)
- `docs/fluxnodes/reference/spec.md`, `errors.md`, `limits.md`, `overrides.md`, `sdk-connect.md`, `http-api.md`
- new `docs/fluxnodes/examples/connecting-to-servers.md` (exact name; the root README links it)

**What to do:**
- Environment-neutral: `runtime` is an environment's id, supplied by `defineEnvironment`; `start` and `scope` are defined by that environment. Where web fields appear (`start: "https://..."`, `scope.sites`), present web as one environment, and give at least one non-web example where an example shows a spec. Check the spec's real fields in `packages/contracts/src/fluxnode/` before you write them; describe what the code validates, not what the inventory guessed.
- Replace site/page/click/scroll wording with environment/view/act where the text is about Core in general.
- `connecting-to-servers.md`: one small complete example per server kind (local engine, hosted panel, self-hosted server, cloud) and per credential (`api-key`, `paired-client`, `panel-session`, none), for `@fluxiq/sdk` (Node) and `@fluxiq/sdk/client` (browser); the Node key chain (`FLUXIQ_KEY`, key files, profiles: check `packages/sdk/src/keys/`); what is refused and why; `allowUnencryptedConnection` exactly as common.md states it (environment clients only, its limits, the SDK has no such option); tokens out of start addresses.
- Fix every existing TypeScript block to typecheck (today `overrides.md` fails); keep reference tables accurate to `packages/contracts/src/fluxnode/` and `packages/sdk/src/`.
- Do not describe options.md's settings beyond linking it (another task owns it).

**Must not touch:** `docs/fluxnodes/reference/options.md`, `docs/fluxnodes/guides/**`, other `docs/fluxnodes/examples/*`, and common.md's list.

**Acceptance:**
- the harness prints `typecheck: PASS` over your eight files;
- no em dashes, no task ids, every relative link and anchor resolves;
- report at `docs/working/fluxnode-only-plan/reports/t1127/fluxnode-reference.md`.
