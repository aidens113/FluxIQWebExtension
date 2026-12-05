# Live Run Debug: `run-mxahuymc-01b9d239` (`real-site/eldorado-osrs-mining`)

## What happened
- **Model & Budget:** `claude-haiku-5-5` (Anthropic), `$0.25` task ceiling, 4 attempts via extension chat.
- **Outcome:** Failed during browser navigation before any chat message or model call ran (`0` steps, `0` model calls, `$0.00` spent).
- **Observed error:** `page.goto: net::ERR_NAME_NOT_RESOLVED at https://www.eldorado.gg/` (`waiting until "domcontentloaded"`).
- **Evidence folder:** `test-runs/attempts/run-mxahuymc-01b9d239`.

## Root cause
`t1139` set `publicWeb: true` on `realSiteNetworkPolicy(...)` so Playwright's route guard (`installDeterministicNetworkGuard`) allows public websites on `lab real-attempt`, but `launchGuardedPersistentContext` still called `networkContainmentArgs(...)` unconditionally, appending Chromium's `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1` switch. That blocked all public DNS resolution inside Chromium before Playwright routes were even evaluated.

## What changed next
- Updated `packages/test-runner/src/guarded-browser/containment-args.ts` and `launch-guarded-context.ts` so `policy.publicWeb === true` omits `--host-resolver-rules` while retaining `--no-proxy-server` and the deterministic local/private network guard (`708f68c1e`).
- Added unit tests in `containment-args.test.ts` and `launch-guarded-context.test.ts` (`11/11` guarded-browser tests passed, `test-runner` rebuilt cleanly).
- Relaunching `lab real-attempt` on `eldorado-osrs-mining.json` with `claude-haiku-5-5` and `$0.25` cap, watching live and auditing every model step.
