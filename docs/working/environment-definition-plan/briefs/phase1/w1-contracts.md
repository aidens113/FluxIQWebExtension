Status: Assigned 2026-11-30 by the phase 1 sub-supervisor to one `worker` (Sonnet). Task t1113.
Goal: add the portable environment-node wire types, identity declaration and key digest to `@fluxiq/contracts` as a new public subpath `@fluxiq/contracts/environment-nodes`.
Core tree: `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ` (CORE below). Never run mutating git.
Read: plan `C:/Users/osrs_/FluxStuff/!FluxIQWebExtension/docs/working/environment-definition-plan.md` sections "Words", "On the wire", "Identity" (the shapes are frozen; copy them exactly); CORE `docs/architecture/code-structure.md` sections "Files" and "Tests"; CORE `packages/contracts/src/fluxnode.ts` + `package.json` (entry pattern); CORE `packages/contracts/src/dataset-captures/digest.ts` (the portable SHA-256 to reuse).
Owned: new `CORE/packages/contracts/src/environment-nodes/**` (one exported thing per file, `index.ts` barrel, tests in `environment-nodes/tests/`); new entry `CORE/packages/contracts/src/environment-nodes.ts`; the `"./environment-nodes"` entry in `CORE/packages/contracts/package.json` `exports` (nothing else in that file; never the version).
Must not touch: anything else in Core or downstream; `.structure-baseline.json`; working documents.
Exports required (names fixed; other lanes build against them):
- types `EnvironmentNode`, `EnvironmentNodeAttributeValue`, `EnvironmentNodeBounds` ({x,y,width,height}), `EnvironmentView`, `EnvironmentNodeCompare`, `EnvironmentNodeIdentity`, `EnvironmentNodeIdentityAttribute` ({weight, compare}) exactly as the plan writes them.
- `ENVIRONMENT_NODE_COMPARES`: the seven compare names, readonly, in the plan's order.
- zod schemas `environmentNodeSchema` (recursive children), `environmentViewSchema`, `environmentNodeIdentitySchema`. The identity schema refuses: a negative or non-finite weight; an unknown compare; an `idFrom` name that is neither a declared attribute nor `role`/`text`/`value`; `sameNodeAt`/`ambiguousWithin` outside [0,1]. Inferred types must equal the hand-written types (add a type-level assertion in a test).
- `environmentNodeKeyDigest(parts: readonly string[]): string`: SHA-256 (the `@noble/hashes` sha256 the dataset digest uses) over an unambiguous length-prefixed UTF-8 encoding of `parts`, returned as lowercase RFC 4648 base32 (alphabet `abcdefghijklmnopqrstuvwxyz234567`, no padding). Synchronous, browser-safe (no `node:` import, no `crypto` global).
Rules: no web term (page, site, URL, DOM, selector, click, browser, tab, scroll, element, xpath) in any file, name, comment, test or fixture; use neutral made-up data (a ledger, a kitchen panel). Say "environment node", never bare "node" in prose.
Tests (`environment-nodes/tests/*.test.ts`): schemas accept the plan's examples and refuse each bad case above; digest is stable (pin one known output), differs for `["ab","c"]` vs `["a","bc"]`, uses only the base32 alphabet.
Acceptance checks (run each, read the output):
1. `cd CORE/packages/contracts && pnpm.cmd exec vitest run src/environment-nodes` -> all pass.
2. `cd CORE && pnpm.cmd --filter @fluxiq/contracts check` -> exit 0.
3. `cd CORE && pnpm.cmd --filter @fluxiq/contracts build` -> exit 0 and `packages/contracts/dist/environment-nodes.js` exists.
4. `cd CORE && node scripts/structure-audit.mjs` -> no new violation in your paths (report any failure elsewhere verbatim, do not fix it).
Report: write `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/phase1/w1-contracts.md`: file list, exported names with one-line meaning, each check's command and observed result. End your final message with the return contract.
