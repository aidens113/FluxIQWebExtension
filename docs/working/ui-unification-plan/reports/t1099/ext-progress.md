# t1099 / ext-progress: the extension tells Core what a running command waits on

## Outcome

Done. While a `server.execute_action` command runs, the extension now sends
`client.action_progress { commandId, kind, reason?, seconds? }` (Core's stable contract) for each
noticeable wait, then `acting` when that wait ends, and nothing after the command's result.

## What changed and why

**Shared debounce** (`apps/extension/src/shared/action-progress/`, new). The worker and the page use the same code:
- `progress-port.ts`: the `ActionProgressPort` that waiting code calls (`wait(kind, reason?, knownMs?)` returns an end
  function; `humanness(plannedMs)`), and `NOTICEABLE_WAIT_MS = 400`.
- `action-progress-waits.ts`: `ActionProgressWaits`, the debounce. A wait is told only if it is still going after
  400 ms. A wait whose length is known and is 400 ms or more is told at once with `seconds` (rounded, at least 1).
  A known wait under 400 ms is never told. A told wait that ends is followed by `acting`, unless an older told wait is
  still open, in which case that older wait is told again. `close()` is the result: it clears every timer and nothing
  is ever told after it. Humanness is told at most once per command, and only when the plan totals 400 ms or more.
  Each field is written by name, never spread. A sender that throws is swallowed with a best-effort marker.
- `reported-wait.ts` (`reportedWait(port, kind, reason, run, knownMs?)`). `progress-message.ts` (`fluxiq.action.progress`).
  `read-progress-message.ts` reads a page message as the contract or drops it: kind and reason must come from the
  closed sets, and seconds must be a positive integer.

**Worker** (`background/connection/action-progress/command-progress-book.ts`, new). `CommandProgressBook` keeps one
entry per running command. `begin(commandId)` returns that command's port, and `end(commandId)` closes the entry. It
listens on `chrome.runtime.onMessage` only while some command is open. It forwards a page message only when the
sender's id is the extension's own, the command is still open, and the words are from the closed sets.
`ServerCommandChannel` opens the entry when `execute_action` starts and passes the port to
`ExtensionRuntimeCommandRouter.executeAction(…, { progress })`. It closes the entry as the first step of
`sendActionResult`, before the result is sent, and again in the command's `finally`. `sendProgress` sends only while
`gateway.state() === "connected"`. Nothing is queued in the outbox, because a wait reported after a reconnect is
already over. A failed send is swallowed.

**How the page knows the command id.** `content/action-runtime/execute-action.ts` already gets `action.commandId`.
It builds `workerProgress(commandId)` (`content/action-runtime/progress/`, new), passes it into the verbs as the new
optional `ContentActionDependencies.progress`, and closes it once the verb returns.

**Sources wired** (port → kind/reason):
- `runtime/action-runner.ts`: page readiness before an in-page action → `page_loading/loading`. A read sent again across a navigation → `page_loading/navigation`. The port is also handed to the tab request, the tab action, the navigation pace, `withPagePace`, the click landing (through `LandedTabAccess.progress`) and the Next continuation.
- `runtime/automation-tab.ts`: a navigate's drive → `page_loading/loading`. A new tab opened for a navigate → `page_loading/new_tab`.
- `runtime/browser-tab.ts`: an open with a URL, a switch waiting for its tab to appear, and a switch waiting for that tab to finish loading → `page_loading/new_tab`.
- `runtime/click-landing.ts`: a started navigation on its way to commit → `page_loading/navigation`. A tab opened by a press settling → `page_loading/new_tab`.
- `runtime/next-page-continuation.ts`: the new document settling after the reply was lost → `page_loading/navigation`.
- `background/page-pace/`: `OriginPace.reserveTurn` returns `{ waitMs, afterRefusal }`, and `reserve` delegates to it. `afterRefusal` is true while the wait comes from a refusal's hold. `paceNavigation` and `withPagePace` report `site_pace/rate_limited` during a refusal's hold and `site_pace/loads_spaced` otherwise, with seconds. In `withPagePace`, the page does the waiting, so the worker ends the reported wait after `waitMs` or when the read returns.
- `content/action-runtime/recovery/attempt.ts`: each back-off → `retrying` with seconds. The reason comes from `retryReasonFor(fault)` in the new `retry-reason.ts`: target absent/ambiguous → `target_missing`, disabled → `control_disabled`, interference (blocking dialog, obstructed target) → `in_the_way`, any other fault → `page_changed`. The page-work wait for a target that is not shown yet → `retrying/target_missing`.
- `content/action-runtime/rate-limit-notice.ts` (new optional third parameter `progress`): a going-too-fast notice seen before its countdown is readable → `site_pace/rate_limited`. A "busy" refusal, or a control still working on the press after the window → `page_loading/page_busy`. Both end when the watch ends.
- `content/actions/click.ts`: the press made once more → `retrying/ignored_press`.
- `content/actions/type.ts`: the typing gaps total → one `humanness` wait for the whole text. `content/actions/scroll.ts`: the dwell → `humanness`.
- Docs: `docs/architecture/extension-client.md` adds `client.action_progress` to the client-message list and a "Command Progress" section with the source table and the rules.

**Test harness edits needed by the new optional capability.** Four content test proxies threw when the verb read
`deps.progress`, or returned a throwing function for it: `actions/tests/click/dependencies.ts`, `actions/tests/execute.test.ts`,
`actions/tests/covered-press-clears.test.ts`, `action-runtime/required-choices/tests/required-choices.test.ts`. They
now return it as absent. `actions/tests/click/press.ts` gained `PressOptions.progress`.

## Commands run and observed results

- `heavy-slot run t1099-ext-progress -- node node_modules/typescript/bin/tsc -p apps/extension/tsconfig.json --noEmit` → exit 0, no diagnostics. The first attempt went through the `node_modules/.bin/tsc` shell shim, and slot containment refused it (error 193, not a Win32 binary). I re-ran it with `node`. This run came after the last change to non-test source; afterwards only test files and docs changed.
- First test sweep, `scripts/test-extension.mjs` with `EXTENSION_TEST_BUILD_LABEL=t1099-ext-progress` and filters for every changed area plus all of `src/runtime/tests/` → 614 tests, 576 pass, 38 fail. Causes: (a) my recovery test used a code name that does not exist (`BLOCKING_DIALOG`, real name `BLOCKED_BY_DIALOG`); (b) the test proxies listed above choked on `deps.progress`. I fixed both.
- Second sweep, same filters but with all of `src/content/actions/tests/` and `required-choices/` added and `src/runtime/tests/` narrowed to the action-runner, automation-tab, browser-tab, next-page-continuation and click-landing files → `# tests 617  # pass 617  # fail 0`.
- Third run, automation-tab, browser-tab and next-page-continuation after the structure fixes → `# tests 45  # pass 45  # fail 0`.
- Final run, next-page-continuation after switching its sender to the tab-gate barrel → `# tests 13  # pass 13  # fail 0`.
- `node scripts/check/model-text.mjs` → `model-text: ok (202 scenario tokens, 579 model-facing Core files, 14483 string literals)`, in every run.
- `node scripts/structure-audit.mjs` (final run) → `structure-audit: 1 violation(s) across 1 rule(s)`. Earlier runs flagged things I caused, and all are fixed: three test directories went over the 25-file limit, so I folded my new runtime, rate-limit and channel tests into existing files (`action-runner`, `automation-tab`, `browser-tab`, `next-page-continuation`, `rate-limit-notice`, `server-command-channel` tests); one packed statement; one `as never`; one restricted `chrome.tabs` read; one import that reached into a file instead of its directory. The remaining failure, `[working-docs] docs/working/README.md is out of date`, is not mine: it comes from the lead's edit to `docs/working/ui-unification-plan.md`.

## Not verified

- No live browser check. The progress messages were not watched reaching a real Core, and the panel status was not seen updating. Ordering between the page's runtime message and the frame's reply rests on the book dropping anything for a closed command; it is not proven across browser IPC.
- The source tests use a recording port. They show each source calls the port with the right kind and reason. The rules ("under 400 ms tells nothing", "acting after a told wait", "nothing after the result") are tested on the real debounce, on the book, and on the channel (`server-command-channel.test.ts`). They are not re-tested end to end through each source.
- I did not run the domain typecheck. Nothing in `domain/src/client/**` needed to change: the contract needs no capability, and an older Core ignores the message.
- I did not run the whole extension suite. Of the runtime tests, only the five files listed were in the second sweep (the whole directory ran in the first sweep, where none of the failures were in the runtime).

## Open questions or contradictions found

- **The brief's "rate-limit notice wait → site_pace/rate_limited (seconds)" does not match the code.** The extension never waits out a notice's named wait. A notice with a countdown ends the command at once with `RATE_LIMITED` and `retryAfterMs`, and Core waits that time itself (`recovery/fault.ts` `ABSORBED_ELSEWHERE`). The only notice wait inside the extension is the watch staying open for a countdown it cannot read yet. I report that wait as `site_pace/rate_limited` without seconds, because its length is unknown. Telling the named wait would be one message just before the result, about a wait Core is about to report in its own words.
- **Misclick pause not reported.** Its planned pause is 150 + rand×250 ms, so always under 400 ms, and it can never qualify. The pager press's misclick is skipped for the same reason.
- **Reason for a navigate.** A navigate's drive is reported as `loading` ("waiting for the page to finish loading"). `navigation` is kept for a page that a press or a Next step moved to ("the next page"). The brief left the choice to each caller.
- **No `acting` flicker guard for back-to-back waits.** A switch-by-path that waits for its tab to appear and then for it to load can send `page_loading`, `acting`, `page_loading`.
- **Slow existing tests.** Each `next-page-continuation` test took 20-40 s in these runs, consistent with its stub running `waitForTabReady` to its deadline. The wrapper adds no wait, so this is probably how the tests already behaved, but I did not run a baseline to confirm it. My new test there takes about as long.
