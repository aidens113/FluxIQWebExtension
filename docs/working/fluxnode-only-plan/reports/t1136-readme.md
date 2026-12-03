# t1136-readme: the README and its neighbours, for any client

## Outcome

Done. The root `README.md` is rewritten around one kiosk the reader builds, `docs/fluxnodes/README.md` follows the same
order, the other pages and package READMEs are swept, and a test runs the README's own code end to end. Item 5 is done
for the README only, as a test (below).

## What changed and why

- **`README.md`**: what FluxIQ does, how it fits together (diagram, six words), quick start in eight steps, replay and
  the offline engine, results (five statuses), permissions, checks, connecting, learning and pinning, testing with no
  device, repository shape, development, license. `runtime` is explained where it is first written
  (`kiosk.mjs`), and the FluxNode says `runtime: kiosk.runtime`. Every code block is a named file built on an earlier one.
- **`docs/fluxnodes/quick-start/`** (new): the five files the README shows, ready to copy, plus a short README. Plain
  `.mjs`, so `FLUXIQ_HOST_MODULE=./kiosk.mjs npx fluxiq dev` loads the definition with no build.
- **`packages/fluxiq/src/tests/readme-quick-start.test.ts`** and `readme-quick-start-project.ts` (new). Four tests: the
  blocks are the files; the README's prose names a website once and no other web word; every `js`/`ts` block type-checks
  under the strict base config (`checkJs`); and the quick start runs.
- **`docs/fluxnodes/README.md`**: rewritten in the same order; points to the quick start instead of a second one.
- **Sweep**: `docs/fluxnodes/**` (not `guides/runs-and-people.md`) and the four package READMEs. The pipeline, custom
  prompts and HTTP examples moved from `runtime: "web"` to a made-up shop app. `examples/scraping-with-check.md` stays
  the one website example, and says so in bold. The first `runtime` on every page says what it is.
- **Stale or wrong facts fixed on the way**
  - The Android guide said start and scope are not checked against the environment. They are
    (`framework/tests/environment-scope-production.test.ts`), and its `scope: { apps }` would have been refused, so its
    definition now has `scope.allows`.
  - Client examples gave no `clientId`. Without one the gateway asks for pairing again after every reconnect
    (`client-gateway/service/lifecycle.ts`, `trustedClient.clientId !== session.clientId`). The live run below found it;
    every client example now has one, and the guide says why.
  - `reference/options.md` had a code fragment that did not compile and so hid every other block from the checker.

**The replay numbers** (5, 0, 0) come from `the README's quick start > explores once, then replays with 0 model calls`
(`packages/fluxiq/src/tests/readme-quick-start.test.ts`): a scripted model counts every request. 5 is that script's
exploration; the README says a real model may take more or fewer.

**Item 5.** A structure-audit rule file is mirrored downstream (`core-mirror`), so adding one in Core alone fails the
downstream `pnpm check`. The README half is in the test instead. A rule for `docs/fluxnodes/**` needs: a new rule and
its test in Core, one config block listing the allowed lines (about 25, below), and the same two files downstream in
the same unit.

## Commands run and observed results

All heavy steps went through `heavy-slot.mjs`.

- `vitest run src/tests/readme-quick-start.test.ts` -> `Test Files 1 passed (1)`, `Tests 4 passed (4)`.
- `check-docs.mjs t1136 <README, docs/fluxnodes/**, 4 package READMEs>` (private copy, junctions to this Core) ->
  `blocks checked: 72; skipped (nocheck): 6`, `typecheck: PASS`. The one added skip is the fragment in `options.md`; the
  README's `js` blocks are typechecked by the new test. This pass was before one `clientId` line
  was added to each of five blocks; the rerun never got a machine slot (below).
- `check-links.mjs` on the same files -> `links checked: 191; broken: 0`.
- `node scripts/structure-audit.mjs` -> `structure-audit: passed (458 warning(s), 1325 baselined)`.
- **The quick start by hand**, with the built packages installed by the README's own `pnpm add` (it works; four links
  made), API on 3137, gateway on 4837, a scripted model, no provider. Server A approved the kiosk (standing in for the
  panel) and stopped; server B was `fluxiq dev` on the same data folder:
  `[run 1] achieved explored 5`, `[run 2] achieved replayed 0`, `[server B] exited 0`. The model saw
  `[nhncs] role="button" label="Day pass, 12.50" · press`. The client reconnected by itself, still approved. Both
  servers, the client and the programs are stopped. The run before this one, without `clientId`, failed as described.
