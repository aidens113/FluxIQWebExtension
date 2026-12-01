# GZ docs (t1113 phase 1, fix round 2)

## Outcome

Done. Authored docs now describe round 2 as built. The two reconciliation-only docs in Core and `page-evidence.md` had nothing to change.

## What changed and why

Core, `CORE/docs/architecture/environments.md`:
- Secrets: `environment.secret_not_a_list`, what a non-list `secret` drops, and the client screening its own results.
- Continuity: new "When an id is kept" (exact value differs, unweighted `idFrom` differs, absent or secret tells nothing apart, all three pairing paths, weighted flags and counters).
- "An id names only the node it was shown on": the hidden-value refusal, answered `environment.node.gone`.
- Runs: release at session end, and the both-errors `AggregateError`.
- "Nothing else reaches a model": rewritten as two lines of defence. By shape: typed identity record only, others withheld whole, `record_withheld`. By value: length floor, shown-word rule, per-session, `value_withheld`. Plus the whole-token fixed sentence and the client answer screen.
- Actions: replay and the dispatcher share the live path's consequence and target checks, `permission_not_recorded`, `client_changed`, `parameter_unbound`.
- Recording: secret typed text recorded as withheld and taken from run parameters on replay.
- Lasting acts: `null` means not lasting; recompute after the wait (`consequences_changed`); `gone` vs `changed`.
- Client: URL scheme rule, `unsupported_url`, answer-not-kept and interrupted outcomes by commit status, `server.retire_commands` and retention until retirement with no count limit, question fields, `durable`, `unknown` with `lasting`.

Other files:
- `CORE/docs/fluxnodes/examples/android-environment.md`: URL rule, result screening, interrupted outcomes, retirement, `durable`, fixed sentence in place of `[withheld]`.
- `CORE/docs/architecture/automation-studio/client-gateway.md`: reconciliation paragraph (retire), storage area (`durable`), new paragraph on retirement, question fields and `unknown_not_lasting`.
- `CORE/packages/client-gateway-websocket/README.md`: reconcile bullets, `retire`, seen store retention (the old "newest 64" is gone), `durable`.
- `DS/docs/architecture/extension-client.md`: "last 16 remembered" replaced by retention until retirement; the `not_seen` paragraph now covers question fields, `server.retire_commands`, `durable` session storage, the Firefox memory fallback and the dispatcher's reading of `unknown_not_lasting`.
- Not changed because nothing in them described this: `CORE/docs/architecture/automation-studio.md`, `llm-flow-bootstrap.md` and `DS/docs/architecture/page-evidence.md`. Their grep hits for reconcile or withheld concern other mechanisms.

## Code and report mismatches found

- GP's report says `environments.md` should describe `record_withheld` and `value_withheld`; done. GX's report lists the README and `client-gateway.md` as stale; done.
- GA says the unweighted `idFrom` comparison applies to resolve only when the session has `identity`; the doc states the rule without this edge, since the run path always passes it.
- GD's `E/index.ts` does not re-export `client-text/`; the doc names `screenEnvironmentClientAnswer` without claiming the public entry. The same holds for `environmentSavedNode` and `environmentRecordForModel`.
- Not checked against code: the extension's `ServerCommandChannel` details (session noting, `retire` call) are taken from GX's report, not re-read in source.
- I did not describe GD's report-level hedge that a hidden value spelled like a shown value is not held by the client-answer screen beyond the general rule; the doc states it for the model-text value screen only (as GP built it).

## Commands run and observed results

1. `cd CORE && node scripts/structure-audit.mjs` -> `structure-audit: passed (591 warning(s), 1747 baselined).` Docs-links are included in the audit. `git status --short .structure-baseline.json` printed nothing.
2. `cd DS && node scripts/structure-audit.mjs` -> `structure-audit: passed (267 warning(s), 579 baselined).` `git status --short .structure-baseline.json` printed nothing.
3. Web-term grep on added lines of the four Core files: one hit, "browser" in the storage-area paragraph of `client-gateway.md`. That sentence ("In a browser it is session storage ... forgotten when the browser closes") was there before; the line was rewrapped. No em dashes were added.
4. Export greps (each found a non-test `export`):
   - `ENVIRONMENT_TEXT_WITHHELD_SENTENCE`: `contracts/.../text-screen/withheld-sentence.ts`
   - `environmentSavedNode`: `fluxiq/.../targets/saved-node.ts`
   - `environmentRecordForModel`: `fluxiq/.../evidence/model-text/record-for-model.ts`
   - `screenEnvironmentClientAnswer`: `fluxiq/.../client-text/screen-client-answer.ts`
   - `screenEnvironmentClientResult`: `client-gateway-websocket/.../result-text/screen-result.ts`
   - `ClientGatewayCommandRetirement`: `fluxiq/.../command-reconcile/retirement.ts`
   - `ClientGatewayStorageArea`: `client-gateway-websocket/.../storage-area/area.ts`
   - `server.retire_commands`: present in `contracts/.../server-message.ts`.
   - The error codes I name were found in source by grep: `record_withheld`, `value_withheld`, `secret_not_a_list`, `permission_not_recorded`, `consequences_changed`, `parameter_unbound`, `unsupported_url`, `insecure_url`, `unknown_not_lasting`, `answer_not_kept`.

## Not verified

- Line endings: git warns LF will become CRLF on two edited Core docs. I did not change how the files were written.
- `environment.client_changed` and `environment.node.changed` on the dispatcher path come from GD's report; I did not re-read the dispatcher.

## Open questions or contradictions found

None beyond the mismatch notes above.
