# t1145 merge check

## Outcome
Partial. Everything passed except one real merge fallout (Core structure audit), one harness failure that is an artifact
of where I put `--out`, and two runs not finished (`wrong-definition-refused` rerun, `--all`). No passphrase found.

## What changed and why
No source edits. Scratch only, under the session scratchpad (`harness/*`, `h-*.log`, `tsc-*.log`, `vt-*.log`). The empty
`held-security/_t1145scratch` folder was removed. The rerun writes the git-ignored `scripts/any-environment/runs/t1145-wrongdef`.

## Commands run and observed results
1. Build (gate): `cli.mjs contracts:build sdk:build client-gateway-websocket:build fluxiq:build` -> exit 0. contracts, sdk and
   client-gateway-websocket reused from stamp; fluxiq built (211 s). Run before the lead's changed-code-only change.
2. Package tsc (gate) for contracts, client-gateway-websocket, sdk, fluxiq (8 GB) -> all exit 0, no output. The lead's
   `typecheck-changed.mjs --cwd t1145/!FluxIQ` -> `58 file(s) in 3 project(s), 0 error(s), 50.2 s`.
3. Vitest (gate), changed directories only: contracts 21 files / 127 tests passed; websocket 51 files / 408 tests passed;
   fluxiq `--groups=parallel,real-sql` -> `all groups passed` (802 files, 6575 tests in the group that printed totals).
4. Harness (simulated, `--out` under the scratchpad), each followed by my byte search of every file under that out folder
   (engine-data, logs, client folders) for both orders-world passphrases, as utf8 and utf16le:
   - `--situation secret-input-on-resume`: 7 passed, 0 failed; search 81 files, 0 hits.
   - `--situation recording`: 10 passed, 0 failed; search 115 files, 0 hits.
   - `--situation wrong-definition-refused`: 49 passed, 29 failed; search 28 files, 0 hits. The failures are
     `ERR_MODULE_NOT_FOUND: Cannot find package '@fluxiq/contracts'`: the situation writes definition files into `--out`, and
     files outside the repository cannot resolve packages. My `--out` choice caused it, not the merge. The rerun with `--out`
     inside the repo was queued in the gate and not finished when I wrote this.
   - `--world records --task pause-twins` (4 runs): 2 passed, 0 failed, 2 pending (run 2 onward, WE-4, another team's); search 243 files, 0 hits.
   - `--world orders --task sign-off`: 4 passed, 0 failed; search 94 files, 0 hits.
   - `--all --model simulated`: still running when I wrote this (at `person-question`); no result. It uses the same scratchpad
     `--out`, so its wrong-definition rows will fail the same way.
5. Structure audits (direct):
   - Downstream -> `passed (243 warning(s), 524 baselined)`, exit 0.
   - Core -> exit 1: `FAIL [file-lines] packages/fluxiq/src/runtime/answer-first/act-record/record.ts: 809 lines exceeds the 800-line limit`.

## Merge fallout found, not fixed
`record.ts` is 799 lines on `dev` (t1143 grew it), 791 at t1145's commit, 809 merged. Neither side alone breaks the limit.
Fix: move one cohesive piece (likely the twin-row lookup t1145 added: `identityOf`/`foreseenOf`/`rowsOfCall`) into its own
file in `act-record/`, with its test beside it. Do not touch `.structure-baseline.json`.

## Not verified
The `wrong-definition-refused` rerun with an in-repo `--out`, the `--all --model simulated` result, and the Core audit after
the split. The passphrase search ran on every harness run that finished; hits: 0 everywhere.

## Open questions
None beyond the `record.ts` split.
