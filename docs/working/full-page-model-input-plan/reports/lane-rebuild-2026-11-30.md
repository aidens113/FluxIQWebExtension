# Lane rebuild against Core dev, 2026-11-30

Commands: `pnpm.cmd --filter <name>` for each step, run lane by lane, in order. No source edited, no git run. Logs are in `scratchpad/rebuild-logs/`.

| Lane | Step | Command (filter) | Exit | Duration (s) |
| --- | --- | --- | --- | --- |
| t1015-paid-bigbox | 1 | @fluxiq-web-extension/domain build | 0 | 45 |
| t1015-paid-bigbox | 2 | @fluxiq-web-extension/domain host:build | 0 | 7 |
| t1015-paid-bigbox | 3 | @fluxiq-web-extension/browser-host build | 0 | 19 |
| t1015-paid-bigbox | 4 | @fluxiq-web-extension/extension build | 0 | 63 |
| t1015-paid-bigbox | 5 | @fluxiq-web-extension/test-runner build | 0 | 64 |
| t1059-live-lane-2 | 1 | @fluxiq-web-extension/domain build | 0 | 13 |
| t1059-live-lane-2 | 2 | @fluxiq-web-extension/domain host:build | 0 | 4 |
| t1059-live-lane-2 | 3 | @fluxiq-web-extension/browser-host build | 0 | 12 |
| t1059-live-lane-2 | 4 | @fluxiq-web-extension/extension build | 0 | 13 |
| t1059-live-lane-2 | 5 | @fluxiq-web-extension/test-runner build | 0 | 19 |
| t1060-live-lane-3 | 1 | @fluxiq-web-extension/domain build | 0 | 14 |
| t1060-live-lane-3 | 2 | @fluxiq-web-extension/domain host:build | 0 | 4 |
| t1060-live-lane-3 | 3 | @fluxiq-web-extension/browser-host build | 0 | 12 |
| t1060-live-lane-3 | 4 | @fluxiq-web-extension/extension build | 0 | 12 |
| t1060-live-lane-3 | 5 | @fluxiq-web-extension/test-runner build | 0 | 20 |
| t1061-live-lane-4 | 1 | @fluxiq-web-extension/domain build | 0 | 13 |
| t1061-live-lane-4 | 2 | @fluxiq-web-extension/domain host:build | 0 | 3 |
| t1061-live-lane-4 | 3 | @fluxiq-web-extension/browser-host build | 0 | 12 |
| t1061-live-lane-4 | 4 | @fluxiq-web-extension/extension build | 0 | 12 |
| t1061-live-lane-4 | 5 | @fluxiq-web-extension/test-runner build | 0 | 20 |
| t1109-real-site-lab | 1 | @fluxiq-web-extension/domain build | 0 | 41 |
| t1109-real-site-lab | 2 | @fluxiq-web-extension/domain host:build | 0 | 7 |
| t1109-real-site-lab | 3 | @fluxiq-web-extension/browser-host build | 0 | 18 |
| t1109-real-site-lab | 4 | @fluxiq-web-extension/extension build | 0 | 62 |
| t1109-real-site-lab | 5 | @fluxiq-web-extension/test-runner build | **2** | 49 |

## Failure: t1109-real-site-lab, step 5 (test-runner build), exit 2

Last lines of the log. The build was `node ../../scripts/check/core-build.mjs && ... test-runner:build -- "node scripts/clean-dist.mjs && tsc -p tsconfig.json"`. The `tsc` step fails with type errors. These are in `domain/src/client/index.ts` (TS2834/TS2835, missing `.js` extensions under node16 resolution) and in `packages/test-runner` sources, which import from `@fluxiq-web-extension/domain/client`:

```
../../domain/src/client/index.ts(27,15): error TS2835: Relative import paths need explicit file extensions ... (node16/nodenext)
... (about 14 more TS2834/TS2835 errors in domain/src/client/index.ts, lines 27-40)
src/live-llm/tests/live-llm-plan.test.ts(29,3): error TS2375: ... with 'exactOptionalPropertyTypes: true' ... scenarioNetworkPolicy: "loopback-only" not assignable to "reviewed-real-site"
src/real-site/review/tests/fixture.ts(23,376): error TS2741: Property 'budget' is missing in type ... but required in type 'AttemptOutcomeRecord'.
src/real-site/session/authorize-command.ts(1,10): error TS2305: Module '"@fluxiq-web-extension/domain/client"' has no exported member 'WEB_AUTOMATION_HOST_SCOPE_KEYS'.
src/real-site/session/authorize-command.ts(1,42): error TS2305: ... no exported member 'webAutomationActionFromGatewayCommand'.
src/real-site/session/install-target-scope.ts(2,10): error TS2305: ... no exported member 'WEB_AUTOMATION_HOST_SCOPE_KEYS'.
src/real-site/session/target-policy.ts(1,15): error TS2305: ... no exported member 'WebAutomationActionCommand'.
src/real-site/tests/series.test.ts(6,303): error TS2741: Property 'budget' is missing in type ... but required in type 'AttemptOutcomeRecord'.
ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL  @fluxiq-web-extension/test-runner@0.1.0 build ... 
Exit status 2
```

Cause not diagnosed (out of scope for this brief). The failing names suggest the lane's test-runner sources and the Core-side `domain/client` barrel disagree after the Core dev move, but this is a claim from the error text, not verified.

## Notes on the run

The first attempt used a script bug (the filter and script name were passed as one quoted argument). Every step in every lane exited 1 in about 1 second with `ERROR Unknown option: 'recursive'`. Those results were discarded. The script was corrected to split the arguments, and the full run above is the second attempt.

## Not verified

- Only the build commands were run. No tests, lint, Lab, browser or panel was run, as the brief required.
- The root cause of the t1109 `tsc` errors was not investigated.
- The t1109 lane's uncommitted work was not inspected or touched, only built.