- A probe (deleted): a kiosk action with `returns: "data"` in a FluxNode with typed `outputs` -> `kiosk.read` was drafted
  `did_not_work` and the result said `no rows: the draft has no read step yet`. A second probe: a typed input re-binds on
  replay (`text: "Samantha"` explored, `"Anastasia"` replayed).

## Every web word left, and why

- `README.md`: "a website" once, in the list of things FluxIQ can automate; `url` (API field); `apps/web` (a path).
- `docs/fluxnodes/README.md`: "a website" in the same kind of list; "(a website example)".
- `examples/scraping-with-check.md`: the marked website example (`web`, `sites`, `url`).
- `examples/connecting-to-servers.md`, `reference/sdk-connect.md`, `reference/http-api.md`, `guides/authenticating.md`,
  `guides/keys-and-access.md`: `url`, `location.origin`, `Sec-Fetch-Site`, "cross-site", "a call that a browser makes for
  another origin": API field names and HTTP security facts. "a website" in one list.
- `guides/chat-runs.md`, `guides/defining-an-environment.md`, `packages/fluxiq/README.md`: "a website" in a list;
  `sites` (field name).
- `reference/spec.md`, `errors.md`, `limits.md`: the one web-only rule, stated once in `spec.md#a-runtime-named-web`;
  `scope.sites`, the two `spec.start_*` codes, `connection.url`, "tabs" (the character).
- `packages/client-gateway-websocket/README.md`: "browsers included" (platform fact), `url`.
  `packages/contracts/README.md`: `url`.
- `packages/ui-components/README.md`: DOM, CSS, html, browser: the package is a DOM widget.
- "page" elsewhere is this documentation page, or result paging.

**Web-only rules in the contract** (environment plan phase 3): `contracts/src/fluxnode/spec/definition.ts:65`
(`if (spec.runtime === "web") checkWebStart(...)`), `scope.sites`, `spec.start_not_address`, `spec.start_out_of_scope`,
and `web`, `android`, `linux`, `windows` in `FLUXNODE_KNOWN_RUNTIMES` (the docs no longer list those names).

**For t1130.** `packages/sdk/README.md`: line 7 "in a browser", line 16 "a web page", line 91 "in a browser or extension";
explain `runtime` at its first use. `guides/runs-and-people.md`: line 48's web words, if any are prose.

**Outside this brief, still to do.** `docs/README.md` (the scraping example's title, the quick start line),
`docs/architecture/environments.md:416` ("Not yet wired": it is), `CONTRIBUTING.md` (web browser first in a list),
`docs/operations/self-hosting.md` (the browser extension).

## Not verified

- **Step 4 in the real panel** (sign-in, AI keys, Devices and apps on `FLUXIQ_ROOT=~/.fluxiq/data`): the panel may not be
  started without the user. Approval was made through the same gateway call the panel makes.
- **Two type checks, queued for over an hour with eight tickets ahead, then withdrawn:** `check-docs.mjs` again after the
  `clientId` lines (the same option type-checks in the README's own test), and `tsc` over the two new test files (vitest
  ran them but does not type-check them). Run both before merging:
  `heavy-slot.mjs run t1136 -- node <scratchpad>/t1136-check.mjs check` does the two in one slot.
- A real model on the kiosk, a full `pnpm build` from a fresh clone, npm or yarn as the package manager, macOS or Linux.

## Open questions or contradictions found

1. **An environment made with `defineEnvironment` cannot return data.** `environmentEvidenceRuntime` declares no
   `readRowsKey` and its nodes write no records, so typed `outputs` made of read values never end `achieved`. That breaks
   the main promise for a new developer, and most `outputs` examples in the docs on other environments. The README and
   the guide say so plainly; the quick start uses a task with a lasting act. Needs a fix in `framework/environments/**`.
2. **The packages are not on npm** (`npm view` 404 for `fluxiq`), so `pnpm add @fluxiq/sdk` cannot work. The README
   builds from a clone; change step 1 when they are published.
3. **A local reader needs a clone of the panel** to add a key and to approve a client: `fluxiq dev` can do neither, and
   the two cannot share a data folder at once. That is the longest step of the quick start. An approve and add-key
   command in the CLI would remove it.
4. **Two packages install a `fluxiq` command.** With pnpm the engine's wins (seen in `.bin/fluxiq`), and it knows only
   `dev` and `storage`, so `npx fluxiq init`, `learn`, `runs`, `inspect` and `pin` fail. Docs give the way round.
5. **A client with no `clientId` re-pairs on every reconnect.** `createEnvironmentClient` could require it.
6. With a dead script the run asked a failing model more than 900 times without pause in a few minutes. A provider error
   is retried with no wait; not traced.
