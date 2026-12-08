# adopt-kit-B (pp-adopt-B)

## Outcome
Partial. Chats, Security (API and access) and the Settings page frame and sections now use the page kit. The Projects page could not adopt it without touching `automation-studio` (see Open questions). Tests were not run (supervisor batches them).

## What changed and why (all under Core `apps/web/src/features/`)
- **chats**: `ChatsPage` uses `PageLayout` (title "Chats" plus a one-line description), `PageSection`, `ResourceView` (via a `Resource` built from `useLoaded`), `LinkButton`/`Button`, and an `InlineNotice` for the "all projects" hint. `ChatThreadPage` uses `PageLayout` with `back` ("All chats") and an `InlineNotice` for the earlier-chat note. `chats.css`: removed `h1`, `-note`, `-error`, `-button`, `-crumbs` rules.
- **security** (not `sign-in/**`): `SecurityTabPage`, `SecuritySubPage`, `SecurityKeysPage` use `PageLayout` (tab pages titled "API and access"). `SectionBody` uses `SkeletonRows`/`ErrorState`/`InlineNotice`. `PeopleSection` and `ActivitySection` use `PageSection`; activity uses `SkeletonRows`, `ErrorState`, `EmptyState`, `InlineNotice`, `Button` for Load more, `StatusChip` for "Not allowed". `PeopleList` and `PairedClientsList` empties use `EmptyState`. `KeyAvailability` uses `StatusChip`. `ConfirmButton` uses `Button` (danger for the confirm step). CSS removed: `.security h1`, `-state*`, `-button`, `-danger`, `-back`, `.security-action .button*`, `.activity-outcome/-denied/-more*`. Kept `.security-note/-error/-row/-title/-muted/-section` because `sign-in/**` (not mine) still uses them.
- **settings-page** (not `model/`, `tools/`, `branding/`): `SettingsPage` uses `PageLayout`, `InlineNotice` for load errors, `SkeletonRows` in the reserve, `PageSection` for the connect line. Sections `AiKeys`, `Assistant` (both wrapped in a `div` that keeps the `#ai-keys` / `#assistant-model` anchors), `Allowance`, `ApiKeys` (`#api-keys`), `StartingHumanness`, `Appearance`, `EngineSettings` and the Devices and apps page (`ConnectClientSection`, `PendingPairings`) use `PageSection`, `SkeletonRows`, `ErrorState`, `InlineNotice`, `EmptyState`. All feature-styled `className="button..."` buttons became `Button` (primary/danger variants). `StatusChip` replaces the key-state pills in `KeyList` and `ApiKeyList`. CSS removed: `.settings-key-state*`, `.settings-keybox-note*`, `.settings-problem`, `.devices-problem`, the `> section`/`> h1` rules, `section > p`. Text `.settings-reserve` keeps `min-height` (a test reads it).
- Tests changed: `chats/tests/ChatsPage.test.tsx` (asserts one `h1` "Chats"), `security/activity/tests/activity-section.test.tsx` (finds Load more by its text, not `activity-more`).

## Visible text and test ids changed (for the e2e worker)
- `/security/*` tab pages: h1 "Security" is now "API and access" (e2e `panel-security`, `panel-accessibility`, `panel-presets` read "Security"). New description line under it. Sub pages' back link "Security" is now "API and access".
- Settings: "Security, Devices and apps" link text is now "API and access, Devices and apps" (href unchanged). The settings page has a new description line. The `Connect a browser or app` block is now a `PageSection` card.
- Chats: h1 "Chats" unchanged, description line added. The empty state is now an `EmptyState` (title "There are no chats here yet", description "Open the chat and ask for something to start one."); search-miss title is "No chat matches that search". The chat thread page h1 is now "Chat" (was none) and the back link "All chats" is unchanged text.
- Loading text: where it was visible text (for example "Loading activity…", "Loading your API keys…") it is now visually-hidden `SkeletonRows` label without the ellipsis. Error text moved into `ErrorState` (`role="alert"`), titles keep the old wording ("Could not read the activity", "Could not read your devices").
- Class names removed that e2e might read: `.chats-note`, `.chats-button`, `.security-state`, `.settings-key-state`, `.activity-more`, `.activity-outcome`, `.button.danger` (now `.button-danger`). Kept: `ol.activity-list`, `details.settings-advanced`, `.chats-thread-body`, regions named "Activity", "People", "AI keys", "API keys".
- Data-testids: none existed in these folders; none changed.

## Commands run and observed results
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1191/!FluxIQ` -> `ok` (covered the whole tree, other workers' changes included).
- `node scripts/structure-audit.mjs > <scratch>` -> `structure-audit: passed (478 warning(s), 1134 baselined)`; no FAIL lines. It reports 1 baseline entry can be lowered (not mine to run `pnpm structure:baseline`).

## Test files for the supervisor to run (not run by me)
`apps/web/src/features/chats/tests/ChatsPage.test.tsx`, `chats/tests/ChatThreadPage.test.tsx`, `security/tests/no-pin.test.ts`, `security/page/tests/security-page.test.tsx`, `security/activity/tests/activity-section.test.tsx`, `security/access/tests/access-section.test.tsx`, `security/keys/tests/key-availability.test.tsx`, `settings-page/ui/tests/*.test.*`, `settings-page/api-keys/tests/ApiKeysSection.test.tsx`, `settings-page/connect/tests/*.test.tsx`, `settings-page/engine-settings/tests/EngineSettingsSection.test.tsx`, `settings-page/humanness/tests/StartingHumannessSection.test.tsx`, plus `src/tests/panel-tokens.test.ts`. Likely fragile spots if any fail: tests that mock `../../panel-shell` and now also load `panel-kit` (it pulls `home/data`), and `findByProps` on button props now matched on the `Button` component.

## Not verified
No vitest, no browser view. Kit components inside the existing react-test-renderer tests were not exercised. The nested look of the `settings-keybox` inside a `PageSection` card (box in a card) was not seen.

## Open questions or contradictions found
- **Projects page**: its `<h1>Projects</h1>`, loading, empty and buttons all come from `automation-studio/hierarchy/ProjectBrowser.tsx` (forbidden to me). To put it on `PageLayout`, the supervisor must either let a worker edit that component (give it `title`/`actions` slots or render it headless) or assign it to the studio owner. I left `features/projects/**` untouched.
- `security/sign-in/**` still renders `security-note`/`security-error` paragraphs and its own `section`/`h2`; it needs its own adopt pass (not in my ownership).
- `EngineToolsSection` (the "Advanced" `details`) was left as is; the kit has no disclosure piece.
- Indentation inside the sections wrapped in `PageSection` is one space off in places (I did not reflow); a formatter pass would tidy it.
