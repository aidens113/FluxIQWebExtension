# Brief: a sample environment for Core's quick start, and the key guide

**Goal.** Core's README quick start (t1127) has a developer run `fluxiq dev` and then a first FluxNode. Today `fluxiq dev` serves only the environment module named by `FLUXIQ_HOST_MODULE`, so Core alone has nothing to run against without the web extension. Fix that and the missing guide:
1. **Sample environment.** Ship a small sample environment in Core, so the quick start runs end to end with Core alone. Base it on the made-up kiosk environment the environment tests use (`packages/fluxiq/src/framework/environments/tests/{made-up-environment.ts,kiosk-context.ts,fake-client.ts}`). Make it a real example, outside Core's logical code: for instance `examples/kiosk-environment/` at Core's root, or a package the CLI can load. It has a `defineEnvironment` definition with weights and `showToModel`, and a small simulated client.

   `fluxiq dev --example kiosk` (or the clearest equivalent you find in the CLI) serves it, and says plainly on start that it is serving the sample environment. When no host module and no example is given, `fluxiq dev` says how to pick one, rather than starting with nothing. The environment tests keep using the same definition, imported from the example, so there is one copy.
2. **Key guide.** Write `docs/fluxnodes/guides/keys-and-access.md`, by hand, covering:
   - how a developer gets a FluxIQ credential for a local panel, a self-hosted panel and a hosted workspace: a panel session, a paired client, an API key (find each flow in the code: the panel's key and pairing screens, the server routes, the SDK's credential options);
   - where model provider keys are added (the panel);
   - what each credential may do.

   Link it from the Core README quick start and `docs/fluxnodes/README.md`.
3. **The quick start.** Update the Core README quick start and `docs/fluxnodes/guides/replay-and-offline-building.md`, if needed, to use the sample environment.

**Trees.** Core `C:/Users/osrs_/FluxStuff/fxwork/t1129/!FluxIQ`, downstream `C:/Users/osrs_/FluxStuff/fxwork/t1129/!FluxIQWebExtension` (report only), branch `task/t1129-sample-environment`.

**Must not touch:** the files t1125 is changing (check `git -C C:/Users/osrs_/FluxStuff/fxwork/t1125/!FluxIQ status --porcelain` and `diff --name-only dev...HEAD` before editing any file; if one you need is there, stop and report). Also git, and working docs except your report. Write files with the file tools only; no em dashes in docs.

**Acceptance** (quote each command and its output):
- `fluxiq dev --example kiosk` starts and serves the sample environment, and a first FluxNode against it runs to `achieved` with a scripted model or with no model, as the quick start says;
- the environment tests pass using the moved definition;
- `pnpm --filter fluxiq check`;
- every code block in the changed docs typechecks (the scratchpad harness `C:/Users/osrs_/AppData/Local/Temp/claude/bc302d3e1bd85154/43a5d5e1-fd52-4040-88b3-9ccf6139a0ca/scratchpad/doc-examples/check-docs.mjs`, pointed at this tree's built packages);
- `node scripts/structure-audit.mjs`.

**Report** to `docs/working/fluxnode-only-plan/reports/t1129-sample-environment.md`. End with the return contract.
