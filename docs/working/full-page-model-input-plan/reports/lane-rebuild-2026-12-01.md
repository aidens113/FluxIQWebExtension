# Lane rebuild, 2026-12-01

Downstream dev bb4b6ed9b. Lanes run one at a time, steps in order. Commands run from each lane root with pnpm.cmd. No failures.

| Lane | Step | Command | Exit code | Seconds |
| --- | --- | --- | --- | --- |
| t1015-paid-bigbox | 0 | pnpm install --frozen-lockfile --prefer-offline | 0 | 7 |
| t1015-paid-bigbox | 1 | --filter @fluxiq-web-extension/domain build | 0 | 149 |
| t1015-paid-bigbox | 2 | --filter @fluxiq-web-extension/domain host:build | 0 | 17 |
| t1015-paid-bigbox | 3 | --filter @fluxiq-web-extension/browser-host build | 0 | 43 |
| t1015-paid-bigbox | 4 | --filter @fluxiq-web-extension/extension build | 0 | 161 |
| t1015-paid-bigbox | 5 | --filter @fluxiq-web-extension/test-runner build | 0 | 123 |
| t1059-live-lane-2 | 0 | pnpm install --frozen-lockfile --prefer-offline | 0 | 2 |
| t1059-live-lane-2 | 1 | --filter @fluxiq-web-extension/domain build | 0 | 39 |
| t1059-live-lane-2 | 2 | --filter @fluxiq-web-extension/domain host:build | 0 | 11 |
| t1059-live-lane-2 | 3 | --filter @fluxiq-web-extension/browser-host build | 0 | 36 |
| t1059-live-lane-2 | 4 | --filter @fluxiq-web-extension/extension build | 0 | 83 |
| t1059-live-lane-2 | 5 | --filter @fluxiq-web-extension/test-runner build | 0 | 164 |
| t1060-live-lane-3 | 0 | pnpm install --frozen-lockfile --prefer-offline | 0 | 4 |
| t1060-live-lane-3 | 1 | --filter @fluxiq-web-extension/domain build | 0 | 75 |
| t1060-live-lane-3 | 2 | --filter @fluxiq-web-extension/domain host:build | 0 | 35 |
| t1060-live-lane-3 | 3 | --filter @fluxiq-web-extension/browser-host build | 0 | 85 |
| t1060-live-lane-3 | 4 | --filter @fluxiq-web-extension/extension build | 0 | 119 |
| t1060-live-lane-3 | 5 | --filter @fluxiq-web-extension/test-runner build | 0 | 227 |
| t1061-live-lane-4 | 0 | pnpm install --frozen-lockfile --prefer-offline | 0 | 5 |
| t1061-live-lane-4 | 1 | --filter @fluxiq-web-extension/domain build | 0 | 90 |
| t1061-live-lane-4 | 2 | --filter @fluxiq-web-extension/domain host:build | 0 | 29 |
| t1061-live-lane-4 | 3 | --filter @fluxiq-web-extension/browser-host build | 0 | 102 |
| t1061-live-lane-4 | 4 | --filter @fluxiq-web-extension/extension build | 0 | 156 |
| t1061-live-lane-4 | 5 | --filter @fluxiq-web-extension/test-runner build | 0 | 84 |

Notes:
- All filter names resolved, so no `pnpm -r ls` lookup was needed.
- The t1060 test-runner build passed the foreground limit and ran in the background. Its time is the command's own measured duration.

Failure output: none.
