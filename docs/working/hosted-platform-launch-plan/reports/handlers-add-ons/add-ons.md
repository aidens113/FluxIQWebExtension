# Report: add-ons (worker)

## Outcome
Partial. Code, tests and docs are written; the tests have not run, because the heavy gate never admitted them (see Not verified).

## What changed and why
New, all under `apps/extension/src/background/add-ons/` plus one doc:
- Gate and parsing: `handle-add-on-message.ts` (`handleAddOnMessage(message, sender)`; refuses unless sender.id is a string other than our own, `sender.tab` absent, parses as `fluxiq.addon.*` with `fluxiqAddOn: 1`, and for non-hello the record is active and holds the capability), `parse-add-on-message.ts`, `refusal.ts`, `error-code.ts`.
- Consent: `storage.ts` (`fluxiq.addOns` in `chrome.storage.local`, validated by `is-add-on-records.ts`, writes serialised), `record.ts`, `handle-hello.ts` (unknown -> pending + `consent_required`, no popups), `decide-add-on.ts` (`decideAddOn(sender, decision)`, refuses unless `isControlPage(sender)`; grant must be within what was requested; revoke or narrowing cancels offers in flight).
- Offers: `offer-need.ts` (`offerNeed(need)`, exported, not wired), `cancel-need-offers.ts`, `in-flight-offers.ts`, `apply-need-outcome.ts` (`resolved` on a permission need refused and the offer ends `declined: refused_by_guard`), `send-to-add-on.ts` (failed send -> `declined: lost_reply`), `need/` (kind, decline reasons, final, details; mirrors Core's `handlers/types.ts`, sending only kind, where, step label, tabId, ids).
- Capabilities `needs.person_check`, `needs.sign_in`, `needs.permission_notify`; `api-version.ts` (1).
- Sample: `sample/` (`SAMPLE_ADD_ON_MANIFEST` with `notifications` only; `createSampleAddOn({ notify, deadlineMs })` giving `hello()` and `onMessage()` which notifies and replies `declined: relayed`).
- Tests: `tests/add-ons.test.ts` (fake `chrome`): sample refused until `decideAddOn` grants then accepted; unknown sender pending; `sender.tab` refused; every `RUNTIME_MESSAGES` value refused externally; version mismatch and unknown type; revoke with cancel; narrowed grant; resolved refused on permission (both as message and as reply); failed send -> lost_reply; decide refused from non-control-page senders; damaged storage.
- Doc: `docs/architecture/add-ons.md` (API reference, codes, versioning, consent and revocation, what an add-on never gets, sample walkthrough, marketplace later).
- Design choices: no size or deadline caps in the parser (the structure audit's bounds register forbids unregistered fixed bounds and I do not own that file); the sample's deadline is a parameter for the same reason.

## Commands run and observed results
- `node scripts/structure-audit.mjs` (in the tree), after fixes -> one FAIL left: `[working-docs] docs/working/README.md is out of date with the documents' header blocks` (not my path; the lead regenerates it with `pnpm structure:baseline`). All my earlier failures (bounds-register x3, failure-as-empty, naming x2) are gone.
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <tree>` -> only 3 errors, all in `tests/add-ons.test.ts` (`node:assert/strict`, `node:test`, `setImmediate` not found). The same tool reports the same two `node:` errors on an untouched existing test (`activity/tests/send-answer.test.ts`), so it is the tool's handling of test files (tsconfig excludes `**/tests/**`), not this change. No errors in any non-test file.
- `EXTENSION_TEST_BUILD_LABEL=t1190-addons node .../heavy-slots/heavy-slot.mjs run t1190-addons -- node scripts/test-extension.mjs background/add-ons` -> queued for over an hour with no output; stopped by me. `heavy-slot.mjs status` showed no holders, 25 queued, physical available about 0.2-0.36 GB against the gate's 1 GiB reserve, so nothing was admitted. I did not run the tests outside the gate.

## Not verified
- The new tests have not run at all; they may have defects. Run: `node scripts/test-extension.mjs background/add-ons` in `apps/extension` (label `t1190-addons`) once the gate admits it.
- Whether an external send wakes a sleeping MV3 worker or Firefox event page; no browser exercise.

## Open questions or contradictions found
- Gate deadlock: physical memory sits under the 1 GiB reserve, so the oldest queued ticket (`rv-image`) never starts and everything behind it waits. The lead may need to free memory or clear the queue.

## Wiring needed (not applied; files not mine)
`externally_connectable` key, Chrome manifest only (hosted-sign-in owns manifests):
```json
"externally_connectable": { "ids": ["*"] }
```
No `matches`, so no web page can connect. The release permission review (`scripts/release/**`, not mine) does not check this key yet.

`apps/extension/src/background/index.ts`, beside the existing `chrome.runtime.onMessage` registration:
```diff
+import { handleAddOnMessage } from "./add-ons/index";
...
+chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
+  void handleAddOnMessage(message, sender).then(sendResponse);
+  return true;
+});
```
And the panel's Add-ons page (panel-product) calls `decideAddOn(sender, decision)` from a background route for control pages only, and reads `addOnStorage.read()`. Firefox: the same listener; the gecko id is still the placeholder.

```text
Outcome: Partial
Changed: apps/extension/src/background/add-ons/** (new: 27 files incl. need/, sample/, tests/), docs/architecture/add-ons.md, docs/working/hosted-platform-launch-plan/reports/handlers-add-ons/add-ons.md
Validation: `node scripts/structure-audit.mjs` -> only the unrelated working-docs README FAIL remains; `typecheck-changed.mjs` -> only test-file node-types errors (same on an untouched existing test); extension tests not run (heavy gate never admitted them)
Not verified: the new tests' pass/fail; MV3 worker wake on external message; any browser behaviour
Report: C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/handlers-add-ons/add-ons.md
Notes: Gate stalled: ~0.3 GB physical free vs 1 GiB reserve, 25 queued, no holders.
Notes: Wiring diff for background/index.ts and the manifest key are in the report.
