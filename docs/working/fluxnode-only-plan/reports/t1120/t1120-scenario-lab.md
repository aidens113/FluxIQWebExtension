# t1120 scenario-lab report

## Outcome
Partial: no failure reproduced in this worktree; nothing changed.

## What changed and why
No files changed. All named tests passed on the first and later runs, so I found no cause to fix. The last scenario source change is 659f344a5 (t1094, 2026-11-27), which predates the sweep. A fixture, script or oracle edit to "fit" a failure I cannot see would be a guess.

## Commands run and observed results
- `node ../../scripts/build-cache/cli.mjs scenario-lab:build` -> reuse (inputs match the stamp).
- photo-social `breadth-paths.test.js` and `honest-and-naive-paths.test.js` -> breadth wrong paths: priya-tags, august-over-1300, kiln-notes all `ok`; honest paths: both named subtests `ok`. The output was cut by `head` during the naive-paths suite, so the end counts were not read.
- local-classifieds `browser.test.js` -> `# pass 8`, `# fail 0` (dining tables `ok`, 9.7 s).
- dining tables test re-run 3 times -> `# pass 1 # fail 0` each time.
- `pnpm --filter @fluxiq-web-extension/scenario-lab check` -> printed a build-cache line with no tsc errors, but the step was not stamped ("inputs changed while it ran (domain, packages/test-runner/dist)"), because other lanes edit those paths concurrently. I did not read an explicit exit code.

## Not verified
- The original failures. The duplicate `a[href=".../item/1055628457179429/"]` link (strict-mode violation) did not recur. My guess is that it appeared when the run happened mid-edit or under load by other lanes. It may be a timing flake: two renders of the same listing link while the feed was re-rendering. That is not confirmed.
- Whether the photo-social failures came from the test run seeing another lane's half-written `packages/test-runner/dist` or domain output.

## Open questions or contradictions
If the supervisor still sees these failures on a clean tree, send me the exact error output and the commit being tested, and I will trace it.
