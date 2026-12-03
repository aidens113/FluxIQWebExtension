# t1141-readme: the README's example is a very simple website

## Outcome

Done. The quick start is now a small online shop the reader builds, in the same eight steps and five files as the kiosk
was. The first diagram says `a website, an app, ...`. The docs and package READMEs that follow the quick start follow
it to the shop. The test runs the new files end to end and passes. Nothing is committed.

## What changed and why

All paths are in Core, `C:/Users/osrs_/FluxStuff/fxwork/t1141/!FluxIQ`.

**The example.** A home page with two products (Coffee mug 12.50, Notebook 4.00), a page per product with a Buy button
(`lasting: "money"`), an "order placed" page with a link back. Pretend, in memory, the reader's own client.

| Was | Is |
| --- | --- |
| `kiosk.mjs`, id and runtime `kiosk`, attributes `role`, `label`, `slot`, actions `press`, `pay` | `shop.mjs`, id and runtime `shop`, attributes `kind`, `text`, `name`, actions `click`, `buy` |
| `kiosk-client.mjs`, `clientId: "kiosk-1"`, refs `day`, `week`, `pay`, `back` | `shop-client.mjs`, `clientId: "shop-1"`, refs `mug-link`, `notebook-link`, `buy-button`, `home-link` |
| `buy-day-pass.mjs`, `kiosk.buy-day-pass` | `buy-mug.mjs`, `shop.buy-mug` |
| `check-kiosk.mjs`, prints `The kiosk environment works.` | `check-shop.mjs`, prints `The shop environment works.` |
| `run.mjs` | `run.mjs` (imports `buy-mug.mjs`) |

The four old files in `docs/fluxnodes/quick-start/` are deleted and the four new ones added (plain delete and create:
the hook refuses `git mv` for a worker, so the lead stages them as renames or not as it likes).

**`README.md`.**
- Line 7: "a website, a phone app, a desktop program, a machine with an API".
- Diagram: first box is `a website, an app, ...`, two columns wider so it fits; headings re-centred. Its title was
  "your device or program", now "what you automate".
- Quick start rewritten around the shop. It says once that the same steps fit any program and that a real client reads
  a real page, app or device instead.
- The replay table, `learn.mjs` and the testing section follow the shop.

