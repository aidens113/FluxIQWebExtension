# t1132 report: a panel screen for FluxIQ API keys

## Outcome

Done. Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1132/!FluxIQ`, branch `task/t1132-api-key-screen`, all changes left uncommitted. Settings now has an **API keys** section (`/settings#api-keys`). It lists the person's keys, makes a key, adds a key the person made themselves, and revokes a key after asking once. It uses only the existing `GET/POST/DELETE /api/keys` routes and their IAM actions (`iam:ListApiKeys`, `iam:EnrollApiKey`, `iam:RevokeApiKey`). No route was missing, so no server code changed. One server-side test was added. Nobody has looked at the screen in a browser: the panel was not started.

## What changed and why

**A gap between the brief and the code.** The brief pictures a server that creates a bearer secret, which would have a name and scope choices. FluxIQ API keys do not work that way. Each key is an Ed25519 pair, and the server stores only the public half (`packages/fluxiq/src/platform/keys`). `POST /api/keys` takes one field, `publicKey`. The store has no name column and no scope (`enrolled_keys`: id, public key, user, workspace, created, revoked, last used). So the screen works like this:

- **Make a key:** the browser creates the pair with Web Crypto (`Ed25519`), registers only the public half through `POST /api/keys`, and then shows the private half once. It appears as the SDK's one-line `fxkey1.<base64url PKCS#8>` form, which `FLUXIQ_KEY` and `credential: { kind: "api-key", key }` already accept, with a Copy button and a plain warning that FluxIQ cannot show it again. Pressing "I have saved it" removes it from state. If registration fails, the private half is thrown away without being shown. If the browser has no Ed25519 support (`NotSupportedError`), the screen says so and opens the second way below.
- **Add a key you made:** the person pastes `owner.pub` (from `npx fluxiq init`) as PEM or base64url. The browser converts it to the route's base64url SPKI form. If the paste is private key text (PEM `PRIVATE KEY` or `fxkey1.`), the screen refuses it before anything is sent.
- **List:** each key shows its id (`fxk_...`, the same id `fluxiq init` prints), when it was added, when it was last used ("not used yet" if never), and Working or Revoked. Working keys come first. The client keeps only `keyId`, `createdAtMs`, `lastUsedAtMs` and `revokedAtMs` from the route's answer. Keys have no name or scope, so the section says each key "acts as you, with what your role allows in this workspace".
- **Revoke:** pressing Revoke opens a confirmation ("Programs using it stop connecting at once, and the sessions it opened end. You cannot undo this"). "Keep it" sends nothing.
- **Denied by IAM (403):** the screen says in plain words that the person's role does not allow managing API keys, and shows no controls. For any other failure it offers "Try again".

New files under `apps/web/src/features/settings-page/api-keys/`:
- `index.ts` (barrel)
- `ApiKeysSection.tsx`, `ApiKeyList.tsx`, `NewApiKeySecret.tsx`, `RevokeApiKeyConfirm.tsx`, `AddPublicKeyForm.tsx`
- `make-api-key-pair.ts`, `read-public-key-text.ts`, `to-base64url.ts`
- `section.css`: reuses the AI keys box classes (`settings-keybox`, `settings-keys`, `settings-remove`, `settings-replace`) so the two sections look alike
- `api/index.ts`, `api/panel-keys-api.ts` (the client for `/api/keys`), `api/key-problem.ts` (error codes turned into sentences)
- Tests: `tests/ApiKeysSection.test.tsx`, `tests/make-api-key-pair.test.ts`, `tests/read-public-key-text.test.ts`, `api/tests/panel-keys-api.test.ts`

Edited:
- `apps/web/src/features/settings-page/ui/SettingsPage.tsx`: one import and one `<ApiKeysSection />` entry, placed after the assistant and spending sections and before "Connect a browser or app".
- New `apps/web/src/server/key-sessions/management/tests/real-store.test.ts` (real-sql group). It runs the real `manageKeys` handler over Core's real `createKeySessionService` and `createSQLiteKeyStore` in a fresh temp directory. It checks three things. First, the list answer has exactly the enrolled-key fields and no private key, `fxkey1`, `fxs1.`, token, digest or nonce. Second, a person sees and revokes only their own keys: another person's key in the same workspace and the same person's key in another workspace both answer 404 and stay unrevoked. Third, private key text is refused (400).
- `docs/fluxnodes/guides/keys-and-access.md`: the "An API key" section now describes the screen: both ways to get a key, the one-time secret, revoking, the IAM actions, and that keys have no name or scope. The browser-console `fetch` steps and "The panel has no screen for this yet" are removed. It has no em dashes.

