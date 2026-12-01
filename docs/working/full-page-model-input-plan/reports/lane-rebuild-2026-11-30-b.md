# Lane rebuild against shared Core dev, 2026-11-30 (b)

All commands are `pnpm.cmd --filter <filter> <script>` run from each lane root. Exit code and wall-clock duration come from `$LASTEXITCODE` and a stopwatch. No step failed, so no failure output is shown.

| Lane | Step | Exit code | Duration (s) |
| --- | --- | --- | --- |
| t1015-paid-bigbox | 1 domain build | 0 | 43.3 |
| t1015-paid-bigbox | 2 domain host:build | 0 | 7.0 (ran concurrently with step 3, see note) |
| t1015-paid-bigbox | 3 browser-host build | 0 | 20.3 (ran concurrently with step 2, see note) |
| t1015-paid-bigbox | 4 extension build | 0 | 60.9 |
| t1015-paid-bigbox | 5 test-runner build | 0 | 67.4 |
| t1059-live-lane-2 | 1 domain build | 0 | 15.9 |
| t1059-live-lane-2 | 2 domain host:build | 0 | 3.6 |
| t1059-live-lane-2 | 3 browser-host build | 0 | 12.4 |
| t1059-live-lane-2 | 4 extension build | 0 | 13.5 |
| t1059-live-lane-2 | 5 test-runner build | 0 | 20.1 |
| t1060-live-lane-3 | 1 domain build | 0 | 15.1 |
| t1060-live-lane-3 | 2 domain host:build | 0 | 3.4 |
| t1060-live-lane-3 | 3 browser-host build | 0 | 10.8 |
| t1060-live-lane-3 | 4 extension build | 0 | 12.4 |
| t1060-live-lane-3 | 5 test-runner build | 0 | 17.4 |
| t1061-live-lane-4 | 1 domain build | 0 | 15.6 |
| t1061-live-lane-4 | 2 domain host:build | 0 | 3.6 |
| t1061-live-lane-4 | 3 browser-host build | 0 | 11.3 |
| t1061-live-lane-4 | 4 extension build | 0 | 12.7 |
| t1061-live-lane-4 | 5 test-runner build | 0 | 18.9 |
| t1109-real-site-lab (steps 1-4 only, uncommitted work untouched) | 1 domain build | 0 | 48.6 |
| t1109-real-site-lab | 2 domain host:build | 0 | 7.5 |
| t1109-real-site-lab | 3 browser-host build | 0 | 21.2 |
| t1109-real-site-lab | 4 extension build | 0 | 65.9 |

## Deviation from the brief

In lane t1015, steps 2 (domain host:build) and 3 (browser-host build) were dispatched in the same tool batch, so they ran concurrently rather than one after the other. Both exited 0. Their durations above are the concurrent wall-clock times. Every other step ran strictly in order.

## Not run

Per the brief: no pnpm build, check, test, test suites, Lab, browser, or panel. No source edits and no git commands. The t1109 lane's step 5 was skipped by design.
