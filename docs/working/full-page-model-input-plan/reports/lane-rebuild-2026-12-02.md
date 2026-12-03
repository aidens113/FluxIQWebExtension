# Lane rebuild, 2026-12-02

Downstream dev 4bb238de0 (per brief; lane HEADs not re-read). Core dev b2cddb787 in the shared checkout, untouched. Lanes run one at a time, steps in order. Commands run from each lane root with pnpm.cmd. No failures.

| Lane | Step | Command | Exit code | Last lines printed |
| --- | --- | --- | --- | --- |
| t1015-paid-bigbox | 0 | pnpm install --frozen-lockfile --prefer-offline | 0 | `. prepare: Done` / `Done in 1.9s` |
| t1015-paid-bigbox | 1 | --filter @fluxiq-web-extension/domain build | 0 | `{"build-cache":"reuse","step":"domain:build","reason":"inputs and outputs match the stamp",...}` (rerun; first run was also 0 with a full build) |
| t1015-paid-bigbox | 2 | --filter @fluxiq-web-extension/domain host:build | 0 | `{"build-cache":"build","step":"domain:host-build",...,"source":"command"}` |
| t1015-paid-bigbox | 3 | --filter @fluxiq-web-extension/browser-host build | 0 | `{"build-cache":"build","step":"browser-host:build",...,"source":"command"}` |
| t1015-paid-bigbox | 4 | --filter @fluxiq-web-extension/extension build | 0 | `extension build: e2e-chromium: verified 26 files` / `{"build-cache":"build","step":"extension:build",...}` |
| t1015-paid-bigbox | 5 | --filter @fluxiq-web-extension/test-runner build | 0 | `{"build-cache":"build","step":"test-runner:build",...,"source":"command"}` |
| t1059-live-lane-2 | 0 | pnpm install --frozen-lockfile --prefer-offline | 0 | `. prepare: Done` / `Done in 1.1s` |
| t1059-live-lane-2 | 1 | --filter @fluxiq-web-extension/domain build | 0 | `{"build-cache":"reuse","step":"domain:build",...,"source":"store"}` |
| t1059-live-lane-2 | 2 | --filter @fluxiq-web-extension/domain host:build | 0 | `{"build-cache":"reuse","step":"domain:host-build",...,"source":"store"}` |
| t1059-live-lane-2 | 3 | --filter @fluxiq-web-extension/browser-host build | 0 | `{"build-cache":"reuse","step":"browser-host:build",...,"source":"store"}` |
| t1059-live-lane-2 | 4 | --filter @fluxiq-web-extension/extension build | 0 | `{"build-cache":"reuse","step":"extension:build",...,"source":"store"}` |
| t1059-live-lane-2 | 5 | --filter @fluxiq-web-extension/test-runner build | 0 | `{"build-cache":"reuse","step":"test-runner:build",...,"source":"store"}` |
| t1060-live-lane-3 | 0 | pnpm install --frozen-lockfile --prefer-offline | 0 | `. prepare: Done` / `Done in 1.6s` |
| t1060-live-lane-3 | 1 | --filter @fluxiq-web-extension/domain build | 0 | `{"build-cache":"reuse","step":"domain:build",...,"source":"store"}` |
| t1060-live-lane-3 | 2 | --filter @fluxiq-web-extension/domain host:build | 0 | `{"build-cache":"reuse","step":"domain:host-build",...,"source":"store"}` |
| t1060-live-lane-3 | 3 | --filter @fluxiq-web-extension/browser-host build | 0 | `{"build-cache":"reuse","step":"browser-host:build",...,"source":"store"}` |
| t1060-live-lane-3 | 4 | --filter @fluxiq-web-extension/extension build | 0 | `{"build-cache":"reuse","step":"extension:build",...,"source":"store"}` |
| t1060-live-lane-3 | 5 | --filter @fluxiq-web-extension/test-runner build | 0 | `{"build-cache":"reuse","step":"test-runner:build",...,"source":"store"}` |
| t1061-live-lane-4 | 0 | pnpm install --frozen-lockfile --prefer-offline | 0 | `. prepare: Done` / `Done in 1.4s` |
| t1061-live-lane-4 | 1 | --filter @fluxiq-web-extension/domain build | 0 | `{"build-cache":"reuse","step":"domain:build",...,"source":"store"}` |
| t1061-live-lane-4 | 2 | --filter @fluxiq-web-extension/domain host:build | 0 | `{"build-cache":"reuse","step":"domain:host-build",...,"source":"store"}` |
| t1061-live-lane-4 | 3 | --filter @fluxiq-web-extension/browser-host build | 0 | `{"build-cache":"reuse","step":"browser-host:build",...,"source":"store"}` |
| t1061-live-lane-4 | 4 | --filter @fluxiq-web-extension/extension build | 0 | `{"build-cache":"reuse","step":"extension:build",...,"source":"store"}` |
| t1061-live-lane-4 | 5 | --filter @fluxiq-web-extension/test-runner build | 0 | `{"build-cache":"reuse","step":"test-runner:build",...,"source":"store"}` |

Notes:
- Lane t1015 steps 1 to 5 were first run with the exit code read after a pipe, which reported the pipe's status. Step 1 was rerun with the code read from pnpm itself (exit 0). Steps 2 to 5 were captured from pnpm directly.
- Lanes t1059, t1060 and t1061 were captured directly from pnpm for every step.
- Lane t1015 step 1 was rebuilt by the first command and reused on the rerun; the other lanes restored from the shared build store.
- The step 2 host:build in t1015 reported `"source":"command"` on its first run, not a store restore.

Failure output: none.
