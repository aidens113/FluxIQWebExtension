# Lane rebuild against shared Core dev, 2026-11-30 (c)

All commands are `pnpm.cmd --filter <filter> <script>` run from each lane root. Exit code and wall-clock duration come from `$LASTEXITCODE` and a stopwatch. No step failed, so no failure output is shown.

| Lane | Step | Exit code | Duration (s) |
| --- | --- | --- | --- |
| t1015-paid-bigbox | 1 domain build | 0 | 119.5 |
| t1015-paid-bigbox | 2 domain host:build | 0 | 10.4 |
| t1015-paid-bigbox | 3 browser-host build | 0 | 28.8 |
| t1015-paid-bigbox | 4 extension build | 0 | 120.6 |
| t1015-paid-bigbox | 5 test-runner build | 0 | 98.3 |
| t1059-live-lane-2 | 1 domain build | 0 | 19.2 |
| t1059-live-lane-2 | 2 domain host:build | 0 | 5.3 |
| t1059-live-lane-2 | 3 browser-host build | 0 | 14.1 |
| t1059-live-lane-2 | 4 extension build | 0 | 14.8 |
| t1059-live-lane-2 | 5 test-runner build | 0 | 25.4 |
| t1060-live-lane-3 | 1 domain build | 0 | 18.1 |
| t1060-live-lane-3 | 2 domain host:build | 0 | 4.2 |
| t1060-live-lane-3 | 3 browser-host build | 0 | 12.0 |
| t1060-live-lane-3 | 4 extension build | 0 | 13.6 |
| t1060-live-lane-3 | 5 test-runner build | 0 | 24.5 |
| t1061-live-lane-4 | 1 domain build | 0 | 18.1 |
| t1061-live-lane-4 | 2 domain host:build | 0 | 5.5 |
| t1061-live-lane-4 | 3 browser-host build | 0 | 21.8 |
| t1061-live-lane-4 | 4 extension build | 0 | 17.5 |
| t1061-live-lane-4 | 5 test-runner build | 0 | 25.3 |
| t1109-real-site-lab (steps 1-4 only, uncommitted work untouched) | 1 domain build | 0 | 269.9 |
| t1109-real-site-lab | 2 domain host:build | 0 | 81.0 |
| t1109-real-site-lab | 3 browser-host build | 0 | 79.0 |
| t1109-real-site-lab | 4 extension build | 0 | 360.6 |

## Deviation from the brief

None of the steps ran concurrently. The t1109 domain build and extension build exceeded the 180 s foreground limit and were moved to the background. Each was awaited through a completion notice before the next step started, and each exited 0.

## Not run

Per the brief: no pnpm build, check, test, test suites, Lab, browser, or panel beyond the five listed steps. No source edits and no git commands. The t1109 lane's step 5 was skipped by design.