**Security, and where each point is tested:**
- Secret never in logs, storage or the address: `ApiKeysSection.test.tsx` stubs `localStorage`, `sessionStorage`, `history.pushState/replaceState` and every `console` level, makes a key, and checks the secret reaches none of them. A source scan of `api-keys/**` checks there is no `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`, `console.`, `history.`, `location.href/hash/search/assign/replace`, `sendBeacon`, `telemetry` or `PublishPanelPage`.
- Secret not in a later render: the test checks the secret is in no attribute (label or title), is gone after "I have saved it", and stays gone after a re-render.
- Secret only sent where intended: the secret never appears in the API calls (only the public half is registered), and Copy writes it to the clipboard.
- List carries no secret: the server side is covered by `real-store.test.ts`. On the client, `panel-keys-api.test.ts` shows extra fields (even one called `secret`) are dropped.
- Own keys and workspace boundary: covered by `real-store.test.ts` and the existing `handle.test.ts`.

## Commands run and observed results

- `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/features/settings-page src/server/key-sessions` (in `apps/web`), final run after all edits:
  - parallel: `ApiKeysSection.test.tsx (9 tests)`, `panel-keys-api.test.ts (3 tests)`, `make-api-key-pair.test.ts (3 tests)`, `read-public-key-text.test.ts (3 tests)`, then `Test Files 62 passed (62)`, `Tests 496 passed (496)`
  - real-sql: `real-store.test.ts (3 tests)`, `Test Files 1 passed (1)`, `Tests 3 passed (3)`
  - `[vitest-groups] all groups passed: parallel, real-sql`, exit 0
- `pnpm --filter web check` (tsc --noEmit through the build cache): exit 0. The cache printed `{"build-cache":"build","step":"web:check","reason":"no stamp; not stamped, because inputs changed while it ran (apps/web)",...}`. The typecheck passed, but the cache did not record a stamp because files in apps/web changed while it ran. The test run, which happened at the same time, is the likely cause.
- `node scripts/structure-audit.mjs` (Core root): the first run failed with 4 violations in the new files (failure-as-empty in two files, the `api-` filename prefix, statement packing). After fixing them: `structure-audit: passed (455 warning(s), 1325 baselined).`
- Guide code blocks: I copied the checker to `C:/Users/osrs_/AppData/Local/Temp/claude/bc302d3e1bd85154/43a5d5e1-fd52-4040-88b3-9ccf6139a0ca/scratchpad/t1132-doc-examples/`, with its junctions pointing at the t1132 Core tree. `node check-docs.mjs t1132keys .../docs/fluxnodes/guides/keys-and-access.md` printed `blocks checked: 4; skipped (nocheck): 0` and `typecheck: PASS`.

## Not verified

- The screen has not been seen in a browser, because the panel was not started (not authorised). Layout, phone width, the Copy button against a real clipboard, and the real browser `Origin` check on POST/DELETE are all untested.
- Ed25519 in Web Crypto was proven only in Node 22's `webcrypto`. A test there checks the key loads as PKCS#8 Ed25519, its public half is the canonical SPKI the route accepts, and it signs and verifies. Real browsers were not tried. Older ones without Ed25519 should fall back to the paste box.
- I did not run an end-to-end `FluxIQ.connect` with a key made on the screen against a real server. The match with the SDK's `fxkey1.` loader was checked by reading `packages/sdk/src/keys/load-private-key.ts`.

## Open questions or contradictions found

- The brief asks for a name and scope choices, and they do not exist. Adding a name would mean changing `packages/fluxiq` (the key store), which this brief may not touch. Keys are named by id. If names are wanted, that is a Core key-store change for another brief.
- Making the key pair in the browser is my reading of "show the secret exactly once". The key is still registered only through `POST /api/keys`. The private half exists only in that page's memory until it is dismissed, and it is never sent. An XSS on the panel could already register its own key through the same route, so this adds no new way in. If the lead prefers that private keys never touch a web page at all, delete `make-api-key-pair.ts` and the Make a key button, and the paste path remains.
- A role that may enroll keys but not list them (403 on GET) sees no controls. I judged that an unlikely policy and did not handle it separately.
- `docs/operations/self-hosting.md` (line 574) describes `/api/keys` but not the screen. That file is outside my paths and is still accurate.
- `apps/web/src/features/settings-page/index.ts` has a header comment listing the sections, and it does not mention API keys. That file is outside my paths.
