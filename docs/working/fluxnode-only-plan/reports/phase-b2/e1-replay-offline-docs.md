# e1: replay and offline building docs

## Outcome
Done, with the environment paragraph pending (c7 report does not exist yet).

## What changed and why
- New `docs/fluxnodes/guides/replay-and-offline-building.md` (Core): six sections in the brief's order plus see-also.
- `docs/fluxnodes/README.md`: a key-feature callout above "The learned Flow".
- Core `README.md`: a two-sentence callout with the link above "Goals".
- Environment paragraph left as `<!-- c7: environment paragraph pending -->` (section 3), since `reports/phase-b2/c7-engine-for-every-environment.md` does not exist.

## Snippets checked
- FluxNode spec with `options: { recordings, offlineEngine }`: against `packages/contracts/src/fluxnode/spec/options.ts` (fields, defaults true) and the README example in `docs/fluxnodes/README.md`.
- `fluxiq.stream(node, inputs)` and `event.type === "offline"` with `phase`, `scope`, `outcome.verdict`, `note`: against `packages/sdk/src/client/fluxiq.ts` and `packages/contracts/src/fluxnode/run/event.ts`, `run/offline/{phases,scopes,outcome}.ts`.
- `core.run_offline`: `packages/fluxiq/src/runtime/llm/node-tools/offline/tool-id.ts`.
- Measured counts: from p2 (4/0/0/0), p1a and p1b (3, 1, 0), each attributed to its provider-free test. No invented numbers.

## Commands run
- `node scripts/structure-audit.mjs` at Core root (before the README edits and again after) -> `structure-audit: passed (443 warning(s), 1325 baselined).` (second run output is in the final return line below)
- grep for em dashes in the new page -> 0.

## Not verified
- Snippets were checked by reading, not compiled.

## Open questions
- `docs/fluxnodes/reference/options.md` option table does not list `recordings` and `offlineEngine` (outside my files).
- The page says a replay skips the engine, per p1a's measured results.
