# Brief: phase D, the hand-written docs and READMEs pass (sub-supervisor)

**Goal.** Rewrite both repositories' READMEs and authored docs, by hand, so they tell one true story:
- FluxNodes are the only way into FluxIQ;
- the SDK connects to any server, local, hosted, self-hosted or cloud;
- an environment plugs in through `defineEnvironment`;
- the chat is a FluxNode wrapper;
- the panel owns configuration;
- **replay and the offline build engine are the headline feature.**

The user's words and the full requirements are in the downstream plan `docs/working/fluxnode-only-plan.md`, "Phase D", which is binding. Read it whole. Work from the inventory `docs/working/fluxnode-only-plan/reports/docs-inventory.md` (2026-11-30), and update it where today's code differs.

**Trees.** Core `C:/Users/osrs_/FluxStuff/fxwork/t1127/!FluxIQ`, downstream `C:/Users/osrs_/FluxStuff/fxwork/t1127/!FluxIQWebExtension`, branch `task/t1127-docs-pass` in both.

**What "done" means:**
- **Root READMEs.** Each opens with a quick start a developer can follow top to bottom: install, start a local engine or point at a hosted one, write a first FluxNode, run it, read the result. Replay and the offline engine are near the top, with a worked example where the model-call count falls to zero. Use the counts measured in phase C, in `docs/fluxnodes/guides/replay-and-offline-building.md` (Core), and claim nothing beyond them.
- **Examples, each small, complete and checked:**
  - inputs, outputs and a check;
  - permissions (`acts`);
  - connecting to each server kind with each credential, including `allowUnencryptedConnection` and its limits;
  - learning and pinning a Flow;
  - testing with no device and no model calls;
  - defining an environment with weights and `showToModel`.
- **Checked against the code.** Every import and call in a doc is checked against the exported API as built. Make each code example compile: put it in a scratch file and typecheck it against the built packages, and say how in your report.
- **Plain words.** No internal codes or task ids in public docs, no em dashes, written for a developer meeting FluxIQ for the first time.
- **Package READMEs** (`packages/*`, `apps/*` in both repositories) say what the package is for and how to use it, consistent with the root.

**Must not touch** (t1125 is changing the code these describe, and updates them itself):
- `docs/architecture/**` in both repositories;
- `docs/fluxnodes/reference/options.md`;
- any source file, test or working document other than your report and the inventory;
- git.

If a doc you own must describe something t1125 is changing (the run result's ending status, the starting screen), describe it as it stands on `dev` and list it in your report for a touch-up after t1125 merges.

**Tiers.** Sonnet workers, one per README or doc group, partitioned by file. Opus for the root READMEs and the replay and offline section. About five workers.

**Acceptance:**
- every code example typechecks (quote the command and output);
- the structure audit passes in both repositories (`node scripts/structure-audit.mjs`, which checks docs links and text encoding);
- a list of every file changed, with one line on what it now says.

**Report** to `docs/working/fluxnode-only-plan/reports/t1127-docs-pass.md`, workers to `reports/t1127/<label>.md`. Do not commit. End with the return contract.
