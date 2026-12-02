# Brief t1127/downstream-docs (worker)

Read first: `briefs/t1127/common.md` (same folder). It is binding. Then the inventory's Part B entries for the files you own (`reports/docs-inventory.md`).

**Goal.** The downstream package READMEs and user docs tell the same story as the root: the extension is a FluxNode client that mounts Core's chat wrapper, reaches Core only through `@fluxiq/sdk`, and hosts the web environment; the panel owns keys, settings and projects.

**You own (downstream tree):**
- `apps/extension/README.md`, `apps/scenario-lab/README.md`, `domain/README.md`
- `packages/boundary-audit/README.md`, `packages/real-site-policy/README.md`, `packages/test-evidence/README.md`
- `docs/user/README.md`, `install.md`, `quickstart.md`, `permissions.md`, `privacy-policy.md`, `store-listing.md`

**What to do:**
- Check the code before every claim: how the extension connects (`apps/extension/src/background/panel/fluxnode-run/`, `apps/extension/src/panel/chat/`), what the popup and settings show, whether the extension still offers key entry, what the domain package exports (`domain/src/index.ts`). The web environment has not yet moved onto `defineEnvironment`; that migration is planned. Say what is true today, and do not describe the old recording, proposal or project-part doors as live if the code no longer has them.
- User docs: plain words for a person installing and using the extension. Keys: say add the model key in the panel; if the extension still has its own key entry, note the discrepancy in your report. Pairing as it works today. Remove "create a project in Automation Studio first" steps if the code no longer needs them; the panel owns project creation, the extension shows projects and the current Flow. Mention that a task the extension has learned runs again with no model calls (replay), linking Core's `https://github.com/aidens113/FluxIQ/blob/main/docs/fluxnodes/guides/replay-and-offline-building.md`.
- `privacy-policy.md`, `permissions.md`, `store-listing.md`: keep disclosures accurate to what the code sends today (the model now gets the whole current view, not a bounded sample, if the code says so; check `domain/src` page-view code). These are legal-facing: change only what is inaccurate, and list each change in your report.
- Lab and test package READMEs: the Lab drives FluxNode runs; check `packages/test-runner/src/flow-lane/fluxnode-run/` before saying how.

**Must not touch:** downstream `README.md` (another worker owns it), `docs/architecture/**`, `.clinerules/`, `MVP_AGENT_INSTRUCTIONS.md`, `reports/`, and common.md's list.

**Acceptance:**
- the harness prints `typecheck: PASS` over your files (or reports `blocks checked: 0`);
- no em dashes, no task ids, every relative link resolves;
- report at `docs/working/fluxnode-only-plan/reports/t1127/downstream-docs.md`.
