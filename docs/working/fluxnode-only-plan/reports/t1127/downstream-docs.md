# downstream-docs report

Outcome: Done

## What changed (one line each)

- `apps/extension/README.md`: rewritten. The extension is a FluxNode client that mounts Core's chat, reaches runs only through `@fluxiq/sdk/client` with the paired-client token (held in the background), and has no key entry. Panel layout updated to the real screens. Dropped the stale `client.recording_entry` message and the 1,000/300 element counts (the code no longer sends the first and the state cap is now 1,500).
- `domain/README.md`: says what the package registers today, states that `defineEnvironment` migration is planned and the domain still builds its own handles and matches, notes the panel owns keys, and adds a "what the model sees" section (checked in `domain/src/runtime/llm-evidence`).
- `apps/scenario-lab/README.md`: added a paragraph that it only serves fixtures and the runner's Flow lane runs FluxNode runs through the SDK with recordings and offline engine on.
- `docs/user/README.md`: opens with the replay story (explore once, offline test, zero-call replay, self-repair), panel owns keys, link to Core replay guide.
- `docs/user/quickstart.md`: key step says add it in the panel (extension only shows it, opens the panel); replaced the per-flow "Adaptation" switch with recordings and offline testing (on by default, off in the panel); removed "create a project in Automation Studio" steps and the "this project is not one" note (no such message in the extension); projects are created in the panel, the extension shows them via the switcher; removed the "Show FluxIQ how under New automation" button (not in code); "Run it again" now describes replay with zero model calls and self-repair, linking Core's guide.
- `docs/user/privacy-policy.md` (legal-facing, two changes): provider bullet no longer says the only provider is DeepSeek (Anthropic and DeepSeek per `defaultModelKeyProviders`) and no longer says "bounded, sanitized description"; it now says the current page is sent in full, hidden elements only on a whole-page request, secret and card values replaced; adaptation-off wording replaced by "a replay makes no AI calls".
- `docs/user/store-listing.md` (legal/store-facing, three changes): "your own DeepSeek API key" now "Anthropic (Claude) or DeepSeek API key, added in the FluxIQ panel"; "The next run reuses that fix without calling AI again" now "A task FluxIQ has already learned runs again with no AI calls"; screenshot 4 "An adaptation proposal after a page change" (no such UI; proposals exist only for extraction) now "A finished run in the chat, with its result and what it saved".
- Unchanged after checking: `docs/user/install.md`, `docs/user/permissions.md`, `packages/boundary-audit/README.md`, `packages/real-site-policy/README.md`, `packages/test-evidence/README.md` (no stale claims found; the inventory's "legacy/candidate" hits in boundary-audit are audit vocabulary).

## Where the code differs from the inventory

- Inventory guessed boundary-audit had legacy-mode hits: they are the word "candidate" for the audited package. No change needed.
- The extension does not offer key entry: `panel/settings/model-section.ts` and the shared card run with `canWrite` false and open the panel. Quickstart previously said "add the key in the web app or in the extension". Fixed; no discrepancy remains in code, only in the old doc.
- The recording door is still live (`client.start_recording`, `client.recording_event`, `client.snapshot`, `client.stop_recording`), so it is described as live.

## Commands

`node .../check-docs.mjs downstream-docs apps/extension/README.md apps/scenario-lab/README.md domain/README.md docs/user/*.md` printed last lines:

```
blocks checked: 0; skipped (nocheck): 0
```

(no TypeScript blocks in my files, so no `typecheck: PASS` line). Greps for em dashes and task ids over my files returned nothing. Relative links in docs/user resolve (install, quickstart, permissions, privacy-policy, store-listing, `../architecture/release-packaging.md` unchanged); the Core guide link is an absolute GitHub URL.

## `nocheck` blocks

None.

## Places describing the two changing things

- Run result ending status: not described anywhere in my files.
- How the starting screen is recorded: the extension README "Recording" section says the initial state comes from the active tab snapshot, falling back to tab state, as the code does today (`client.start_recording` with a compact initial snapshot).

## Not verified

- Settings wording for the recordings and offline-engine switches in the panel (taken from the shared facts: "on by default, off in the panel"); I did not open the panel code to find the exact labels, so quickstart names the switches generically.
- The key card state names in quickstart (No key, Can't open, etc.) are unchanged from before; not rechecked against `@fluxiq/ui-components` words.
- No browser run.

## Open questions

- Quickstart step 1 and install.md still say `pnpm dev` and show the first-time setup link; unchanged, not checked against the panel code.
- The privacy policy's "Effective date" and 0.1.0 scope are unchanged; the user may want a dated change note when the policy is published.