**Other docs.** `docs/fluxnodes/README.md` (file table, command-line examples), `docs/fluxnodes/quick-start/README.md`,
`reference/spec.md` (`shop.runtime`, the example name), `guides/replay-and-offline-building.md` (the worked example's
title and row; "a made-up kiosk environment" is now "a made-up environment"),
`guides/defining-an-environment.md` (the whole worked example is the shop: `click`, `type`, `read`, `buy`;
heading "3. Connect a device" is now "3. Connect a client"; no link pointed at the old anchor),
`packages/client-gateway-websocket/README.md` and `packages/fluxiq/README.md` (their examples are the shop),
`examples/connecting-to-servers.md` (the bench device's runtime was `"kiosk"`, now `"bench"`). Lists of what can be
automated no longer name a kiosk: `guides/chat-runs.md`, `guides/keys-and-access.md`, `reference/sdk-connect.md`,
`docs/architecture/environments.md`, `packages/sdk/README.md`. `docs/integrations/client-gateway-websocket.md` listed
"a browser extension" first among the programs that host an environment; that line now reads "an Android driver, a
desktop agent, a program that drives a website".

**The test** (`packages/fluxiq/src/tests/readme-quick-start.test.ts`, `readme-quick-start-project.ts`). Same four
tests, same strength: the blocks are the files; every js and ts block type-checks; the quick start runs through
`runDev`, the real gateway and HTTP API with the client and the program as their own processes; 5 calls exploring, one
offline pass (`passed 1, failed 0, notCovered 0`), then `achieved replayed 0`; the client's printed acts are
`click mug-link`, `buy buy-button`, `click home-link`, twice; approval is asked once. `shopAction` is a new helper in
`readme-quick-start-project.ts` (the kiosk lane's `kioskAction` names the kiosk fixture's id); `shownId` is still
imported from `framework/tests/kiosk-fluxnode-lane.ts`, untouched. The "assumes any client" test is now:
- outside the `## Quick start` section, the only prose line with a web word is line 7 (the list of what can be automated);
- inside it, the example says it is a website;
- no line of the README, code and diagrams included, says extension, browser, chrome or firefox;
- the diagram holds `a website, an app, ...`.

## What I found odd in the README, and what I did

Fixed (all words):
1. "kiosk" in the diagram and line 7 (the user's point).
2. "Your program beside the device" as the meaning of Client, for a reader whose thing is not a device. Now "Your program."
3. The quick start never said how many terminals it needs. Step 7 said `node run.mjs` with both terminals already
   busy. It now says three terminals at the start, and each step says which one.
4. Step 4 started the panel "from the `FluxIQ` folder" but step 1 had left the reader in the project folder, and step 5
   wanted the project folder again. Both blocks now begin with the `cd`.
5. Step 4's command was bash only, and `~` is not expanded in a PowerShell variable. A PowerShell line is given
   (`$HOME/.fluxiq/data`). Step 5 already had one.
6. Step 4 said "approve the kiosk": nothing in the panel is called that. Now "approve the client that is waiting", and
   the step says what the client prints first.
7. pnpm was required but not how to get it. Added `npm install -g pnpm`.
8. Results: `achieved` named "the judge" before anything explained it. It now points to Checks. `resumeHandle` was
   mentioned twice with no way to use it; one link to "how runs end, and carrying on" is added.
9. "What comes back" was one dense paragraph with zod and `{placeholder}` unexplained. Split in three; zod is "the `z`
   the quick start imports".
10. Permissions used "lasting acts" without saying what one is. One sentence added.
11. `connect.mjs` connects to three servers at once and would fail as written (two addresses are examples). The text
    now says it shows three forms side by side and to keep the one you use.
12. "The private half of a key is never sent" stood alone with nothing saying a key has halves. Removed from the
    README; `keys-and-access.md` covers keys.
13. The testing section never said how to run `check-shop.mjs` or what it prints. Added.
14. "Give it recorded screens" in the testing section: for a shop these are pages. The text and a comment say the option
    is called `screens` whatever the environment is.

Would not work for a reader, and is not words (unchanged from t1136, not re-verified here):
- The packages are not on npm, so step 1 builds from a clone.
- Step 4 needs the panel from the clone, then it must stop before the engine starts on the same data folder.
- `npx fluxiq` resolves to the engine's command, which knows `dev` and `storage` only (the README uses only `dev`).

Length: the quick start section is 219 lines, was 203. The extra lines are the `cd` lines, the PowerShell lines and
the terminal notes above. The file count and the steps are the same.

## Commands run and observed results

Each heavy one through `heavy-slot.mjs run t1141-<job>`, one at a time.

- `node ../../scripts/vitest-groups.mjs --groups=real-sql src/tests/readme-quick-start.test.ts` (in `packages/fluxiq`),
  run again after the last README edit -> `Test Files 1 passed (1)`, `Tests 4 passed (4)`,
  `[vitest-groups] all groups passed: real-sql`.
- `check-docs.mjs t1141 <README.md, docs/fluxnodes/**, docs/integrations/client-gateway-websocket.md, 5 package READMEs>`
  (t1136's script, a private copy with junctions to this Core's built packages) ->
  `blocks checked: 77; skipped (nocheck): 6`, `typecheck: PASS`. The six skips are the ones t1136 listed.
- `tsc -p <fluxiq tsconfig, files: readme-quick-start.test.ts>` (vitest does not type-check) -> `tsc exit 0`.
- `check-links.mjs` over `README.md`, `CONTRIBUTING.md`, every `docs/**/*.md` outside `docs/working`, and the package
  READMEs -> `links checked: 451; broken: 1`. The one is not mine:
  `docs/architecture/package-boundaries.md:595 missing anchor automation-studio-native-nodes.md#the-results-own-processing-coreset_result_processing-t970`.
- `node --max-old-space-size=8192 scripts/structure-audit.mjs` -> `structure-audit: passed (459 warning(s), 1325 baselined).`
  One advisory names a file of mine: `readme-quick-start-project.ts: 12 exported values is past the 8-value advisory
  threshold` (it was already past it; `shopAction`, `ShopDecision` and `readmeText` are new).
- `grep -i kiosk` over the README, `docs/fluxnodes`, the package READMEs and the two other owned docs -> no match.

## Not verified

- The quick start by hand with the built packages and the real panel (t1136 did it for the kiosk). The test runs the
  same files through `runDev`, bundled from source, with a scripted model.
- The two PowerShell lines in steps 4 and 5 were not run.
- A real model on the shop.
- The id in the README's sample model line (`[n7hd2]`) is illustrative, as it was before.
- The built `dist` the docs checker used was whatever this worktree held; no API changed in this task.

## Open questions or contradictions found

1. `docs/architecture/environments.md:358` has a `ts` block that is a fragment (`recording: { ... }`) and does not
   parse. With that file in the checker's list tsc stops at the syntax error and type-checks nothing else, so I left the
   file out of the list. It needs `ts nocheck` or a whole example. Not a line of mine.
2. Not owned, still say kiosk: `CONTRIBUTING.md:9` and `docs/integrations/automation-studio-importing-repos.md:4`
   (lists of environments). Test fixtures keep their kiosk names, as the brief says.
3. `AGENTS.md` in Core is modified in the working tree. That is not my change.
4. `docs/fluxnodes/guides/replay-and-offline-building.md` now says Core's tests prove the engine "on a made-up
   environment"; the fixture itself is still a kiosk.
