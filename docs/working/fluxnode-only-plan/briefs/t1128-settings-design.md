# Brief: phase E design, one settings system with overrides at every layer (design only)

**Goal.** Write the implementation plan for phase E as a working document another agent can execute without rediscovering anything. Read `docs/working/fluxnode-only-plan.md`, "Phase E", which is binding, with the user's words. Change no source code.

**Worktree.** `C:/Users/osrs_/FluxStuff/fxwork/t1128-settings-design`, branch `task/t1128-settings-design`. Core is at `C:/Users/osrs_/FluxStuff/fxwork/!FluxIQ` (dev), read-only.

**Investigate first.** Read Core's code and record what you find:
- **Every setting today:** where it is declared, read, defaulted and overridden. Include the FluxNode `options` and `overrides`, the SDK's connection and run options, the panel's settings, the offline settings resolver t1114 added (`framework/automation-service/service/offline-settings/resolve.ts`), purse and model choice, humanness, judge, timeouts, retries and environment variables.
- **Every layer that exists today:** default, environment variable, file, panel workspace and project, client, FluxNode, run. Note how each layer reaches the code.
- **Where a run's settings are recorded,** if they are.

**Then design:**
- **One registry.** Each setting is declared once: key, schema, default, description, the layers it may be set at, and whether it is behaviour or access.
- **One resolver.** Resolution order, lowest first: default, self-host file, panel workspace, panel project, client, FluxNode, run. The resolver returns each effective value with its layer.
- **The self-host file.** Format, location (a command-line flag or environment variable), validation with plain errors naming the key and the problem, and how the panel shows file-set values.
- **Overrides on both client paths.** The SDK's client and run layers and a FluxNode's `options`/`overrides` accept any registered setting, and today's fixed sets become registry entries.
- **Provenance.** Each run records every effective value and its layer, shown in the run's details.
- **Access settings.** Sign-in, IAM, tenant isolation, which keys and servers exist, and the dangerous-act permission question: which layers may set them.

  The lead's reading, not yet confirmed by the user, is that only Core's default, the self-host file and the panel may set access settings; clients, FluxNodes and runs may not. Design it that way, as one switch in the registry, and mark it pending the user's answer.
- **Migration.** Every current reader moves to the registry, with no behaviour change for existing users.
- **Phases.** Partitioned by file, each with its tests and acceptance checks.
- **Risks,** and what the docs must show (the config file, plus an override at each layer).

**Output.**
- A new working document `docs/working/settings-plan.md`, in the format of `docs/working/agent-working-doc-protocol.md`: header block, Current State of at most 150 lines, findings, design, phases and Work Ledger.
- Add a "Paired document" line pointing to `../!FluxIQ/docs/working/settings-plan.md`, which the lead creates later.
- Name every file you cite with its path.
- Run `node scripts/structure-audit.mjs --rule working-docs --update`, then the audit, which must pass.

**Must not touch:** any source, test or other doc; git.

**Report:** your return contract only (no separate report file); the document is the deliverable.
