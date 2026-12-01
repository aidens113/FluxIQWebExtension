# w1-contracts report

## Outcome
Done. `@fluxiq/contracts/environment-nodes` added in Core (`CORE` = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`).

## What changed and why
Under `CORE/packages/contracts/src/`:
- `environment-nodes.ts` (public entry), `environment-nodes/index.ts` (barrel)
- `environment-nodes/compare.ts`: `ENVIRONMENT_NODE_COMPARES` (seven names, plan order), type `EnvironmentNodeCompare`
- `environment-nodes/view.ts`: type `EnvironmentView`; `view-schema.ts`: `environmentViewSchema`
- `environment-nodes/node/` (`type.ts` `EnvironmentNode`, `attribute-value.ts` `EnvironmentNodeAttributeValue`, `bounds.ts` `EnvironmentNodeBounds`, `schema.ts` `environmentNodeSchema` recursive, `index.ts`)
- `environment-nodes/identity/` (`type.ts` `EnvironmentNodeIdentity`, `attribute.ts` `EnvironmentNodeIdentityAttribute`, `schema.ts` `environmentNodeIdentitySchema`, `index.ts`)
- `environment-nodes/key-digest.ts`: `environmentNodeKeyDigest(parts)`: SHA-256 (`@noble/hashes`) over 4-byte big-endian length-prefixed UTF-8 parts, lowercase unpadded base32; uses only `TextEncoder`/`DataView`.
- tests: `environment-nodes/tests/schemas.test.ts`, `tests/key-digest.test.ts`
- `packages/contracts/package.json`: added the `"./environment-nodes"` export only.

Identity schema refuses negative/non-finite weight, unknown compare, `idFrom` names not declared or role/text/value, `sameNodeAt`/`ambiguousWithin` outside [0,1].

Notes: the structure audit forced the `node/` and `identity/` subdirectories (shared filename prefixes). `environmentNodeSchema` uses a cast to its declared type because the repo's strict optional-property setting rejects zod's inferred `T | undefined` for `T?`; the type-equality test therefore guards the declared type, runtime tests guard behaviour.

## Commands run and observed results
- `pnpm.cmd exec vitest run src/environment-nodes` (in packages/contracts) -> 2 files, 7 tests passed.
- `pnpm.cmd --filter @fluxiq/contracts check` -> exit 0 (after fixing a TS2322 and the audit-driven restructure).
- `pnpm.cmd --filter @fluxiq/contracts build` -> succeeded; `packages/contracts/dist/environment-nodes.js` exists.
- `node scripts/structure-audit.mjs` -> "passed (590 warning(s), 1747 baselined)" (it first failed two naming rules, fixed by the subdirectories).
- Pinned digest `["ledger","row"]` -> `o5e6n2ba2p3fkvvbgm2f6c3yjriyebvvuvugxwetwtu3qqiyktba`, cross-checked against an independent node:crypto implementation (same output).
- grep for forbidden web terms in the new files -> no matches.

## Not verified
Browser bundling of the entry (no `node:` imports by inspection only). Full contracts test suite not run.

## Open questions or contradictions
None.
