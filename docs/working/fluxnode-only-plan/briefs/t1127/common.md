# t1127 docs pass: rules shared by every worker brief

**Trees.** Core `C:/Users/osrs_/FluxStuff/fxwork/t1127/!FluxIQ`, downstream `C:/Users/osrs_/FluxStuff/fxwork/t1127/!FluxIQWebExtension`, both on branch `task/t1127-docs-pass`. Never switch branches, never run git that changes anything. Both repositories are public.

**The one story every doc tells** (user, 2026-11-30; plan `docs/working/fluxnode-only-plan.md` "Phase D" in the downstream tree, read only if your brief says so):
1. FluxNodes are the only way into FluxIQ. Clients wrap them; there is no other door.
2. `@fluxiq/sdk` connects to any server: the local engine, a hosted panel, a self-hosted server, the cloud. `@fluxiq/sdk/client` is the browser-safe entry; `@fluxiq/sdk` adds the Node conveniences (key chain, profiles, signing keys, the `fluxiq` CLI).
3. An environment (web, Android, a desktop, a kiosk, anything) plugs in through `defineEnvironment`: nodes with attributes, each attribute with a matching weight and an opt-in `showToModel`; Core scores attributes and mints node ids; the model sees only ids, the attributes marked `showToModel`, and each node's actions. Say "environment node", not "element", in Core docs.
4. The chat (`@fluxiq/ui-components`) is a wrapper over FluxNode runs that every client mounts.
5. The panel owns configuration: model keys, settings, projects. Clients show what is happening.
6. **Replay and the offline build engine are the headline feature.** First run explores live and saves a Flow; the build tests it offline against every recording with no live actions and no model calls of its own; later runs replay with zero model calls; a broken run repairs itself and saves the repair. Recordings and the offline engine are on by default; a person can turn either off in the panel or in a FluxNode's `options`. Use only the counts measured in Core `docs/fluxnodes/guides/replay-and-offline-building.md`; claim nothing beyond them.

**Facts as built (checked 2026-12-01, do not contradict):**
- `FluxIQ.connect({ url?, credential?, settings?, fetch? })`; credential kinds `api-key` (`key`), `paired-client` (`token`), `panel-session`. No `url` means the local engine; no credential is open mode, which only a local engine accepts. The SDK takes `https://` anywhere and `http://` only on this machine; it has **no** `allowUnencryptedConnection` option.
- `allowUnencryptedConnection: true` exists only on `createEnvironmentClient` (`@fluxiq/client-gateway-websocket`): it lets `ws:`/`http:` name another machine, is off by default, is never allowed with an API key, and sends the token in clear, so trusted local networks only. `createEnvironmentClient` refuses the `api-key` credential today.
- `createTestEnvironmentClient` (same package) runs an environment with no device; `defineEnvironment` is exported by `@fluxiq/contracts/environment-nodes`; `registerEnvironment` by the `fluxiq` package.
- Keep tokens out of a start address.
- Two things are changing under another task right now: a run result's ending status (a failed status is being added) and how the starting screen is recorded. Describe them as they are in the code today and list every place you did so in your report.

**Writing rules.**
- Write with the file tools (Write/Edit) only: no shell redirects, `sed -i`, `node -e`, or scripts that write docs. A text-encoding audit fails corrupted text.
- No em dashes (U+2014) anywhere you write; no task ids (`t1114`), lane codes or working-document links in public docs; plain words for a developer meeting FluxIQ for the first time; short sentences.
- Every import and call in a doc must exist in the built API. Check it against the package's `src/index.ts` (or the subpath's index) and the type it names.
- Every TypeScript block is a complete small program with its imports. Fence pure type listings or partial shapes as ```` ```ts nocheck ```` and keep those few. Typecheck your files with
  `node C:/Users/osrs_/AppData/Local/Temp/claude/bc302d3e1bd85154/43a5d5e1-fd52-4040-88b3-9ccf6139a0ca/scratchpad/doc-examples/check-docs.mjs <your-label> <md files...>`
  (each block becomes its own module, checked against the built Core packages). It must print `typecheck: PASS`. Do not edit the harness.
- Check every relative link and `#anchor` you write resolves. Do not delete a file other docs link to; rewrite it instead.
- Must not touch: `docs/architecture/**` (both repos), Core `docs/fluxnodes/reference/options.md`, any source, test, generated file (`framework-reference.md`), `AGENTS.md`/`CLAUDE.md`/`CODEX.md`, working documents other than your own report.

**Report** to `docs/working/fluxnode-only-plan/reports/t1127/<your-label>.md` in the downstream tree: each file changed with one line on what it now says; where the code differs from the inventory (`docs/working/fluxnode-only-plan/reports/docs-inventory.md`); the typecheck command and its last two output lines; `nocheck` blocks and why; places describing the two changing things above; open questions. End your final message with the return contract.
