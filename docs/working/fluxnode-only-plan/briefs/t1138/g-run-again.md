# t1138 g (Sonnet): the extension's Run again starts the right FluxNode

Read `briefs/t1138/common.md`, then `reports/t1138/c-secret-inputs.md` ("Not changed, outside the brief").

**Goal.** Worker c read that the extension's Run again starts from `task.<hex>` while a chat task's FluxNode is `chat.<hex>`, so it would be refused `unknown_fluxnode`. Prove it with a test against what Core really names a chat task's FluxNode (trace both sides: Core `service/fluxnode` / `runtime/conversations/fluxnodes` naming, the panel's own Run again, and downstream `apps/extension/src/panel/chat/transport/ports/results/run-again.ts` with `background/panel/fluxnode-run/**`). If true, fix the cause: the client uses the FluxNode name Core's record carries rather than deriving its own. If Core's record does not carry it, report what is missing; do not add a second derivation. Check the tasks screen and the Flow list for the same derivation. No compatibility alias.
**Owned paths:** downstream `apps/extension/src/{background/panel/fluxnode-run,panel/chat/transport/ports,panel/tasks}/**` and `shared/protocol.ts`. Core only read.
**Acceptance.** Test that fails before; extension tests of changed directories (`node scripts/test-extension.mjs <paths>`), `pnpm check` of `apps/extension` (errors outside your paths named), downstream structure audit.
**Report:** `docs/working/fluxnode-only-plan/reports/t1138/g-run-again.md` (downstream).
