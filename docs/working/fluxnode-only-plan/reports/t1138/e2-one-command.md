# t1138 e2: one `fluxiq` command

## Outcome

Done, with the build caveat below. Whichever package is installed and whichever bin the package manager links, `fluxiq` does `init`, `dev`, `storage`, `runs`, `inspect`, `pin`, `learn`, `help`. The design in the brief worked as written.

## What was wrong and why

Core's `fluxiq` and `@fluxiq/sdk` both install a `fluxiq` bin. The engine's knew only `dev` and `storage`, so when pnpm linked it, `init`, `learn`, `runs`, `inspect` and `pin` answered "Unknown command". The two bins also had separate help texts and the docs told people to run the SDK's file by path.

## What changed (Core, `C:/Users/osrs_/FluxStuff/fxwork/t1138/!FluxIQ`)

- `packages/sdk/src/cli/`: one command table (`run-cli.ts`) taking an optional `CliEngine` port (`cli-engine.ts`: `dev`, `storage`). With no port it uses `delegated-engine.ts` (the old `dev-command.ts`, now also for `storage`): it finds `node_modules/fluxiq`, runs that package's own bin as a child with IPC, and says plainly which package to install (exit 1) when it is missing. `<command> --help` and `help <command>` print that command's part (`command-help.ts`) before any command runs; `help-text.ts` is the full list with env variables and which commands need the engine. `dev-usage.ts` and `storage-usage.ts` carry the engine's usage text. `index.ts` exports `runCli`, `HELP_TEXT`, `COMMAND_HELP`, `CliEngine`, `CliIo`. `dev-command.ts` removed.
- `packages/sdk/package.json`: new export `./cli`. `bin` unchanged.
- `packages/fluxiq/src/server/cli/`: `main.ts`/`run-command.ts` now run the SDK's `runCli` with this engine's `dev` and `storage` in process (`ENGINE`). The `dev` body moved unchanged in behaviour to `dev-command.ts` (`runDevCommand`, returns the exit code; signals, IPC `fluxiq.ready`, disconnect-on-refusal, settings-file error handling are the same lines). No loop is possible: the engine bin never delegates, and the SDK bin only ever runs the engine bin.
- `packages/fluxiq/package.json`: `@fluxiq/sdk` moved from devDependencies to dependencies. `pnpm-lock.yaml` updated with `pnpm install --lockfile-only --offline` (3 lines).
- Outside my owned paths, small and needed: root `tsconfig.base.json` (path `@fluxiq/sdk/cli`) and `packages/fluxiq/vitest.config.ts` (alias for it, beside the existing `@fluxiq/sdk` one).
- Docs: `docs/fluxnodes/README.md` (the "way round" paragraph replaced by one description of the one command), `docs/fluxnodes/guides/keys-and-access.md` (link text no longer says "if it answers Unknown command"), `packages/sdk/README.md` (`dev` row, new `storage` and `help` rows).

Help drift: the engine's usage stays where its arguments are parsed (`DEV_USAGE`, `STORAGE_USAGE`). The SDK holds copies (it cannot import the engine), and `packages/fluxiq/src/server/cli/tests/one-command.test.ts` fails when the SDK's help for `dev` or `storage` no longer contains the engine's text verbatim.

Structure audit rules: none forbids the engine depending on `@fluxiq/sdk`. Build order is by workspace dependencies (sdk already built before fluxiq in `pnpm build`). Docker: `deploy/docker/Dockerfile` already copies `packages/sdk/package.json` and builds the whole workspace; the image does not run the engine bin. No other packaging copies package dirs (`git grep packages/sdk` in yml, Dockerfile, cloud). Downstream (this repository) does not use the engine bin by path.

## Commands run and observed results

- sdk `tsc --noEmit`: no errors.
- sdk `vitest run src/cli` (ran the package's 10 files): 73 passed, 1 skipped (the skip was there before). New `one-command.test.ts`: 7 passed (help text, `help`/`--help`/`-h`/none identical, per-command `--help` without running it, unknown command exit 2, dev/storage via a given engine, via a fake engine package in `node_modules/fluxiq` with args and exit code passed, and the not-installed message exit 1).
- fluxiq `tsc --noEmit`: errors only in files other workers edit (`answer-first/run-control/open.ts` line 33, `run-control/tests/ending.test.ts`); none in `server/cli`.
- fluxiq `vitest-groups --groups=parallel,real-sql src/server/cli` (before the file rename): parallel 11 files, 87 tests passed (including the three real spawns of both built bins: same `help`, `storage --help`, `runs` with no server gives `fluxiq: Could not reach the engine...` exit 1, no stack); real-sql 3 files, 13 tests passed (`run-dev`, `run-storage-command`, `dev-settings-file`, unchanged).
- Real scratch project (scratchpad `e2-project`, both packages `link:`ed by pnpm; the engine's bin won `.bin/fluxiq`): `init --help`, `storage --help`, `runs --help`, `help` printed and exited 0; `init` created keys; `runs` with no server: plain error exit 1; `storage inspect` ran in process (exit 1, "no data directory", plain). The SDK's bin by path in the same project: `storage inspect` delegated to the engine, same output and exit 1; `dev --bogus` gave the engine's usage, exit 2. A project with only the SDK: `fluxiq dev` printed the install message, exit 1.
- Structure audit after fixing two of my findings (a `run-` prefix group of three files: renamed `run-dev-command.ts` to `dev-command.ts`; a test import past a barrel): only FAILs left are other workers' files (`carried-on.ts` failure-as-empty, `resumed-recordings.test.ts` statement-packing).
- Red proof: temporarily changing `Default: 3000` to `3001` in `packages/sdk/src/cli/dev-usage.ts` made the drift test fail (`AssertionError: expected 'Usage: fluxiq dev ...' to contain ...`). Restored with the Edit tool.

## Not verified

- `pnpm build` of fluxiq exits 1 only because of another worker's `answer-first/run-control/open.ts(33,169)`; the emitted `dist/server/cli/*.js` is current and the spawn tests used it, but the build was not stamped and `runtime-build-identity.json` was not written. Re-run the fluxiq build once that file is fixed.
- Final run after the file rename, `vitest-groups --groups=parallel,real-sql src/server/cli/tests src/tests/readme-quick-start.test.ts`: parallel 2 files 12 tests passed (incl. the 7 `one-command` tests with real bin spawns); real-sql 3 files 11 tests passed (`run-dev`, `dev-settings-file`, `readme-quick-start` 4 tests).
- The built-bin spawn tests skip when `dist` is not built (untracked output), so a checkout that has not built both packages skips them silently.
- A bare `npm`/yarn install layout was not tried, only pnpm with `link:`. `fluxiq dev` was not started live through the SDK bin (only its refusal path and `--bogus`).

## Open items

- `fluxiq`'s npm package now depends on `@fluxiq/sdk` at runtime; publishing order sdk then fluxiq matters at the next release (the lead's promote handles versions; I bumped none).
- `packages/fluxiq/src/server/cli/index.ts` lists `./dev-command.ts` after `./run-command.ts`; alphabetical order would be nicer, harmless.
