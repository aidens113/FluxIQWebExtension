# t1105 status wording follow-through

## Outcome

Resolved all 24 new web-wording fingerprints without adding baseline entries. Core now supplies meaningful domain-neutral loading, destination, service pacing, target and action fallbacks. All 11 progress reasons remain distinct. Trusted status.text overrides, wire kind/reason codes, elapsed timing and control flow are unchanged.

## Changed owners

- runtime/automation-activity/progress/words.ts and adjacent words/command-progress tests.
- ui/activity-status/status/words.ts and adjacent tests/pacer-status.test.ts.
- engine/automation/step-loop/arrival.ts and retry-wait.ts, plus adjacent tests/live-status.test.ts (expanded by lead after read-only discovery).

The engine source diff changes only emitted string literals. No audit scripts, configuration, baselines, packages, schemas, controllers or capture code were edited in this follow-through.

## Verification

- Selected web-domain-wording scan with current adopted baseline: 0 failures; 801 existing fingerprints suppressed. Read-only HEAD comparison showed 18 new fingerprints (22 occurrences) in the initial two modules; the remaining 6 fingerprints came from the two engine owners, reconciling the original 24 failures.
- Final affected vitest run: 5 files, 47 tests passed, including both new engine retry-reason cases. Command: pnpm.cmd exec vitest run src/runtime/automation-activity/progress src/ui/activity-status/tests/pacer-status.test.ts src/runtime/automation-activity/tests/live-status.test.ts src/engine/automation/step-loop/tests/live-status.test.ts (cwd packages/fluxiq).
- Shared UI: pnpm.cmd exec vitest run src/chat/work-header/tests/status-line.test.ts src/chat/work-header/tests/work-header-view.test.ts -> 2 files, 24 tests passed.
- Existing web-specific status.text override cases remain unchanged and pass; added a full-sentence override with whitespace/punctuation coverage. Tests also verify distinct progress reason labels, status-only relay behavior and wait timing.
- Initial pnpm.cmd exec tsc --noEmit --incremental --tsBuildInfoFile node_modules/.cache/t1105-status-followthrough.tsbuildinfo stopped after about 132 seconds at Node's default 2 GB heap limit, without source diagnostics. Retried after final source freeze with node --max-old-space-size=4096 node_modules/typescript/bin/tsc --noEmit --incremental --tsBuildInfoFile node_modules/.cache/t1105-status-followthrough.tsbuildinfo (cwd packages/fluxiq): exit 0, no diagnostics.
- git diff --check passed.

## Not verified

No browser, paid/provider runs or full suites. No git mutations performed.
